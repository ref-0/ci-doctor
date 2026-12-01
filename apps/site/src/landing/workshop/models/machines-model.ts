import type { Spot } from '../kit/physics';
import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  ConeGeometry,
  DoubleSide,
  type Group,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Vector3,
} from 'three';

import { canvasOf, drawNameplate, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import {
  bake,
  ball,
  beamLightOf,
  beamOf,
  box,
  cable,
  cylinder,
  everyFrame,
  groupOf,
  lampOf,
  type Materials,
  onePass,
  part,
  ring,
  rounded,
  shine,
  spring,
  ventOf,
} from '../kit/parts';

/** An arm's sizes: its pedestal's height, where its shoulder turns above the bench, its two links, and its palm, from the wrist to a build's top. */
const reach = { pedestal: 0.32, shoulder: 0.5, upper: 0.82, fore: 0.74, palm: 0.1 } as const;

/**
 * An arm's model and the joints the scene moves: the turret that turns toward its work, the
 * shoulder and elbow that bend, the wrist that keeps its grip pointing down and square to the
 * bench, the two fingers that open and close, its lamp, and where its grip is heading and how
 * closed it is, eased frame to frame.
 */
export interface ArmModel {
  readonly group: Group;
  readonly turret: Group;
  readonly shoulder: Group;
  readonly elbow: Group;
  readonly wrist: Group;
  readonly grip: Group;
  readonly fingers: readonly [Group, Group];
  readonly lamp: MeshStandardMaterial;
  readonly aim: Vector3;
  closed: number;
}

/** Industrial enamel for an arm's links: the workers' off-white, glossy, so arms and robots read as one family. */
const enamel = new MeshPhysicalMaterial({
  color: '#ebe7de',
  roughness: 0.36,
  clearcoat: 1,
  clearcoatRoughness: 0.14,
});

/** A link of an arm, `length` long up its local height: an enamel shell over a dark spine with an edge-lit line down it, and a hose along its back. */
const linkOf = (materials: Materials, length: number, width: number) =>
  [
    part(rounded(width, length, width * 0.82, width * 0.36), enamel, [0, length / 2, 0]),
    part(rounded(width * 0.5, length * 0.7, 0.02, 0.008), materials.graphite, [
      0,
      length / 2,
      (width * 0.82) / 2 + 0.004,
    ]),
    part(box(0.006, length * 0.56, 0.004), materials.trim, [
      0,
      length / 2,
      (width * 0.82) / 2 + 0.015,
    ]),
    part(cylinder(0.012, 0.012, length * 0.86, 8), materials.rubber, [
      width / 2 + 0.012,
      length / 2,
      -0.02,
    ]),
  ] as const;

/** A joint's knuckle: a dark drum across the arm, with machined caps. */
const knuckleOf = (materials: Materials, radius: number, width: number) =>
  [
    part(cylinder(radius, radius, width, 28), materials.graphite, [0, 0, 0], [0, 0, Math.PI / 2]),
    ...[-1, 1].map((side) =>
      part(
        cylinder(radius * 0.62, radius * 0.62, 0.012, 24),
        materials.aluminium,
        [(side * (width + 0.012)) / 2, 0, 0],
        [0, 0, Math.PI / 2],
      ),
    ),
  ] as const;

/**
 * Builds an arm on its pedestal at `base`: a dark pedestal bolted to the floor with a steel coil
 * round its foot, an edge-lit ring and a cable climbing it, a turret with a lamp ring and vents,
 * two enamel links on dark knuckles, each lit down its spine, and a two-fingered grip. Each part
 * that moves as one, from the pedestal to each finger, is baked on its own, its next joint left
 * to turn.
 */
export const armModel = (materials: Materials, base: Spot): ArmModel => {
  const lamp = lampOf();
  const fingerOf = (side: number) =>
    groupOf(
      [
        part(rounded(0.03, 0.17, 0.13, 0.01), materials.graphite, [0, -0.085, 0]),
        part(rounded(0.012, 0.1, 0.1, 0.004), materials.rubber, [-side * 0.018, -0.11, 0]),
      ],
      [side * 0.28, -reach.palm + 0.02, 0],
    );
  const [left, right] = [fingerOf(-1), fingerOf(1)];

  const grip = groupOf([
    part(rounded(0.5, 0.04, 0.14, 0.012), materials.aluminium, [0, -reach.palm + 0.02, 0]),
    part(cylinder(0.05, 0.06, 0.07, 20), materials.graphite, [0, -0.035, 0]),
    left,
    right,
  ]);
  const wrist = groupOf([...knuckleOf(materials, 0.055, 0.12), grip], [0, reach.fore, 0]);
  const elbow = groupOf(
    [...knuckleOf(materials, 0.075, 0.16), ...linkOf(materials, reach.fore, 0.11), wrist],
    [0, reach.upper, 0],
  );
  const shoulder = groupOf(
    [...knuckleOf(materials, 0.09, 0.2), ...linkOf(materials, reach.upper, 0.14), elbow],
    [0, reach.shoulder - reach.pedestal, 0],
  );
  const turret = groupOf(
    [
      part(cylinder(0.17, 0.19, 0.08, 32), materials.graphite, [0, 0.04, 0]),
      part(ring(0.175, 0.012), lamp, [0, 0.082, 0], [Math.PI / 2, 0, 0]),
      part(rounded(0.24, 0.12, 0.2, 0.04), enamel, [0, 0.13, 0]),
      groupOf([ventOf(materials, 0.16, 0.06, 4)], [0, 0.13, -0.101], [0, Math.PI, 0]),
      shoulder,
    ],
    [0, reach.pedestal, 0],
  );
  const bolts = Array.from({ length: 6 }, (_, index) => {
    const angle = (index / 6) * Math.PI * 2;

    return part(cylinder(0.016, 0.016, 0.02, 6), materials.steel, [
      Math.cos(angle) * 0.2,
      0.03,
      Math.sin(angle) * 0.2,
    ]);
  });
  const group = groupOf(
    [
      part(cylinder(0.25, 0.26, 0.04, 36), materials.graphite, [0, 0.02, 0]),
      ...bolts,
      part(cylinder(0.13, 0.15, reach.pedestal - 0.04, 28), materials.graphite, [
        0,
        reach.pedestal / 2 + 0.02,
        0,
      ]),
      part(
        ring(0.14, 0.01),
        materials.aluminium,
        [0, reach.pedestal - 0.03, 0],
        [Math.PI / 2, 0, 0],
      ),
      part(ring(0.142, 0.005), materials.trim, [0, reach.pedestal * 0.55, 0], [Math.PI / 2, 0, 0]),
      part(spring(0.17, 0.012, 0.1, 4), materials.steel, [0, 0.1, 0]),
      part(
        cable(
          [
            [0.12, 0.05, -0.12],
            [0.15, reach.pedestal * 0.4, -0.1],
            [0.13, reach.pedestal - 0.02, -0.11],
          ],
          0.012,
        ),
        materials.rubber,
      ),
      turret,
    ],
    [base.x, 0, base.z],
  );

  [
    [group, turret],
    [turret, shoulder],
    [shoulder, elbow],
    [elbow, wrist],
    [wrist, grip],
    [grip, left, right],
    [left],
    [right],
  ].forEach(([limb, ...joints]) => {
    if (limb !== undefined) bake(limb, joints);
  });

  return {
    group,
    turret,
    shoulder,
    elbow,
    wrist,
    grip,
    fingers: [left, right],
    lamp,
    aim: new Vector3(base.x, 0.9, base.z + 0.6),
    closed: 0,
  };
};

/**
 * Poses an arm to hold a build at `target`, the build's middle, or to hover there ready to: it
 * eases its aim toward the target at the `follow` rate, or keeps right on it, given none, as while
 * it carries a build; turns its turret, bends shoulder and elbow to put its palm on
 * the build's top, keeps its grip pointing down and square to the bench, and closes or opens its
 * fingers on a build `size` wide.
 */
export const poseArm = (
  arm: ArmModel,
  base: Spot,
  {
    target,
    follow,
    holding,
    size,
    seconds,
  }: {
    readonly target: Vector3;
    readonly follow: number | null;
    readonly holding: boolean;
    readonly size: number;
    readonly seconds: number;
  },
) => {
  arm.aim.lerp(target, follow === null ? 1 : 1 - Math.exp(-follow * seconds));
  arm.closed += ((holding ? 1 : 0) - arm.closed) * (1 - Math.exp(-16 * seconds));

  const [dx, dz] = [arm.aim.x - base.x, arm.aim.z - base.z];
  const turn = Math.atan2(dx, dz);
  const across = Math.hypot(dx, dz);
  const up = arm.aim.y + size / 2 + reach.palm - reach.shoulder;
  const span = Math.min(reach.upper + reach.fore - 0.001, Math.max(0.05, Math.hypot(across, up)));
  const toward = Math.atan2(across, up);
  const bend = Math.acos(
    Math.max(
      -1,
      Math.min(1, (reach.upper ** 2 + span ** 2 - reach.fore ** 2) / (2 * reach.upper * span)),
    ),
  );
  const upper = toward - bend;
  const fore =
    Math.atan2(across - reach.upper * Math.sin(upper), up - reach.upper * Math.cos(upper)) - upper;

  arm.turret.rotation.y = turn;
  arm.shoulder.rotation.x = upper;
  arm.elbow.rotation.x = fore;
  arm.wrist.rotation.x = -(upper + fore);
  arm.grip.rotation.y = -turn;
  arm.fingers.forEach((finger, index) => {
    finger.position.x = (index === 0 ? -1 : 1) * (size / 2 + 0.03 + (1 - arm.closed) * 0.07);
  });
};

/**
 * A drone and the parts the scene moves: the drone, its four rotors, the cone of light the gate's
 * drone reads each build with and that cone's material, and the lamp on its nose.
 */
export interface DroneModel {
  readonly group: Group;
  readonly rotors: ReadonlyArray<Group>;
  readonly beam: Group;
  readonly light: MeshBasicMaterial;
  readonly lamp: MeshStandardMaterial;
  /**
   * Lights its red nav LEDs and sweeps its laser down, at the page's clock, `on` from 0, dark, to
   * 1, full. Until the scene first calls it, the drone runs it itself at full.
   */
  readonly glow: (clock: number, on: number) => void;
}

/** What a drone does: the gate's scanner, the camera filming the floor, or the courier flying parts round it. */
export type DroneKind = 'scanner' | 'camera' | 'courier';

/** The red of a drone's nav LEDs and its laser. */
const navRed = '#ff2418';

/** How far a drone's laser reaches down before it fades out; the floor cuts it short. */
const laserReach = 2.6;

/** Brown card and pale tape, for the courier's parcel. */
const parcel = new MeshStandardMaterial({ color: '#b7895a', roughness: 0.9 });

/** The pale tape round the courier's parcel. */
const tape = new MeshStandardMaterial({ color: '#e8dcc4', roughness: 0.6 });

/**
 * What a drone carries under it by its kind: the scanner nothing but its eye; the camera a
 * gimbal, a dark ball holding a lens that looks ahead; the courier a taped parcel on a short
 * strap.
 */
const payloadOf = (materials: Materials, kind: DroneKind) => {
  switch (kind) {
    case 'scanner':
      return [];
    case 'camera':
      return [
        part(cylinder(0.012, 0.012, 0.04, 8), materials.graphite, [0, -0.07, 0.02]),
        part(ball(0.045), materials.graphite, [0, -0.11, 0.02]),
        part(
          cylinder(0.024, 0.028, 0.04, 16),
          materials.graphite,
          [0, -0.11, 0.07],
          [Math.PI / 2, 0, 0],
        ),
        part(ball(0.02), materials.glass, [0, -0.11, 0.09]),
      ];
    case 'courier':
      return [
        part(cylinder(0.006, 0.006, 0.1, 6), materials.rubber, [0, -0.1, 0]),
        part(rounded(0.16, 0.12, 0.14, 0.012), parcel, [0, -0.2, 0]),
        part(rounded(0.165, 0.03, 0.145, 0.006), tape, [0, -0.2, 0]),
      ];
  }
};

/**
 * Builds a drone: a small enamel body with a dark glass eye looking down, four arms with guarded
 * rotors, landing skids, what its kind carries, and a cone of light under it that the scene shows
 * while the gate's drone reads a build. Its still parts are baked, and each rotor's blades.
 */
export const droneModel = (materials: Materials, ink: string, kind: DroneKind): DroneModel => {
  const blur = new MeshBasicMaterial({
    color: '#c9ccce',
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    side: DoubleSide,
    ...onePass,
  });
  const lamp = lampOf();
  const rotors = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].map(([x = 0, z = 0]) => {
    const blades = groupOf([
      part(rounded(0.2, 0.006, 0.026, 0.003), materials.graphite),
      part(rounded(0.026, 0.006, 0.2, 0.003), materials.graphite),
      part(new CircleGeometry(0.11, 24), blur, [0, 0.002, 0], [-Math.PI / 2, 0, 0]),
    ]);
    blades.position.set(x * 0.2, 0.05, z * 0.2);

    return blades;
  });
  const light = new MeshBasicMaterial({
    color: ink,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: DoubleSide,
    ...onePass,
    blending: AdditiveBlending,
  });
  const beam = groupOf([part(new ConeGeometry(0.3, 0.8, 32, 1, true), light, [0, -0.45, 0])]);
  const nav = new MeshBasicMaterial({
    color: new Color(navRed).multiplyScalar(3),
    toneMapped: false,
  });
  const ray = beamLightOf(navRed);
  const laser = beamOf(laserReach, 0.0035, 0.006, ray);
  const sweep = groupOf([laser], [0, -0.08, 0.06]);
  let driven = false;
  const glow = (clock: number, on: number) => {
    const blink = (clock * 0.8) % 1;
    const strobe = blink < 0.06 || (blink > 0.16 && blink < 0.22) ? 1 : 0.35;
    nav.color.set(navRed).multiplyScalar(on * (0.6 + strobe * 2.8));
    sweep.rotation.x = Math.sin(clock * 1.9) * 0.42;
    sweep.rotation.z = Math.sin(clock * 0.7) * 0.2;
    shine(ray, on * 1.6);
  };

  everyFrame(laser, (clock) => {
    if (!driven) glow(clock, 1);
  });
  const group = groupOf([
    part(rounded(0.24, 0.1, 0.24, 0.05), enamel),
    part(rounded(0.16, 0.03, 0.16, 0.015), materials.graphite, [0, 0.06, 0]),
    part(ball(0.05), materials.glass, [0, -0.05, 0.02]),
    part(ring(0.05, 0.008), materials.aluminium, [0, -0.04, 0.02], [Math.PI / 2, 0, 0]),
    part(ball(0.014), lamp, [0, 0.02, 0.123]),
    ...[
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].flatMap(([x = 0, z = 0]) => [
      part(
        rounded(0.2, 0.024, 0.03, 0.01),
        materials.graphite,
        [x * 0.1, 0.03, z * 0.1],
        [0, Math.atan2(-z, x), 0],
      ),
      part(ring(0.115, 0.008), materials.graphite, [x * 0.2, 0.05, z * 0.2], [Math.PI / 2, 0, 0]),
      part(cylinder(0.02, 0.02, 0.03, 12), materials.graphite, [x * 0.2, 0.035, z * 0.2]),
    ]),
    ...[-1, 1].map((side) =>
      part(rounded(0.012, 0.012, 0.22, 0.005), materials.aluminium, [side * 0.08, -0.08, 0]),
    ),
    ...[
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ].map(([x = 0, z = 0]) => part(ball(0.009), nav, [x * 0.2, 0.012, z * 0.2])),
    part(box(0.12, 0.006, 0.006), materials.trim, [0, 0.02, 0.122]),
    part(cylinder(0.012, 0.012, 0.016, 10), materials.graphite, [0, -0.072, 0.06]),
    part(ball(0.006), nav, [0, -0.08, 0.06]),
    sweep,
    ...rotors,
    ...payloadOf(materials, kind),
    beam,
  ]);
  group.rotation.order = 'YXZ';
  bake(group, [sweep, beam, ...rotors]);
  rotors.forEach((blades) => bake(blades));

  return {
    group,
    rotors,
    beam,
    light,
    lamp,
    glow: (clock, on) => {
      driven = true;
      glow(clock, on);
    },
  };
};

