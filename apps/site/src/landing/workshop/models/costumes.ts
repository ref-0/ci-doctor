import {
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  type Group,
  Material,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  Sphere,
  Vector3,
} from 'three';

import { bake, ball, cylinder, groupOf, type Materials, part, ring, rounded } from '../kit/parts';
import type { Motion } from './motion';
import type { RobotModel, Trade } from './robot-model';
import { coatOf } from './workwear';

/** A robot as its costume is picked: who it is, and its trade. */
export interface Wearer {
  readonly id: number;
  readonly trade: Trade;
}

/**
 * The costumes the robots wear for fun, one each, over their trade's kit: none hides a face's
 * eyes, a harness's sticker or a lamp, and each rides the part it sits on, so it moves with the
 * robot. Taking `dress` out takes them all off.
 */
type Costume = 'dinosaur' | 'tutu' | 'propeller' | 'viking' | 'pirate' | 'duck';

/** The costumes' own colours, shared by every robot in one scene: felt, bone, vinyl and tulle. */
interface Wardrobe {
  readonly felt: MeshStandardMaterial;
  readonly bone: MeshStandardMaterial;
  readonly brass: MeshStandardMaterial;
  readonly spikes: MeshStandardMaterial;
  readonly tulle: MeshStandardMaterial;
  readonly duck: MeshStandardMaterial;
  readonly beak: MeshStandardMaterial;
  readonly red: MeshStandardMaterial;
  readonly yellow: MeshStandardMaterial;
}

/** Each scene's wardrobe, by the materials it's built with, so its robots share one and a disposed scene's goes with it. */
const wardrobes = new WeakMap<Materials, Wardrobe>();

/** The scene's wardrobe, made the first time a robot dresses. */
const wardrobeOf = (materials: Materials): Wardrobe => {
  const known = wardrobes.get(materials);
  if (known !== undefined) return known;

  const { linen, enamel, brushed } = materials.surfaces;
  const dye = (color: string, roughness: number, grain = enamel) =>
    new MeshStandardMaterial({ ...grain, color, roughness });

  const tulle = dye('#ffa4dc', 0.92, linen);
  tulle.side = DoubleSide;
  const made: Wardrobe = {
    felt: dye('#373044', 1, linen),
    bone: dye('#f3ecdc', 0.55),
    brass: new MeshStandardMaterial({
      ...brushed,
      color: '#e7b954',
      metalness: 0.77,
      roughness: 0.38,
    }),
    spikes: dye('#2f8a46', 0.6),
    tulle,
    duck: dye('#ffd02e', 0.32),
    beak: dye('#ff8a1f', 0.4),
    red: dye('#e8473c', 0.4),
    yellow: dye('#ffd02e', 0.4),
  };
  wardrobes.set(materials, made);

  return made;
};

/** The green a dinosaur onesie dyes a robot's shell. */
const dinosaurGreen = '#7cc45a';

/** A spike or a horn's tip: a cone of the given radius and height, pointing up its local y. */
const cone = (radius: number, height: number) => new ConeGeometry(radius, height, 12);

/** Loose parts follow the workshop clock, including pauses and slow motion. */
const moving = new WeakMap<RobotModel, (clock: number, seconds: number, active: boolean) => void>();

export const moveCostume = (model: RobotModel, motion: Motion, clock: number, seconds: number) => {
  const active = motion === 'walk' || motion === 'run' || motion === 'wave';
  moving.get(model)?.(clock, seconds, active);
};

/** What each joint wears, so it can be taken off again. */
const worn = new WeakMap<Object3D, Array<Object3D>>();

/** Hangs a piece of a costume on the joint it rides, and notes it as worn there. */
const hang = (joint: Object3D, piece: Object3D) => {
  joint.add(piece);
  worn.set(joint, [...(worn.get(joint) ?? []), piece]);
};

/** Bakes a costume's still parts into a few meshes and hangs them on the joint they ride. */
const wearOn = (joint: Object3D, parts: ReadonlyArray<Object3D>) => {
  const piece = bake(groupOf(parts));
  hang(joint, piece);

  return piece;
};

