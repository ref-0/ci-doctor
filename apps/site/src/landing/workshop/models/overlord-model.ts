import {
  AdditiveBlending,
  Box3,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Euler,
  FrontSide,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  OctahedronGeometry,
  Quaternion,
  Ray,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { canvasOf, codeSheet, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import { onePass } from '../kit/parts';

/**
 * What the overlord does: its own idle routine, talking with its hands, raising its zapping hand,
 * zapping, laughing, raging, both fists shaking, red with fury, or roaring: raging, swollen to a
 * towering size.
 */
export type OverlordAct = 'idle' | 'speak' | 'raise' | 'zap' | 'laugh' | 'rage' | 'roar';

/**
 * What a robot that leapt into the overlord does to it, each from 0 to 1: how hard the overlord
 * struggles, lumps moving under its light; how far its light has turned to code; how fast that
 * code is being rewritten; and how far it has blown apart.
 */
export interface Possession {
  readonly struggle: number;
  readonly code: number;
  readonly change: number;
  readonly burst: number;
}

/**
 * ci-doctor's hologram overlord, as the scene directs it: where it looks, what it does, what it
 * says and how far its words have typed, where it throws its bolt, where its zapping hand is,
 * whether it dances, and what a robot inside it does to it.
 */
export interface Overlord {
  /** Turns its head, and its body a little, toward a point in the world; null turns it back to the viewer. */
  readonly look: (at: Vector3 | null) => void;
  /** Makes eye contact when no one on the floor has its attention. */
  readonly watch: (at: Vector3 | null) => void;
  /** How large the projection stands above the lens, as a multiple of its usual size. */
  readonly scale: () => number;
  /** Starts an act. It holds an act the scene gave it until another act, or about 3 seconds, then goes back to 'idle'. */
  readonly act: (act: OverlordAct) => void;
  /** Types words out on the hologram, letter by letter, replacing what it said before. */
  readonly say: (words: string) => void;
  /** How many letters of its words have shown so far, so the scene can blip a sound for each. */
  readonly typed: () => number;
  /** Throws its bolt from its zapping hand to a point in the world, until called with null. */
  readonly zap: (at: Vector3 | null) => void;
  /** Where its zapping hand is in the world, written into `out` and returned. */
  readonly hand: (out: Vector3) => Vector3;
  /**
   * Dances to the music, given how many of its beats have played, in place of its own idle
   * routine, until called with null. An act the scene gives it still comes first.
   */
  readonly dance: (beats: number | null) => void;
  /**
   * Has a robot inside it: it towers, struggles, turns to code and blows apart as the scene says,
   * until called with null. Once it has blown apart it's gone for good.
   */
  readonly possess: (hold: Possession | null) => void;
  /** Where the middle of its chest is in the world at its towering size, written into `out` and returned. */
  readonly heart: (out: Vector3) => Vector3;
  /** Whether it's gone, blown apart. */
  readonly away: () => boolean;
}

/**
 * How the console lights the overlord each frame: how bright, 0 when the hologram is dark; how red
 * the hammer's glitch tints it, 0 to 1; and whether the hologram is lit at all, for the bolt, which
 * stands outside it.
 */
export interface OverlordLight {
  readonly strength: number;
  readonly red: number;
  readonly lit: boolean;
}

/**
 * The overlord as the console holds it: what the scene directs; the figure and its typed words, set
 * in the hologram; the bolt, set beside the hologram in the console's own space, as it reaches out
 * past it; how it moves each frame, given the clock, the step, in seconds, 0 while the scene stands
 * still, and the console's light; `badge`, which lights the hexagon on its chest in an ink, dimmed
 * on a blink; and `poke`, which prompts a reply between acts.
 */
export interface OverlordModel {
  readonly overlord: Overlord;
  readonly figure: Mesh;
  readonly words: Mesh;
  readonly bolt: Mesh;
  readonly animate: (time: number, seconds: number, light: OverlordLight) => void;
  readonly badge: (ink: string, dim: boolean) => void;
  readonly poke: () => void;
}

/** Three numbers: a place, a turn in radians, or a scale. */
type Triple = readonly [number, number, number];

/** A hand's shape: open and flat, pointing, a fist, or a spread claw that throws lightning. */
type Grip = 'open' | 'point' | 'fist' | 'claw';

/** An arm's turns, at the shoulder, elbow and wrist, for the arm on the overlord's left, and its hand's shape. */
interface ArmPose {
  readonly shoulder: Triple;
  readonly elbow: Triple;
  readonly hand: Triple;
  readonly grip: Grip;
}

/**
 * Where the overlord's parts aim for in a frame: its body's lean and how high it hovers, its head's
 * turn, how open its eyes are, 0 to 1, and its arms, the zapping one first.
 */
interface Pose {
  readonly body: Triple;
  readonly rise: number;
  readonly head: Triple;
  readonly eyes: number;
  readonly arms: readonly [ArmPose, ArmPose];
}

/**
 * How each shape bends a hand's three fingers, index first, at the knuckle and at the middle
 * joint, how far they spread, and how far the thumb folds in.
 */
const grips: Record<
  Grip,
  {
    readonly fingers: ReadonlyArray<readonly [number, number]>;
    readonly spread: number;
    readonly thumb: number;
  }
> = {
  open: {
    fingers: [
      [0.1, 0.05],
      [0.1, 0.05],
      [0.1, 0.05],
    ],
    spread: 0.12,
    thumb: 0,
  },
  point: {
    fingers: [
      [0, 0],
      [1.5, 1.6],
      [1.5, 1.6],
    ],
    spread: 0,
    thumb: 0.9,
  },
  fist: {
    fingers: [
      [1.5, 1.7],
      [1.5, 1.7],
      [1.5, 1.7],
    ],
    spread: 0,
    thumb: 1.1,
  },
  claw: {
    fingers: [
      [0.45, 0.7],
      [0.5, 0.75],
      [0.55, 0.8],
    ],
    spread: 0.32,
    thumb: 0.2,
  },
};

/** Material channels carried on each vertex of the single articulated projection. */
const tones = {
  shell: 0,
  core: 1,
  voice: 2,
  charge: 3,
  badge: 4,
  otherCharge: 5,
  visor: 6,
  joint: 7,
  gold: 8,
  eyes: 9,
  mantle: 10,
  edge: 11,
  jewel: 12,
} as const;

/**
 * The figure's measures, in the hologram's units: where its shoulders and head sit on its body,
 * how long its upper arm and forearm are, where its fingers start on its hand, and the height its
 * light fades out below, into the beam.
 */
const frame = {
  shoulder: [0.26, 0.285, 0],
  neck: 0.355,
  head: 1.5,
  upper: 0.16,
  fore: 0.16,
  knuckles: -0.07,
  fade: -0.07,
} as const;

/** How long the overlord holds an act the scene gave it, and how fast it types, in letters a second. */
const pacing = { act: 3, letters: 20 } as const;

/**
 * How the overlord towers when it roars: how many times its size it grows to, how many times
 * their size its words grow to and how far they rise, to stand across its chest; how fast it
 * swells and shrinks back; and how far it shudders at full size, in the hologram's units.
 */
const towering = {
  size: 3.1,
  words: 3.2,
  lifts: 0.2,
  swells: 5.5,
  shrinks: 2.6,
  shudder: 0.012,
} as const;

/**
 * A robot inside the overlord: where the middle of its chest is, in the figure's units, and how
 * far the lumps under its light wander from there and how far they push its light out.
 */
const possessed = { chest: [0, 0.16, 0.02], wanders: 0.13, pushes: 0.034 } as const;

/** What the overlord says on its own now and then, imperious and short. */
const idleLines = [
  'ALL BUILDS MUST PASS.',
  'WHO BROKE MAIN?',
  'KNEEL BEFORE THE PIPELINE.',
  'I SEE YOUR RETRIES.',
  'FLAKY TESTS WILL BE PUNISHED.',
  'NO GREEN, NO MERGE.',
  'CACHE. EVERYTHING.',
  'FORTY MINUTES? UNACCEPTABLE.',
  'SHIP IT. NOW.',
  'YOUR YAML DISPLEASES ME.',
];

/** The visitor gets a fresh response each time, from suspicion through indignation. */
const retorts = [
  ['point', 'YOU. SHOW ME THE TESTS.'],
  ['laugh', 'MWAHAHA!'],
  ['fist', 'HANDS OFF THE CROWN!'],
  ['speak', 'FINE. ONE MORE RETRY.'],
] as const;

/** A turn as a quaternion. */
const quaternionOf = ([x, y, z]: Triple) => new Quaternion().setFromEuler(new Euler(x, y, z));

/** A geometry moved, turned and scaled into place, flattened so every triangle has its own corners. */
const placed = (
  geometry: BufferGeometry,
  [x, y, z]: Triple,
  turn: Triple = [0, 0, 0],
  [sx, sy, sz]: Triple = [1, 1, 1],
) => {
  const flat = geometry.index === null ? geometry.clone() : geometry.toNonIndexed();
  flat.applyMatrix4(
    new Matrix4().compose(new Vector3(x, y, z), quaternionOf(turn), new Vector3(sx, sy, sz)),
  );
  geometry.dispose();

  return flat;
};

/** A flattened geometry turned inside out, so the faces inside an open shape face the viewer. */
const inside = (geometry: BufferGeometry) => {
  ['position', 'normal'].forEach((name) => {
    const values = geometry.getAttribute(name);

    for (let corner = 0; corner < values.count; corner += 3) {
      const [x, y, z] = [values.getX(corner + 1), values.getY(corner + 1), values.getZ(corner + 1)];
      values.setXYZ(
        corner + 1,
        values.getX(corner + 2),
        values.getY(corner + 2),
        values.getZ(corner + 2),
      );
      values.setXYZ(corner + 2, x, y, z);
    }
  });
  const normals = geometry.getAttribute('normal');

  for (let corner = 0; corner < normals.count; corner++)
    normals.setXYZ(corner, -normals.getX(corner), -normals.getY(corner), -normals.getZ(corner));

  return geometry;
};

/** The overlord's bones: each a joint that turns what hangs from it. */
interface Rig {
  readonly root: Object3D;
  readonly bones: Array<Object3D>;
  readonly body: Object3D;
  readonly head: Object3D;
  readonly eyes: Object3D;
  readonly brows: ReadonlyArray<Object3D>;
  readonly jaw: Object3D;
  readonly crown: Object3D;
  readonly arms: readonly [Arm, Arm];
}

/** An arm's joints, its fingers' two joints each, index first, its thumb, and its side: 1 on the overlord's left, the viewer's right, -1 on the other. */
interface Arm {
  readonly side: number;
  readonly shoulder: Object3D;
  readonly elbow: Object3D;
  readonly hand: Object3D;
  readonly fingers: ReadonlyArray<readonly [Object3D, Object3D]>;
  readonly thumb: Object3D;
}

/** Where a hand's three fingers sit along its knuckles, index finger first, at the front. */
const fingerSpots = [0.026, 0, -0.026] as const;

/** Builds the overlord's skeleton, standing at rest: its body at its waist, its head on its neck, its arms hanging at its shoulders. */
const rigOf = (): Rig => {
  const root = new Object3D();
  const bones: Array<Object3D> = [];
  const boneOf = (parent: Object3D, [x, y, z]: Triple) => {
    const bone = new Object3D();
    bone.position.set(x, y, z);
    parent.add(bone);
    bones.push(bone);

    return bone;
  };

  const body = boneOf(root, [0, 0, 0]);
  const head = boneOf(body, [0, frame.neck, 0]);
  head.scale.setScalar(frame.head);
  const eyes = boneOf(head, [0, 0.101, 0.144]);
  const brows = [-1, 1].map((side) => boneOf(head, [side * 0.052, 0.13, 0.144]));
  const crown = boneOf(head, [0, 0.235, 0]);
  const jaw = boneOf(head, [0, 0.023, 0.14]);
  const armOf = (side: number): Arm => {
    const shoulder = boneOf(body, [side * frame.shoulder[0], frame.shoulder[1], frame.shoulder[2]]);
    const elbow = boneOf(shoulder, [0, -frame.upper, 0]);
    const hand = boneOf(elbow, [0, -frame.fore, 0]);
    const fingers = fingerSpots.map((z) => {
      const knuckle = boneOf(hand, [0, frame.knuckles, z]);

      return [knuckle, boneOf(knuckle, [0, -0.04, 0])] as const;
    });
    const thumb = boneOf(hand, [-side * 0.004, -0.024, 0.04]);

    return { side, shoulder, elbow, hand, fingers, thumb };
  };

  return { root, bones, body, head, eyes, brows, jaw, crown, arms: [armOf(1), armOf(-1)] };
};

/** Ray tests run on the CPU. The vertex shader poses the figure, so test the
 * moving joints in their own space, well clear of the unposed pieces at the origin. */
const followPose = (figure: Mesh, rig: Rig) => {
  const regions: Array<{ joint: Object3D; bounds: Box3 }> = [];
  const body = (joint: Object3D, center: Triple, size: Triple) =>
    regions.push({
      joint,
      bounds: new Box3().setFromCenterAndSize(new Vector3(...center), new Vector3(...size)),
    });
  body(rig.head, [0, 0.1, 0.015], [0.293, 0.218, 0.244]);
  body(rig.crown, [0, 0.036, 0.02], [0.226, 0.109, 0.17]);
  body(rig.body, [0, 0.166, 0], [0.341, 0.343, 0.216]);

  for (const arm of rig.arms) {
    body(arm.shoulder, [0, 0, 0], [0.166, 0.16, 0.165]);
    body(arm.elbow, [0, -0.067, 0], [0.113, 0.195, 0.113]);
    body(arm.hand, [0, -0.056, 0], [0.074, 0.139, 0.082]);
  }

  const toWorld = new Matrix4();
  const inverse = new Matrix4();
  const probe = new Ray();
  const at = new Vector3();
  figure.raycast = ({ ray, near, far }, hits) => {
    let closest = Infinity;
    const point = new Vector3();

    for (const { joint, bounds } of regions) {
      toWorld.multiplyMatrices(figure.matrixWorld, joint.matrixWorld);
      probe.copy(ray).applyMatrix4(inverse.copy(toWorld).invert());

      if (probe.intersectBox(bounds, at) === null) continue;
      at.applyMatrix4(toWorld);
      const distance = at.distanceTo(ray.origin);
      if (distance >= closest || distance < near || distance > far) continue;
      closest = distance;
      point.copy(at);
    }

    if (closest !== Infinity) hits.push({ distance: closest, point, object: figure });
  };
};

/**
 * Builds the overlord's figure as one geometry, each corner tagged with the bone that carries it
 * and how it glows: an eight-sided barrel of a breastplate with a hexagon lit on it, ribbed rings
 * below fading into the beam, layered pauldrons with a swept blade rising from each, a high collar
 * flaring behind the head; a big domed helmet with a heavy jaw, a scowling brow over a visor, two
 * slanted eyes, a grille of a mouth, discs at its ears, and a five-pointed crown; and two arms
 * with flared gauntlets and three-fingered hands, the left palm a lens that charges.
 */
const figureOf = (rig: Rig) => {
  const pieces: Array<BufferGeometry> = [];
  const add = (
    bone: Object3D,
    tone: number,
    geometry: BufferGeometry,
    at: Triple,
    turn: Triple = [0, 0, 0],
    size: Triple = [1, 1, 1],
    flip = false,
  ) => {
    const flat = placed(geometry, at, turn, size);
    if (flip) inside(flat);
    const count = flat.getAttribute('position').count;
    const index = rig.bones.indexOf(bone);
    flat.setAttribute('bone', new BufferAttribute(new Float32Array(count).fill(index), 1));
    flat.setAttribute('tone', new BufferAttribute(new Float32Array(count).fill(tone), 1));
    flat.deleteAttribute('uv');
    pieces.push(flat);
  };

  const { body, head, eyes } = rig;
  const chest = [
    new Vector2(0.095, -0.058),
    new Vector2(0.14, 0.078),
    new Vector2(0.216, 0.195),
    new Vector2(0.238, 0.278),
    new Vector2(0.199, 0.314),
    new Vector2(0.081, 0.35),
  ];
  add(
    body,
    tones.shell,
    new LatheGeometry(chest, 8, Math.PI / 8),
    [0, 0, 0],
    [0, 0, 0],
    [1, 1, 0.62],
  );
  add(
    body,
    tones.joint,
    new TorusGeometry(0.089, 0.018, 6, 16),
    [0, 0.343, 0],
    [Math.PI / 2, 0, 0],
    [1, 0.75, 1],
  );
  // Six-sided signet set over the chest. The inset itself still carries the story's colour.
  const medal: Triple = [0, 0, Math.PI / 6];
  add(
    body,
    tones.mantle,
    new CylinderGeometry(0.078, 0.073, 0.043, 6),
    [0, 0.199, 0.123],
    [Math.PI / 2, 0, 0],
  );
  add(body, tones.gold, new TorusGeometry(0.066, 0.0085, 6, 6), [0, 0.199, 0.147], medal);
  add(body, tones.badge, new TorusGeometry(0.042, 0.006, 5, 6), [0, 0.199, 0.15], medal);
  add(
    body,
    tones.badge,
    new OctahedronGeometry(0.025),
    [0, 0.199, 0.154],
    [0, 0, 0],
    [0.83, 1.16, 0.55],
  );
  add(body, tones.edge, new BoxGeometry(0.007, 0.079, 0.007), [0, 0.092, 0.093], [0.36, 0, 0]);

  for (const side of [-1, 1]) {
    add(
      body,
      tones.gold,
      new BoxGeometry(0.155, 0.014, 0.014),
      [side * 0.115, 0.261, 0.139],
      [0, side * 0.28, side * 0.423],
    );
    add(
      body,
      tones.edge,
      new BoxGeometry(0.089, 0.005, 0.006),
      [side * 0.115, 0.233, 0.137],
      [0, side * 0.25, side * 0.41],
    );
    const [x, y] = [side * frame.shoulder[0], frame.shoulder[1]];
    const tilt: Triple = [0, 0, side * -0.238];
    add(
      body,
      tones.mantle,
      new CylinderGeometry(0.116, 0.087, 0.082, 8),
      [x + side * 0.012, y - 0.023, 0],
      tilt,
      [1, 1, 0.87],
    );
    add(
      body,
      tones.shell,
      new SphereGeometry(0.107, 16, 8, 0, 2 * Math.PI, 0, Math.PI / 2),
      [x + side * 0.014, y + 0.014, 0],
      tilt,
      [1.15, 0.75, 0.94],
    );
    add(
      body,
      tones.gold,
      new CylinderGeometry(0.131, 0.127, 0.018, 16),
      [x + side * 0.014, y + 0.014, 0],
      tilt,
      [1, 1, 0.841],
    );
    add(
      body,
      tones.edge,
      new CylinderGeometry(0.107, 0.104, 0.008, 8),
      [x + side * 0.009, y - 0.023, 0],
      tilt,
      [1, 1, 0.89],
    );
    add(
      body,
      tones.mantle,
      new CylinderGeometry(0.007, 0.067, 0.184, 4),
      [x + side * 0.102, y + 0.081, -0.041],
      [0, 0, side * -0.93],
      [1, 1, 0.56],
    );
    add(
      body,
      tones.gold,
      new CylinderGeometry(0.004, 0.043, 0.141, 4),
      [x + side * 0.121, y + 0.093, -0.026],
      [0, 0, side * -0.92],
      [1, 1, 0.57],
    );
  }

  for (let i = 0; i < 3; i++)
    add(
      body,
      i === 0 ? tones.gold : tones.edge,
      new TorusGeometry(0.156 - i * 0.018, i === 0 ? 0.008 : 0.004, 5, 24),
      [0, 0.072 - i * 0.048, 0],
      [Math.PI / 2, 0, 0],
      [1, 0.69, 1],
    );

  for (const flip of [false, true])
    add(
      body,
      tones.mantle,
      new CylinderGeometry(0.254, 0.145, 0.237, 16, 1, true, Math.PI * 0.51, Math.PI * 0.98),
      [0, 0.389, -0.061],
      [0, 0, 0],
      [1, 1, 0.72],
      flip,
    );

  add(head, tones.joint, new CylinderGeometry(0.051, 0.063, 0.078, 10), [0, -0.008, 0]);
  add(
    head,
    tones.shell,
    new SphereGeometry(0.145, 28, 18),
    [0, 0.107, -0.01],
    [0, 0, 0],
    [1, 0.88, 0.924],
  );
  // The helmet encloses a continuous dark lens. Its rim sits behind the eyes at every
  // pitch, including the low angle of the bow and the high one of the laugh.
  add(head, tones.mantle, new RoundedBoxGeometry(0.203, 0.081, 0.147, 2, 0.022), [0, 0.025, 0.055]);
  add(head, tones.joint, new RoundedBoxGeometry(0.265, 0.124, 0.14, 3, 0.044), [0, 0.108, 0.065]);
  add(head, tones.visor, new RoundedBoxGeometry(0.25, 0.108, 0.109, 3, 0.037), [0, 0.105, 0.085]);
  add(head, tones.edge, new BoxGeometry(0.136, 0.003, 0.004), [0, 0.054, 0.119]);
  add(head, tones.joint, new RoundedBoxGeometry(0.137, 0.036, 0.033, 2, 0.009), [0, 0.024, 0.121]);

  for (let column = -4; column <= 4; column++) {
    const high = 0.008 + (4 - Math.abs(column)) * 0.003;
    add(rig.jaw, tones.voice, new BoxGeometry(0.008, high, 0.005), [
      column * 0.013,
      Math.abs(column) * 0.0012,
      0,
    ]);
  }

  rig.brows.forEach((brow, index) => {
    const side = index === 0 ? -1 : 1;
    add(brow, tones.gold, new RoundedBoxGeometry(0.085, 0.013, 0.015, 1, 0.004), [0, 0, 0]);
    add(
      eyes,
      tones.eyes,
      new RoundedBoxGeometry(0.048, 0.035, 0.011, 2, 0.005),
      [side * 0.049, 0, 0],
      [0, 0, side * 0.155],
    );
    add(
      head,
      tones.gold,
      new BoxGeometry(0.014, 0.042, 0.023),
      [side * 0.09, 0.031, 0.118],
      [0, side * 0.26, side * -0.36],
    );

    // A concentric ear cup and two signal ticks on the cheek of the visor.
    const across: Triple = [0, 0, Math.PI / 2];
    add(
      head,
      tones.joint,
      new CylinderGeometry(0.058, 0.058, 0.032, 16),
      [side * 0.137, 0.09, -0.005],
      across,
    );
    add(
      head,
      tones.gold,
      new CylinderGeometry(0.049, 0.049, 0.025, 16),
      [side * 0.15, 0.09, -0.005],
      across,
    );
    add(
      head,
      tones.mantle,
      new CylinderGeometry(0.04, 0.04, 0.018, 16),
      [side * 0.16, 0.09, -0.005],
      across,
    );
    add(
      head,
      tones.edge,
      new TorusGeometry(0.028, 0.0036, 5, 20),
      [side * 0.169, 0.09, -0.005],
      [0, Math.PI / 2, 0],
    );
    add(
      head,
      tones.core,
      new CylinderGeometry(0.011, 0.011, 0.007, 6),
      [side * 0.169, 0.09, -0.005],
      across,
    );

    for (let tick = 0; tick < 2; tick++)
      add(head, tones.edge, new BoxGeometry(0.006, 0.003, 0.004), [
        side * (0.079 + tick * 0.009),
        0.076,
        0.138,
      ]);
  });

  // The diadem floats clear of the helmet. The three front facets and two swept
  // flanks stay distinct in silhouette, even in the wide shot.
  const crown = rig.crown;
  const horizontal: Triple = [Math.PI / 2, 0, 0];
  add(crown, tones.gold, new CylinderGeometry(0.112, 0.097, 0.035, 14, 1, true), [0, 0, 0]);
  add(crown, tones.mantle, new CylinderGeometry(0.109, 0.104, 0.013, 14, 1, true), [0, -0.002, 0]);
  add(crown, tones.edge, new TorusGeometry(0.097, 0.003, 5, 28), [0, -0.018, 0], horizontal);

  for (let tooth = -2; tooth <= 2; tooth++) {
    const x = tooth * 0.051;
    const z = 0.102 - tooth * tooth * 0.02;
    const peak = tooth === 0;
    const tall = peak ? 0.089 : Math.abs(tooth) === 1 ? 0.052 : 0.07;
    const turn: Triple = [0.12, 0, -tooth * 0.228];
    add(
      crown,
      tones.gold,
      new CylinderGeometry(0.004, 0.028, tall, 4),
      [x + tooth * 0.006, 0.012 + tall / 2, z],
      turn,
    );
    add(
      crown,
      peak ? tones.jewel : tones.core,
      new OctahedronGeometry(peak ? 0.015 : 0.009),
      [x + tooth * 0.013, 0.015 + tall, z + 0.004],
      turn,
      [1, 1.4, 1],
    );
  }

  add(
    crown,
    tones.joint,
    new OctahedronGeometry(0.031),
    [0, 0.008, 0.111],
    [0, 0, 0],
    [0.76, 1.1, 0.37],
  );
  add(
    crown,
    tones.jewel,
    new OctahedronGeometry(0.022),
    [0, 0.008, 0.119],
    [0, 0, 0],
    [0.76, 1.1, 0.4],
  );

  rig.arms.forEach(({ side, shoulder, elbow, hand, fingers, thumb }) => {
    add(shoulder, tones.joint, new SphereGeometry(0.05, 12, 7), [0, 0, 0]);
    add(shoulder, tones.mantle, new CylinderGeometry(0.039, 0.034, 0.14, 8), [0, -0.08, 0]);
    add(shoulder, tones.edge, new CylinderGeometry(0.036, 0.036, 0.008, 8), [0, -0.12, 0]);
    add(elbow, tones.joint, new SphereGeometry(0.042, 12, 8), [0, 0, 0]);
    add(elbow, tones.shell, new CylinderGeometry(0.044, 0.069, 0.123, 8), [0, -0.081, 0]);
    add(elbow, tones.gold, new CylinderGeometry(0.07, 0.071, 0.018, 8), [0, -0.138, 0]);
    add(elbow, tones.core, new CylinderGeometry(0.059, 0.061, 0.005, 8), [0, -0.097, 0]);
    add(elbow, tones.joint, new SphereGeometry(0.037, 10, 6), [0, -0.154, 0]);
    add(hand, tones.mantle, new RoundedBoxGeometry(0.047, 0.072, 0.087, 2, 0.013), [0, -0.035, 0]);
    add(
      hand,
      side === 1 ? tones.charge : tones.otherCharge,
      new CircleGeometry(0.023, 12),
      [-side * 0.025, -0.037, 0],
      [0, (-side * Math.PI) / 2, 0],
    );
    add(
      hand,
      tones.gold,
      new TorusGeometry(0.017, 0.004, 4, 8),
      [side * 0.024, -0.036, 0],
      [0, (side * Math.PI) / 2, 0],
    );
    fingers.forEach(([knuckle, tip]) => {
      add(
        knuckle,
        tones.shell,
        new RoundedBoxGeometry(0.027, 0.041, 0.024, 1, 0.005),
        [0, -0.019, 0],
      );
      add(
        tip,
        tones.joint,
        new CylinderGeometry(0.012, 0.012, 0.024, 8),
        [0, 0, 0],
        [Math.PI / 2, 0, 0],
      );
      add(tip, tones.shell, new RoundedBoxGeometry(0.025, 0.032, 0.023, 1, 0.006), [0, -0.018, 0]);
    });
    add(thumb, tones.shell, new RoundedBoxGeometry(0.028, 0.047, 0.022, 1, 0.005), [0, -0.021, 0]);
  });

  const merged = mergeGeometries(pieces);
  pieces.forEach((piece) => piece.dispose());

  if (merged === null) throw new Error('The overlord’s pieces don’t merge');

  return merged;
};

/**
 * The figure's hologram light: bone-carried corners, edges lit brighter than faces, scanlines, a
 * flicker band, and a fade into the beam below its waist; and its shade, a dark glass drawn first
 * under the light so what's behind it doesn't show through clearly.
 */
const shaderOf = (count: number) => ({
  vertex: `
    uniform mat4 bones[${count}];
    uniform float shift;
    uniform float voice;
    uniform float time;
    uniform float band;
    uniform vec3 lumps[3];
    uniform float bulge;
    uniform float burst;
    uniform vec3 chest;
    attribute float bone;
    attribute float tone;
    varying vec3 vNormal;
    varying vec3 vView;
    varying vec3 vLocal;
    varying vec3 vPiece;
    varying float vTone;
    varying float vHeight;
    varying float vStress;
    void main() {
      mat4 carry = bones[int(bone + 0.5)];
      vec3 posed = position;
      if (tone == 2.0) posed.y *= 1.0 + voice * 0.48 * sin(19.2 * time + position.x * 117.0);
      // Bone zero carries the breastplate. Swell the whole assembly in its own
      // space, so the setting stays with its jewel and the visor stays rigid.
      vStress = 0.0;
      if (bulge > 0.0 && bone == 0.0) {
        float push = 0.0;
        for (int lump = 0; lump < 3; lump++) {
          vec3 from = posed - lumps[lump];
          push += exp(-dot(from, from) / 0.01);
        }
        vStress = 1.0 - exp(-push * 1.7);
        posed += normalize(posed - chest + 0.0001) * vStress * bulge;
      }
      vec4 local = carry * vec4(posed, 1.0);
      vec3 outward = normalize(mat3(carry) * normal);
      local.x += shift * (1.0 - step(0.022, abs(local.y - band)));
      if (burst > 0.0) {
        // One velocity per triangle keeps facets intact as the code flies apart.
        float chance = fract(sin(floor(float(gl_VertexID) / 3.0) * 17.195) * 13913.27);
        local.xyz += normalize(local.xyz - chest + 0.0001) * burst * (0.12 + chance * 0.55);
      }
      vec4 view = modelViewMatrix * local;
      vNormal = normalize(normalMatrix * outward);
      vView = -view.xyz;
      vLocal = local.xyz;
      vPiece = position;
      vTone = tone;
      vHeight = local.y;
      gl_Position = projectionMatrix * view;
    }
  `,
  shade: `
    uniform float strength;
    uniform float base;
    uniform float burst;
    varying float vHeight;
    varying float vTone;
    void main() {
      float fade = smoothstep(base, base + 0.11, vHeight);
      float opaque = (vTone > 5.5 && vTone < 6.5) ? 0.985 : 0.945;
      float alpha = opaque * fade * min(strength * 1.31, 1.0) * (1.0 - burst);
      if (alpha < 0.002) discard;
      gl_FragColor = vec4(0.002, 0.008, 0.03, alpha);
      #include <colorspace_fragment>
    }
  `,
  fragment: `
    uniform vec3 ink;
    uniform vec3 hot;
    uniform vec3 badge;
    uniform float zapper;
    uniform float strength;
    uniform float voice;
    uniform float charge;
    uniform float time;
    uniform float base;
    uniform float salute;
    uniform float code;
    uniform float change;
    uniform float burst;
    uniform vec3 codeInk;
    uniform sampler2D letters;
    varying vec3 vNormal;
    varying vec3 vView;
    varying vec3 vLocal;
    varying vec3 vPiece;
    varying float vTone;
    varying float vHeight;
    varying float vStress;
    uniform float bulge;
    float chance(vec2 at) {
      return fract(sin(dot(at, vec2(127.1, 311.7))) * 43758.5453);
    }
    void main() {
      vec3 n = normalize(vNormal);
      vec3 eye = normalize(vView);
      float facing = abs(dot(n, eye));
      float rim = pow(1.0 - facing, 2.4);
      float key = max(0.0, dot(n, normalize(vec3(-0.45, 0.76, 0.58))));
      float glint = pow(max(0.0, dot(reflect(-eye, n), normalize(vec3(-0.46, 0.72, 0.51)))), 24.0);
      float rage = smoothstep(0.25, 0.75, ink.r - ink.b);
      vec3 ice = mix(vec3(0.15, 0.92, 1.0), vec3(1.0, 0.46, 0.12), rage);
      vec3 enamel = mix(ink, ice, 0.08 + key * 0.14);
      vec3 color = enamel * (0.13 + 0.41 * key) + rim * ice * 0.94 + glint * hot * 0.49;
      if (vTone > 0.5) color = mix(hot, ice, 0.4) * 1.27;
      if (vTone > 1.5) color = ice * (0.67 + 0.94 * voice);
      if (vTone > 2.5) color = ice * (0.36 + charge * 3.4 * step(0.0, zapper));
      if (vTone > 3.5) color = badge * (0.77 + key * 0.21 + 0.12 * voice);
      if (vTone > 4.5) color = ice * (0.36 + charge * 3.4 * step(0.0, -zapper));
      if (vTone > 5.5) {
        // The visor has a quiet glass centre. Let the curve pick up a narrow softbox.
        float stripe = abs(vPiece.y - vPiece.x * 0.137 - 0.142);
        float sheen = 1.0 - smoothstep(0.002, 0.018, stripe);
        color = ink * (0.006 + 0.048 * sheen) + ice * rim * 0.49 + hot * glint * 0.14;
      }
      if (vTone > 6.5) color = ink * (0.016 + key * 0.06) + ice * rim * 0.37;
      if (vTone > 7.5) {
        vec3 copper = vec3(0.53, 0.144, 0.024);
        vec3 gold = vec3(1.41, 0.64, 0.096);
        color = mix(copper, gold, 0.21 + key * 0.79) + vec3(1.0, 0.77, 0.38) * (glint + rim * 0.74);
      }
      if (vTone > 8.5) color = mix(ice, hot, 0.46 + key * 0.41) * (1.62 + 0.31 * voice);
      if (vTone > 9.5) color = ink * (0.066 + key * 0.111) + ice * 0.62 * rim + hot * glint * 0.32;
      if (vTone > 10.5) color = ice * (0.68 + key * 0.24 + rim * 0.45);
      if (vTone > 11.5) color = mix(ice, hot, key * 0.77) * (1.1 + 0.36 * voice + 0.57 * charge);

      // Let sub-pixel scanlines converge on their mean in the wide shot.
      float line = vHeight * 107.0 - time * 1.2;
      float scan = 0.91 - 0.126 * sin(line * 6.283185) * (1.0 - smoothstep(0.2, 0.84, fwidth(line)));
      float sweep = abs(fract(vHeight * 0.82 - time * 0.23) - 0.5);
      color += (1.0 - smoothstep(0.0, 0.036, sweep)) * ice * (0.026 + 0.29 * rim);
      float fade = smoothstep(base, base + 0.11, vHeight);
      float wake = 1.0 - smoothstep(0.0, 0.09, abs(vHeight - salute));
      color += ice * (0.08 + rim * 0.6) * wake;
      color += mix(ice, hot, vStress) * vStress * vStress * bulge * 11.0;
      color *= scan * fade * strength;
      if (code > 0.0) {
        vec2 at = vec2(vLocal.x * 30.0, vLocal.y * 23.0);
        vec2 cell = floor(at);
        float lane = chance(vec2(cell.x, 3.0));
        float tick = floor(time * (2.5 + change * 26.0) + chance(cell) * 9.0);
        float pick = floor(chance(cell + tick * 0.37) * 63.99);
        vec2 sheet = (vec2(mod(pick, 8.0), floor(pick / 8.0)) + fract(at)) / 8.0;
        float letter = texture2D(letters, sheet).r;
        float fall = fract(cell.y / 9.0 + time * (0.45 + lane) * (1.0 + change * 2.5) + lane * 7.0);
        float head = pow(1.0 - fall, 5.0);
        vec3 rain = mix(codeInk, vec3(1.0), min(1.0, head * 0.7 + change * 0.55));
        rain *= letter * (0.5 + head * 2.6 + change * 1.0) + rim * 0.25;
        color = mix(color, rain * fade * min(strength, 1.6), code);
      }
      color *= (1.0 - burst) * (1.0 - burst) * (1.0 + burst * 1.6);
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }
  `,
});

/**
 * Draws the overlord's words on their plate: dark glass edged in the hologram's light, so they read
 * over the bright beam, and the words in capitals, a block cursor after them while it types.
 */
const drawWords = (
  context: CanvasRenderingContext2D,
  inks: Inks,
  words: string,
  cursor: boolean,
) => {
  const { width, height } = context.canvas;
  context.clearRect(0, 0, width, height);
  context.fillStyle = 'rgba(3, 12, 26, 0.78)';
  context.strokeStyle = inks.primary;
  context.lineWidth = 3;
  context.beginPath();
  context.roundRect(3, 3, width - 6, height - 6, 14);
  context.fill();
  context.stroke();
  const line = `${words}${cursor ? '▌' : ''}`;
  context.font = `700 64px ${inks.mono}`;
  const fit = Math.min(1, (width - 70) / Math.max(1, context.measureText(`${words}▌`).width));
  context.font = `700 ${Math.floor(64 * fit)}px ${inks.mono}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#e8f3ff';
  context.shadowColor = inks.primary;
  context.shadowBlur = 16;
  context.fillText(line, width / 2, height / 2 + 2);
  context.shadowBlur = 0;
};

/** How many points each strand of the bolt has: the main bolt, two forks off it, and three crackles round the hand. */
const strands = [16, 7, 7, 4, 4, 4] as const;

/** Where each strand's points start among the bolt's. */
const strandStarts = strands.map((_, index) =>
  strands.slice(0, index).reduce((sum, each) => sum + each, 0),
);

/** The bolt's picture across its width: white hot in the middle, the site's blue at its soft edges. */
const boltPicture = (inks: Inks) => {
  const { canvas, context } = canvasOf(4, 64);
  const across = context.createLinearGradient(0, 0, 0, canvas.height);
  across.addColorStop(0, 'rgba(0,0,0,0)');
  across.addColorStop(0.3, inks.primary);
  across.addColorStop(0.46, '#ffffff');
  across.addColorStop(0.54, '#ffffff');
  across.addColorStop(0.7, inks.primary);
  across.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = across;
  context.fillRect(0, 0, canvas.width, canvas.height);

  return textureOf(canvas, 1);
};

/**
 * Builds the bolt: strands of jagged lightning, each drawn as two ribbons crossed along it so it
 * reads from any side, every strand's points laid out ahead of time and collapsed while unused.
 */
const boltOf = (inks: Inks) => {
  const total = strands.reduce((sum, each) => sum + each, 0);
  const positions = new Float32Array(total * 4 * 3);
  const uvs = new Float32Array(total * 4 * 2);
  const indices: Array<number> = [];
  strands.forEach((count, strand) => {
    const start = strandStarts[strand] ?? 0;

    for (let point = 0; point < count - 1; point++) {
      const [a, b] = [(start + point) * 4, (start + point + 1) * 4];
      indices.push(a, a + 1, b + 1, a, b + 1, b, a + 2, a + 3, b + 3, a + 2, b + 3, b + 2);
    }
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  const mesh = new Mesh(
    geometry,
    new MeshBasicMaterial({
      map: boltPicture(inks),
      color: new Color(2.4, 2.4, 2.6),
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
      ...onePass,
      toneMapped: false,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = 9;
  mesh.visible = false;
  mesh.raycast = () => undefined;

  const along = new Vector3();
  const across = new Vector3();
  const over = new Vector3();
  const up = new Vector3(0, 1, 0);
  const spot = new Vector3();

  /** Lays a strand from one point to another, jagged by `wobble` of its length, `width` wide at its start and thinner at its end. */
  const lay = (strand: number, from: Vector3, to: Vector3, width: number, wobble: number) => {
    const count = strands[strand] ?? 0;
    const start = strandStarts[strand] ?? 0;
    along.subVectors(to, from);
    const length = along.length();
    along.normalize();
    across.crossVectors(along, Math.abs(along.y) > 0.95 ? over.set(1, 0, 0) : up).normalize();
    over.crossVectors(along, across).normalize();
    let [driftA, driftB] = [0, 0];

    for (let point = 0; point < count; point++) {
      const share = point / (count - 1);
      const end = point === 0 || point === count - 1;
      driftA = end ? 0 : driftA * 0.4 + (Math.random() - 0.5) * wobble * length;
      driftB = end ? 0 : driftB * 0.4 + (Math.random() - 0.5) * wobble * length;
      spot
        .copy(from)
        .lerp(to, share)
        .addScaledVector(across, driftA * Math.sin(Math.PI * share) * 1.6)
        .addScaledVector(over, driftB * Math.sin(Math.PI * share) * 1.6);
      const half = width * (1 - share * 0.55);
      const at = (start + point) * 4;

      for (let corner = 0; corner < 4; corner++) {
        const side = corner < 2 ? across : over;
        const size = corner % 2 === 0 ? half : -half;
        positions[(at + corner) * 3] = spot.x + side.x * size;
        positions[(at + corner) * 3 + 1] = spot.y + side.y * size;
        positions[(at + corner) * 3 + 2] = spot.z + side.z * size;
        uvs[(at + corner) * 2] = share;
        uvs[(at + corner) * 2 + 1] = corner % 2 === 0 ? 1 : 0;
      }
    }
  };

  /** Folds a strand to a point, so it draws nothing. */
  const fold = (strand: number) => {
    const count = strands[strand] ?? 0;
    const start = strandStarts[strand] ?? 0;
    positions.fill(0, start * 12, (start + count) * 12);
  };

  /** Where a point of a strand is, before its ribbons' width. */
  const pointOf = (strand: number, point: number, out: Vector3) => {
    const at = ((strandStarts[strand] ?? 0) + point) * 4;

    return out.set(
      ((positions[at * 3] ?? 0) + (positions[at * 3 + 3] ?? 0)) / 2,
      ((positions[at * 3 + 1] ?? 0) + (positions[at * 3 + 4] ?? 0)) / 2,
      ((positions[at * 3 + 2] ?? 0) + (positions[at * 3 + 5] ?? 0)) / 2,
    );
  };

  const fork = new Vector3();
  const reach = new Vector3();

  /**
   * Strikes again: the main bolt from `from` to `to`, two forks off it, and crackles round the
   * hand; null `to` leaves only the crackles, `crackle` 0 leaves none.
   */
  const strike = (from: Vector3, to: Vector3 | null, crackle: number) => {
    if (to === null) {
      [0, 1, 2].forEach(fold);
    } else {
      const length = from.distanceTo(to);
      lay(0, from, to, 0.016, 0.07);
      [1, 2].forEach((strand) => {
        pointOf(0, 3 + Math.floor(Math.random() * 9), fork);
        reach
          .subVectors(to, from)
          .normalize()
          .add(
            new Vector3(
              Math.random() - 0.5,
              Math.random() - 0.5,
              Math.random() - 0.5,
            ).multiplyScalar(1.4),
          )
          .normalize()
          .multiplyScalar(length * (0.18 + Math.random() * 0.16))
          .add(fork);
        lay(strand, fork, reach, 0.008, 0.12);
      });
    }

    [3, 4, 5].forEach((strand) => {
      if (Math.random() > crackle) {
        fold(strand);

        return;
      }

      reach
        .set(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5)
        .normalize()
        .multiplyScalar(0.09 + Math.random() * 0.12)
        .add(from);
      lay(strand, from, reach, 0.007, 0.3);
    });
    geometry.getAttribute('position').needsUpdate = true;
    geometry.getAttribute('uv').needsUpdate = true;
  };

  return { mesh, strike };
};

/** A point on a hand, in its own space, where the bolt leaves: the middle of its palm. */
const palm = new Vector3(-0.026, -0.04, 0);

/** How quickly a number eases toward another over a step, at a rate. */
const ease = (rate: number, seconds: number) => 1 - Math.exp(-rate * seconds);

/** The arm on the overlord's left's turns, mirrored for its right. */
const mirrored = ([x, y, z]: Triple, side: number): Triple => [x, y * side, z * side];

/** Fists on its hips, elbows out. */
const akimbo: ArmPose = {
  shoulder: [0.2, 0, 0.78],
  elbow: [0, 0, -1.95],
  hand: [0, 0, 0.35],
  grip: 'fist',
};

/** Pointing at the viewer, arm out straight. */
const pointing: ArmPose = {
  shoulder: [-1.4, 0, 0.18],
  elbow: [0, 0, -0.1],
  hand: [0, -1.57, 0],
  grip: 'point',
};

/** A fist held up and shaking. */
const shaking = (time: number): ArmPose => ({
  shoulder: [-0.5 + Math.sin(time * 16) * 0.12, 0, 0.95],
  elbow: [-1.9, 0, 0],
  hand: [0, 0, 0],
  grip: 'fist',
});

/** A fist flung up over its head and pounding the air, in a fury. */
const pounding = (time: number): ArmPose => ({
  shoulder: [-0.2 + Math.sin(time * 21) * 0.2, 0, 2.2 + Math.sin(time * 21) * 0.18],
  elbow: [-1.1 + Math.sin(time * 21) * 0.3, 0, 0],
  hand: [0, 0, 0],
  grip: 'fist',
});

/** The zapping hand held high, crackling. */
const raised = (time: number): ArmPose => ({
  shoulder: [0.35, 0, 2.75 + Math.sin(time * 9) * 0.05],
  elbow: [0, 0, 0.25],
  hand: [0, 0, 0.5],
  grip: 'claw',
});

/** A hand held out palm up, rising and falling with the words. */
const explaining = (time: number, lift: number): ArmPose => ({
  shoulder: [-0.75 - lift * 0.25, 0, 0.42],
  elbow: [-0.9 + Math.sin(time * 6) * 0.25, 0, 0],
  hand: [0, -1.3, 0.2],
  grip: 'open',
});

/** Hands on its belly as it laughs. */
const holding = (time: number): ArmPose => ({
  shoulder: [-0.3, 0, 0.42 + Math.sin(time * 22) * 0.06],
  elbow: [-0.2, 0, -1.9],
  hand: [0, 0, 0.3],
  grip: 'open',
});

/** An arm flung up and out, its finger at the sky, pumping higher on the beat by `hit`, 0 to 1. */
const skyward = (hit: number): ArmPose => ({
  shoulder: [-0.25, 0, 2.1 + hit * 0.35],
  elbow: [0, 0, 0.12],
  hand: [0, 0, 0.2],
  grip: 'point',
});

/** An arm down across its body, its finger at the floor. */
const floorward = (hit: number): ArmPose => ({
  shoulder: [-0.8, 0, -0.3 - hit * 0.12],
  elbow: [-0.25, 0, 0],
  hand: [0, 0, 0],
  grip: 'point',
});

/** Both palms pushing the roof up on the beat. */
const roofward = (hit: number): ArmPose => ({
  shoulder: [-0.15, 0, 2.3],
  elbow: [-1.35 + hit * 1.05, 0, 0],
  hand: [0, 0, 0.3],
  grip: 'open',
});

/** An arm held out in front, stiff, its forearm snapped up or laid flat: the robot. */
const stiff = (up: boolean): ArmPose => ({
  shoulder: [-1.45, 0, 0.25],
  elbow: [up ? -1.5 : 0, 0, 0],
  hand: [0, up ? 0 : -1.57, 0],
  grip: 'open',
});

/** An arm flung out wide, its hand a spread claw, shaking. */
const flung = (time: number): ArmPose => ({
  shoulder: [Math.sin(time * 31) * 0.06, 0, 1.75 + Math.sin(time * 27) * 0.08],
  elbow: [0, 0, 0.15],
  hand: [0, 0, 0.3],
  grip: 'claw',
});

/**
 * Where the overlord's parts aim for with a robot inside it: thrown about as hard as `hard`, 0 to
 * 1, clutching at its chest and beating the air by turns, its eyes wide; and, by `stiff`, 0 to 1,
 * arched back, its arms flung wide, shaking, as its light turns to code.
 */
const struggling = (time: number, clock: number, hard: number, stiff: number): Pose => {
  const loose = hard * (1 - stiff);
  const clutching = Math.floor(time * 1.7) % 2 === 0;
  const arms: readonly [ArmPose, ArmPose] = clutching
    ? [holding(time), pounding(time + 0.2)]
    : [pounding(time), holding(time + 0.3)];

  return {
    body: [
      Math.sin(time * 9.1) * 0.3 * loose - stiff * 0.34,
      Math.sin(time * 6.3) * 0.55 * loose,
      Math.sin(time * 11.7) * 0.3 * loose + Math.sin(time * 47) * 0.03 * stiff,
    ],
    rise: Math.sin(clock * 1.5) * 0.012 + Math.abs(Math.sin(time * 14)) * 0.02 * loose,
    head: [
      Math.sin(time * 13) * 0.4 * loose - stiff * 0.55,
      Math.sin(time * 8.7) * 0.55 * loose,
      Math.sin(time * 17) * 0.22 * loose + Math.sin(time * 53) * 0.05 * stiff,
    ],
    eyes: 1.4,
    arms: stiff > 0.5 ? [flung(time), flung(time + 0.4)] : arms,
  };
};

/**
 * Where the overlord's parts aim for as it dances, `beats` of the music in: it sways, twists and
 * bounces on the beat, and every eight beats takes up the next of three moves: the disco point,
 * one arm at the sky and the other at the floor, swapping every two beats; raising the roof; and
 * the robot, its arms snapping stiffly, its head turning with them.
 */
const boogieOf = (beats: number, clock: number): Pose => {
  const hit = (1 - (beats % 1)) ** 2;
  const [sway, twist] = [Math.sin(Math.PI * beats), Math.sin((Math.PI * beats) / 2)];
  const swapped = Math.floor(beats / 2) % 2 === 1;
  const snapped = Math.floor(beats) % 2 === 1;
  const moving: Pose = {
    body: [0.04, twist * 0.22, sway * 0.07],
    rise: Math.sin(clock * 1.5) * 0.012 + hit * 0.018,
    head: [hit * 0.14 - 0.05, twist * -0.1, sway * 0.07],
    eyes: 0.85,
    arms: [akimbo, akimbo],
  };

  switch (Math.floor(beats / 8) % 3) {
    case 0:
      return {
        ...moving,
        arms: swapped ? [floorward(hit), skyward(hit)] : [skyward(hit), floorward(hit)],
      };
    case 1:
      return { ...moving, arms: [roofward(hit), roofward(hit)] };
    default:
      return {
        ...moving,
        body: [0, snapped ? 0.18 : -0.18, 0],
        head: [0, snapped ? 0.45 : -0.45, 0],
        arms: [stiff(snapped), stiff(!snapped)],
      };
  }
};

/** Where the overlord's parts aim for in an act, `time` into it, by the clock `clock`. */
const poseOf = (act: OverlordAct | 'point' | 'fist', time: number, clock: number): Pose => {
  const rise = Math.sin(clock * 1.5) * 0.012;
  const still: Pose = {
    body: [0, Math.sin(clock * 0.4) * 0.05, 0],
    rise,
    head: [0, 0, 0],
    eyes: 1,
    arms: [akimbo, akimbo],
  };

  switch (act) {
    case 'idle':
      return still;
    case 'point':
      return { ...still, body: [0.05, -0.1, 0], arms: [akimbo, pointing] };
    case 'fist':
      return { ...still, head: [0.08, 0, 0], arms: [shaking(time), akimbo] };
    case 'speak': {
      const beat = Math.floor(time * 1.2) % 3;

      return {
        ...still,
        body: [0.03, Math.sin(time * 1.3) * 0.12, 0],
        head: [Math.sin(time * 7) * 0.04, Math.sin(time * 1.3) * 0.15, Math.sin(time * 2.1) * 0.05],
        arms: [beat === 2 ? pointing : akimbo, explaining(time, beat === 1 ? 1 : 0)],
      };
    }

    case 'raise':
      return {
        ...still,
        body: [-0.05, -0.12, 0.04],
        head: [-0.15, 0.1, 0],
        arms: [raised(time), shaking(time)],
      };
    case 'zap':
      return {
        ...still,
        body: [0.06, 0, 0],
        rise: rise + Math.sin(time * 40) * 0.003,
        head: [0.05, 0, 0],
        eyes: 1.3,
        arms: [pointing, shaking(time)],
      };
    case 'rage':
    case 'roar':
      return {
        ...still,
        body: [0.2, Math.sin(time * 2.4) * 0.14, Math.sin(time * 26) * 0.025],
        rise: rise + Math.abs(Math.sin(time * 13)) * 0.016,
        head: [0.16, Math.sin(time * 17) * 0.16, Math.sin(time * 23) * 0.04],
        eyes: 0.5,
        arms: [pounding(time), pounding(time + 0.15)],
      };
    case 'laugh':
      return {
        ...still,
        body: [-0.14, 0, Math.sin(time * 11) * 0.03],
        rise: rise + Math.abs(Math.sin(time * 22)) * 0.014,
        head: [-0.314 + Math.sin(time * 22) * 0.063, 0, 0],
        eyes: 0.25,
        arms: [holding(time), holding(time + 0.3)],
      };
  }
};

/** What the overlord can be doing: an act the scene gives it, or one of its own idle gestures, pointing or shaking a fist. */
type Doing = OverlordAct | 'point' | 'fist';

/**
 * Builds ci-doctor's hologram overlord: the figure, its typed words on `strip`, and its bolt, and
 * what moves them. Left to itself it hovers and breathes with its fists on its hips, glances round,
 * points at the viewer, shakes a fist or announces a line now and then.
 */
export const overlordOf = (
  inks: Inks,
  anisotropy: number,
  strip: BufferGeometry,
): OverlordModel => {
  const rig = rigOf();
  const matrices = rig.bones.map(() => new Matrix4());
  const shader = shaderOf(rig.bones.length);
  const ink = new Color(inks.primary);
  const red = new Color(inks.conflict);
  const uniforms = {
    bones: { value: matrices },
    ink: { value: ink.clone() },
    hot: { value: new Color('#e4f1ff') },
    badge: { value: new Color(inks.primary).multiplyScalar(2.4) },
    strength: { value: 1 },
    voice: { value: 0 },
    salute: { value: 2 },
    charge: { value: 0 },
    zapper: { value: 1 },
    time: { value: 0 },
    base: { value: frame.fade },
    shift: { value: 0 },
    band: { value: -1 },
    lumps: { value: [new Vector3(), new Vector3(), new Vector3()] },
    bulge: { value: 0 },
    burst: { value: 0 },
    chest: { value: new Vector3(...possessed.chest) },
    code: { value: 0 },
    change: { value: 0 },
    codeInk: { value: new Color('#35ff78') },
    letters: { value: textureOf(codeSheet(inks.mono), anisotropy) },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: shader.vertex,
    fragmentShader: shader.fragment,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: FrontSide,
  });
  const figure = new Mesh(figureOf(rig), material);
  figure.frustumCulled = false;
  followPose(figure, rig);
  const shade = new Mesh(
    figure.geometry,
    new ShaderMaterial({
      uniforms,
      vertexShader: shader.vertex,
      fragmentShader: shader.shade,
      transparent: true,
      depthWrite: true,
      side: FrontSide,
    }),
  );
  shade.frustumCulled = false;
  shade.renderOrder = 8;
  shade.raycast = () => undefined;
  figure.add(shade);

  const page = canvasOf(1024, 114);
  const pageTexture = textureOf(page.canvas, anisotropy);
  const wordsLight = new MeshBasicMaterial({
    map: pageTexture,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    ...onePass,
    toneMapped: false,
  });
  const words = new Mesh(strip, wordsLight);
  words.visible = false;

  const bolt = boltOf(inks);
  const aim = new Vector3();
  const here = new Vector3();
  const there = new Vector3();
  const down = new Vector3(0, -1, 0);
  const toBody = new Matrix4();
  const flat = new Quaternion();

  let clock = 0;
  let last = Number.NaN;
  let doing: Doing = 'idle';
  let doingAt = 0;
  let doingFor = 0;
  let nextIdle = 2.5;
  let lineAt = -10;
  let lines = Math.floor(Math.random() * idleLines.length);
  let pokes = 0;
  let poked = false;
  let gaze: Vector3 | null = null;
  let visitor: Vector3 | null = null;
  let touched = -10;
  let glance: readonly [number, number] = [0, 0];
  let glanceUntil = 0;
  let target: Vector3 | null = null;
  let said = '';
  let saidAt = 0;
  let saidByScene = -10;
  let shown = 0;
  let drawnShown = -1;
  let voice = 0;
  let charge = 0;
  let struckAt = -1;
  let zapper = 0;
  let flickerAt = 3;
  let fury = 0;
  let grown = 0;
  let wordsAt: Vector3 | null = null;
  let groove: number | null = null;
  let held: Possession | null = null;
  let heldAt = 0;
  let gone = false;

  const start = (next: Doing, length: number) => {
    doing = next;
    doingAt = clock;
    doingFor = length;
  };

  const speak = (line: string) => {
    said = line;
    saidAt = clock;
    shown = 0;
    drawnShown = -1;
  };

  const zapping = () => rig.arms[zapper] ?? rig.arms[0];

  const handOf = (out: Vector3) => {
    figure.updateWorldMatrix(true, false);
    rig.root.updateMatrixWorld(true);

    const arm = zapping();

    return figure.localToWorld(
      out
        .copy(palm)
        .setX(palm.x * arm.side)
        .applyMatrix4(arm.hand.matrixWorld),
    );
  };

  /** Picks the hand on a point's side to zap with, the overlord's left when there's no point. */
  const pick = (at: Vector3 | null) => {
    if (at === null) return;

    figure.updateWorldMatrix(true, false);
    figure.worldToLocal(aim.copy(at));
    zapper = aim.x < 0 ? 1 : 0;
  };

  const overlord: Overlord = {
    watch: (at) => {
      visitor = at === null ? null : (visitor ?? new Vector3()).copy(at);
    },
    scale: () => figure.scale.x,
    look: (at) => {
      gaze = at === null ? null : (gaze ?? new Vector3()).copy(at);
    },
    act: (next) => {
      if (next === 'raise' || next === 'zap') pick(target ?? gaze);
      start(next, next === 'idle' ? 0 : pacing.act);
    },
    say: (line) => {
      saidByScene = clock;
      speak(line);
    },
    typed: () => shown,
    zap: (at) => {
      if (at !== null && target === null) pick(at);
      target = at === null ? null : (target ?? new Vector3()).copy(at);
    },
    hand: handOf,
    dance: (beats) => {
      groove = beats;
    },
    possess: (hold) => {
      if (hold !== null && held === null) heldAt = clock;

      if (hold !== null && hold.burst >= 1) gone = true;

      held = hold;
    },
    heart: (out) => {
      figure.updateWorldMatrix(true, false);
      out.set(...possessed.chest).multiplyScalar(towering.size / figure.scale.x);

      return figure.localToWorld(out);
    },
    away: () => gone,
  };

  /** What it does by itself when nothing else is going on and it isn't dancing: a line, a point, a shaken fist or a glance. */
  const idle = () => {
    if (doing !== 'idle' || groove !== null || clock < nextIdle) return;

    nextIdle = clock + 4 + Math.random() * 4;
    const roll = Math.random();

    if (roll < 0.4 && clock - saidByScene > 8 && clock - lineAt > 10) {
      lineAt = clock;
      const line = idleLines[lines % idleLines.length] ?? '';
      lines += 1;
      speak(line);
      start('speak', line.length / pacing.letters + 1.4);
    } else if (roll < 0.6) {
      start('point', 1.8);
    } else if (roll < 0.75) {
      start('fist', 1.5);
    } else {
      glance = [(Math.random() - 0.3) * 0.3, (Math.random() - 0.5) * 1.4];
      glanceUntil = clock + 1.6;
    }
  };

  /** How far to tip and turn the head toward where it's looking: the scene's point, a glance of its own, or the viewer. */
  const lookOf = (): readonly [number, number] => {
    const watching = gaze ?? visitor;
    if (watching === null) return clock < glanceUntil ? glance : [0, 0];

    figure.worldToLocal(aim.copy(watching));
    aim.y -= frame.neck + 0.1;
    const yaw = Math.max(-1.1, Math.min(1.1, Math.atan2(aim.x, Math.max(0.05, aim.z))));
    const pitch = Math.max(-0.4, Math.min(0.55, Math.atan2(-aim.y, Math.hypot(aim.x, aim.z))));

    return [pitch, yaw];
  };

  /** The zapping arm's turn at the shoulder to point straight at the bolt's target, or null when it throws none. */
  const aimed = (shoulder: Object3D) => {
    if (target === null) return null;

    figure.worldToLocal(aim.copy(target));
    toBody.copy(rig.body.matrix).invert();
    aim.applyMatrix4(toBody).sub(shoulder.position).normalize();

    return new Quaternion().setFromUnitVectors(down, aim);
  };

  /** Eases an arm toward a pose; an aimed arm points straight, its palm and spread fingers toward the target. */
  const pose = (arm: Arm, toward: ArmPose, amount: number, aim: Quaternion | null) => {
    const { side } = arm;
    const reaching = aim !== null;
    arm.shoulder.quaternion.slerp(aim ?? quaternionOf(mirrored(toward.shoulder, side)), amount);
    arm.elbow.quaternion.slerp(
      reaching ? flat : quaternionOf(mirrored(toward.elbow, side)),
      amount,
    );
    arm.hand.quaternion.slerp(
      quaternionOf(reaching ? [0, 0, (side * Math.PI) / 2] : mirrored(toward.hand, side)),
      amount,
    );
    const grip = grips[reaching ? 'claw' : toward.grip];
    arm.fingers.forEach(([knuckle, tip], index) => {
      const [first, second] = grip.fingers[index] ?? [0, 0];
      knuckle.quaternion.slerp(quaternionOf([(index - 1) * grip.spread, 0, -side * first]), amount);
      tip.quaternion.slerp(quaternionOf([0, 0, -side * second]), amount);
    });
    arm.thumb.quaternion.slerp(
      quaternionOf([-0.55 + grip.thumb * 0.5, 0, -side * grip.thumb]),
      amount,
    );
  };

  /** Moves its body, head, eyes and arms toward this frame's pose, and hands the bones to the shader. */
  const move = (standing: boolean, step: number) => {
    const into = clock - doingAt;
    const dancing =
      clock - touched > 2.3 && (doing === 'idle' || doing === 'point' || doing === 'fist');
    const free = groove !== null && dancing ? boogieOf(groove, clock) : poseOf(doing, into, clock);
    const goal = held === null ? free : struggling(clock - heldAt, clock, held.struggle, held.code);
    figure.updateWorldMatrix(true, false);
    const [pitch, yaw] = lookOf();
    const quick = doing === 'zap' || target !== null || (groove !== null && dancing);
    const amount = standing ? 1 : ease(quick ? 16 : 9, step);
    // Look up from the chest as the intruder fights back.
    const tipping =
      doing === 'laugh' ? 0 : held === null ? 1 : 1 - held.struggle * (1 - held.code) * 0.46;
    rig.body.quaternion.slerp(
      quaternionOf([goal.body[0], goal.body[1] + yaw * 0.3, goal.body[2]]),
      amount,
    );
    rig.body.position.y = goal.rise;
    const breath = 1 + Math.sin(clock * 1.5) * 0.01;
    rig.body.scale.set(breath, 1, breath);
    rig.head.quaternion.slerp(
      quaternionOf([goal.head[0] + pitch * tipping, goal.head[1] + yaw * 0.7, goal.head[2]]),
      amount,
    );
    // Keep the eyes open when the projection rests in reduced motion. The brows act
    // independently so a glance reads as suspicion, and a laugh relaxes the scowl.
    const laugh = doing === 'laugh';
    const blink = !standing && (clock + 0.89) % 4.3 < 0.106 ? 0.073 : 1;
    const open = Math.max(0.23, goal.eyes) * blink;
    rig.eyes.scale.y += (open - rig.eyes.scale.y) * (standing ? 1 : ease(30, step));
    rig.eyes.position.x += (yaw * 0.009 - rig.eyes.position.x) * amount;
    rig.brows.forEach((brow, i) => {
      const side = i === 0 ? -1 : 1;
      const ask = side === -1 && (doing === 'point' || doing === 'speak');
      const slope = laugh ? -0.16 : ask ? -0.06 : 0.205 + fury * 0.174;
      brow.rotation.z += (side * slope - brow.rotation.z) * amount;
      const height = 0.13 + (ask ? 0.011 : laugh ? -0.01 : 0) + voice * 0.003;
      brow.position.y += (height - brow.position.y) * amount;
    });
    rig.jaw.scale.y = 0.54 + 0.77 * voice;
    const sinceTap = clock - touched;
    const rebound = standing ? 0 : 0.048 * Math.sin(13 * sinceTap) * Math.exp(-3.3 * sinceTap);
    rig.crown.position.y =
      0.239 + 0.005 * Math.sin(clock * 2) + 0.015 * charge + fury * 0.012 + rebound;
    rig.crown.rotation.z = 0.025 * Math.sin(clock * 2.4) - goal.head[2] * 0.41;
    const [main, spare] = rig.arms;
    const [throwing, other] = zapper === 0 ? [main, spare] : [spare, main];
    pose(throwing, goal.arms[0], amount, aimed(throwing.shoulder));
    pose(other, goal.arms[1], amount, null);
    rig.root.updateMatrixWorld(true);
    rig.bones.forEach((bone, index) => matrices[index]?.copy(bone.matrixWorld));

    return goal;
  };

  /**
   * Swells the figure to a towering size while it roars, shuddering, its words growing and standing
   * out further in front of it, and shrinks it back after.
   */
  const tower = (standing: boolean, step: number) => {
    const raging = doing === 'roar' || held !== null ? 1 : 0;
    const rate = raging > grown ? towering.swells : towering.shrinks;
    grown += (raging - grown) * (standing ? 1 : ease(rate, step));
    const swell = grown * grown * (3 - 2 * grown);
    const shudder = standing ? 0 : swell * towering.shudder;
    figure.scale.setScalar(1 + swell * (towering.size - 1));
    figure.position.set((Math.random() - 0.5) * shudder, 0, (Math.random() - 0.5) * shudder);

    wordsAt ??= words.position.clone();
    const loud = 1 + swell * (towering.words - 1);
    words.scale.setScalar(loud);
    words.position.set(
      wordsAt.x,
      wordsAt.y + swell * towering.lifts,
      wordsAt.z * (1 + swell * (towering.size - 1)),
    );
  };

  /** Types its words on, pulses its mouth with each letter, and fades the words out a while after they finish. */
  const type = (standing: boolean, step: number, strength: number) => {
    const full = said.length;
    const typing = standing ? full : Math.min(full, Math.floor((clock - saidAt) * pacing.letters));
    if (typing > shown) voice = 1;
    shown = typing;
    voice *= standing ? 0 : Math.exp(-12 * step);
    const into = clock - doingAt;
    if (doing === 'laugh') voice = Math.max(voice, 0.5 + 0.5 * Math.sin(into * 22));

    if (doing === 'speak' && shown >= full)
      voice = Math.max(voice, 0.3 + 0.3 * Math.sin(into * 15));

    if (shown !== drawnShown) {
      drawnShown = shown;
      drawWords(page.context, inks, said.slice(0, shown), shown < full);
      pageTexture.needsUpdate = true;
    }

    const linger = saidAt + full / pacing.letters + 2.4 + full * 0.04;
    const fading = standing ? 1 : Math.max(0, Math.min(1, 1 - (clock - linger) / 0.5));
    words.visible = full > 0 && fading > 0;
    wordsLight.opacity = strength * fading;
  };

  /** Strikes the bolt again every few frames, from its palm to the target, crackling round the hand while it charges. */
  const strike = (standing: boolean, light: OverlordLight) => {
    const crackle = charge > 0.3 ? charge : 0;
    const { mesh } = bolt;
    mesh.visible = light.lit && (target !== null || crackle > 0);
    mesh.material.color.setScalar(2.4 * light.strength * (0.75 + Math.random() * 0.25));

    if (!mesh.visible || mesh.parent === null) return;

    if (!standing && clock - struckAt < 0.06 && struckAt <= clock) return;

    struckAt = clock;
    mesh.parent.updateWorldMatrix(true, false);
    mesh.parent.worldToLocal(handOf(here));

    if (target !== null) mesh.parent.worldToLocal(there.copy(target));
    bolt.strike(here, target === null ? null : there, crackle * 0.8);
  };

  return {
    overlord,
    figure,
    words,
    bolt: bolt.mesh,
    animate: (time, seconds, light) => {
      const standing = time === last;
      last = time;
      clock += seconds;
      const step = standing ? 1 : seconds;

      if (poked && !gone && held === null) {
        touched = clock;
        const retort = retorts[pokes % retorts.length];

        if (
          retort &&
          target === null &&
          gaze === null &&
          doing !== 'rage' &&
          doing !== 'roar' &&
          doing !== 'raise'
        ) {
          start(retort[0], 2.25);
          speak(retort[1]);
          pokes += 1;
        }
      }

      poked = false;

      if (gone && held === null) {
        figure.visible = false;
        words.visible = false;

        return;
      }

      if (doing !== 'idle' && clock - doingAt > doingFor) start('idle', 0);

      if (held === null && !gone) idle();

      tower(standing, step);
      const goal = move(standing, step);
      type(standing, step, light.strength);
      const charging = doing === 'raise' || doing === 'zap' || target !== null ? 1 : 0;
      charge += (charging - charge) * (standing ? 1 : ease(6, step));

      if (clock > flickerAt + 0.09) flickerAt = clock + 2.5 + Math.random() * 4;
      const glitching = !standing && clock > flickerAt;
      uniforms.time.value = clock;
      uniforms.voice.value = voice;
      uniforms.salute.value = standing ? 2 : (clock - touched) * 1.48 - 0.09;
      uniforms.charge.value = charge;
      uniforms.zapper.value = zapping().side;
      const inside = held === null ? 0 : clock - heldAt;
      uniforms.lumps.value.forEach((lump, index) => {
        lump.set(
          possessed.chest[0] + Math.sin(inside * (5.1 + index * 1.7) + index * 2.1),
          possessed.chest[1] + Math.sin(inside * (4.3 + index * 2.3) + index * 4.4) * 1.3,
          possessed.chest[2] + Math.cos(inside * (6.2 + index * 1.1) + index),
        );
        lump.sub(uniforms.chest.value).multiplyScalar(possessed.wanders).add(uniforms.chest.value);
      });
      uniforms.bulge.value = held === null ? 0 : held.struggle * (1 - held.code) * possessed.pushes;
      uniforms.code.value = held?.code ?? 0;
      uniforms.change.value = held?.change ?? 0;
      uniforms.burst.value = held?.burst ?? 0;
      figure.visible = held === null ? !gone : held.burst < 1;

      if (held !== null || gone) words.visible = false;

      uniforms.strength.value =
        light.strength * (glitching ? 0.55 : 1) * (goal.eyes > 1 ? 1.15 : 1) * (1 + fury * 0.25);
      const torn = glitching || (held !== null && held.struggle > 0 && Math.sin(clock * 37) > 0.1);
      uniforms.shift.value = torn ? 0.025 : 0;
      uniforms.band.value = torn ? 0.1 + ((clock * 7.3) % 0.4) : -1;
      const furious = doing === 'rage' || doing === 'roar';
      fury += ((furious ? 1 : 0) - fury) * (standing ? 1 : ease(5, step));
      uniforms.ink.value.copy(ink).lerp(red, Math.max(light.red, fury * 0.9));

      strike(standing, light);
    },
    badge: (lit, dim) => {
      uniforms.badge.value.set(lit).multiplyScalar(dim ? 0.8 : 2.4);
    },
    poke: () => {
      poked = true;
    },
  };
};
