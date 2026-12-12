import {
  BoxGeometry,
  CircleGeometry,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  NormalBlending,
  Vector3,
} from 'three';

import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

import { stagedLayer } from '../kit/batches';
import { canvasOf, textureOf } from '../kit/drawings';
import {
  apart,
  bake,
  ball,
  box,
  cylinder,
  groupOf,
  lampOf,
  light,
  type Materials,
  part,
  ring,
  rounded,
} from '../kit/parts';
import { emit, poolOf, type Puff, puffOf, stepPool } from '../kit/sprites';

/** The wall clock: where its middle hangs on the back wall, above the bin and clear below the blue pipe, and its face's radius. */
const clockAt = { x: 6.25, y: 1.28, radius: 0.235 } as const;

/**
 * The extractor fan set in the lower left pane of the leftmost window: its middle, its blades'
 * reach, and how many turns a second it makes.
 */
const fanAt = { x: -2.685, y: 1.195, radius: 0.165, turns: 0.55 } as const;

/**
 * How the vent lets steam go: a gentle trickle all the time; a stronger puff now and then; and a
 * hard blast as a merge goes down to main. Each says how far the wheel turns, how long it sends, how many puffs
 * a second, how fast they leave the nozzle, up and out toward the room, how long each lives, how
 * big each grows, and how thick it shows at most.
 */
const flows = {
  trickle: {
    turn: 0,
    seconds: 0,
    rate: 4.5,
    up: 0.52,
    out: 0.08,
    life: 2.4,
    grows: 0.5,
    thick: 0.34,
  },
  puff: {
    turn: 0.97,
    seconds: 0.8,
    rate: 13,
    up: 0.76,
    out: 0.24,
    life: 1.32,
    grows: 0.45,
    thick: 0.29,
  },
  blast: {
    turn: 1.94,
    seconds: 1.5,
    rate: 34,
    up: 2.1,
    out: 0.55,
    life: 1.7,
    grows: 1.05,
    thick: 0.38,
  },
} as const;

/** A way the vent lets steam go: a gentle trickle, a stronger puff, or a merge's hard blast. */
export type Flow = keyof typeof flows;

/** The clock, the fan and the steam vent on the back wall, and how they move a frame. */
export interface WallLife {
  readonly group: Group;
  /** The clock, the fan in its window and the steam pipe, each a thing the visitor can point at. */
  readonly clock: Group;
  readonly fan: Group;
  readonly utc: () => boolean;
  readonly changeZone: () => void;
  readonly boosted: () => boolean;
  readonly boost: () => void;
  readonly pipe: Group;
  /**
   * Moves them on `seconds`: the clock to the chosen time zone,
   * sweeping its second hand, or ticking it where motion is reduced; the fan's blades round; and
   * the vent's steam, trickling. `day`, 1 by day to 0 at night, lights the clock's face from
   * within at night and dims the steam with the room.
   */
  readonly show: (seconds: number, day: number, still: boolean) => void;
  /** Lets the vent go harder a moment: a puff, or a merge's blast, on top of its trickle. */
  readonly vent: (flow: Exclude<Flow, 'trickle'>) => void;
}

/** The chapter ring is printed once per zone. Only the hands move each tick. */
const faceOf = (anisotropy: number) => {
  const { canvas, context: c } = canvasOf(512, 512);
  const map = textureOf(canvas, anisotropy);
  const print = (utc: boolean) => {
    const accent = utc ? '#8e2c19' : '#1c515d';
    c.save();
    c.translate(256, 256);
    c.fillStyle = '#f4edd8';
    c.fillRect(-256, -256, 512, 512);
    const circle = (radius: number, ink: string, width: number) => {
      c.beginPath();
      c.strokeStyle = ink;
      c.lineWidth = width;
      c.arc(0, 0, radius, 0, Math.PI * 2);
      c.stroke();
    };

    circle(225, accent, 3);
    circle(190, '#909080', 2);
    circle(50, '#cfbe9d', 2);

    for (let i = 0; i < 60; i++) {
      const hour = i % 5 === 0;
      c.fillStyle = hour ? accent : '#18232d';
      c.fillRect(hour ? -8 : -2, -219, hour ? 16 : 4, hour ? 27 : 17);

      if (hour) {
        c.fillStyle = '#24313a';
        c.fillRect(-3, -184, 6, 5);
      }

      c.rotate(Math.PI / 30);
    }

    c.font = '800 49px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';

    for (const hour of [3, 6, 9, 12]) {
      const angle = (hour * Math.PI) / 6;
      c.fillStyle = '#142533';
      c.fillText(String(hour), 145 * Math.sin(angle), -143 * Math.cos(angle) + 4);
    }

    c.fillStyle = accent;
    c.beginPath();
    c.roundRect(-66, 66, 132, 40, 9);
    c.fill();
    c.font = '800 30px monospace';
    c.fillStyle = '#fff7df';
    c.fillText(utc ? 'UTC' : 'LOCAL', 0, 88);
    c.strokeStyle = accent;
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(-44, -79);
    c.lineTo(-22, -79);
    c.lineTo(-9, -97);
    c.lineTo(7, -64);
    c.lineTo(21, -79);
    c.lineTo(44, -79);
    c.stroke();
    c.restore();
    map.needsUpdate = true;
  };

  print(false);

  return { map, print };
};