/** Takes off everything a joint wears: it's hidden, and stays hidden. */
const takeOff = (joint: Object3D) => {
  worn.get(joint)?.forEach((piece) => {
    piece.visible = false;
  });
  worn.delete(joint);
};

/**
 * A dinosaur onesie: the shell dyed green, a row of plates down the back of the head, behind the
 * flipped-up mask and above the charging socket, and a tail with plates of its own, drooping from
 * the lower back below the gas bottle and curling up at its tip.
 */
const dinosaur = (model: RobotModel, wardrobe: Wardrobe) => {
  model.enamel.color.set(dinosaurGreen);

  const plates = [15, 40, 65].map((degrees, index) => {
    const angle = (degrees * Math.PI) / 180;
    const height = 0.075 - index * 0.008;
    const plate = part(
      cone(0.04, height),
      wardrobe.spikes,
      [
        0,
        0.24 + (0.15 + height / 2) * Math.cos(angle),
        -0.06 - (0.15 + height / 2) * Math.sin(angle),
      ],
      [-angle, 0, 0],
    );
    plate.scale.x = 0.4;

    return plate;
  });
  wearOn(model.head, plates);

  const plateOn = (radius: number, at: number, height: number) => {
    const plate = part(cone(0.03, height), wardrobe.spikes, [0, radius + height / 2 - 0.008, at]);
    plate.scale.x = 0.4;

    return plate;
  };

  const segment = (
    [top, bottom, length]: readonly [number, number, number],
    bend: number,
    next: ReadonlyArray<Object3D>,
  ) =>
    groupOf(
      [
        part(
          cylinder(top, bottom, length, 18),
          model.enamel,
          [0, 0, -length / 2],
          [-Math.PI / 2, 0, 0],
        ),
        plateOn((top + bottom) / 2, -length / 2, 0.05),
        groupOf(next, [0, 0, -length]),
      ],
      [0, 0, 0],
      [bend, 0, 0],
    );
  const tip = part(cone(0.032, 0.1), model.enamel, [0, 0, -0.05], [-Math.PI / 2, 0, 0]);
  const tail = segment([0.05, 0.064, 0.13], -0.6, [
    segment([0.032, 0.05, 0.12], 0.3, [groupOf([tip], [0, 0, 0], [0.3, 0, 0])]),
  ]);
  tail.position.set(-0.03, -0.1, -0.11);
  hang(model.bob, bake(tail));
  moving.set(model, (clock, seconds, active) => {
    const wag = Math.sin(clock * 3.7) * (active ? 0.43 : 0.14);
    tail.rotation.y += (wag - tail.rotation.y) * (1 - Math.exp(-14 * seconds));
    tail.rotation.x = -0.6 + Math.sin(clock * 3.7 + 0.7) * 0.06;
  });
};

/** Two layers of gathered tulle. The folds flare at the hem and meet at the waistband. */
const tulleOf = (width: number, drop: number, phase: number) => {
  const layer = new CylinderGeometry(0.15, width, drop, 96, 4, true);
  const vertices = layer.getAttribute('position');

  for (let i = 0; i < vertices.count; i++) {
    const t = 0.5 - vertices.getY(i) / drop;
    const angle = Math.atan2(vertices.getX(i), vertices.getZ(i));
    const fold = Math.cos(angle * 16 + phase);
    const r = 0.15 + (width - 0.15) * t * (1.4 - t * 0.4) + 0.012 * t * fold;
    const y = -0.135 - t * (drop - fold * 0.01) + 0.018 * t * (1 - t);
    vertices.setXYZ(i, r * Math.sin(angle), y, r * Math.cos(angle) * 0.94);
  }

  layer.computeVertexNormals();

  return layer;
};

