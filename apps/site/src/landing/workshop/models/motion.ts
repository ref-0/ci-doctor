import { Euler, type Group, MathUtils, Quaternion, Vector3 } from 'three';

import { type Aloft, floating } from '../kit/coat-flight';
import type { Joints, Trade } from './robot-model';
import type { Face } from '../kit/drawings';
import type { Vec } from '../kit/physics';

/**
 * What a robot is doing with its body: working through its job, held by the visitor, flying after
 * a throw or a knock, down where it landed, getting up, sinking down the bin's elevator shaft
 * to main after the visitor dropped it in, or below, in the stop between the workshop and main,
 * when the visitor followed it down; or, for the coated robot let go by the visitor, aloft under
 * its own power, on the flight in `aloft`.
 */
export type Mode = 'active' | 'held' | 'flying' | 'down' | 'rising' | 'sinking' | 'below' | 'aloft';

/**
 * What a robot's arms, legs and head do, played by the scene: walking, carrying, each kind of
 * work, the little reactions, the dance moves, being held, thrown, down and getting up, bowing,
 * floating in the paddling pool, cowering under a raised hammer, and holding its hands up; and
 * the coated robot's ways aloft: hovering, flying fist first, drifting down and settling on its
 * feet.
 */
export type Motion =
  | 'stand'
  | 'walk'
  | 'run'
  | 'reach'
  | 'hammer'
  | 'wrench'
  | 'scan'
  | 'oil'
  | 'weld'
  | 'poke'
  | 'read'
  | 'type'
  | 'hop'
  | 'wave'
  | 'highFive'
  | 'shake'
  | 'groove'
  | 'bot'
  | 'twirl'
  | 'disco'
  | 'flail'
  | 'dangle'
  | 'tumble'
  | 'lie'
  | 'rise'
  | 'bow'
  | 'sweep'
  | 'float'
  | 'cower'
  | 'handsUp'
  | 'hover'
  | 'soar'
  | 'drift'
  | 'alight';

/**
 * A robot as its model moves: who it is, its body, which way it faces, how it's getting on and
 * for how long, what its arms, legs and head do and for how long, whether it carries anything,
 * and its face and for how long.
 */
export interface Mover {
  readonly id: number;
  readonly trade: Trade;
  readonly body: { readonly position: Vec; readonly velocity: Vec; readonly grounded: boolean };
  readonly heading: number;
  readonly mode: Mode;
  readonly modeFor: number;
  readonly motion: Motion;
  readonly motionFor: number;
  readonly carrying: { readonly kind: 'tool' | 'crate' | 'upgrade' } | null;
  readonly face: Face;
  readonly faceFor: number;
}

/** Keep a carried build below the chin and clear of belts, aprons and raised boots. */
export const cradle = { out: 0.404, high: 0.014, back: 0.044 } as const;

/** A point shared by both palms, their distance behind and off the box, and the give on impact. */
export interface CatchPose {
  readonly at: Vec;
  readonly yaw: number;
  readonly weight: number;
  readonly spread: number;
  readonly back: number;
  readonly dip: number;
  readonly nod: number;
}

const inChest = new Vector3();

/** Solve in the moving torso's frame, so a nod or a crouch never pulls a hand off its mark. */
const reachTo = (model: Joints, index: 0 | 1, target: Vector3, weight: number, limit: number) => {
  const arm = model.arms[index];
  const { socket } = model.grips[index];
  const { x, y, z } = target.sub(arm.position);
  const depth = Math.hypot(y, z);
  const length = MathUtils.clamp(Math.hypot(x, depth), 0.15, limit);
  arm.rotation.x = MathUtils.lerp(arm.rotation.x, Math.atan2(-z, -y), weight);
  arm.rotation.z = MathUtils.lerp(arm.rotation.z, Math.atan2(x, depth), weight);
  socket.position.y = MathUtils.lerp(socket.position.y, -length, weight);
};

/** Seconds into a high-five when the two open palms touch. */
export const clapAt = 0.53;

/** The two robots raise opposite arms. Leave one palm's thickness between the wrists. */
const meetPalms = (model: Joints, robot: Mover, partner: Vec, side: number) => {
  const t = robot.motionFor;
  const weight = MathUtils.smoothstep(t, 0.28, clapAt) * (1 - MathUtils.smoothstep(t, 0.64, 0.9));
  if (!weight) return;

  const here = robot.body.position;
  const yaw = Math.atan2(partner.x - here.x, partner.z - here.z);
  const x = Math.sin(yaw);
  const z = Math.cos(yaw);
  const index = side < 0 ? 0 : 1;
  inChest.set(
    (here.x + partner.x) / 2 + side * 0.32 * z - 0.04 * x,
    (here.y + partner.y) / 2 + 0.325,
    (here.z + partner.z) / 2 - side * 0.32 * x - 0.04 * z,
  );
  reachTo(model, index, model.bob.worldToLocal(inChest), weight, 0.54);
  const arm = model.arms[index].rotation;
  const wrist = model.grips[index].palm.rotation;
  // Undo shoulder splay first, then the forward swing. Fingers point up through impact.
  wrist.z = MathUtils.lerp(wrist.z, -arm.z, weight);
  wrist.x = MathUtils.lerp(wrist.x, -Math.PI - arm.x - model.bob.rotation.x, weight);
};

/** Stretch just the metal tube under the cuff. The palm stays the same size. */
const extend = ({ sleeve, socket }: Joints['grips'][number]) => {
  sleeve.scale.y = Math.max(1, (-socket.position.y - 0.14) / 0.126);
};

const steering = new Quaternion();

const atLever = new Quaternion();

const handTurns = [
  new Quaternion().setFromEuler(new Euler(-Math.PI / 2, Math.PI / 2, 0)),
  new Quaternion().setFromEuler(new Euler(-Math.PI / 2, -Math.PI / 2, 0)),
] as const;