/** A non-integral local offset also moves the minute hand when changing zones. */
export const clockReading = (now: Date, utc: boolean, still: boolean) => {
  const seconds = now.getSeconds() + (still ? 0 : now.getMilliseconds() / 1000);
  const minutes = (utc ? now.getUTCMinutes() : now.getMinutes()) + seconds / 60;
  const hours = ((utc ? now.getUTCHours() : now.getHours()) % 12) + minutes / 60;

  return { seconds, minutes, hours };
};

/** A clock hand, `length` long up from its pivot with a `tail` behind it, that turns about the clock's middle. */
const handOf = (width: number, length: number, tail: number, material: MeshStandardMaterial) => {
  const geometry = new BoxGeometry(width, length + tail, 0.006);
  geometry.translate(0, (length - tail) / 2, 0);
  const hand = new Mesh(geometry, material);
  hand.castShadow = false;

  return hand;
};

/**
 * Builds the wall clock: a graphite case on a bracket, a steel rim, a cream face that glows a
 * little at night, and an hour, minute and red second hand on a cap.
 */
const clockOf = (materials: Materials, anisotropy: number, wall: Wall) => {
  const face = faceOf(anisotropy);
  const faceMaterial = new MeshStandardMaterial({
    ...materials.surfaces.paper,
    map: face.map,
    emissive: '#fff1d6',
    emissiveMap: face.map,
    emissiveIntensity: 0,
    roughness: 0.55,
  });
  const ink = new MeshStandardMaterial({
    ...materials.surfaces.enamel,
    color: '#1b1d20',
    roughness: 0.5,
  });
  const red = new MeshStandardMaterial({
    ...materials.surfaces.enamel,
    color: '#d23a2a',
    roughness: 0.45,
  });
  const hour = handOf(0.021, 0.116, 0.025, ink);
  const minute = handOf(0.013, 0.185, 0.03, ink);
  const second = handOf(0.006, 0.21, 0.06, red);
  [hour, minute, second].forEach((hand, index) => {
    hand.position.z = 0.086 + index * 0.004;
  });
  const dial = new Mesh(new CircleGeometry(clockAt.radius, 48), faceMaterial);
  dial.position.z = 0.081;
  dial.receiveShadow = true;

  const group = groupOf(
    [
      part(box(0.1, 0.1, 0.04), materials.graphite, [0, 0, 0.02]),
      part(
        cylinder(clockAt.radius + 0.015, clockAt.radius + 0.015, 0.06, 40),
        materials.graphite,
        [0, 0, 0.05],
        [Math.PI / 2, 0, 0],
      ),
      part(ring(clockAt.radius + 0.008, 0.012), materials.steel, [0, 0, 0.08]),
      part(ring(clockAt.radius - 0.008, 0.004), materials.copper, [0, 0, 0.082]),
      dial,
      hour,
      minute,
      second,
      part(ball(0.014), red, [0, 0, 0.1]),
      part(ball(0.006), materials.copper, [0, 0, 0.111]),
      part(ring(clockAt.radius + 0.021, 0.007), materials.copper, [0, 0, 0.055]),
      ...Array.from({ length: 8 }, (_, i) => {
        const a = ((i + 0.5) * Math.PI) / 4;

        return part(
          cylinder(0.006, 0.007, 0.006, 6),
          materials.graphite,
          [0.243 * Math.sin(a), 0.243 * Math.cos(a), 0.092],
          [Math.PI / 2, 0, 0],
        );
      }),
    ],
    [clockAt.x, clockAt.y, wall.z],
  );

  bake(group, [hour, minute, second]);

  return { group, faceMaterial, hour, minute, second, print: face.print };
};