const tutu = (model: RobotModel, wardrobe: Wardrobe) => {
  const bow = [-1, 1].map((side) => {
    const loop = part(
      ring(0.023, 0.007),
      wardrobe.red,
      [side * 0.025, 0.006, 0],
      [0, 0, side * 0.37],
    );
    loop.scale.y = 0.61;

    return loop;
  });
  const tulle = wearOn(model.bob, [
    part(tulleOf(0.27, 0.053, 0), wardrobe.tulle),
    part(tulleOf(0.298, 0.086, Math.PI), wardrobe.tulle),
    part(ring(0.153, 0.013), wardrobe.red, [0, -0.14, 0], [Math.PI / 2, 0, 0]),
    groupOf([...bow, part(ball(0.014), wardrobe.red)], [0.117, -0.137, 0.153], [0, 0.41, -0.12]),
  ]);
  moving.set(model, (clock) => {
    tulle.rotation.z = -model.bob.rotation.z * 0.38;
    tulle.rotation.y = Math.sin(clock * 3.5) * 0.04;
    tulle.position.y = -Math.max(0, model.bob.position.y) * 0.11;
  });
};

/**
 * A propeller on top of a hard hat: a stalk on the hat's ridge, and a red rotor with a yellow hub
 * that spins on its own as it's drawn, clear of the hat's lamp and its sticker.
 */
const propeller = (model: RobotModel, materials: Materials, wardrobe: Wardrobe) => {
  wearOn(model.head, [
    part(cylinder(0.022, 0.034, 0.036, 16), materials.graphite, [0, 0.525, 0]),
    part(ring(0.023, 0.005), materials.copper, [0, 0.54, 0], [Math.PI / 2, 0, 0]),
    part(cylinder(0.008, 0.008, 0.06, 8), materials.steel, [0, 0.565, 0]),
  ]);

  const hub = part(cylinder(0.021, 0.021, 0.023, 16), wardrobe.yellow);
  const blades = [0, Math.PI].map((angle) =>
    groupOf(
      [
        part(rounded(0.123, 0.011, 0.051, 0.005), wardrobe.red, [0.073, 0, 0]),
        part(rounded(0.023, 0.011, 0.051, 0.005), wardrobe.yellow, [0.141, 0, 0]),
      ],
      [0, 0, 0],
      [0, angle, 0],
    ),
  );
  blades.forEach((blade) => {
    blade.rotateX(0.24);
  });
  const rotor = groupOf(
    [hub, ...blades, part(ball(0.014), wardrobe.brass, [0, 0.012, 0])],
    [0, 0.598, 0],
  );
  rotor.rotation.y = -0.34;
  hang(model.head, bake(rotor));
  let speed = 5;
  moving.set(model, (_clock, seconds, active) => {
    speed += ((active ? 15 : 5) - speed) * (1 - Math.exp(-4 * seconds));
    rotor.rotation.y += seconds * speed;
  });
};

/** Bend a continuous taper around an arc, keeping each cross section normal to the curve. */
const horn = new CylinderGeometry(0.001, 0.047, 0.235, 16, 12);

const start = 1.22;

const turn = 1.72;

const arc = 0.235 / turn;

const points = horn.getAttribute('position');

for (let i = 0; i < points.count; i++) {
  const at = start - turn * (points.getY(i) / 0.235 + 0.5);
  const r = arc + points.getX(i);
  points.setXY(
    i,
    r * Math.cos(at) - arc * Math.cos(start),
    arc * Math.sin(start) - r * Math.sin(at),
  );
}

horn.computeVertexNormals();

const hornOf = (wardrobe: Wardrobe, side: number) => {
  const cap = groupOf(
    [
      part(ring(0.046, 0.008), wardrobe.brass, [0, 0, 0], [Math.PI / 2, 0, 0]),
      part(cylinder(0.046, 0.054, 0.044, 20), wardrobe.felt, [0, 0.005, 0]),
      part(ring(0.044, 0.006), wardrobe.brass, [0, 0.024, 0], [Math.PI / 2, 0, 0]),
    ],
    [0, 0, 0],
    [0, 0, -start],
  );
  const hornMount = groupOf([part(horn, wardrobe.bone), cap], [side * 0.212, 0.317, -0.03]);
  hornMount.scale.x = side;

  return hornMount;
};

