import {
  AdditiveBlending,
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
  Quaternion,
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
 * on a blink; and `poke`, a click, which makes it laugh.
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

/**
 * How each piece of the figure glows: its shell, lit at its edges; its core, lit through; its
 * mouth, lit as it speaks; its left palm, lit as it charges to zap; its badge, lit in the story's
 * tone; and its right palm, lit as it charges.
 */
const tones = { shell: 0, core: 1, voice: 2, charge: 3, badge: 4, otherCharge: 5 } as const;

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
const possessed = { chest: [0, 0.16, 0.02], wanders: 0.13, pushes: 0.11 } as const;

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

/** What it says when the visitor pokes it. */
const pokeLines = ['MWAHAHA!', 'HA! HA! HA!', 'HOW DARE YOU.', 'TICKLISH? NEVER.'];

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
  const eyes = boneOf(head, [0, 0.092, 0.128]);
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

  return { root, bones, body, head, eyes, arms: [armOf(1), armOf(-1)] };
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
  const octagon: Triple = [0, Math.PI / 8, 0];
  const chest = [
    [0.11, -0.01],
    [0.14, 0.07],
    [0.2, 0.19],
    [0.215, 0.27],
    [0.18, 0.325],
    [0.08, 0.345],
  ].map(([x = 0, y = 0]) => new Vector2(x, y));

  add(body, tones.shell, new LatheGeometry(chest, 8), [0, 0, 0], octagon, [1, 1, 0.62]);
  add(
    body,
    tones.shell,
    new TorusGeometry(0.075, 0.014, 6, 16),
    [0, 0.345, 0],
    [Math.PI / 2, 0, 0],
    [1, 0.75, 1],
  );
  add(
    body,
    tones.badge,
    new TorusGeometry(0.046, 0.007, 4, 6),
    [0, 0.2, 0.124],
    [0, 0, Math.PI / 6],
  );
  add(body, tones.voice, new CircleGeometry(0.026, 6), [0, 0.2, 0.126], [0, 0, Math.PI / 6]);
  add(body, tones.core, new BoxGeometry(0.006, 0.08, 0.006), [0, 0.11, 0.095], [0.25, 0, 0]);
  [-1, 1].forEach((side) => {
    add(
      body,
      tones.core,
      new BoxGeometry(0.075, 0.006, 0.006),
      [side * 0.09, 0.285, 0.112],
      [0, side * 0.3, side * -0.22],
    );
  });
  [0.035, -0.01, -0.055].forEach((y, index) => {
    add(
      body,
      tones.shell,
      new TorusGeometry(0.11 - index * 0.012, 0.013, 6, 16),
      [0, y, 0],
      [Math.PI / 2, 0, 0],
      [1, 0.66, 1],
    );
  });

  [-1, 1].forEach((side) => {
    const [x, y] = [side * frame.shoulder[0], frame.shoulder[1]];
    const dome = (radius: number) =>
      new SphereGeometry(radius, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2);
    add(
      body,
      tones.shell,
      dome(0.09),
      [x + side * 0.01, y, 0],
      [0, 0, side * -0.3],
      [1.2, 0.85, 1.05],
    );
    add(
      body,
      tones.shell,
      dome(0.078),
      [x + side * 0.04, y - 0.04, 0],
      [0, 0, side * -0.65],
      [1.1, 0.7, 1],
    );
    add(
      body,
      tones.shell,
      new CylinderGeometry(0, 0.04, 0.19, 3),
      [x + side * 0.1, y + 0.08, -0.04],
      [0, 0, side * -0.75],
      [1, 1, 0.35],
    );
    add(body, tones.core, new SphereGeometry(0.01, 6, 4), [x + side * 0.17, y + 0.15, -0.04]);
  });
  add(
    body,
    tones.shell,
    new CylinderGeometry(0.19, 0.13, 0.17, 18, 1, true, Math.PI * 0.6, Math.PI * 0.8),
    [0, 0.42, -0.05],
  );
  add(
    body,
    tones.shell,
    new CylinderGeometry(0.19, 0.13, 0.17, 18, 1, true, Math.PI * 0.6, Math.PI * 0.8),
    [0, 0.42, -0.05],
    [0, 0, 0],
    [1, 1, 1],
    true,
  );

  add(head, tones.shell, new CylinderGeometry(0.05, 0.062, 0.07, 8), [0, -0.01, 0]);
  add(
    head,
    tones.shell,
    new SphereGeometry(0.14, 18, 12),
    [0, 0.105, 0],
    [0, 0, 0],
    [1, 0.9, 0.94],
  );
  add(head, tones.shell, new RoundedBoxGeometry(0.205, 0.09, 0.14, 2, 0.022), [0, 0.028, 0.045]);
  add(
    head,
    tones.shell,
    new CylinderGeometry(0.143, 0.141, 0.055, 20, 1, true, -1.05, 2.1),
    [0, 0.092, 0],
    [0, 0, 0],
    [1, 1, 0.97],
  );
  [-1, 1].forEach((side) => {
    add(
      head,
      tones.shell,
      new BoxGeometry(0.09, 0.022, 0.03),
      [side * 0.05, 0.135, 0.118],
      [0.2, side * 0.32, side * -0.28],
    );
    add(
      head,
      tones.shell,
      new CylinderGeometry(0.042, 0.042, 0.03, 12),
      [side * 0.137, 0.09, 0],
      [0, 0, Math.PI / 2],
    );
    add(
      head,
      tones.core,
      new TorusGeometry(0.026, 0.005, 4, 14),
      [side * 0.154, 0.09, 0],
      [0, Math.PI / 2, 0],
    );
    add(
      eyes,
      tones.core,
      new BoxGeometry(0.052, 0.017, 0.01),
      [side * 0.046, 0, 0],
      [0, side * 0.33, side * -0.26],
    );
  });
  [0, 1, 2].forEach((row) => {
    add(head, tones.voice, new BoxGeometry(0.1 - row * 0.018, 0.008, 0.01), [
      0,
      0.048 - row * 0.017,
      0.117,
    ]);
  });
  add(head, tones.shell, new TorusGeometry(0.09, 0.014, 6, 20), [0, 0.212, 0], [Math.PI / 2, 0, 0]);
  [0, 1, 2, 3, 4].forEach((spike) => {
    const angle = (spike / 5) * Math.PI * 2;
    const tall = spike === 0 ? 0.1 : 0.065;
    const lean = 0.28;
    const [x, z] = [Math.sin(angle) * 0.09, Math.cos(angle) * 0.09];
    add(
      head,
      tones.shell,
      new CylinderGeometry(0, 0.024, tall, 4),
      [x, 0.212 + tall / 2, z],
      [Math.cos(angle) * lean, 0, -Math.sin(angle) * lean],
    );
    add(head, tones.core, new SphereGeometry(spike === 0 ? 0.015 : 0.01, 6, 4), [
      x * 1.28,
      0.212 + tall,
      z * 1.28,
    ]);
  });

  rig.arms.forEach(({ side, shoulder, elbow, hand, fingers, thumb }) => {
    add(shoulder, tones.shell, new SphereGeometry(0.046, 10, 8), [0, 0, 0]);
    add(shoulder, tones.shell, new CylinderGeometry(0.036, 0.032, 0.145, 8), [0, -0.08, 0]);
    add(elbow, tones.shell, new SphereGeometry(0.037, 10, 8), [0, 0, 0]);
    add(elbow, tones.shell, new CylinderGeometry(0.04, 0.06, 0.13, 8), [0, -0.077, 0]);
    add(
      elbow,
      tones.shell,
      new TorusGeometry(0.06, 0.008, 4, 16),
      [0, -0.14, 0],
      [Math.PI / 2, 0, 0],
    );
    add(hand, tones.shell, new RoundedBoxGeometry(0.036, 0.07, 0.08, 2, 0.012), [0, -0.035, 0]);
    add(
      hand,
      side === 1 ? tones.charge : tones.otherCharge,
      new CircleGeometry(0.022, 12),
      [-0.019, -0.035, 0],
      [0, -Math.PI / 2, 0],
    );
    fingers.forEach(([knuckle, tip]) => {
      add(knuckle, tones.shell, new BoxGeometry(0.026, 0.04, 0.022), [0, -0.02, 0]);
      add(tip, tones.shell, new BoxGeometry(0.024, 0.034, 0.02), [0, -0.017, 0]);
    });
    add(thumb, tones.shell, new BoxGeometry(0.024, 0.042, 0.022), [0, -0.021, 0]);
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
    varying float vTone;
    varying float vHeight;
    void main() {
      mat4 carry = bones[int(bone + 0.5)];
      vec4 local = carry * vec4(position, 1.0);
      vec3 outward = normalize(mat3(carry) * normal);
      local.x += shift * (1.0 - step(0.022, abs(local.y - band)));
      if (bulge > 0.0) {
        float push = 0.0;
        for (int lump = 0; lump < 3; lump++) {
          vec3 from = local.xyz - lumps[lump];
          push += exp(-dot(from, from) / 0.007);
        }
        local.xyz += outward * push * bulge;
      }
      if (burst > 0.0) {
        float chance = fract(sin(dot(position, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        local.xyz += normalize(local.xyz - chest + 0.0001) * burst * (0.12 + chance * 0.55);
      }
      vec4 view = modelViewMatrix * local;
      vNormal = normalize(normalMatrix * outward);
      vView = -view.xyz;
      vLocal = local.xyz;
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
    void main() {
      float fade = smoothstep(base, base + 0.11, vHeight);
      gl_FragColor = vec4(0.01, 0.035, 0.08, 0.5 * fade * min(strength, 1.0) * (1.0 - burst));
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
    uniform float code;
    uniform float change;
    uniform float burst;
    uniform vec3 codeInk;
    uniform sampler2D letters;
    varying vec3 vNormal;
    varying vec3 vView;
    varying vec3 vLocal;
    varying float vTone;
    varying float vHeight;
    float chance(vec2 at) {
      return fract(sin(dot(at, vec2(127.1, 311.7))) * 43758.5453);
    }
    void main() {
      float facing = abs(dot(normalize(vNormal), normalize(vView)));
      float rim = pow(1.0 - facing, 2.0);
      float lit = 0.18 + rim * 1.25;
      float core = 0.0;
      if (vTone > 0.5) { lit = 2.4; core = 1.0; }
      if (vTone > 1.5) { lit = 0.35 + voice * 2.6; }
      if (vTone > 2.5) { lit = 0.25 + charge * 3.4 * step(0.0, zapper); }
      vec3 tint = mix(ink, hot, core * 0.65);
      if (vTone > 3.5) { lit = 1.0; tint = badge; }
      if (vTone > 4.5) { lit = 0.25 + charge * 3.4 * step(0.0, -zapper); tint = mix(ink, hot, 0.65); }
      float scan = 0.72 + 0.28 * step(0.5, fract(vHeight * 150.0 - time * 1.2));
      float fade = smoothstep(base, base + 0.11, vHeight);
      vec3 color = tint * lit * scan * fade * strength;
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
        head: [-0.5 + Math.sin(time * 22) * 0.06, 0, 0],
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
  const shade = new Mesh(
    figure.geometry,
    new ShaderMaterial({
      uniforms,
      vertexShader: shader.vertex,
      fragmentShader: shader.shade,
      transparent: true,
      depthWrite: false,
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

    return figure.localToWorld(out.copy(palm).applyMatrix4(zapping().hand.matrixWorld));
  };

  /** Picks the hand on a point's side to zap with, the overlord's left when there's no point. */
  const pick = (at: Vector3 | null) => {
    if (at === null) return;

    figure.updateWorldMatrix(true, false);
    figure.worldToLocal(aim.copy(at));
    zapper = aim.x < 0 ? 1 : 0;
  };

  const overlord: Overlord = {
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
    if (gaze === null) return clock < glanceUntil ? glance : [0, 0];

    figure.worldToLocal(aim.copy(gaze));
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
    const dancing = doing === 'idle' || doing === 'point' || doing === 'fist';
    const free = groove !== null && dancing ? boogieOf(groove, clock) : poseOf(doing, into, clock);
    const goal = held === null ? free : struggling(clock - heldAt, clock, held.struggle, held.code);
    figure.updateWorldMatrix(true, false);
    const [pitch, yaw] = lookOf();
    const quick = doing === 'zap' || target !== null || (groove !== null && dancing);
    const amount = standing ? 1 : ease(quick ? 16 : 9, step);
    const tipping = doing === 'laugh' ? 0 : 1;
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
    const blink = clock % 4.3 < 0.12 ? 0.1 : 1;
    const open = Math.min(1, goal.eyes) * blink;
    rig.eyes.scale.y += (open - rig.eyes.scale.y) * (standing ? 1 : ease(30, step));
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

      if (poked && !gone) {
        start('laugh', 2.2);
        speak(pokeLines[pokes % pokeLines.length] ?? '');
        pokes += 1;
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
      uniforms.bulge.value =
        held === null ? 0 : held.struggle * (1 - held.burst) * possessed.pushes;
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
