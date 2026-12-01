import {
  CapsuleGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  type Group,
  Material,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  Sphere,
  Vector3,
} from 'three';

import {
  bake,
  ball,
  cylinder,
  everyFrame,
  groupOf,
  type Materials,
  part,
  ring,
  rounded,
} from '../kit/parts';
import type { RobotModel } from './robot-model';
import type { Trade } from './robot-model';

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

/** A soft, matte or glossy costume material in the given colour. */
const clothOf = (color: string, roughness: number) =>
  new MeshStandardMaterial({ color, roughness, metalness: 0 });

/** Each scene's wardrobe, by the materials it's built with, so its robots share one and a disposed scene's goes with it. */
const wardrobes = new WeakMap<Materials, Wardrobe>();

/** The scene's wardrobe, made the first time a robot dresses. */
const wardrobeOf = (materials: Materials): Wardrobe => {
  const known = wardrobes.get(materials);
  if (known !== undefined) return known;

  const made: Wardrobe = {
    felt: clothOf('#1f1c22', 0.9),
    bone: clothOf('#f3ecdc', 0.55),
    brass: new MeshStandardMaterial({ color: '#c39a3c', metalness: 0.7, roughness: 0.35 }),
    spikes: clothOf('#2f8a46', 0.6),
    tulle: clothOf('#ff8cc6', 0.85),
    duck: clothOf('#ffd02e', 0.32),
    beak: clothOf('#ff8a1f', 0.4),
    red: clothOf('#e8473c', 0.4),
    yellow: clothOf('#ffd02e', 0.4),
  };
  wardrobes.set(materials, made);

  return made;
};

/** The green a dinosaur onesie dyes a robot's shell. */
const dinosaurGreen = '#7cc45a';

/** A spike or a horn's tip: a cone of the given radius and height, pointing up its local y. */
const cone = (radius: number, height: number) => new ConeGeometry(radius, height, 12);

/** What each joint wears, so it can be taken off again. */
const worn = new WeakMap<Object3D, Array<Object3D>>();

/** Hangs a piece of a costume on the joint it rides, and notes it as worn there. */
const hang = (joint: Object3D, piece: Object3D) => {
  joint.add(piece);
  worn.set(joint, [...(worn.get(joint) ?? []), piece]);
};

/** Bakes a costume's still parts into a few meshes and hangs them on the joint they ride. */
const wearOn = (joint: Object3D, parts: ReadonlyArray<Object3D>) => {
  hang(joint, bake(groupOf(parts)));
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
  wearOn(model.bob, [tail]);
};

/** A tutu: two layers of pink tulle round the hips, under the apron's hem, and a ribbon at the waist; the legs come out through it. */
const tutu = (model: RobotModel, wardrobe: Wardrobe) => {
  wearOn(model.bob, [
    part(cylinder(0.15, 0.27, 0.045, 14), wardrobe.tulle, [0, -0.165, 0]),
    part(cylinder(0.16, 0.31, 0.035, 14), wardrobe.tulle, [0, -0.195, 0], [0, Math.PI / 14, 0]),
    part(ring(0.152, 0.013), wardrobe.red, [0, -0.142, 0], [Math.PI / 2, 0, 0]),
  ]);
};

/**
 * A propeller on top of a hard hat: a stalk on the hat's ridge, and a red rotor with a yellow hub
 * that spins on its own as it's drawn, clear of the hat's lamp and its sticker.
 */
const propeller = (model: RobotModel, materials: Materials, wardrobe: Wardrobe) => {
  wearOn(model.head, [
    part(cylinder(0.022, 0.026, 0.014, 16), materials.graphite, [0, 0.532, 0]),
    part(cylinder(0.008, 0.008, 0.06, 8), materials.steel, [0, 0.565, 0]),
  ]);

  const blades = part(rounded(0.28, 0.008, 0.04, 0.004), wardrobe.red, [0, 0, 0], [0.18, 0, 0]);
  const rotor = groupOf([blades, part(ball(0.018), wardrobe.yellow)], [0, 0.598, 0]);
  everyFrame(blades, (time) => {
    rotor.rotation.y = time * 8;
  });
  hang(model.head, rotor);
};