/**
 * Builds the extractor fan in its window pane: a square frame, a round housing, five pitched
 * aluminium blades on a hub, and a wire grille over them. The blades cast their shadows into the
 * window's patch of sun on the floor.
 */
const fanOf = (materials: Materials, wall: Wall) => {
  const blade = new RoundedBoxGeometry(0.083, 0.131, 0.009, 2, 0.0045);
  const edge = blade.getAttribute('position');

  for (let i = 0; i < edge.count; i++) {
    const span = (edge.getY(i) + 0.0655) / 0.131;
    const x = edge.getX(i) * (0.54 + 0.46 * span);
    const twist = 0.61 - span * 0.39;
    edge.setXYZ(
      i,
      x * Math.cos(twist) + 0.031 * span * span,
      edge.getY(i),
      edge.getZ(i) - x * Math.sin(twist),
    );
  }

  blade.computeVertexNormals();
  const lamp = lampOf();
  const blades = Array.from({ length: 5 }, (_, index) =>
    part(
      blade,
      materials.aluminium,
      [0.091 * Math.sin(index * Math.PI * 0.4), 0.091 * Math.cos(index * Math.PI * 0.4), 0],
      [0, 0, -index * Math.PI * 0.4],
    ),
  );
  const rotor = groupOf(
    [
      part(cylinder(0.035, 0.035, 0.03, 20), materials.graphite, [0, 0, 0], [Math.PI / 2, 0, 0]),
      part(cylinder(0.026, 0.034, 0.019, 12), materials.copper, [0, 0, 0.019], [Math.PI / 2, 0, 0]),
      ...blades,
    ],
    [0, 0, 0.03],
  );
  const side = fanAt.radius * 2 + 0.05;
  const frame = [-1, 1].flatMap((edge) => [
    part(rounded(side, 0.02, 0.02, 0.005), materials.graphite, [0, (edge * side) / 2, 0.035]),
    part(rounded(0.02, side, 0.02, 0.005), materials.graphite, [(edge * side) / 2, 0, 0.035]),
  ]);
  const grille = [
    ...[0.06, 0.115, fanAt.radius].map((radius) =>
      part(ring(radius, 0.0035), materials.steel, [0, 0, 0.052]),
    ),
    ...[0, 1, 2, 3].map((index) =>
      part(
        box(0.004, fanAt.radius * 2, 0.004),
        materials.steel,
        [0, 0, 0.052],
        [0, 0, (index / 4) * Math.PI],
      ),
    ),
  ];
  const hit = apart(new Mesh(new CircleGeometry(fanAt.radius, 28), materials.glass));
  hit.position.z = 0.061;
  hit.layers.set(stagedLayer);
  const group = groupOf(
    [
      hit,
      ...frame,
      ...[-1, 1].flatMap((u) =>
        [-1, 1].flatMap((v) => [
          part(rounded(0.068, 0.068, 0.034, 0.008), materials.steel, [0.166 * u, 0.166 * v, 0.044]),
          part(
            cylinder(0.012, 0.012, 0.016, 6),
            materials.copper,
            [0.174 * u, 0.174 * v, 0.062],
            [Math.PI / 2, 0, 0],
          ),
        ]),
      ),
      part(ring(0.173, 0.005), materials.copper, [0, 0, 0.049]),
      part(cylinder(0.03, 0.03, 0.023, 24), materials.graphite, [0, 0, 0.066], [Math.PI / 2, 0, 0]),
      part(cylinder(0.017, 0.017, 0.011, 24), lamp, [0, 0, 0.08], [Math.PI / 2, 0, 0]),
      part(rounded(0.232, 0.035, 0.034, 0.008), materials.graphite, [0, -0.188, 0.048]),
      ...[-2, -1, 0, 1, 2].map((i) =>
        part(box(0.031, 0.012, 0.007), lamp, [i * 0.041, -0.188, 0.066]),
      ),
      part(ring(fanAt.radius + 0.012, 0.012), materials.graphite, [0, 0, 0.035]),
      rotor,
      ...grille,
    ],
    [fanAt.x, fanAt.y, wall.z],
  );

  bake(rotor);
  bake(group, [rotor]);

  return { group, rotor, lamp };
};