/** Ride the actual tilted deck. Match each palm to its lever after posing the shoulders. */
export const steer = (
  model: Joints,
  deck: Group,
  handles: readonly [Group, Group],
  feet: number,
) => {
  deck.localToWorld(model.root.position.set(0, feet + 0.009, 0));
  deck.getWorldQuaternion(model.root.quaternion);

  for (const index of [0, 1] as const) {
    const side = index === 0 ? -1 : 1;
    const handle = handles[index];
    const target = handle.localToWorld(inChest.set(side * 0.044, 0, -0.036));
    reachTo(model, index, model.bob.worldToLocal(target), 1, 0.46);

    const grip = model.grips[index];
    const { palm, knuckles, thumb, socket } = grip;
    // Leave the axis through the fingers parallel to the grip as it rocks back and forth.
    socket.getWorldQuaternion(steering).invert();
    handle.getWorldQuaternion(atLever);
    palm.quaternion.copy(steering).multiply(atLever).multiply(handTurns[index]);
    knuckles.rotation.x = -1.36;
    knuckles.position.y = -0.039;
    thumb.position.z = 0.048;
    thumb.rotation.set(-0.8, 0, -side * 0.8);
    extend(grip);
  }
};

const palmUp = new Quaternion().setFromEuler(new Euler(Math.PI, 0, 0));

/** Reach around the helmet, palms up. Rotate the wrists back into the frame of
 * the landing bars so a banking drone never twists the fingers off their grips. */
export const holdRails = (model: Joints, handles: readonly [Group, Group], weight: number) => {
  for (const index of [0, 1] as const) {
    const side = index === 0 ? -1 : 1;
    const handle = handles[index];
    const arm = model.arms[index];
    const grip = model.grips[index];
    const { socket, palm, knuckles, thumb } = grip;
    const target = handle.localToWorld(inChest.set(0, -0.038, 0.029));
    const { x, y, z } = model.bob.worldToLocal(target).sub(arm.position);
    const blend = (from: number, to: number) => MathUtils.lerp(from, to, weight);
    // Swing out to the sides first, avoiding a full turn when the wrist passes overhead.
    arm.rotation.x = blend(arm.rotation.x, Math.atan2(z, y));
    arm.rotation.z = blend(
      arm.rotation.z,
      side * (Math.PI - Math.atan2(side * x, Math.hypot(y, z))),
    );
    socket.position.y = blend(socket.position.y, -Math.hypot(x, y, z));
    socket.getWorldQuaternion(steering).invert();
    handle.getWorldQuaternion(atLever);
    palm.quaternion.slerp(steering.multiply(atLever).multiply(palmUp), weight);
    knuckles.rotation.x = blend(knuckles.rotation.x, -1.4);
    knuckles.position.y = blend(knuckles.position.y, -0.039);
    thumb.position.z = blend(thumb.position.z, 0.05);
    thumb.rotation.x = blend(thumb.rotation.x, -0.78);
    thumb.rotation.z = blend(thumb.rotation.z, -side * 0.8);
    extend(grip);
  }
};

/** Wrap both gloves round the lower edges while the book slides out and unfolds. */
export const holdBook = (model: Joints, left: Vector3, right: Vector3, weight: number) => {
  for (const index of [0, 1] as const) {
    const side = index === 0 ? -1 : 1;
    const at = model.bob.worldToLocal(inChest.copy(index === 0 ? left : right));
    at.x += side * 0.036;
    at.y -= 0.012;
    at.z -= 0.042;
    reachTo(model, index, at, weight, 0.57);
    const grip = model.grips[index];
    const { palm, knuckles, thumb } = grip;
    palm.rotation.x = MathUtils.lerp(palm.rotation.x, 0, weight);
    palm.rotation.y = MathUtils.lerp(palm.rotation.y, (-side * Math.PI) / 2, weight);
    knuckles.rotation.x = MathUtils.lerp(knuckles.rotation.x, -0.5, weight);
    thumb.position.z = MathUtils.lerp(thumb.position.z, 0.039, weight);
    thumb.rotation.z = MathUtils.lerp(thumb.rotation.z, side * 0.22, weight);
    extend(grip);
  }
};

const steadyHands = (model: Joints, capture: CatchPose | null) => {
  const weight = capture?.weight ?? 0;

  for (const index of [0, 1] as const) {
    const { palm, knuckles, thumb } = model.grips[index];

    if (weight && capture !== null) {
      const side = index === 0 ? -1 : 1;
      const { at, yaw, back } = capture;
      const offset = side * (0.239 + capture.spread);
      inChest.set(
        at.x + Math.cos(yaw) * offset - Math.sin(yaw) * back,
        at.y - 0.03,
        at.z - Math.sin(yaw) * offset - Math.cos(yaw) * back,
      );
      reachTo(model, index, model.bob.worldToLocal(inChest), weight, 0.46);
      const blend = (from: number, to: number) => MathUtils.lerp(from, to, weight);
      palm.rotation.x = blend(palm.rotation.x, 0);
      palm.rotation.y = blend(palm.rotation.y, (-side * Math.PI) / 2);
      palm.rotation.z = blend(palm.rotation.z, 0);
      const close = MathUtils.clamp(1 - capture.spread / 0.055, 0, 1);
      knuckles.rotation.x = blend(knuckles.rotation.x, -0.26 * close);
      thumb.position.z = blend(thumb.position.z, 0.013 + 0.013 * close);
      thumb.rotation.z = blend(thumb.rotation.z, side * (1.15 - 0.67 * close));
    }

    extend(model.grips[index]);
  }
};

/** Tilt the working end of each tool. Lift a hammer out to the side to clear the helmet. */
const toolTilt = (motion: Motion, arm: Swing) => {
  if (motion === 'weld') return 1.33;

  if (motion === 'hammer') return MathUtils.clamp(-arm.x - 1.18, 0.42, 1.32);

  if (motion === 'poke') return 0.92;

  if (motion === 'scan') return -0.24;

  return 0.21;
};

