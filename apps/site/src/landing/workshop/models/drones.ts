import { type Group, Quaternion, Vector3 } from 'three';

import type { DroneKind } from './drone-paint';
import { ledge, type Ledges, type Spot } from '../kit/physics';

/** Only the hull and propellers follow flight. The optics and doors have their own drive. */
interface DroneModel {
  readonly group: Group;
  readonly rotors: ReadonlyArray<Group>;
}

/** Height from the skids to the centre of the spherical shell. */
export const droneHull = 0.18;

/**
 * How a drone is getting on: flying its course; held in the visitor's hand; thrown, tumbling
 * through the air until it rights itself; or wrecked, blown up and fallen to the floor.
 */
export type FlightMode = 'flying' | 'held' | 'thrown' | 'wrecked';

/**
 * A drone in flight: where it is, how fast it's going, and which way its nose points; how it's
 * getting on and for how long; how fast it tumbles, when thrown or wrecked; how steady it is,
 * from 0, just righted, to 1; how fast its rotors turn, a share of their flying speed; and how
 * long it has lain on a ledge on the page, in seconds, 0 while on none and below 0 for a moment
 * after it slides off one.
 */
export interface Flight {
  readonly position: Vector3;
  readonly velocity: Vector3;
  heading: number;
  mode: FlightMode;
  modeFor: number;
  readonly spin: Vector3;
  steady: number;
  rotors: number;
  perched: number;
}

/** A drone at rest in the air at a point, flying. */
export const flightAt = (at: Vector3): Flight => ({
  position: at.clone(),
  velocity: new Vector3(),
  heading: 0,
  mode: 'flying',
  modeFor: 0,
  spin: new Vector3(),
  steady: 1,
  rotors: 1,
  perched: 0,
});

/**
 * Where a drone means to be, and which way it means to face, or null to face where it's going;
 * and how fast its rotors turn, a share of their flying speed, at full speed when not said.
 */
export interface Course {
  readonly at: Vector3;
  readonly face: number | null;
  readonly rotors?: number;
}

/** What a drone's course hangs on: whether a build is at the gate to read, and whether the money burns. */
export interface Goings {
  readonly reading: boolean;
  readonly burning: boolean;
}

/**
 * How a drone flies: how tightly it follows its course, the most its rotors can speed it up, in
 * units a second each second, the fastest it flies, in units a second, how far it leans into its
 * speed and its turns, and how fast its nose comes round.
 */
const handling = { stiffness: 5, push: 3.2, top: 3.4, lean: 0.32, turn: 3 } as const;

/** Where the camera drone circles the fire while the money burns: how far out across and deep, and how high. */
const orbit = { across: 1.5, deep: 1.15, high: 1.75 } as const;

/**
 * Where the drones fly their courses: the belt the scanner patrols and reads builds at the gate
 * of, and the money pile the camera circles while it burns.
 */
export interface Beat {
  readonly belt: {
    readonly from: number;
    readonly to: number;
    readonly z: number;
    readonly gate: number;
  };
  readonly pile: Spot;
}

/**
 * Where a drone means to be at `clock`, by its kind, over the `beat` it is given once: the scanner low over the gate while a build
 * is read there, else patrolling up and down the belt; the camera circling the fire, facing it,
 * while the money burns, else weaving a figure of eight over the floor; and the courier on a wide,
 * high loop round the whole floor. Each bobs a little as it goes.
 */
export const courseOn =
  ({ belt, pile }: Beat) =>
  (kind: DroneKind, clock: number, goings: Goings): Course => {
    switch (kind) {
      case 'scanner':
        if (goings.reading)
          return {
            at: new Vector3(
              belt.gate + Math.sin(clock * 0.6) * 0.05,
              1.58 + Math.sin(clock * 1.7) * 0.04,
              belt.z + 0.08 + Math.cos(clock * 0.8) * 0.04,
            ),
            face: Math.sin(clock * 0.4) * 0.3,
          };

        return {
          at: new Vector3(
            (belt.from + belt.to) / 2 + (belt.to - belt.from) * 0.36 * Math.sin(clock * 0.3),
            1.72 + Math.sin(clock * 1.3) * 0.05,
            belt.z + 0.4 + Math.sin(clock * 0.5) * 0.12,
          ),
          face: null,
        };
      case 'camera': {
        if (!goings.burning)
          return {
            at: new Vector3(
              3 * Math.sin(clock * 0.21),
              2.05 + Math.sin(clock * 0.9) * 0.12,
              0.75 + 1.1 * Math.sin(clock * 0.42),
            ),
            face: null,
          };

        const x = pile.x + orbit.across * Math.cos(clock * 0.7);
        const z = pile.z + orbit.deep * Math.sin(clock * 0.7);

        return {
          at: new Vector3(x, orbit.high + Math.sin(clock * 1.3) * 0.1, z),
          face: Math.atan2(pile.x - x, pile.z - z),
        };
      }

      case 'courier':
        return {
          at: new Vector3(
            5 * Math.cos(clock * 0.16),
            2.25 + Math.sin(clock * 0.8) * 0.1,
            0.5 + 2.4 * Math.sin(clock * 0.16),
          ),
          face: null,
        };
    }
  };