/**
 * Builds the steam vent: a copper pipe out of the wall on a steel flange, turning up at an elbow,
 * with a red valve wheel and a steel nozzle at its top.
 */
const steamPipeOf = (materials: Materials, { wall, steamVent }: WallPlaces) => {
  const red = new MeshStandardMaterial({
    ...materials.surfaces.enamel,
    color: '#c0392b',
    roughness: 0.45,
    metalness: 0.2,
  });
  const rise = steamVent.nozzle - 0.05 - steamVent.y;

  const wheel = apart(
    bake(
      groupOf(
        [
          part(ring(0.066, 0.011), red),
          part(cylinder(0.023, 0.023, 0.024, 16), red, [0, 0, 0], [Math.PI / 2, 0, 0]),
          part(
            cylinder(0.013, 0.013, 0.012, 6),
            materials.aluminium,
            [0, 0, 0.013],
            [Math.PI / 2, 0, 0],
          ),
          part(rounded(0.014, 0.027, 0.008, 0.003), materials.shell, [0, 0.064, 0.01]),
          ...[0, 1, 2].map((i) =>
            part(
              rounded(0.125, 0.012, 0.014, 0.005),
              red,
              [0, 0, 0],
              [0, 0, ((i + 0.5) * Math.PI) / 3],
            ),
          ),
        ],
        [0, steamVent.y + 0.117, steamVent.out + 0.077],
      ),
    ),
  );
  const pipe = groupOf(
    [
      wheel,
      part(
        cylinder(0.082, 0.082, 0.026, 24),
        materials.steel,
        [0, steamVent.y, 0.01],
        [Math.PI / 2, 0, 0],
      ),
      part(
        cylinder(0.032, 0.032, steamVent.out, 16),
        materials.copper,
        [0, steamVent.y, steamVent.out / 2],
        [Math.PI / 2, 0, 0],
      ),
      part(ball(0.04), materials.copper, [0, steamVent.y, steamVent.out]),
      part(cylinder(0.032, 0.032, rise, 16), materials.copper, [
        0,
        steamVent.y + rise / 2,
        steamVent.out,
      ]),
      part(
        cylinder(0.008, 0.008, 0.05, 8),
        materials.steel,
        [0, steamVent.y + 0.11, steamVent.out + 0.04],
        [Math.PI / 2, 0, 0],
      ),
      part(cylinder(0.043, 0.046, 0.068, 8), materials.steel, [
        0,
        steamVent.y + 0.116,
        steamVent.out,
      ]),
      part(
        cylinder(0.026, 0.019, 0.059, 8),
        materials.copper,
        [0, steamVent.y + 0.117, steamVent.out + 0.044],
        [Math.PI / 2, 0, 0],
      ),
      part(
        ring(0.045, 0.006),
        materials.copper,
        [0, steamVent.nozzle - 0.004, steamVent.out],
        [Math.PI / 2, 0, 0],
      ),
      part(cylinder(0.034, 0.034, 0.003, 20), materials.rubber, [
        0,
        steamVent.nozzle,
        steamVent.out,
      ]),
      ...[0.05, 0.171, 0.302].map((h) =>
        part(cylinder(0.04, 0.04, 0.015, 16), materials.aluminium, [
          0,
          steamVent.y + h,
          steamVent.out,
        ]),
      ),
      ...[-1, 1].flatMap((side) =>
        [-1, 1].map((end) =>
          part(
            cylinder(0.009, 0.009, 0.013, 6),
            materials.aluminium,
            [side * 0.045, steamVent.y + end * 0.045, 0.026],
            [Math.PI / 2, 0, 0],
          ),
        ),
      ),
      part(cylinder(0.053, 0.049, 0.011, 16), materials.amber, [
        0,
        steamVent.nozzle - 0.057,
        steamVent.out,
      ]),
      part(cylinder(0.04, 0.034, 0.05, 16), materials.steel, [
        0,
        steamVent.nozzle - 0.025,
        steamVent.out,
      ]),
    ],
    [steamVent.x, 0, wall.z],
  );

  return { pipe: bake(pipe), wheel, red };
};

/** The back wall: how far back its face stands. */
export interface Wall {
  readonly z: number;
}

/**
 * The back wall, and the steam vent's pipe on it: where it is across, how high it leaves the wall
 * and how far out, and how high its nozzle opens.
 */
export interface WallPlaces {
  readonly wall: Wall;
  readonly steamVent: {
    readonly x: number;
    readonly y: number;
    readonly out: number;
    readonly nozzle: number;
  };
}