/** The hand opens as a unit for a greeting. The palm turns in to rest or support a load. */
const poseGloves = (
  model: Joints,
  robot: Mover,
  pose: Pose,
  rate: number,
  seconds: number,
  waving: boolean,
) => {
  const { motion, carrying } = robot;
  const crate = carrying?.kind === 'crate';

  model.grips.forEach(({ socket, palm, knuckles, thumb }, index) => {
    const right = index === 1;
    const side = right ? 1 : -1;
    const arm = right ? pose.right : pose.left;
    const highFive = motion === 'highFive' && arm.x < -1.8;
    const wave = (motion === 'wave' || waving) && Math.abs(arm.z) > 1.4;
    const raised = wave || motion === 'handsUp' || motion === 'flail' || motion === 'dangle';
    const tool = right && (carrying?.kind === 'tool' || motion === 'weld');
    let close = 0.72;
    let twist = -side * 1.48;
    let tilt = 0;
    let bend = 0;
    let length = 0.16;

    if (crate) {
      length = 0.371;
      close = 0.24;
      twist = (-side * Math.PI) / 2;
    } else if (tool) {
      close = 0.99;
      const upright = motion !== 'hammer' && motion !== 'weld' && motion !== 'poke';
      twist = upright ? -1.03 : -Math.PI / 2;
      length = upright ? 0.208 : 0.174;
      bend = toolTilt(motion, arm);
    } else if (raised) {
      close = 0;
      twist = 0;
      tilt = side * Math.max(0, 2.73 - Math.abs(arm.z)) * 0.67;
      // A passing wave is forward of the cheek so a partner can see the palm in profile.
      length = waving ? 0.255 : 0.173;
      bend = waving ? 0.76 : 0;
    } else if (highFive) {
      close = 0;
      twist = -side * Math.PI;
      bend = -0.5;
    } else if (motion === 'read' || motion === 'reach' || motion === 'type') {
      close = 0.34;
      twist = -side * 1.12;
    } else if (motion === 'run' || motion === 'soar') close = 0.96;

    socket.position.y = ease(socket.position.y, -length, rate, seconds);
    const order = highFive ? 'ZXY' : 'XYZ';
    if (palm.rotation.order !== order) palm.rotation.order = order;
    palm.rotation.x = ease(palm.rotation.x, bend, rate, seconds);
    palm.rotation.y = ease(palm.rotation.y, twist, rate, seconds);
    palm.rotation.z = ease(palm.rotation.z, tilt, rate, seconds);
    knuckles.rotation.x = ease(knuckles.rotation.x, -close * 1.42, rate, seconds);
    knuckles.position.y = ease(knuckles.position.y, -0.027 - close * 0.012, rate, seconds);
    knuckles.scale.x = ease(knuckles.scale.x, 1 - close * 0.11, rate, seconds);
    thumb.position.z = ease(thumb.position.z, 0.013 + close * 0.036, rate, seconds);
    thumb.rotation.x = ease(thumb.rotation.x, -0.26 - close * 0.53, rate, seconds);
    thumb.rotation.z = ease(thumb.rotation.z, side * (1.06 - close * 1.86), rate, seconds);
  });
};

/** A robot's look between frames: its turn in the air or lying, its tumble, its antenna's swing, its blinking, and how far it has rolled, for a porter's wheels. */
export interface Poise {
  readonly orient: Quaternion;
  readonly spin: Vector3;
  readonly lying: Quaternion;
  readonly wobble: { x: number; z: number; vx: number; vz: number };
  readonly was: { x: number; z: number };
  readonly look: { x: number; y: number };
  blinkIn: number;
  blinkFor: number;
  lastY: number;
  squash: number;
  stretch: number;
  height: number;
  climb: number;
  rolled: number;
}

/** A new poise for a robot standing facing its heading. */
export const poiseOf = (robot: Mover): Poise => ({
  orient: new Quaternion().setFromEuler(new Euler(0, robot.heading, 0)),
  spin: new Vector3(),
  lying: new Quaternion(),
  wobble: { x: 0, z: 0, vx: 0, vz: 0 },
  was: { x: robot.body.position.x, z: robot.body.position.z },
  look: { x: 0, y: 0 },
  blinkIn: 1 + Math.random() * 3,
  blinkFor: 0,
  lastY: 0,
  squash: 0,
  stretch: 0,
  height: robot.body.position.y,
  climb: 0,
  rolled: 0,
});

/**
 * How a robot's body stretches as it leaps and squashes as it lands: the most it stretches, how
 * much for each unit a second it rises or falls, the speed under which it doesn't, the fall that
 * squashes it on landing, in units a second, and how hard for each of them, up to `flat`.
 */
const bounce = { most: 0.2, each: 0.04, from: 0.9, lands: 2, hard: 0.075, flat: 0.5 } as const;

/** A quaternion turned by a heading about the vertical. */
const yawOf = (heading: number) => new Quaternion().setFromEuler(new Euler(0, heading, 0));

/** Eases toward a value by a share that keeps the same speed at any frame rate. */
const ease = (from: number, to: number, rate: number, seconds: number) =>
  from + (to - from) * (1 - Math.exp(-rate * seconds));

/** Where an arm swings to: its turn forward (x, negative) and out from the body (z, positive for the left arm). */
interface Swing {
  readonly x: number;
  readonly z: number;
}

/**
 * A robot's whole pose for one motion: each arm and leg, the head's turn and nod, its lean, how
 * high it hops, and, for dancing, how far its body turns on its feet and sways to the side.
 */
interface Pose {
  readonly left: Swing;
  readonly right: Swing;
  readonly legs: readonly [number, number];
  readonly head: { readonly yaw: number; readonly pitch: number; readonly roll?: number };
  readonly lean: number;
  readonly lift: number;
  readonly turn?: number;
  readonly sway?: number;
}

/** Reactions in passing overlay a walk, leaving the stride and any occupied hands alone. */
export interface Aside {
  readonly kind: 'hello' | 'nod' | 'startle';
  readonly side: -1 | 1;
  readonly time: number;
}

const inPassing = (pose: Pose, aside: Aside, loaded: boolean): Pose => {
  const { kind, side, time } = aside;
  const beat = Math.sin(Math.PI * MathUtils.smoothstep(time, 0.05, 0.6));

  if (kind === 'startle') {
    const recoil = Math.sin(Math.PI * MathUtils.smoothstep(time, 0, 0.36));

    return {
      ...pose,
      head: { ...pose.head, pitch: -0.22 * recoil, roll: side * 0.16 * beat },
      lean: pose.lean - 0.18 * recoil,
      lift: pose.lift + 0.038 * recoil,
      left: loaded ? pose.left : { x: -1.28 * recoil, z: 0.15 + 0.75 * recoil },
      right: loaded ? pose.right : { x: -1.28 * recoil, z: -0.15 - 0.75 * recoil },
    };
  }

  if (kind === 'nod' || loaded)
    return { ...pose, head: { ...pose.head, pitch: 0.35 * beat, roll: -side * 0.09 * beat } };

  const lift =
    MathUtils.smoothstep(time, 0.04, 0.25) * (1 - MathUtils.smoothstep(time, 0.53, 0.81));
  const arm = side < 0 ? pose.left : pose.right;
  const flick = 2.45 + 0.3 * Math.sin(time * 17);
  const wave = {
    x: MathUtils.lerp(arm.x, 0.9, lift),
    z: MathUtils.lerp(arm.z, -side * flick, lift),
  };

  return {
    ...pose,
    head: { ...pose.head, pitch: -0.09 * beat, roll: side * 0.13 * lift },
    left: side < 0 ? wave : pose.left,
    right: side > 0 ? wave : pose.right,
  };
};