/** One Viking horn on the side of the head, above the ear: a brass band, then ivory curving out and up to its tip. */
const hornOf = (wardrobe: Wardrobe, side: number) =>
  groupOf(
    [
      part(ring(0.044, 0.012), wardrobe.brass, [0, 0.008, 0], [Math.PI / 2, 0, 0]),
      part(cylinder(0.034, 0.044, 0.09, 16), wardrobe.bone, [0, 0.045, 0]),
      groupOf(
        [part(cone(0.034, 0.12), wardrobe.bone, [0, 0.06, 0])],
        [0, 0.09, 0],
        [0, 0, side * 0.75],
      ),
    ],
    [side * 0.215, 0.33, -0.03],
    [0, 0, -side * 1.05],
  );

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
  const sides = [Math.PI / 3, Math.PI, (Math.PI * 5) / 3].map((turn) =>
    groupOf(
      [part(rounded(0.34, 0.085, 0.02, 0.008), wardrobe.felt, [0, 0.04, 0.1], [0.42, 0, 0])],
      [0, 0, 0],
      [0, turn, 0],
    ),
  );
  const bones = [-0.6, 0.6].map((turn) =>
    part(rounded(0.06, 0.012, 0.008, 0.004), wardrobe.bone, [0, 0.068, 0.1], [0, 0, turn]),
  );
  const hat = groupOf(
    [
      part(cylinder(0.2, 0.2, 0.016, 3), wardrobe.felt),
      part(cylinder(0.09, 0.11, 0.1, 24), wardrobe.felt, [0, 0.055, 0]),
      ...sides,
      part(ball(0.02), wardrobe.bone, [0, 0.09, 0.094]),
      ...bones,
    ],
    [0.04, 0.395, -0.045],
    [-0.04, 0.22, -0.1],
  );
  hat.scale.setScalar(1.2);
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
  wearOn(model.bob, [floaty, head]);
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
  const dark = new MeshStandardMaterial({ color: '#050506', roughness: 0.06, metalness: 0.9 });
  const frame = new MeshStandardMaterial({ color: '#0b0b0d', roughness: 0.5, metalness: 0.2 });
  const sides = [-1, 1].flatMap((side) => {
    const lens = part(
      cylinder(0.5, 0.5, 0.012, 28),
      dark,
      [side * glasses.aside, glasses.high, glasses.front],
      [Math.PI / 2, 0, 0],
    );
    lens.scale.set(glasses.wide, 1, glasses.tall);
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
 * head is off, for fun or for its trade, its hat, its mask and its beacon; its visor is off too,
 * leaving its head bare, with dark glasses where its eyes were, plain to see; and it wears a long black coat, down to the floor and flared, open
 * down the front over its chest, its collar turned up under its chin. The coat rides the robot's
 * body, over its legs. The scene hides the lamp on its head. Call it once for a robot.
 */
export const wearCoat = (model: RobotModel) => {
  const cloth = new MeshStandardMaterial({
    color: '#0a0a0c',
    roughness: 0.42,
    metalness: 0.15,
    side: DoubleSide,
  });
  const round = Math.PI * 2;
  takeOff(model.head);
  [model.gear, model.plate, model.mask, model.beacon].forEach((piece) => {
    if (piece !== null) piece.visible = false;
  });
  model.head.add(glassesOf());
  fingersOf(model);
  const skirt = new CylinderGeometry(
    0.2,
    0.33,
    0.47,
    24,
    1,
    true,
    coatOpen.front / 2,
    round - coatOpen.front,
  );
  skirtsOn.set(model, skirtOf(skirt));
  model.bob.add(part(skirt, cloth, [0, -0.095, 0]));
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
 * points rests, how high its hem rests, each point's angle round the coat, and how far it was last
 * blown out of rest, 0 at rest.
 */
interface Skirt {
  readonly skirt: CylinderGeometry;
  readonly rest: Float32Array;
  readonly hem: number;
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

/**
 * The coat below the collar as it rests: where each point rests, how high the hem rests, at the
 * last point, and each point's angle round the coat; its bounding sphere, set once, holds the hem
 * blown as far as it goes every way, so the coat is never culled while it shows.
 */
const skirtOf = (skirt: CylinderGeometry): Skirt => {
  const rest = Float32Array.from(skirt.getAttribute('position').array);
  const count = rest.length / 3;
  const hem = rest[count * 3 - 2] ?? 0;
  const angles = new Float64Array(count);
  let reach = 0;

  for (let point = 0; point < count; point++) {
    const [x, y, z] = [rest[point * 3] ?? 0, rest[point * 3 + 1] ?? 0, rest[point * 3 + 2] ?? 0];
    angles[point] = Math.atan2(x, z);
    reach = Math.max(
      reach,
      y > hem + 1e-6
        ? Math.hypot(x, y, z)
        : Math.hypot(Math.hypot(x, z) * widest, Math.abs(y) + hemming.lifts + hemming.longer),
    );
  }

  skirt.boundingSphere = new Sphere(new Vector3(), reach);

  return { skirt, rest, hem, angles, blown: 0 };
};

/**
 * Blows the coated robot's coat by its flight: its hem flared out and lifting, `flare`, as it
 * floats down, and drawn in, longer and flapping, `stream`, as it flies, each 0 to 1, rippling
 * with the clock; at rest once both are 0. Only the hem moves: the coat stays on its shoulders.
 */
export const blowCoat = (model: RobotModel, flare: number, stream: number, clock: number) => {
  const coat = skirtsOn.get(model);
  if (coat === undefined) return;

  const blown = Math.abs(flare) + stream;
  if (blown === 0 && coat.blown === 0) return;

  coat.blown = blown;
  const { skirt, rest, hem, angles } = coat;
  const points = skirt.getAttribute('position');

  for (let point = 0; point < points.count; point++) {
    const x = rest[point * 3] ?? 0;
    const y = rest[point * 3 + 1] ?? 0;
    const z = rest[point * 3 + 2] ?? 0;

    if (y > hem + 1e-6) {
      points.setXYZ(point, x, y, z);
      continue;
    }

    const angle = angles[point] ?? 0;
    const ripple =
      Math.sin(angle * 3 + clock * 4) * hemming.ripples * flare +
      Math.sin(angle * 4 + clock * 26) * hemming.flaps * stream;
    const wide = 1 + hemming.flares * flare - hemming.draws * stream + ripple;
    points.setXYZ(point, x * wide, y + hemming.lifts * flare - hemming.longer * stream, z * wide);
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
  const mitten = model.hand.children.find((child): child is Mesh => child instanceof Mesh);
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
    model.hand.add(pivot);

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