/** Viking horns, one each side of the head, curving up past the ears and clear of the beacon, the antenna and the sticker. */
const viking = (model: RobotModel, wardrobe: Wardrobe) => {
  wearOn(model.head, [hornOf(wardrobe, -1), hornOf(wardrobe, 1)]);
};

/**
 * A pirate captain's tricorn, worn jauntily back and to the right of the head so the sticker on
 * its front corner still shows: a felt crown on a three-cornered brim turned up at each side, a
 * skull and crossbones on its front, and the antenna poking up through it.
 */
const pirate = (model: RobotModel, wardrobe: Wardrobe) => {
  const brim = new CylinderGeometry(0.256, 0.193, 0.104, 3, 1, true, Math.PI);
  const braid = new CylinderGeometry(0.26, 0.252, 0.012, 3, 1, true, Math.PI);
  const badge = groupOf(
    [
      part(ball(0.027), wardrobe.bone, [0, 0.017, 0]),
      part(rounded(0.031, 0.018, 0.011, 0.005), wardrobe.bone, [0, -0.001, 0.014]),
      ...[-1, 1].flatMap((side) => [
        part(ball(0.007), wardrobe.felt, [side * 0.011, 0.015, 0.024]),
        part(
          rounded(0.079, 0.009, 0.009, 0.004),
          wardrobe.bone,
          [0, -0.02, 0.006],
          [0, 0, side * 0.38],
        ),
      ]),
    ],
    [0, 0.055, 0.118],
    [0.29, 0, 0],
  );
  const hat = groupOf(
    [
      part(cylinder(0.193, 0.193, 0.016, 3), wardrobe.felt, [0, 0, 0], [0, Math.PI, 0]),
      part(cylinder(0.092, 0.101, 0.125, 24), wardrobe.felt, [0, 0.058, 0]),
      part(brim, wardrobe.felt, [0, 0.052, 0]),
      part(braid, wardrobe.brass, [0, 0.103, 0]),
      badge,
    ],
    [0.027, 0.396, -0.043],
    [-0.04, 0.18, -0.12],
  );
  hat.scale.setScalar(1.13);
  wearOn(model.head, [hat]);
};

/**
 * A rubber duck floaty, round the hips under the hands and clear of the stethoscope: a yellow ring,
 * and the duck's head on its front left, with an orange beak and two dark eyes, looking ahead.
 */
const duck = (model: RobotModel, materials: Materials, wardrobe: Wardrobe) => {
  const floaty = part(ring(0.3, 0.06), wardrobe.duck, [0, -0.22, 0], [Math.PI / 2, 0, 0]);
  floaty.scale.set(1, 0.92, 1);
  const head = groupOf(
    [
      part(cylinder(0.045, 0.055, 0.07, 16), wardrobe.duck, [0, -0.13, 0]),
      part(ball(0.075), wardrobe.duck, [0, -0.06, 0]),
      part(rounded(0.07, 0.024, 0.07, 0.012), wardrobe.beak, [0, -0.07, 0.075]),
      ...[-1, 1].map((side) => part(ball(0.012), materials.graphite, [side * 0.032, -0.04, 0.062])),
    ],
    [-0.17, 0, 0.23],
    [0, -0.2, 0],
  );
  const duckRing = wearOn(model.bob, [floaty, head]);
  moving.set(model, (clock) => {
    duckRing.rotation.y = Math.sin(clock * 2.8) * 0.086;
    duckRing.rotation.z = -model.bob.rotation.z * 0.54;
    duckRing.position.y = Math.sin(clock * 4.2) * 0.006;
  });
};