/**
 * How the drones fly over a robot they pay tribute to: how fast they go round it, in radians a
 * second, how far out, how much that breathes in and out, and how high over it they fly and bob.
 */
const tribute = { round: 1.15, out: 1.3, breathes: 0.45, high: 1.25, bobs: 0.22 } as const;

/**
 * Where a drone means to be as the drones pay tribute to a robot standing at `over`, `since`
 * seconds into it: one of `count` spread evenly round a ring over the robot, all going the same
 * way, the ring breathing in and out and each drone rising and dipping in turn, its nose to the
 * robot.
 */
export const tributeCourse = (
  index: number,
  count: number,
  since: number,
  over: Vector3,
): Course => {
  const turned = since * tribute.round + (index / Math.max(1, count)) * Math.PI * 2;
  const out = tribute.out + tribute.breathes * Math.sin(since * 0.9);
  const x = over.x + Math.cos(turned) * out;
  const z = over.z + Math.sin(turned) * out * 0.85;

  return {
    at: new Vector3(
      x,
      over.y + tribute.high + Math.sin(since * 1.6 + index * 2.1) * tribute.bobs,
      z,
    ),
    face: Math.atan2(over.x - x, over.z - z),
  };
};

/**
 * Which way a drone leaves the workshop's frame on an outing: up over the page above it, to hover
 * beside the headline and look the visitor over; out past one side of the screen and round
 * behind the page, to fly back in from the other; down onto one of the hero's buttons, to rest
 * there a few seconds, its rotors slowed; or, for the scanner, along over the headline, its beam
 * down, reading it.
 */
export type OutingKind = 'peek' | 'round' | 'perch' | 'scan';

/**
 * Where a drone is on an outing that lands or reads: on its way out, coming down onto a button,
 * resting there, lifting off, reading along the headline, or on its way back.
 */
export type OutingLeg = 'out' | 'down' | 'rest' | 'lift' | 'read' | 'back';

/**
 * A drone's outing out of the workshop's frame: which drone, which way, toward which side, how
 * long it has been out, in seconds, whether it has come round behind the page yet, and, on an
 * outing that lands or reads, its leg and how long into the outing that leg began.
 */
export interface Outing {
  readonly index: number;
  readonly kind: OutingKind;
  readonly side: -1 | 1;
  for: number;
  round: boolean;
  leg: OutingLeg;
  legAt: number;
}

/**
 * Where outings reach, as the camera frames the stage: the points over the page either side of
 * the headline, left then right, that a peeking drone hovers at; how far across a drone must fly
 * to be out past the screen's edge; where a drone rests on top of each of the hero's buttons, left
 * then right; and where the scanner starts and ends reading the headline, over its left and right
 * ends.
 */
export interface Reach {
  readonly peeks: readonly [Vector3, Vector3];
  edge: number;
  readonly perches: readonly [Vector3, Vector3];
  readonly scan: readonly [Vector3, Vector3];
}

/**
 * How drones go on outings, in seconds: how long one takes to fly up over the page and hovers
 * there, the longest any outing lasts, and how long between one outing and the next, at least and
 * at most more; how long a drone rests on a button, and how slow its rotors turn there; how long
 * the scanner takes to read the headline; and how high over a button a drone comes in and lifts
 * off to, in units.
 */
export const outings = {
  up: 3,
  hover: 4.5,
  longest: 18,
  wait: 9,
  more: 10,
  rest: 3.5,
  idle: 0.12,
  read: 4.2,
  over: 0.7,
} as const;

/** How close, in units, a drone back from an outing must come to its course for the outing to end. */
const home = 0.7;

/** Where an outing sends a drone this frame, kept so nothing is made per frame. */
const away = new Vector3();

/** Moves an outing on to its next leg, from now. */
const next = (outing: Outing, leg: OutingLeg) => {
  outing.leg = leg;
  outing.legAt = outing.for;
};

