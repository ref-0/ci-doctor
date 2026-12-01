import {
  BoxGeometry,
  CircleGeometry,
  Color,
  Group,
  Mesh,
  MeshStandardMaterial,
  NormalBlending,
  Vector3,
} from 'three';

import { canvasOf, textureOf } from '../kit/drawings';
import {
  bake,
  ball,
  box,
  cylinder,
  groupOf,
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
 * hard blast as a merge goes down to main. Each says how long it sends, in seconds, how many puffs
 * a second, how fast they leave the nozzle, up and out toward the room, how long each lives, how
 * big each grows, and how thick it shows at most.
 */
const flows = {
  trickle: { seconds: 0, rate: 4.5, up: 0.52, out: 0.08, life: 2.4, grows: 0.5, thick: 0.34 },
  puff: { seconds: 0.8, rate: 9, up: 0.5, out: 0.12, life: 1.9, grows: 0.5, thick: 0.22 },
  blast: { seconds: 1.5, rate: 34, up: 2.1, out: 0.55, life: 1.7, grows: 1.05, thick: 0.38 },
} as const;

/** A way the vent lets steam go: a gentle trickle, a stronger puff, or a merge's hard blast. */
export type Flow = keyof typeof flows;

/** The clock, the fan and the steam vent on the back wall, and how they move a frame. */
export interface WallLife {
  readonly group: Group;
  /** The clock, the fan in its window and the steam pipe, each a thing the visitor can point at. */
  readonly clock: Group;
  readonly fan: Group;
  readonly pipe: Group;
  /**
   * Moves them on `seconds`, none where motion is reduced: the clock to the visitor's own time,
   * sweeping its second hand, or ticking it where motion is reduced; the fan's blades round; and
   * the vent's steam, trickling. `day`, 1 by day to 0 at night, lights the clock's face from
   * within at night and dims the steam with the room.
   */
  readonly show: (seconds: number, day: number, still: boolean) => void;
  /** Lets the vent go harder a moment: a puff, or a merge's blast, on top of its trickle. */
  readonly vent: (flow: Exclude<Flow, 'trickle'>) => void;
}

/** The clock's face: cream, with a bar at each hour and a tick at each minute round its edge. */
const faceOf = (anisotropy: number) => {
  const { canvas, context } = canvasOf(256, 256);
  const middle = 128;
  context.fillStyle = '#f3f0e8';
  context.beginPath();
  context.arc(middle, middle, 126, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = '#1b1d20';
  context.lineCap = 'butt';

  for (let minute = 0; minute < 60; minute++) {
    const hour = minute % 5 === 0;
    const turn = (minute / 60) * Math.PI * 2;
    const [outer, inner] = [114, hour ? 88 : 104];
    context.lineWidth = hour ? 9 : 3;
    context.beginPath();
    context.moveTo(middle + Math.sin(turn) * inner, middle - Math.cos(turn) * inner);
    context.lineTo(middle + Math.sin(turn) * outer, middle - Math.cos(turn) * outer);
    context.stroke();
  }

  return textureOf(canvas, anisotropy);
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
    map: face,
    emissive: '#fff1d6',
    emissiveMap: face,
    emissiveIntensity: 0,
    roughness: 0.55,
  });
  const ink = new MeshStandardMaterial({ color: '#1b1d20', roughness: 0.5 });
  const red = new MeshStandardMaterial({ color: '#d23a2a', roughness: 0.45 });
  const hour = handOf(0.022, 0.13, 0.025, ink);
  const minute = handOf(0.016, 0.2, 0.03, ink);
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
      dial,
      hour,
      minute,
      second,
      part(ball(0.014), red, [0, 0, 0.1]),
    ],
    [clockAt.x, clockAt.y, wall.z],
  );

  bake(group, [hour, minute, second]);

  return { group, faceMaterial, hour, minute, second };
};

/**
 * Builds the extractor fan in its window pane: a square frame, a round housing, five pitched
 * aluminium blades on a hub, and a wire grille over them. The blades cast their shadows into the
 * window's patch of sun on the floor.
 */
const fanOf = (materials: Materials, wall: Wall) => {
  const blades = Array.from({ length: 5 }, (_, index) =>
    groupOf(
      [part(rounded(0.075, 0.13, 0.005, 0.02), materials.aluminium, [0, 0.095, 0], [0, 0.45, 0])],
      [0, 0, 0],
      [0, 0, (index / 5) * Math.PI * 2],
    ),
  );
  const rotor = groupOf(
    [
      part(cylinder(0.035, 0.035, 0.03, 20), materials.graphite, [0, 0, 0], [Math.PI / 2, 0, 0]),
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
  const group = groupOf(
    [
      ...frame,
      part(ring(fanAt.radius + 0.012, 0.012), materials.graphite, [0, 0, 0.035]),
      rotor,
      ...grille,
    ],
    [fanAt.x, fanAt.y, wall.z],
  );

  bake(rotor);
  bake(group, [rotor]);

  return { group, rotor };
};

/**
 * Builds the steam vent: a copper pipe out of the wall on a steel flange, turning up at an elbow,
 * with a red valve wheel and a steel nozzle at its top.
 */
const steamPipeOf = (materials: Materials, { wall, steamVent }: WallPlaces) => {
  const red = new MeshStandardMaterial({ color: '#c0392b', roughness: 0.45, metalness: 0.2 });
  const rise = steamVent.nozzle - 0.05 - steamVent.y;

  return groupOf(
    [
      part(
        cylinder(0.06, 0.06, 0.02, 20),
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
      part(ring(0.045, 0.008), red, [0, steamVent.y + 0.11, steamVent.out + 0.066]),
      part(cylinder(0.04, 0.034, 0.05, 16), materials.steel, [
        0,
        steamVent.nozzle - 0.025,
        steamVent.out,
      ]),
    ],
    [steamVent.x, 0, wall.z],
  );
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
  const pipe = bake(steamPipeOf(materials, places));
  const group = new Group();
  group.add(clock.group, fan.group, pipe, steam.anchor);

  let [flow, left, owed, shade]: [Flow, number, number, number] = ['trickle', 0, 0, 1];

  const tell = (still: boolean) => {
    const now = new Date();
    const seconds = now.getSeconds() + (still ? 0 : now.getMilliseconds() / 1000);
    const minutes = now.getMinutes() + seconds / 60;
    const hours = (now.getHours() % 12) + minutes / 60;
    clock.hour.rotation.z = -(hours / 12) * Math.PI * 2;
    clock.minute.rotation.z = -(minutes / 60) * Math.PI * 2;
    clock.second.rotation.z = -(seconds / 60) * Math.PI * 2;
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
    show: (seconds, day, still) => {
      tell(still);
      clock.faceMaterial.emissiveIntensity = (1 - day) * 0.45;
      shade = 0.55 + day * 0.4;
      fan.rotor.rotation.z -= seconds * fanAt.turns * Math.PI * 2;
      send(seconds);
    },
    vent: (harder) => {
      if (flow === 'blast' && harder === 'puff') return;

      [flow, left] = [harder, flows[harder].seconds];
    },
  };
};