/** Which costume suits each robot: a dinosaur for the first welder and a tutu for the other, a propeller on the mechanic's hard hat, horns for the porter, the captain's hat for the foreman, and a duck floaty for ci-doctor. */
const costumeOf = (robot: Wearer): Costume => {
  switch (robot.trade) {
    case 'welder':
      return robot.id % 2 === 0 ? 'dinosaur' : 'tutu';
    case 'mechanic':
      return 'propeller';
    case 'porter':
      return 'viking';
    case 'foreman':
      return 'pirate';
    case 'doctor':
      return 'duck';
  }
};

/** Dresses a robot's model in the costume that suits it. Call it once, right after building the model. */
export const dress = (model: RobotModel, materials: Materials, robot: Wearer) => {
  const wardrobe = wardrobeOf(materials);

  switch (costumeOf(robot)) {
    case 'dinosaur':
      return dinosaur(model, wardrobe);
    case 'tutu':
      return tutu(model, wardrobe);
    case 'propeller':
      return propeller(model, materials, wardrobe);
    case 'viking':
      return viking(model, wardrobe);
    case 'pirate':
      return pirate(model, wardrobe);
    case 'duck':
      return duck(model, materials, wardrobe);
  }
};

/** How wide the long coat stands open down its front, and its collar at the throat, in radians. */
const coatOpen = { front: 0.5, collar: 1.8 } as const;

/** The dark glasses' sizes: how far each lens sits from the middle of the head's front, how high, how far in front of the head's middle, and a lens's width and height. */
const glasses = { aside: 0.09, high: 0.2, front: 0.219, wide: 0.15, tall: 0.092 } as const;

/**
 * A pair of dark glasses on a robot's bare head, where its eyes were: two oval lenses as black as
 * a mirror at night, each in a thin black frame, a thin bridge between them, and an arm from each
 * back along the side of the head to its ear.
 */
const glassesOf = () => {
  const dark = new MeshPhysicalMaterial({
    color: '#08131d',
    roughness: 0.15,
    metalness: 0.48,
    clearcoat: 0.85,
    clearcoatRoughness: 0.13,
  });
  const frame = new MeshStandardMaterial({ color: '#0b0b0d', roughness: 0.5, metalness: 0.2 });
  const sides = [-1, 1].flatMap((side) => {
    const lens = part(
      ball(0.5),
      dark,
      [side * glasses.aside, glasses.high, glasses.front],
      [Math.PI / 2, 0, 0],
    );
    lens.scale.set(glasses.wide, 0.033, glasses.tall);
    const rim = part(
      cylinder(0.5, 0.5, 0.008, 28),
      frame,
      [side * glasses.aside, glasses.high, glasses.front - 0.003],
      [Math.PI / 2, 0, 0],
    );
    rim.scale.set(glasses.wide + 0.012, 1, glasses.tall + 0.012);
    const outer = glasses.aside + glasses.wide / 2;

    return [
      lens,
      rim,
      part(rounded(0.262 - outer, 0.012, 0.01, 0.004), dark, [
        (side * (0.262 + outer)) / 2 - side * 0.004,
        glasses.high + 0.012,
        glasses.front - 0.004,
      ]),
      part(rounded(0.012, 0.012, 0.23, 0.004), dark, [
        side * 0.258,
        glasses.high + 0.012,
        glasses.front - 0.115,
      ]),
    ];
  });

  return bake(
    groupOf([
      ...sides,
      part(rounded(glasses.aside * 2 - glasses.wide + 0.012, 0.012, 0.01, 0.004), dark, [
        0,
        glasses.high + 0.012,
        glasses.front,
      ]),
    ]),
  );
};

/**
 * Dresses a robot as it comes back from the stop below the workshop: whatever it wore on its
 * head is off, and costumes come off its hips so they don't pierce the moving hem. Its visor comes off too,
 * leaving its head bare, with dark glasses where its eyes were, plain to see; and it wears a long black coat, down to the floor and flared, open
 * down the front over its chest, its collar turned up under its chin. The coat rides the robot's
 * body, over its legs. The scene hides the lamp on its head. Call it once for a robot.
 */