/**
 * Where a drone landing on a button flies: out over the button, down onto it, resting there,
 * facing the visitor, its rotors slowed, then lifting off and back to its course.
 */
const perchCourse = (
  outing: Outing,
  flight: Flight,
  perch: Vector3,
  course: Course,
  back: boolean,
): Course | null => {
  const since = outing.for - outing.legAt;
  const near = (to: Vector3, within: number) => flight.position.distanceTo(to) < within;

  switch (outing.leg) {
    case 'out':
      away.copy(perch).setY(perch.y + outings.over);

      if (near(away, 0.2)) next(outing, 'down');

      return { at: away, face: 0 };

    case 'down':
      if (near(perch, 0.03) && flight.velocity.length() < 0.15) next(outing, 'rest');

      return { at: perch, face: 0 };

    case 'rest':
      if (since > outings.rest) next(outing, 'lift');

      return { at: perch, face: 0, rotors: outings.idle };

    case 'lift':
      away.copy(perch).setY(perch.y + outings.over);

      if (near(away, 0.2)) next(outing, 'back');

      return { at: away, face: 0 };

    default:
      return back ? null : course;
  }
};

/**
 * Where the scanner reading the headline flies: out to over its left end, then along it to its
 * right end, nose first, then back to its course.
 */
const scanCourse = (
  outing: Outing,
  flight: Flight,
  [start, end]: readonly [Vector3, Vector3],
  course: Course,
  back: boolean,
): Course | null => {
  const since = outing.for - outing.legAt;

  switch (outing.leg) {
    case 'out':
      if (flight.position.distanceTo(start) < 0.25) next(outing, 'read');

      return { at: start, face: Math.PI / 2 };

    case 'read':
      if (since > outings.read) next(outing, 'back');

      away.lerpVectors(start, end, Math.min(1, since / outings.read));

      return { at: away, face: Math.PI / 2 };

    default:
      return back ? null : course;
  }
};

/** How far through its read along the headline the scanner is on an outing, from 0 to 1, or null while it isn't reading. */
export const readingOf = (outing: Outing | null) =>
  outing?.kind === 'scan' && outing.leg === 'read'
    ? Math.min(1, (outing.for - outing.legAt) / outings.read)
    : null;

/**
 * Where an outing sends a drone at this point in it, or null once it's back on `course`. A peeking
 * drone flies up beside the headline on its side, turns to the visitor and hovers there, bobbing
 * and looking about, then drops back to its course. A drone going round flies out at its height
 * past the screen's edge on its side; once out of sight it comes round behind the page, out past
 * the other edge, still flying the same way, and flies back in to its course. A drone landing
 * flies down onto the button on its side, rests there, and lifts off back to its course; the
 * scanner reading flies along over the headline, left to right, and back to its course.
 */
export const outingCourse = (
  outing: Outing,
  flight: Flight,
  reach: Reach,
  course: Course,
  clock: number,
): Course | null => {
  const back = flight.position.distanceTo(course.at) < home;

  if (outing.kind === 'perch') {
    const perch = reach.perches[outing.side < 0 ? 0 : 1];

    return perchCourse(outing, flight, perch, course, back);
  }

  if (outing.kind === 'scan') return scanCourse(outing, flight, reach.scan, course, back);

  if (outing.kind === 'peek') {
    if (outing.for > outings.up + outings.hover) return back ? null : course;

    const peek = reach.peeks[outing.side < 0 ? 0 : 1];
    away.set(peek.x + Math.sin(clock * 0.9) * 0.35, peek.y + Math.sin(clock * 1.7) * 0.12, peek.z);
    const there = flight.position.distanceTo(away) < 1.5;

    return { at: away, face: there ? Math.sin(clock * 0.8) * 0.6 : null };
  }

  if (!outing.round && Math.abs(flight.position.x) > reach.edge) {
    flight.position.x = -flight.position.x;
    outing.round = true;
  }

  if (outing.round) return back ? null : course;

  away.set(outing.side * (reach.edge + 2), course.at.y, course.at.z);

  return { at: away, face: null };
};

/** The pull toward a course this frame, the drone's turn before it, and a tumble's turn, kept between frames so nothing is made per frame. */
const pull = new Vector3();

const was = new Quaternion();

const turnBy = new Quaternion();

const axis = new Vector3();