/** How long each dance move lasts, in seconds, to time a twirl to. */
const moveFor = 1.9;

/**
 * A dance move's pose, in time with `beats`, the beats since the track began: a groove that
 * bounces on every beat with its arms pumping; the robot dance, snapping between stiff poses on
 * each beat; a twirl on its feet, arms out; a disco point, up then down across; and a silly flail,
 * hopping with its arms going everywhere.
 */
const danceOf = (rest: Pose, motion: Motion, t: number, beats: number, id: number): Pose => {
  const swing = Math.sin(beats * Math.PI);
  const bounce = Math.abs(swing);
  const count = Math.floor(beats);

  switch (motion) {
    case 'bot': {
      const up = count % 2 === 0;
      const side = count % 4 < 2 ? 1 : -1;

      return {
        ...rest,
        left: { x: up ? -1.57 : -0.2, z: up ? 0.15 : 1.57 },
        right: { x: up ? -0.2 : -1.57, z: up ? -1.57 : -0.15 },
        head: { yaw: side * 0.45, pitch: 0 },
        lift: up ? 0.02 : 0,
        turn: side * 0.35,
      };
    }

    case 'twirl': {
      const share = Math.min(1, t / (moveFor * 0.7));

      return {
        ...rest,
        left: { x: -0.2, z: 1.45 },
        right: { x: -0.2, z: -1.45 },
        legs: [0.2, -0.2],
        head: { yaw: 0, pitch: -0.2 },
        lift: Math.sin(share * Math.PI) * 0.07,
        turn: (share * share * (3 - 2 * share) * Math.PI * 2) % (Math.PI * 2),
      };
    }

    case 'disco': {
      const high = count % 2 === 0;

      return {
        ...rest,
        right: high ? { x: -0.5, z: -2.7 } : { x: -0.9, z: 0.5 },
        left: { x: 0.35, z: 0.65 },
        head: { yaw: high ? -0.3 : 0.2, pitch: high ? -0.35 : 0.15 },
        lift: bounce * 0.025,
        sway: high ? -0.12 : 0.12,
      };
    }

    case 'flail':
      return {
        ...rest,
        left: { x: -0.8 + Math.sin(t * 9 + id) * 0.9, z: 1.5 + Math.sin(t * 13) * 0.9 },
        right: { x: -0.8 + Math.cos(t * 10) * 0.9, z: -1.5 - Math.sin(t * 11 + 1) * 0.9 },
        legs: [swing * 0.6, -swing * 0.6],
        head: { yaw: Math.sin(t * 7) * 0.5, pitch: Math.sin(t * 5) * 0.2 },
        lift: bounce * 0.12,
        sway: Math.sin(t * 6) * 0.15,
      };
    default:
      return {
        ...rest,
        left: { x: -0.7 - swing * 0.7, z: 0.4 },
        right: { x: -0.7 + swing * 0.7, z: -0.4 },
        legs: [swing * 0.3, -swing * 0.3],
        head: {
          yaw: Math.sin(beats * Math.PI * 0.5) * 0.25,
          pitch: Math.cos(beats * Math.PI * 2) * 0.15,
        },
        lift: bounce * 0.05,
        sway: swing * 0.12,
      };
  }
};

/** Leave a loaded pair of hands steady. Each free robot greets the visitor in its own way. */
const greeting = (robot: Mover, rest: Pose, t: number): Pose => {
  const nod = Math.sin(Math.min(t * 4.7, Math.PI));
  if (robot.carrying !== null) return { ...rest, head: { yaw: 0, pitch: 0.26 * nod } };

  switch (robot.trade) {
    case 'mechanic': {
      const flick = Math.sin(t * 15);

      return {
        ...rest,
        right: { x: 0.36, z: -2.15 - 0.47 * flick },
        lift: 0.034 * Math.abs(Math.sin(t * 7.5)),
        head: { yaw: 0, pitch: -0.08, roll: 0.11 },
        sway: 0.055 * flick,
      };
    }

    case 'porter':
      return {
        ...rest,
        right: { x: 0.48, z: -2.14 - 0.45 * Math.sin(t * 6.2) },
        head: { yaw: 0, pitch: -0.12 + nod * 0.26, roll: -0.07 },
      };
    case 'foreman':
      return {
        ...rest,
        right: { x: 0.55, z: -2.36 - 0.22 * nod },
        head: { yaw: 0.11, pitch: 0.24 * nod, roll: -0.12 },
        lean: 0.09 * nod,
      };
    case 'doctor': {
      const rock = Math.sin(t * 8.1);

      return {
        ...rest,
        left: { x: 0.35, z: 2.25 + 0.34 * rock },
        right: { x: 0.35, z: -2.25 + 0.34 * rock },
        head: { yaw: 0, pitch: -0.08, roll: 0.09 * rock },
        sway: 0.085 * rock,
        lift: 0.023 * Math.abs(rock),
      };
    }

    case 'welder':
      if (robot.id % 2 === 0)
        return {
          ...rest,
          left: { x: 0.28, z: 2.02 + 0.48 * Math.sin(t * 9) },
          head: { yaw: 0, pitch: -0.08, roll: 0.16 },
          lean: -0.055,
        };

      return {
        ...rest,
        left: { x: -0.14, z: 0.85 },
        right: { x: 0.48, z: -2.26 - 0.27 * Math.sin(t * 11) },
        head: { yaw: 0, pitch: -0.1 + 0.22 * nod, roll: -0.17 },
        lean: nod * 0.18,
        sway: -nod * 0.095,
      };
  }
};