/**
 * Builds the life on the back wall: a clock keeping the visitor's own time, an extractor fan
 * turning slowly in a window, and a steam vent that trickles steam, and puffs or blasts when told.
 */
export const wallLifeOf = (
  materials: Materials,
  anisotropy: number,
  places: WallPlaces,
): WallLife => {
  const { wall, steamVent } = places;
  const clock = clockOf(materials, anisotropy, wall);
  const fan = fanOf(materials, wall);
  const steam = poolOf(72, puffOf(anisotropy), NormalBlending, new Color('#ffffff'));
  const sent = new Map<Puff, Flow>();
  const nozzle = new Vector3(steamVent.x, steamVent.nozzle, wall.z + steamVent.out);
  const drift = new Vector3();
  const { pipe, wheel, red } = steamPipeOf(materials, places);
  red.emissive.set('#e43a1b');
  const group = new Group();
  group.add(clock.group, fan.group, pipe, steam.anchor);

  let [flow, left, owed, shade]: [Flow, number, number, number] = ['trickle', 0, 0, 1];

  let utc = false;
  let boosted = false;
  let change = 0;
  let speed = 0;
  const tell = (seconds: number, still: boolean) => {
    const time = clockReading(new Date(), utc, still);
    const move = (hand: Object3D, arc: number) => {
      const gap = arc - hand.rotation.z;
      if (still || change <= 0) hand.rotation.z = arc;
      else
        hand.rotation.z += Math.atan2(Math.sin(gap), Math.cos(gap)) * (1 - Math.exp(-seconds * 9));
    };

    change = Math.max(0, change - seconds);
    move(clock.hour, -(time.hours / 12) * Math.PI * 2);
    move(clock.minute, -(time.minutes / 60) * Math.PI * 2);
    clock.second.rotation.z = -(time.seconds / 60) * Math.PI * 2;
  };

  const send = (seconds: number) => {
    left -= seconds;

    if (left <= 0) flow = 'trickle';

    const { rate, up, out, life } = flows[flow];
    owed += rate * seconds;

    for (; owed >= 1; owed--) {
      const spread = 0.2 + out;
      drift.set(
        (Math.random() - 0.5) * spread,
        up * (0.8 + Math.random() * 0.4),
        out * (0.6 + Math.random() * 0.8),
      );
      const wisp = emit(steam, nozzle, drift, life * (0.8 + Math.random() * 0.4));
      if (wisp !== undefined) sent.set(wisp, flow);
    }

    stepPool(steam, seconds, 1.4, 0.08, (wisp, gone) => {
      const { grows, thick } = flows[sent.get(wisp) ?? 'trickle'];
      wisp.scale.setScalar(0.06 + gone * grows);
      wisp.color.setScalar(shade);
      wisp.opacity = thick * Math.min(1, gone * 6) * (1 - gone) ** 1.5;
    });
  };

  return {
    group,
    clock: clock.group,
    fan: fan.group,
    pipe,
    utc: () => utc,
    changeZone: () => {
      utc = !utc;
      change = 0.73;
      clock.print(utc);
    },
    boosted: () => boosted,
    boost: () => {
      boosted = !boosted;
    },
    show: (seconds, day, still) => {
      tell(seconds, still);
      clock.faceMaterial.emissiveIntensity = (1 - day) * 0.45;
      shade = 0.55 + day * 0.4;
      speed +=
        ((boosted ? 1 : 0) - speed) * (still ? 1 : 1 - Math.exp(-seconds * (boosted ? 5 : 2.3)));

      if (!still) fan.rotor.rotation.z -= seconds * (fanAt.turns + speed * 1.83) * Math.PI * 2;
      light(fan.lamp, boosted ? '#7affdf' : '#ffb142', 0.53 + speed * 0.252);
      const opening = flows[flow].turn;
      wheel.rotation.z +=
        ((still ? 0 : opening) - wheel.rotation.z) * (1 - Math.exp(-seconds * 12));
      red.emissiveIntensity = opening === 0 ? 0.086 : 0.52;

      if (still) {
        left -= seconds;

        if (left <= 0) flow = 'trickle';
      } else send(seconds);
    },
    vent: (harder) => {
      if (flow === 'blast' && harder === 'puff') return;

      [flow, left] = [harder, flows[harder].seconds];
      owed = 1;
    },
  };
};