/** Spins a drone's rotors on by `seconds`, at full speed or, when `racing`, faster or slower, one clockwise, one anticlockwise. */
const spinRotors = (model: DroneModel, seconds: number, racing = 1) => {
  model.rotors.forEach((rotor, index) => {
    // Five blades at six revolutions a second look stationary at 30 fps.
    rotor.rotation.y =
      (rotor.rotation.y + seconds * (index % 2 === 0 ? 28 : -28) * racing) % (Math.PI * 2);
  });
};

/**
 * How long a loose drone has lain on a ledge after a step, from `was`: counting up while it lies
 * on one; once it slides off after lying its while, below 0 for a moment, falling past every
 * ledge; and counting back up to 0 from there.
 */
const perchedAfter = (was: number, on: boolean, seconds: number) => {
  if (was < 0) return Math.min(0, was + seconds);

  if (on) return was + seconds;

  return was > ledge.rest ? -ledge.fall : 0;
};

/** An angle held to the most a drone leans. */
const tilt = (angle: number) => Math.max(-handling.lean, Math.min(handling.lean, angle));

/**
 * Flies a drone a frame toward its course, like a spring that settles without overshooting, its
 * speed-up held to what its rotors can push and its speed to its fastest, so one thrown far off
 * the screen flies steadily back; brings its nose round toward where it means to face,
 * or where it's going; leans it into its speed and its turns, as its fans tilt to steer, with a
 * little wobble as it hovers; and spins its rotors. Just righted after a tumble, it eases from its
 * tumbled turn into its flying one. Its rotors ease toward the speed its course wants, and slowed,
 * it sits still, its wobble gone.
 */
export const fly = (
  model: DroneModel,
  flight: Flight,
  course: Course,
  clock: number,
  seconds: number,
) => {
  const { stiffness, push, top, turn } = handling;
  was.copy(model.group.quaternion);
  pull
    .subVectors(course.at, flight.position)
    .multiplyScalar(stiffness)
    .addScaledVector(flight.velocity, -2 * Math.sqrt(stiffness));

  if (pull.length() > push) pull.setLength(push);

  flight.velocity.addScaledVector(pull, seconds);

  if (flight.velocity.length() > top) flight.velocity.setLength(top);

  flight.position.addScaledVector(flight.velocity, seconds);

  const speed = Math.hypot(flight.velocity.x, flight.velocity.z);
  const going = speed > 0.15 ? Math.atan2(flight.velocity.x, flight.velocity.z) : flight.heading;
  const aim = course.face ?? going;
  const off = Math.atan2(Math.sin(aim - flight.heading), Math.cos(aim - flight.heading));
  flight.heading += off * Math.min(1, seconds * turn);

  const [sin, cos] = [Math.sin(flight.heading), Math.cos(flight.heading)];
  const forward = flight.velocity.x * sin + flight.velocity.z * cos;
  const across = flight.velocity.x * cos - flight.velocity.z * sin;
  const speeding = pull.x * sin + pull.z * cos;
  const swerving = pull.x * cos - pull.z * sin;
  flight.rotors += ((course.rotors ?? 1) - flight.rotors) * Math.min(1, seconds * 2.5);
  const wobble = 0.03 * Math.min(1, flight.rotors);
  model.group.position.copy(flight.position);
  model.group.rotation.set(
    tilt(forward * 0.14 + speeding * 0.05 + Math.sin(clock * 1.1) * wobble),
    flight.heading,
    tilt(-across * 0.14 - swerving * 0.05 + Math.cos(clock * 0.9) * wobble),
  );

  if (flight.steady < 1) {
    flight.steady = Math.min(1, flight.steady + seconds * 0.9);
    model.group.quaternion.copy(was.slerp(model.group.quaternion, 1 - Math.exp(-7 * seconds)));
  }

  spinRotors(model, seconds, flight.rotors);
};

/**
 * Carries a drone in the visitor's hand toward `to`: it follows a little behind the pointer,
 * leaning hard into where it's pulled, its rotors `racing` faster than they fly, and keeps the
 * speed it's pulled at, to be thrown with. Its face turns the short way to the visitor.
 */