/** Each motion's pose at a time into it, `t` seconds, the clock, `now`, and the music's `beats`. */
const poseOf = (
  robot: Mover,
  t: number,
  now: number,
  carrying: boolean,
  beats: number,
  side: number,
): Pose => {
  const crate = robot.carrying?.kind === 'crate';
  const reach = crate ? -1.34 : -1.15;
  const spread = crate ? 0.065 : 0.155;
  const both = carrying && robot.carrying?.kind !== 'tool';
  const rest: Pose = {
    left: { x: both ? reach : 0.05, z: spread },
    right: { x: carrying ? reach : 0.05, z: -spread },
    legs: [0, 0],
    head: { yaw: 0, pitch: 0 },
    lean: 0,
    lift: Math.sin(now * 2.1 + robot.id) * 0.004,
  };

  switch (robot.motion) {
    case 'stand':
      return rest;
    case 'walk': {
      const stride = Math.sin(t * 11);

      return {
        ...rest,
        left: both ? rest.left : { x: -stride * 0.45, z: 0.16 },
        right: carrying ? rest.right : { x: stride * 0.45, z: -0.16 },
        legs: [stride * 0.55, -stride * 0.55],
        lean: 0.06,
        lift: Math.abs(Math.cos(t * 11)) * 0.028,
      };
    }

    case 'run': {
      const stride = Math.sin(t * 17);

      return {
        ...rest,
        left: both ? rest.left : { x: -0.35 - stride * 0.8, z: 0.22 },
        right: carrying ? rest.right : { x: -0.35 + stride * 0.8, z: -0.22 },
        legs: [stride * 0.85, -stride * 0.85],
        lean: 0.2,
        lift: Math.abs(Math.cos(t * 17)) * 0.055,
      };
    }

    case 'reach':
      return {
        ...rest,
        left: { x: -1.35, z: 0.1 },
        right: { x: -1.35, z: -0.1 },
        lean: 0.18,
        head: { yaw: 0, pitch: 0.2 },
      };
    case 'hammer': {
      const raised = 1 - Math.max(0, Math.sin(now * 9)) ** 6;

      return {
        ...rest,
        right: { x: -0.6 - raised * 1.9, z: -0.17 - raised * 0.47 },
        left: { x: -0.3, z: 0.2 },
        lean: 0.12,
        head: { yaw: 0, pitch: 0.25 },
      };
    }

    case 'wrench':
      return {
        ...rest,
        right: { x: -1.3 + Math.sin(now * 6) * 0.25, z: -0.23 + Math.cos(now * 6) * 0.14 },
        left: { x: -0.7, z: 0.15 },
        lean: 0.14,
        head: { yaw: 0, pitch: 0.2 },
      };
    case 'scan':
      return {
        ...rest,
        right: { x: -1.0, z: -0.29 },
        lean: 0.16,
        head: { yaw: Math.sin(now * 1.6) * 0.45, pitch: 0.3 },
      };
    case 'weld':
      return {
        ...rest,
        right: { x: -1.25 + Math.sin(now * 31) * 0.025, z: -0.1 + Math.sin(now * 1.9) * 0.14 },
        left: { x: -0.9, z: 0.24 },
        lean: 0.2,
        head: { yaw: Math.sin(now * 1.9) * 0.12, pitch: 0.38 },
      };
    case 'oil':
      return {
        ...rest,
        right: { x: -1.2 + Math.sin(now * 3) * 0.12, z: -0.1 },
        lean: 0.1,
        head: { yaw: 0.1, pitch: 0.25 },
      };
    case 'sweep': {
      const swing = Math.sin(now * 5);

      return {
        ...rest,
        left: { x: -1.15, z: 0.25 + swing * 0.35 },
        right: { x: -1.15, z: -0.25 + swing * 0.35 },
        lean: 0.24,
        head: { yaw: swing * 0.15, pitch: 0.4 },
        lift: Math.abs(swing) * 0.01,
      };
    }

    case 'poke':
      return {
        ...rest,
        right: { x: -1.4 + Math.max(0, Math.sin(now * 13)) * 0.3, z: -0.05 },
        left: { x: -0.5, z: 0.2 },
        lean: 0.15,
        head: { yaw: 0, pitch: 0.25 },
      };
    case 'read':
      return {
        ...rest,
        left: { x: -0.8, z: 0.1 },
        right: { x: -0.8, z: -0.1 },
        head: { yaw: ((t % 1.6) - 0.8) * 0.1, pitch: 0.33 },
        lean: 0.08,
      };
    case 'type': {
      const tap = Math.sin(now * 16);

      return {
        ...rest,
        left: { x: -1.05 + tap * 0.08, z: 0.05 },
        right: { x: -1.05 - tap * 0.08, z: -0.05 },
        head: { yaw: 0, pitch: -0.12 },
        lean: 0.06,
      };
    }

    case 'hop': {
      const phase = Math.min(1, t / 0.45);

      return {
        ...rest,
        left: { x: -0.4, z: 0.9 },
        right: { x: -0.4, z: -0.9 },
        lift: Math.sin(phase * Math.PI) * 0.16,
        head: { yaw: 0, pitch: -0.2 },
      };
    }

    case 'wave':
      return greeting(robot, rest, t);
    case 'highFive': {
      const slap =
        MathUtils.smoothstep(t, 0.32, clapAt) * (1 - MathUtils.smoothstep(t, 0.57, 0.76));
      const up = { x: -2.7 + 0.5 * slap, z: -side * 0.25 };

      return {
        ...rest,
        left: side < 0 ? up : rest.left,
        right: side > 0 ? up : rest.right,
        lift: 0.05 * slap,
        lean: -0.04 + 0.14 * slap,
      };
    }

    case 'shake':
      return {
        ...rest,
        head: { yaw: Math.sin(t * 20) * 0.45 * Math.max(0, 1 - t / 0.9), pitch: 0 },
      };
    case 'bow': {
      const dip = Math.min(1, t / 0.35) * (0.8 + 0.2 * Math.sin(t * 5));

      return {
        ...rest,
        left: { x: -2.3 + Math.sin(t * 5) * 0.25, z: 0.2 },
        right: { x: -2.3 + Math.sin(t * 5) * 0.25, z: -0.2 },
        head: { yaw: 0, pitch: 0.5 * dip },
        lean: 0.5 * dip,
      };
    }

    case 'groove':
    case 'bot':
    case 'twirl':
    case 'disco':
    case 'flail':
      return danceOf(rest, robot.motion, t, beats, robot.id);
    case 'dangle': {
      const kick = Math.sin(t * 15);

      return {
        left: { x: -0.4 + kick * 0.3, z: 1.2 },
        right: { x: -0.4 - kick * 0.3, z: -1.2 },
        legs: [kick * 0.7, -kick * 0.7],
        head: { yaw: Math.sin(t * 3) * 0.3, pitch: -0.25 },
        lean: 0,
        lift: 0,
      };
    }

    case 'float': {
      const paddle = Math.sin(now * 2.4 + robot.id);

      return {
        left: { x: -0.25 + paddle * 0.3, z: 1.15 },
        right: { x: -0.25 - paddle * 0.3, z: -1.15 },
        legs: [Math.sin(now * 4.2) * 0.5, -Math.sin(now * 4.2) * 0.5],
        head: { yaw: Math.sin(now * 0.8) * 0.35, pitch: -0.18 },
        lean: -0.07,
        lift: 0,
      };
    }

    case 'cower':
      return {
        ...rest,
        left: { x: -2.5, z: 0.55 },
        right: { x: -2.5, z: -0.55 },
        head: { yaw: 0, pitch: 0.32 },
        lean: 0.14,
        lift: -0.02 + Math.sin(now * 34) * 0.004,
      };
    case 'handsUp': {
      const tremble = Math.sin(now * 31) * 0.05;

      return {
        ...rest,
        left: { x: -0.2, z: 2.6 + tremble },
        right: { x: -0.2, z: -2.6 - tremble },
        head: { yaw: 0, pitch: -0.2 },
        lean: -0.08,
      };
    }

    case 'hover': {
      const breath = Math.sin(now * 2.2 + robot.id);

      return {
        left: { x: 0.12, z: 0.3 + breath * 0.03 },
        right: { x: 0.12, z: -0.3 - breath * 0.03 },
        legs: [0.04, 0.32],
        head: { yaw: 0, pitch: 0.06 },
        lean: 0,
        lift: 0,
      };
    }

    case 'soar':
      return {
        left: { x: 0.3, z: 0.14 },
        right: { x: -2.9, z: -0.9 },
        legs: [0.05, -0.14],
        head: { yaw: 0, pitch: -0.5 },
        lean: 0,
        lift: 0,
      };
    case 'drift': {
      const sway = Math.sin(now * 1.6 + robot.id);

      return {
        left: { x: -0.12, z: 0.42 + sway * 0.04 },
        right: { x: -0.12, z: -0.42 + sway * 0.04 },
        legs: [0.05, -0.05],
        head: { yaw: 0, pitch: 0.14 },
        lean: 0,
        lift: 0,
      };
    }

    case 'alight': {
      const settled = Math.min(1, t / floating.touches);
      const give = Math.sin(settled * Math.PI);

      return {
        ...rest,
        left: { x: -0.1, z: 0.25 * (1 - settled) + 0.08 },
        right: { x: -0.1, z: -0.25 * (1 - settled) - 0.08 },
        lift: -give * 0.035,
        head: { yaw: 0, pitch: 0.08 * give },
      };
    }

    case 'tumble':
      return {
        left: { x: -0.3, z: 1.4 },
        right: { x: -0.3, z: -1.4 },
        legs: [0.5, -0.5],
        head: { yaw: 0, pitch: 0 },
        lean: 0,
        lift: 0,
      };
    case 'lie':
      return {
        left: { x: 0, z: 0.4 },
        right: { x: 0, z: -0.4 },
        legs: [0.1, -0.1],
        head: { yaw: Math.sin(t * 2) * 0.2, pitch: 0 },
        lean: 0,
        lift: -0.07,
      };
    case 'rise':
      return {
        ...rest,
        left: { x: -0.3, z: 0.5 },
        right: { x: -0.3, z: -0.5 },
        lift: Math.sin(Math.min(1, t / 0.6) * Math.PI) * 0.08,
      };
  }
};