export const wearCoat = (model: RobotModel, materials: Materials) => {
  const cloth = new MeshStandardMaterial({
    ...materials.surfaces.leather,
    color: '#262631',
    roughness: 0.42,
    metalness: 0.15,
    side: DoubleSide,
  });
  const round = Math.PI * 2;
  takeOff(model.head);
  takeOff(model.bob);
  moving.delete(model);
  [model.gear, model.plate, model.mask, model.beacon].forEach((piece) => {
    if (piece !== null) piece.visible = false;
  });
  model.head.add(glassesOf());
  fingersOf(model);
  const skirt = new CylinderGeometry(
    0.2,
    model.tracks === null ? 0.33 : 0.38,
    0.47,
    48,
    7,
    true,
    coatOpen.front / 2,
    round - coatOpen.front,
  );
  skirtsOn.set(model, skirtOf(skirt));
  model.bob.add(part(skirt, coatOf(materials), [0, -0.095, 0]));
  model.bob.add(
    bake(
      groupOf([
        part(
          new CylinderGeometry(
            0.25,
            0.2,
            0.07,
            24,
            1,
            true,
            coatOpen.collar / 2,
            round - coatOpen.collar,
          ),
          cloth,
          [0, 0.165, 0],
        ),
      ]),
    ),
  );
};

/**
 * A coated robot's coat below the collar, its hem free to move: its geometry, where each of its
 * points rests, how freely each moves, its angle round the coat, and how far it was last
 * blown out of rest, 0 at rest.
 */
interface Skirt {
  readonly skirt: CylinderGeometry;
  readonly rest: Float32Array;
  readonly freedom: Float32Array;
  readonly angles: Float64Array;
  blown: number;
}

/** Each coated robot's coat below the collar. */
const skirtsOn = new WeakMap<RobotModel, Skirt>();

/**
 * How the coat's hem moves aloft: how much wider it flares, lifting, and how much narrower it
 * draws as it streams, each a share of its width; how much longer it streams and how much it
 * lifts, in units; and how far it ripples, flaring slowly and streaming fast, a share of its width.
 */
const hemming = {
  flares: 0.42,
  draws: 0.12,
  longer: 0.1,
  lifts: 0.06,
  ripples: 0.04,
  flaps: 0.08,
} as const;

/** How wide the hem blows at most, a share of its width at rest: flared all the way, rippling and flapping out as far as they go. */
const widest = 1 + hemming.flares + hemming.ripples + hemming.flaps;

/** Cut soft folds into the hem. Keep the collar pinned as the fabric flares and streams. */
const skirtOf = (skirt: CylinderGeometry): Skirt => {
  const positions = skirt.getAttribute('position');
  const uv = skirt.getAttribute('uv');
  const freedom = new Float32Array(positions.count);
  const angles = new Float64Array(positions.count);
  let reach = 0;

  for (let point = 0; point < positions.count; point++) {
    const x = positions.getX(point);
    const y = positions.getY(point);
    const z = positions.getZ(point);
    const angle = Math.atan2(x, z);
    const drop = 1 - uv.getY(point);
    const fold = 1 + drop * (0.031 * Math.cos(angle * 9) + 0.016 * Math.cos(angle * 5));
    positions.setXYZ(point, fold * x, y, fold * z);
    angles[point] = angle;
    freedom[point] = drop * drop;
    reach = Math.max(
      reach,
      Math.hypot(Math.hypot(x, z) * fold * widest, Math.abs(y) + hemming.lifts + hemming.longer),
    );
  }

  skirt.computeVertexNormals();
  skirt.boundingSphere = new Sphere(new Vector3(), reach);

  return { skirt, rest: Float32Array.from(positions.array), freedom, angles, blown: 0 };
};

/**
 * Blows the coated robot's coat by its flight: its hem flared out and lifting, `flare`, as it
 * floats down, and drawn in, longer and flapping, `stream`, as it flies, each 0 to 1, rippling
 * with the clock. The motion builds toward the hem and stops once both are 0.
 */