/** The kicker's model and the parts the scene moves: the push plate on its rod, and its lamp. */
export interface KickerModel {
  readonly group: Group;
  readonly ram: Group;
  readonly lamp: MeshStandardMaterial;
}

/**
 * Builds the kicker behind the belt at `x`, its plate's face `back` deep behind the belt's middle:
 * a dark pneumatic cylinder on a bracket, banded in aluminium and lit along its top, with a
 * return spring round its rod's root, a pressure hose and a vent, and a rubber-faced push plate
 * that sweeps across the belt to push a failed build off its front. Its body and its ram are
 * each baked on their own.
 */
export const kickerModel = (
  materials: Materials,
  { x, y, back }: { readonly x: number; readonly y: number; readonly back: number },
): KickerModel => {
  const lamp = lampOf();
  const ram = groupOf([
    part(cylinder(0.018, 0.018, 1.1, 12), materials.steel, [0, 0, -0.55], [Math.PI / 2, 0, 0]),
    part(rounded(0.34, 0.26, 0.04, 0.015), materials.aluminium, [0, 0, 0.02]),
    part(rounded(0.3, 0.22, 0.012, 0.006), materials.rubber, [0, 0, 0.044]),
  ]);
  const group = groupOf(
    [
      part(
        cylinder(0.055, 0.055, 0.42, 20),
        materials.graphite,
        [0, 0, -0.42],
        [Math.PI / 2, 0, 0],
      ),
      part(ring(0.058, 0.01), materials.aluminium, [0, 0, -0.22]),
      part(ring(0.058, 0.01), materials.aluminium, [0, 0, -0.62]),
      part(rounded(0.16, 0.05, 0.5, 0.012), materials.graphite, [0, -0.08, -0.42]),
      part(rounded(0.12, y - 0.1, 0.12, 0.02), materials.graphite, [
        0,
        -(y - 0.1) / 2 - 0.08,
        -0.5,
      ]),
      part(ball(0.018), lamp, [0, 0.07, -0.4]),
      part(box(0.006, 0.004, 0.3), materials.trim, [0, 0.056, -0.42]),
      part(spring(0.032, 0.006, 0.12, 6), materials.steel, [0, 0, -0.15], [Math.PI / 2, 0, 0]),
      groupOf([ventOf(materials, 0.1, 0.05, 3)], [0.056, 0, -0.5], [0, Math.PI / 2, 0]),
      part(
        cable(
          [
            [-0.05, 0.02, -0.6],
            [-0.1, -0.04, -0.55],
            [-0.06, -0.08, -0.48],
          ],
          0.01,
        ),
        materials.rubber,
      ),
      ram,
    ],
    [x, y, back],
  );

  return { group: bake(group, [bake(ram)]), ram, lamp };
};