/**
 * Stretches a robot upright on its feet by how fast it rises or falls, as it hops or leaps, and
 * squashes it as a fall ends, given how high it stands now. A robot thrown and tumbling keeps its
 * shape until it lands.
 */
const spring = (robot: Mover, poise: Poise, height: number, seconds: number) => {
  const climb = seconds > 0 ? (height - poise.height) / seconds : 0;
  const fell = poise.climb;
  poise.height = height;
  poise.climb = climb;
  const tumbling = robot.mode === 'flying' || robot.mode === 'held' || robot.mode === 'aloft';
  const fast = Math.max(0, Math.abs(climb) - bounce.from);
  const toward = tumbling ? 0 : Math.min(bounce.most, fast * bounce.each);
  poise.stretch = ease(poise.stretch, toward, 18, seconds);

  if (tumbling || fell > -bounce.lands || climb < -bounce.from) return;

  poise.squash = Math.max(poise.squash, Math.min(bounce.flat, -fell * bounce.hard));
};

/** How fast the coated robot kills the spin it was let go with, a share each second. */
const unspins = 7;

/**
 * Turns the coated robot aloft the way its flight holds it: facing its way, tipped forward and
 * banked; until it has taken itself in hand, the spin it was let go with dies away and its tumble
 * blends into that, by how upright the flight says it is.
 */
const holdAloft = (poise: Poise, aloft: Aloft, seconds: number) => {
  const held = yawOf(aloft.heading).multiply(
    new Quaternion().setFromEuler(new Euler(aloft.pitch, 0, aloft.bank)),
  );

  if (aloft.upright >= 1) {
    poise.orient.copy(held);
    poise.spin.set(0, 0, 0);

    return;
  }

  poise.spin.multiplyScalar(Math.exp(-unspins * seconds));
  const turn = poise.spin.length() * seconds;
  if (turn > 0)
    poise.orient.premultiply(
      new Quaternion().setFromAxisAngle(poise.spin.clone().normalize(), turn),
    );

  poise.orient.slerp(held, aloft.upright);
};

/**
 * The coated robot's arm, holding time back: its right arm straight out in front of it, a touch
 * above level and in toward its middle, so its open hand stands up, palm out, ahead of its chest.
 */
const holdingBack: Swing = { x: -1.72, z: 0.1 };

/**
 * How far the coated robot holds time back this frame, from 0, not at all, to 1, its arm straight
 * out; and the heading it turns to as it does, so its arm and open hand show to the camera.
 */
export interface Halt {
  readonly arm: number;
  readonly facing: number;
}

/**
 * The eyes catch a moving target first. As the head catches up the eyes settle back, leaving
 * enough travel to follow an object beyond the neck's stops. Hold the last turn when a target
 * crosses directly behind the robot so it doesn't snap from ear to ear.
 */
