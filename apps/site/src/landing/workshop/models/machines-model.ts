import type { Spot } from '../kit/physics';
import {
  type Group,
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
  box,
  cable,
  cylinder,
  groupOf,
  lampOf,
  type Materials,
  part,
  ring,
  rounded,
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

/** A link of an arm, `length` long up its local height: an enamel shell over a dark spine with an edge-lit line down it, and a hose along its back. */
const linkOf = (materials: Materials, length: number, width: number) =>
  [
    part(rounded(width, length, width * 0.82, width * 0.36), materials.shell, [0, length / 2, 0]),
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
      part(rounded(0.24, 0.12, 0.2, 0.04), materials.shell, [0, 0.13, 0]),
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

interface ArmTask {
  readonly target: Vector3;
  readonly follow: number | null;
  readonly holding: boolean;
  readonly size: number;
  readonly seconds: number;
}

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
  { target, follow, holding, size, seconds }: ArmTask,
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

/** The kicker's model and the parts the scene moves: the push plate on its rod, and its lamp. */
export interface KickerModel {
  readonly group: Group;
  readonly ram: Group;
  readonly lamp: MeshStandardMaterial;
}

interface KickerPlace {
  readonly x: number;
  readonly y: number;
  readonly back: number;
}

/**
 * Builds the kicker behind the belt at `x`, its plate's face `back` deep behind the belt's middle:
 * a dark pneumatic cylinder on a bracket, banded in aluminium and lit along its top, with a
 * return spring round its rod's root, a pressure hose and a vent, and a rubber-faced push plate
 * that sweeps across the belt to push a failed build off its front. Its body and its ram are
 * each baked on their own.
 */
export const kickerModel = (materials: Materials, { x, y, back }: KickerPlace): KickerModel => {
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
    ...materials.surfaces.enamel,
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