/**
 * The cache press's model and the parts the scene moves: its head, which comes down on a build to
 * stamp it, the stamp's inked face, the eye that looks each build up as it passes under, its lamp,
 * and its name plate.
 */
export interface PressModel {
  readonly group: Group;
  readonly head: Group;
  readonly ink: MeshStandardMaterial;
  readonly eye: MeshStandardMaterial;
  readonly lamp: MeshStandardMaterial;
  readonly plate: MeshStandardMaterial;
}

/**
 * Where the press hangs: across, where its head rests, over the belt's middle, from the back
 * wall's face.
 */
export interface PressPlaces {
  readonly press: { readonly x: number; readonly rest: number };
  readonly belt: { readonly z: number };
  readonly wall: { readonly z: number };
}

/**
 * Builds the cache press, hung on the back wall between two windows: a dark plate bolted to the
 * wall, an arm in safety paint reaching out over the belt on a brace, a dark cylinder at its end,
 * and the head that slides out of it, a steel ram in a return spring, an edge-lit aluminium platen
 * and a rubber stamp. A hose runs from the wall plate along the arm, and its cylinder is vented. Its eye
 * looks down at the belt before the head, its lamp sits on the arm, and its name plate faces the
 * floor. Its body and its head are each baked on their own.
 */
export const pressModel = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  { press, belt, wall }: PressPlaces,
): PressModel => {
  const paint = new MeshPhysicalMaterial({
    color: inks.attention,
    roughness: 0.42,
    clearcoat: 0.6,
    clearcoatRoughness: 0.3,
  });
  const [ink, eye, lamp] = [lampOf(), lampOf(), lampOf()];
  const sign = canvasOf(256, 96);
  drawNameplate(sign.context, inks, { words: 'CACHE', ink: inks.done });
  const signTexture = textureOf(sign.canvas, anisotropy);
  const plate = new MeshStandardMaterial({
    map: signTexture,
    emissiveMap: signTexture,
    emissive: '#ffffff',
    emissiveIntensity: 0.5,
    metalness: 0.2,
    roughness: 0.3,
  });
  const reach = belt.z + 0.12 - wall.z;
  const brace = Math.hypot(0.4, 0.44);
  const head = groupOf(
    [
      part(rounded(0.3, 0.02, 0.3, 0.008), ink, [0, 0.01, 0]),
      part(rounded(0.34, 0.06, 0.34, 0.02), materials.aluminium, [0, 0.05, 0]),
      part(cylinder(0.026, 0.026, 0.34, 12), materials.steel, [0, 0.25, 0]),
      part(spring(0.05, 0.009, 0.16, 6), materials.steel, [0, 0.16, 0]),
      part(box(0.3, 0.005, 0.006), materials.trim, [0, 0.05, 0.172]),
    ],
    [0, press.rest, belt.z],
  );
  const group = groupOf(
    [
      part(rounded(0.26, 0.62, 0.04, 0.015), materials.graphite, [0, 1.08, wall.z + 0.02]),
      ...[0.86, 1.3].map((y) =>
        part(
          cylinder(0.014, 0.014, 0.012, 6),
          materials.steel,
          [0, y, wall.z + 0.045],
          [Math.PI / 2, 0, 0],
        ),
      ),
      part(rounded(0.18, 0.15, reach, 0.03), paint, [0, 1.42, wall.z + reach / 2]),
      part(
        rounded(0.1, 0.06, brace, 0.02),
        paint,
        [0, 1.13, wall.z + 0.22],
        [-Math.atan2(0.4, 0.44), 0, 0],
      ),
      part(cylinder(0.1, 0.1, 0.22, 24), materials.graphite, [0, 1.24, belt.z]),
      part(ring(0.101, 0.008), materials.aluminium, [0, 1.15, belt.z], [Math.PI / 2, 0, 0]),
      part(ring(0.102, 0.004), materials.trim, [0, 1.33, belt.z], [Math.PI / 2, 0, 0]),
      groupOf([ventOf(materials, 0.08, 0.1, 4)], [0, 1.24, belt.z + 0.1]),
      part(box(0.006, 0.004, reach - 0.1), materials.trim, [0.091, 1.42, wall.z + reach / 2]),
      part(
        cable(
          [
            [0.1, 1.3, wall.z + 0.05],
            [0.12, 1.36, wall.z + reach * 0.4],
            [0.11, 1.34, belt.z - 0.04],
          ],
          0.011,
        ),
        materials.rubber,
      ),
      part(rounded(0.26, 0.11, 0.012, 0.01), materials.graphite, [0, 1.42, wall.z + reach + 0.004]),
      part(new PlaneGeometry(0.23, 0.086), plate, [0, 1.42, wall.z + reach + 0.011]),
      part(rounded(0.05, 0.05, 0.05, 0.01), materials.graphite, [-0.22, 1.33, belt.z]),
      part(ball(0.016), eye, [-0.22, 1.3, belt.z]),
      part(rounded(0.15, 0.025, 0.035, 0.01), materials.graphite, [-0.155, 1.36, belt.z]),
      part(ball(0.022), lamp, [0, 1.52, wall.z + reach - 0.12]),
      head,
    ],
    [press.x, 0, 0],
  );

  return { group: bake(group, [bake(head)]), head, ink, eye, lamp, plate };
};