const glance = (
  model: Joints,
  robot: Mover,
  poise: Poise,
  head: Pose['head'],
  target: Vector3 | null,
  seconds: number,
  nod: number,
) => {
  const turn = model.head.rotation;
  const { look } = poise;
  let { yaw, pitch } = head;
  let x = Math.sin(yaw) * 0.55;
  let y = 0;

  if (target !== null) {
    const { position } = robot.body;
    const dx = target.x - position.x;
    const dz = target.z - position.z;
    const away = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz) - robot.heading;
    const across = Math.atan2(Math.sin(angle), Math.cos(angle));
    const behind = Math.abs(across) > 2.7 && Math.abs(turn.y) > 0.45;
    const horizontal = behind ? Math.sign(turn.y) * Math.abs(across) : across;
    const vertical = Math.atan2(position.y + 0.35 - target.y, away) - model.bob.rotation.x;
    const greeting = robot.motion === 'wave' ? head.pitch : 0;

    yaw = away < 0.05 ? turn.y : MathUtils.clamp(horizontal * 0.82, -1.06, 1.06);
    pitch = MathUtils.clamp(vertical * 0.76 + greeting, -0.44, 0.46);
    x = away < 0.05 ? 0 : (horizontal - turn.y) * 1.8;
    y = (turn.x - vertical) * 1.8;
  } else if (robot.motion === 'read') {
    // Four stops on each line, then a quick return to its start.
    x = (Math.floor((robot.motionFor % 1.6) / 0.4) - 1.5) * 0.36;
    y = -0.47;
  }

  const curious = robot.face === 'curious' ? -Math.sign(yaw || 1) * 0.16 : 0;
  turn.y = ease(turn.y, yaw, 9, seconds);
  const down = robot.carrying?.kind === 'crate' ? Math.min(0.18, pitch + nod) : pitch + nod;
  turn.x = ease(turn.x, down, 9, seconds);
  turn.z = ease(turn.z, head.roll ?? curious, 9, seconds);

  const battery = robot.face === 'lowBattery' || robot.face === 'charging';
  const reach = model.goggles !== null && model.goggles.rotation.x > -0.4 ? 0.32 : 0.84;
  look.x = battery ? 0 : ease(look.x, MathUtils.clamp(x, -reach, reach), 27, seconds);
  look.y = battery ? 0 : ease(look.y, MathUtils.clamp(y, -0.78, 0.78), 27, seconds);
};

interface PoseFrame {
  readonly now: number;
  readonly seconds: number;
  readonly still: boolean;
  readonly glanceAt: Vector3 | null;
  readonly beats: number | null;
  readonly aside?: Aside | null;
  readonly capture?: CatchPose | null;
  readonly partner?: Vec | null;
  readonly halt?: Halt | null;
  readonly aloft?: Aloft | null;
}

/**
 * Poses a robot's model for this frame: where it stands or flies, which way it faces or tumbles,
 * its limbs and head for its motion, its glance, its antenna's swing, its hop and squash, and the
 * stars round its head when it's dazed. A `halt` puts its right arm out and turns it to face its
 * way by its share, from whatever its motion poses, set straight from the share rather than eased
 * toward it, as the share eases already in the visitor's own time. The coated robot `aloft`
 * holds itself as its flight says, its tumble from the let-go spun out and blended away as it
 * takes itself in hand.
 */
export const poseRobot = (
  model: Joints,
  robot: Mover,
  poise: Poise,
  {
    now,
    seconds,
    still,
    glanceAt,
    beats,
    aside = null,
    capture = null,
    partner = null,
    halt = null,
    aloft = null,
  }: PoseFrame,
) => {
  const { position } = robot.body;
  model.root.position.set(position.x, position.y, position.z);

  if (robot.mode === 'flying') {
    const turn = poise.spin.length() * seconds;
    if (turn > 0)
      poise.orient.premultiply(
        new Quaternion().setFromAxisAngle(poise.spin.clone().normalize(), turn),
      );

    if (robot.body.grounded) poise.spin.multiplyScalar(Math.exp(-5 * seconds));

    if (robot.modeFor < seconds * 1.5)
      poise.lying
        .copy(yawOf(robot.heading))
        .multiply(new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0)));
  } else if (robot.mode === 'aloft' && aloft !== null) {
    holdAloft(poise, aloft, seconds);
  } else if (robot.mode === 'down') {
    poise.orient.slerp(poise.lying, 1 - Math.exp(-10 * seconds));
  } else if (robot.mode === 'held') {
    const { velocity } = robot.body;
    const sway = new Quaternion().setFromEuler(
      new Euler(
        Math.max(-0.7, Math.min(0.7, velocity.z * 0.12)),
        robot.heading,
        Math.max(-0.7, Math.min(0.7, -velocity.x * 0.12)),
      ),
    );
    poise.orient.slerp(sway, 1 - Math.exp(-8 * seconds));
  } else {
    poise.orient.slerp(
      yawOf(robot.heading),
      1 - Math.exp(-(robot.mode === 'rising' ? 7 : 18) * seconds),
    );
  }

  model.root.quaternion.copy(poise.orient);

  if (!still && robot.mode === 'below' && (robot.motion === 'lie' || robot.motion === 'rise')) {
    const t = robot.motionFor;
    const flat =
      robot.motion === 'lie'
        ? MathUtils.smoothstep(t, 0.032, 0.26)
        : 1 - MathUtils.smoothstep(t, 0.01, 0.34);
    model.root.rotateX(-1.466 * flat);
    model.root.position.y -= 0.151 * flat;
  }

  if (halt !== null && halt.arm > 0) model.root.quaternion.slerp(yawOf(halt.facing), halt.arm);

  const side = partner !== null && (partner.x - position.x || partner.z - position.z) > 0 ? -1 : 1;
  const base = poseOf(robot, robot.motionFor, now, robot.carrying !== null, beats ?? now * 2, side);
  const pose = aside === null ? base : inPassing(base, aside, robot.carrying !== null);
  const rate = still ? 60 : 16;
  const tracked = model.tracks !== null;
  poseGloves(model, robot, pose, rate, seconds, aside?.kind === 'hello');
  const [left, right] = model.arms;
  left.rotation.x = ease(left.rotation.x, pose.left.x, rate, seconds);
  left.rotation.z = ease(left.rotation.z, -pose.left.z, rate, seconds);
  right.rotation.x = ease(right.rotation.x, pose.right.x, rate, seconds);
  right.rotation.z = ease(right.rotation.z, -pose.right.z, rate, seconds);

  if (halt !== null && halt.arm > 0) {
    right.rotation.x += (holdingBack.x - right.rotation.x) * halt.arm;
    right.rotation.z += (-holdingBack.z - right.rotation.z) * halt.arm;
  }

  model.legs[0].rotation.x = ease(
    model.legs[0].rotation.x,
    tracked ? 0 : pose.legs[0],
    rate,
    seconds,
  );
  model.legs[1].rotation.x = ease(
    model.legs[1].rotation.x,
    tracked ? 0 : pose.legs[1],
    rate,
    seconds,
  );
  model.bob.rotation.x = ease(model.bob.rotation.x, pose.lean * (tracked ? 0.5 : 1), 10, seconds);
  model.bob.rotation.z = ease(model.bob.rotation.z, pose.sway ?? 0, 12, seconds);
  const turned = model.bob.rotation.y;
  const unturned = (pose.turn ?? 0) - turned;
  model.bob.rotation.y =
    turned + Math.atan2(Math.sin(unturned), Math.cos(unturned)) * (1 - Math.exp(-rate * seconds));
  dress(model, robot, poise, now, seconds);

  poise.squash = ease(poise.squash, 0, 9, seconds);
  model.bob.position.y =
    (tracked && (robot.motion === 'walk' || robot.motion === 'run')
      ? Math.sin(now * 30) * 0.003
      : pose.lift) -
    poise.squash * 0.05 -
    (capture?.dip ?? 0) * 0.083;
  spring(robot, poise, position.y + model.bob.position.y, still ? 0 : seconds);
  const wide = 1 + poise.squash * 0.12 - poise.stretch * 0.45;
  model.bob.scale.set(wide, 1 - poise.squash * 0.16 + poise.stretch, wide);

  if (partner !== null && robot.motion === 'highFive') meetPalms(model, robot, partner, side);
  steadyHands(model, capture);
  glance(
    model,
    robot,
    poise,
    pose.head,
    glanceAt,
    seconds,
    (capture === null ? 0 : 0.24 * (capture.dip + capture.nod)) +
      (aside !== null && glanceAt !== null ? pose.head.pitch : 0),
  );

  const lift = model.bob.position.y - poise.lastY;
  poise.lastY = model.bob.position.y;
  const { wobble } = poise;
  wobble.vx += (-wobble.x * 160 - wobble.vx * 7 + lift * 900 * (still ? 0 : 1)) * seconds;
  wobble.vz +=
    (-wobble.z * 160 - wobble.vz * 7 + robot.body.velocity.x * 0.8 * (still ? 0 : 1)) * seconds;
  wobble.x += wobble.vx * seconds;
  wobble.z += wobble.vz * seconds;
  model.antenna.rotation.x = Math.max(-0.6, Math.min(0.6, wobble.x));
  model.antenna.rotation.z = Math.max(-0.6, Math.min(0.6, wobble.z));

  const dazed = (robot.mode === 'down' || robot.motion === 'shake') && robot.face === 'dizzy';
  model.stars.visible = dazed;

  if (dazed) {
    model.stars.rotation.y = now * 4;
    model.stars.children.forEach((star, index) => {
      const angle = (index / 3) * Math.PI * 2;
      star.position.set(
        Math.cos(angle) * 0.2,
        Math.sin(now * 5 + index) * 0.03,
        Math.sin(angle) * 0.2,
      );
    });
  }
};