export const carry = (
  model: DroneModel,
  flight: Flight,
  to: Vector3,
  clock: number,
  seconds: number,
  viewer: Vector3,
  racing = 1.6,
) => {
  pull.subVectors(to, flight.position).multiplyScalar(1 - Math.exp(-14 * seconds));
  flight.position.add(pull);
  flight.velocity.copy(pull).divideScalar(Math.max(seconds, 0.001));
  flight.steady = 0;
  const dx = viewer.x - flight.position.x;
  const dz = viewer.z - flight.position.z;
  const toward = Math.atan2(dx, dz);
  const up = tilt(Math.atan2(viewer.y - flight.position.y, Math.hypot(dx, dz)));
  const off = toward - flight.heading;
  flight.heading += Math.atan2(Math.sin(off), Math.cos(off)) * (1 - Math.exp(-7 * seconds));

  const [sin, cos] = [Math.sin(flight.heading), Math.cos(flight.heading)];
  const forward = flight.velocity.x * sin + flight.velocity.z * cos;
  const across = flight.velocity.x * cos - flight.velocity.z * sin;
  model.group.position.copy(flight.position);
  model.group.rotation.set(
    Math.max(-0.9, Math.min(0.9, forward * 0.12 - up)) + Math.sin(clock * 9) * 0.05,
    flight.heading,
    Math.max(-0.9, Math.min(0.9, -across * 0.12)) + Math.cos(clock * 7) * 0.05,
  );
  flight.rotors = 1;
  spinRotors(model, seconds, racing);
};

/**
 * How a loose drone moves through the air: the share of its speed the air takes each second, how
 * hard it falls and how much of its speed a bounce keeps.
 */
const air = { drag: 1.3, thrownFall: 3.2, wreckFall: 9.8, bounce: 0.35 } as const;

/**
 * The room a loose drone tumbles in: the ground's height across the page, the far reaches robots
 * roam to, the back wall and the bench's front edge.
 */
export interface TumbleRoom {
  readonly drag?: number;
  readonly groundAt: (x: number) => number;
  readonly roam: { readonly halfWidth: number };
  readonly wall: { readonly z: number };
  readonly bench: { readonly halfDepth: number };
}

/**
 * Moves a loose drone a frame, in the `room` it is given once: thrown, it slows in the air, sinks a little and tumbles, its
 * rotors fighting on; wrecked, it falls hard, its rotors dead. Either bounces off the bench's top
 * or the page off its ends, the back wall, the front edge and the far reaches robots roam to, its
 * tumble slowing each time, and comes down on any of `ledges` on the page, to lie there a while
 * and then slide off its nearer end. Says whether it hit something.
 */
export const tumbleIn =
  ({ groundAt, roam, wall, bench, drag = air.drag }: TumbleRoom) =>
  (model: DroneModel, flight: Flight, seconds: number, ledges: Ledges | null = null) => {
    const wrecked = flight.mode === 'wrecked';
    const { position, velocity, spin } = flight;
    const was = position.y;
    velocity.multiplyScalar(Math.exp(-(wrecked ? 0.3 : drag) * seconds));
    velocity.y -= (wrecked ? air.wreckFall : air.thrownFall) * seconds;
    position.addScaledVector(velocity, seconds);
    spin.multiplyScalar(Math.exp(-(wrecked ? 0.4 : 1.2) * seconds));
    let hit = false;

    const falling = flight.perched < 0;
    const perch = falling
      ? null
      : (ledges?.(position.x, position.z, was - droneHull, position.y - droneHull) ?? null);
    flight.perched = perchedAfter(flight.perched, perch !== null, seconds);
    const floor = perch === null ? groundAt(position.x) + droneHull : perch.height + droneHull;
    if (perch !== null && flight.perched > ledge.rest) velocity.x = perch.off * ledge.tip;

    if (position.y < floor) {
      hit = velocity.y < -1;
      position.y = floor;
      velocity.y = Math.abs(velocity.y) * air.bounce;
      velocity.x *= 0.6;
      velocity.z *= 0.6;
      spin.multiplyScalar(wrecked ? 0.3 : 0.6);
    }

    const edges: ReadonlyArray<readonly ['x' | 'z', number, number]> = [
      ['x', -roam.halfWidth, 1],
      ['x', roam.halfWidth, -1],
      ['z', wall.z + 0.25, 1],
      ['z', bench.halfDepth, -1],
    ];
    edges.forEach(([side, edge, inward]) => {
      if ((position[side] - edge) * inward >= 0) return;

      hit = hit || Math.abs(velocity[side]) > 1;
      position[side] = edge;
      velocity[side] = Math.abs(velocity[side]) * inward * air.bounce;
    });

    const turnRate = spin.length();

    if (turnRate > 0.001) {
      turnBy.setFromAxisAngle(axis.copy(spin).divideScalar(turnRate), turnRate * seconds);
      model.group.quaternion.premultiply(turnBy);
    }

    model.group.position.copy(position);
    flight.heading = model.group.rotation.y;

    if (!wrecked) spinRotors(model, seconds, 0.7);

    return hit;
  };