export const blowCoat = (model: RobotModel, flare: number, stream: number, clock: number) => {
  const coat = skirtsOn.get(model);
  if (coat === undefined) return;

  const blown = Math.abs(flare) + stream;
  if (blown === 0 && coat.blown === 0) return;

  coat.blown = blown;
  const { skirt, rest, freedom, angles } = coat;
  const points = skirt.getAttribute('position');

  for (let point = 0; point < points.count; point++) {
    const x = rest[point * 3] ?? 0;
    const y = rest[point * 3 + 1] ?? 0;
    const z = rest[point * 3 + 2] ?? 0;

    const free = freedom[point] ?? 0;
    const angle = angles[point] ?? 0;
    const ripple =
      Math.sin(angle * 3 + clock * 4 - free) * hemming.ripples * flare +
      Math.sin(angle * 4 + clock * 26 - free * 2.2) * hemming.flaps * stream;
    const wide = 1 + free * (hemming.flares * flare - hemming.draws * stream + ripple);
    const lift = free * (hemming.lifts * flare - hemming.longer * stream);
    points.setXYZ(point, x * wide, y + lift, z * wide);
  }

  points.needsUpdate = true;
  skirt.computeVertexNormals();
};

/**
 * The coated robot's fingers, on its right hand, for holding time back: four in a row and a
 * thumb, each how far it turns out from the middle with the hand open, and how long it is, in
 * units; and how far its base sits toward the palm, under the mitten's top.
 */
const fingering = {
  fans: [-0.4, -0.13, 0.13, 0.4],
  apart: 0.024,
  long: 0.062,
  thumb: { fans: -1.2, long: 0.04, closed: -0.4 },
  palm: -0.012,
} as const;

/** Each coated robot's fingers, each on a pivot at its hand's middle, the thumb last. */
const fingersOn = new WeakMap<RobotModel, ReadonlyArray<Group>>();

/**
 * Gives the coated robot fingers on its right hand, closed into the mitten until it holds time
 * back: each a short rounded rod out of the mitten's top, along the arm's front, so with the arm
 * held straight out they point up and the palm faces ahead, in the hand's own enamel.
 */
const fingersOf = (model: RobotModel) => {
  const mitten = model.grips[1].palm.children.find((child): child is Mesh => child instanceof Mesh);
  const enamel = mitten?.material;
  if (!(enamel instanceof Material)) return;

  const fingerOf = (x: number, long: number) => {
    const rod = part(
      new CapsuleGeometry(0.017, long, 4, 10),
      enamel,
      [0, 0, 0.05 + long / 2],
      [Math.PI / 2, 0, 0],
    );
    const pivot = groupOf([rod], [x, fingering.palm, 0]);
    pivot.visible = false;
    model.grips[1].socket.add(pivot);

    return pivot;
  };

  const middle = (fingering.fans.length - 1) / 2;
  fingersOn.set(model, [
    ...fingering.fans.map((_, index) =>
      fingerOf((index - middle) * fingering.apart, fingering.long),
    ),
    fingerOf(-0.03, fingering.thumb.long),
  ]);
};

/**
 * Opens the coated robot's hand `share` of the way, from 0, a mitten, to 1, its fingers out of it
 * and spread wide and its thumb out to the side; a robot without them is left as it is.
 */
export const spreadFingers = (model: RobotModel, share: number) => {
  const fingers = fingersOn.get(model);
  if (fingers === undefined) return;

  const { knuckles, thumb } = model.grips[1];
  knuckles.visible = thumb.visible = share < 0.25;

  fingers.forEach((pivot, index) => {
    const fan = fingering.fans[index];
    pivot.visible = share > 0;
    pivot.scale.setScalar(0.5 + 0.5 * share);
    pivot.rotation.y =
      fan === undefined
        ? fingering.thumb.closed + (fingering.thumb.fans - fingering.thumb.closed) * share
        : fan * share;
  });
};