/**
 * Moves a robot's kit for this frame: a welder's mask flips down while it welds and its torch burns,
 * flickering; a porter's wheels turn with the ground it covers; and its beacon turns, fast while it
 * moves.
 */
const dress = (model: Joints, robot: Mover, poise: Poise, now: number, seconds: number) => {
  const welding = robot.motion === 'weld' && robot.mode === 'active';
  const { mask, torch, beacon, goggles } = model;

  if (goggles !== null) {
    const inspecting =
      robot.motion === 'read' || robot.motion === 'scan' || robot.face === 'curious';
    goggles.rotation.x = ease(
      goggles.rotation.x,
      inspecting && robot.mode === 'active' ? 0 : -0.67,
      11,
      seconds,
    );
  }

  if (mask !== null) mask.rotation.x = ease(mask.rotation.x, welding ? 0 : -1.3, 9, seconds);

  if (torch !== null) {
    const lit = welding && robot.motionFor > 0.35;
    const flicker = 0.75 + 0.25 * Math.sin(now * 53) * Math.sin(now * 31 + 1);
    torch.filter.emissiveIntensity = lit ? 0.25 + 0.4 * flicker : 0.06;
    torch.group.visible = welding;
    torch.flame.visible = lit;
    torch.flame.scale.setScalar(0.11 + flicker * 0.08);
    torch.glow.intensity = lit ? 1.6 * flicker : 0;
  }

  const { position } = robot.body;
  const covered = Math.hypot(position.x - poise.was.x, position.z - poise.was.z);
  poise.was.x = position.x;
  poise.was.z = position.z;

  if (model.tracks !== null && robot.mode === 'active' && covered > 0 && covered < 0.2) {
    poise.rolled += covered;
    model.tracks.roll(poise.rolled);
  }

  if (beacon !== null)
    beacon.rotation.y += seconds * (robot.motion === 'walk' || robot.motion === 'run' ? 9 : 1.5);
};

/** Whether the robot's eyes are shut this frame, and by how much, blinking every few seconds unless still. */
export const blinkOf = (poise: Poise, seconds: number, still: boolean) => {
  if (still) return 0;

  poise.blinkIn -= seconds;

  if (poise.blinkIn <= 0) {
    poise.blinkFor = 0.14;
    poise.blinkIn = 2 + Math.random() * 3.5;
  }

  poise.blinkFor = Math.max(0, poise.blinkFor - seconds);

  return poise.blinkFor > 0 ? 1 - Math.abs(poise.blinkFor - 0.07) / 0.07 : 0;
};

/** How long a battery face's loop runs, in seconds: one flash of a flat battery, or one fill of the thunderbolts. */
const batteryLoop = 1.6;

/**
 * Where a robot's battery face is in its loop, from 0 to 1, in twentieths so its visor redraws
 * only as the picture changes; 0 for any other face.
 */
export const beatOf = (robot: Mover) =>
  robot.face === 'lowBattery' || robot.face === 'charging'
    ? Math.floor(((robot.faceFor / batteryLoop) % 1) * 20) / 20
    : 0;

/**
 * How bright a robot's antenna tip glows at `clock`: pulsing while it charges, all but out on a
 * flat battery, bright while it scans or types, and a steady glow otherwise.
 */
export const tipOf = (robot: Mover, clock: number) => {
  if (robot.face === 'charging') return 0.35 + 0.35 * Math.sin(clock * 3);

  if (robot.face === 'lowBattery') return 0.08;

  return robot.motion === 'scan' || robot.motion === 'type' ? 0.9 : 0.35;
};
