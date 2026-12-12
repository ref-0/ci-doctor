import { MathUtils, Vector3 } from 'three';

import { clearBetween, takenAt } from './kit/paths';
import { gravity, type Spot, type Vec } from './kit/physics';
import type { Flight } from './models/drones';
import { type CatchPose, cradle } from './models/motion';
import { crateSize } from './models/things-model';
import { dropBuild, loosen } from './robots';
import type { Crate, Robot, Step, World } from './world';

/** The crate hangs by the lamp rail on its lid. A pair passes it across the aisle at chest height. */
const slung = 0.28 + crateSize / 2;

const hover = 1.59;

const reach = 0.476;

const high = 0.165;

const span = 1.025;

// Stand three-quarters to the room so the falling parcel clears the visor in the wide shot.
const receiving = -0.88;

const distance = (a: Spot, b: Spot) => Math.hypot(b.x - a.x, b.z - a.z);

const smooth = MathUtils.smoothstep;

const mix = MathUtils.lerp;

const facing = (a: Spot, b: Spot) => Math.atan2(b.x - a.x, b.z - a.z);

/** Don't preempt a tool, the line, a visitor's gesture or a trip off the floor. */
const available = (world: World, robot: Robot) =>
  robot.role === 'worker' &&
  robot.mode === 'active' &&
  robot.carrying === null &&
  !robot.caked &&
  !robot.dancing &&
  !robot.coat &&
  robot.swamFor === 0 &&
  robot.stuck === 0 &&
  robot !== world.hauler.driver &&
  robot !== world.hauler.claimedBy &&
  robot !== world.gateBy &&
  robot !== world.gateClaim &&
  Math.abs(robot.body.position.x) < 7.5 &&
  robot.job.every(
    (step, index) =>
      (step.do === 'go' && step.target.to === 'spot' && Math.abs(step.target.spot.x) < 8) ||
      (step.do === 'react' && (index > 0 || step.motion === 'stand')),
  );

/** The same two steps identify our appointment even if a visitor interrupts the walk. */
interface Participant {
  readonly robot: Robot;
  readonly walk: Step | null;
  readonly wait: Extract<Step, { do: 'delivery' }>;
}

const meet = (robot: Robot, spot: Spot | null, to: Spot, words: string): Participant => {
  const walk: Step | null =
    spot === null
      ? null
      : {
          do: 'go',
          target: { to: 'spot', spot },
          words: 'meeting the courier',
        };
  const wait: Participant['wait'] = { do: 'delivery', facing: to, face: 'curious', words };
  robot.job = walk === null ? [wait] : [walk, wait];
  robot.stepFor = 0;
  robot.path = [];
  robot.pathTo = null;

  return { robot, walk, wait };
};

const waiting = (hand: Participant) => hand.robot.job[0] === hand.wait;

/** The passing hauler can push a waiting worker aside. Walk back before signalling Zip. */
const returnToMark = ({ robot, walk, wait }: Participant) => {
  if (
    robot.job[0] !== wait ||
    walk?.do !== 'go' ||
    walk.target.to !== 'spot' ||
    distance(robot.body.position, walk.target.spot) < 0.05
  )
    return;

  robot.job.unshift(walk);
  robot.stepFor = 0;
  robot.pathTo = null;
};

const present = ({ robot, walk, wait }: Participant) =>
  robot.mode === 'active' && !robot.caked && (robot.job[0] === walk || robot.job[0] === wait);

/** Real jobs, including an interruption in front of ours, keep their place in the queue. */
const dismiss = ({ robot, walk, wait }: Participant, crate: Crate | null) => {
  const before = robot.job[0];
  const index = robot.job.findIndex((step) => step === walk || step === wait);
  if (index < 0) return;

  const feed: Step[] =
    crate !== null && robot.carrying === crate
      ? [
          { do: 'go', target: { to: 'feed' }, words: 'taking the delivery to the hopper' },
          { do: 'feed', crate, fresh: true },
        ]
      : [];
  robot.job = robot.job.filter((step) => step !== walk && step !== wait);
  robot.job.splice(index, 0, ...feed);

  if (before !== robot.job[0]) {
    robot.stepFor = 0;
    robot.path = [];
    robot.pathTo = null;
  }
};

/** Open aisles, clear of the belt, the machinery and the shelf. Try both sides of the room. */
const aisles: readonly Spot[] = [
  { x: -1.66, z: 1.78 },
  { x: 1.66, z: 1.78 },
  { x: -2.94, z: 3.61 },
  { x: 2.94, z: 3.61 },
  { x: -1.84, z: 0.05 },
  { x: 1.84, z: 0.05 },
];

interface Meeting {
  readonly first: Robot;
  readonly second: Robot;
  readonly right: Spot;
  readonly left: Spot;
}

/** The nearer pair take opposite ends, with the worker on the hopper side taking it on. */
const meetingOf = (world: World) => {
  const free = world.robots.filter((robot) => available(world, robot));
  if (free.length < 2) return null;

  let best = Infinity;
  let found: Meeting | null = null;

  for (const { x, z } of aisles) {
    const right = { x: x + span / 2, z };
    const left = { x: x - span / 2, z };
    const drop = { x: right.x + reach * Math.sin(receiving), z: z + reach * Math.cos(receiving) };
    if (
      takenAt(world.grid, left) ||
      takenAt(world.grid, right) ||
      takenAt(world.grid, drop) ||
      !clearBetween(world.grid, left, right) ||
      !clearBetween(world.grid, { x, z }, { x, z: Math.min(4.3, z + 1.5) })
    )
      continue;

    for (const first of free)
      for (const second of free) {
        if (first === second) continue;
        const a = distance(first.body.position, right);
        const b = distance(second.body.position, left);
        const cost =
          Math.max(a, b) + 0.3 * (a + b) + (second.trade === 'porter' ? -0.8 : 0) - 0.26 * z;
        if (cost >= best || Math.max(a, b) > 6.8) continue;

        if (
          world.robots.some(
            (other) =>
              other !== first &&
              other !== second &&
              Math.min(distance(other.body.position, left), distance(other.body.position, right)) <
                0.78,
          )
        )
          continue;
        best = cost;
        found = { first, second, right, left };
      }
  }

  return found;
};

type Phase = 'fetch' | 'approach' | 'ready' | 'fall' | 'caught' | 'pass' | 'saved';

interface Delivery {
  readonly first: Participant;
  readonly second: Participant | null;
  readonly course: Vector3;
  readonly from: Vector3;
  readonly target: Vector3;
  crate: Crate | null;
  phase: Phase;
  time: number;
  yaw: number;
}

const next = (job: Delivery, phase: Phase) => {
  job.phase = phase;
  job.time = 0;
};

const start = ({ first, second, right, left }: Meeting): Delivery => {
  const target = new Vector3(
    right.x + reach * Math.sin(receiving),
    first.body.position.y + high,
    right.z + reach * Math.cos(receiving),
  );

  return {
    first: meet(first, right, target, 'watching for a delivery'),
    second: meet(second, left, right, 'waiting to take the build'),
    // Zip comes in from above the workshop, carrying a build from the waiting stock.
    course: new Vector3(right.x, 6.2, right.z),
    from: new Vector3(),
    target,
    phase: 'fetch',
    crate: null,
    time: 0,
    yaw: receiving,
  };
};

/** One source of truth for both sets of hands. Ownership changes only while both have a grip. */
const hold = (robot: Robot, crate: Crate) => {
  if (crate.holder !== null) crate.holder.carrying = null;
  robot.carrying = crate;
  crate.holder = robot;
  crate.claimedBy = robot;
  crate.place = 'carried';
  crate.body.free = false;
  Object.assign(crate.body.velocity, { x: 0, y: 0, z: 0 });
};

/** Release at the actual point the courier reached. Gravity is the same as for a missed catch. */
const release = (job: Delivery, crate: Crate) => {
  job.from.copy(crate.body.position);
  job.first.wait.words = 'catching a build';
  job.first.wait.face = 'surprised';
  next(job, 'fall');
};

const atHands = (at: Vec, robot: Robot, turn: number, out: number, up: number) => {
  const { position } = robot.body;
  at.x = position.x + Math.sin(turn) * out;
  at.y = position.y + up;
  at.z = position.z + Math.cos(turn) * out;
};

/** Use the same reach and clearance for the visitor's hint and the actual release. */
const receiverAt = (world: World, at: Vec) => {
  if (!world.lively || world.prelude || world.dancing || at.y >= 3.6) return null;

  let nearest: { robot: Robot; turn: number; target: Vector3 } | null = null;
  let range = 0.72;

  for (const robot of world.robots) {
    const { position } = robot.body;
    const gap = distance(position, at);
    if (gap >= range || at.y <= position.y + 0.5 || !available(world, robot)) continue;

    const turn = gap < 0.2 ? robot.heading : facing(position, at);
    const target = new Vector3();
    atHands(target, robot, turn, reach, high);

    if (takenAt(world.grid, target)) continue;
    nearest = { robot, turn, target };
    range = gap;
  }

  return nearest;
};

/** The visitor can send Zip over a nearby, free worker too. Misses still fall to the floor. */
const offered = (world: World, crate: Crate): Delivery | null => {
  const receiver = receiverAt(world, crate.body.position);
  if (receiver === null) return null;

  const { robot, turn, target } = receiver;

  const job: Delivery = {
    first: meet(robot, null, target, 'catching a build'),
    second: null,
    course: new Vector3(),
    from: new Vector3(),
    target,
    phase: 'fall',
    crate,
    time: 0,
    yaw: turn,
  };
  crate.body.free = false;
  crate.place = 'courier';
  release(job, crate);

  return job;
};

/** Keep the meeting level with the workers, even when they stop a few centimetres short. */
const approach = (job: Delivery, flight: Flight, crate: Crate) => {
  const { position } = flight;
  const { first, second, course, target } = job;
  Object.assign(crate.body.position, { x: position.x, y: position.y - slung, z: position.z });

  if (second === null) return;
  returnToMark(first);
  returnToMark(second);

  if (!waiting(first) || !waiting(second)) {
    if (job.phase === 'ready') next(job, 'approach');

    return;
  }

  const a = first.robot.body.position;
  const b = second.robot.body.position;
  atHands(target, first.robot, receiving, reach, high);
  course.set(target.x, hover, target.z);
  second.wait.facing = a;

  if (job.phase === 'approach') {
    const over = position.distanceTo(course) < 0.085 && flight.velocity.length() < 0.22;
    if (
      over &&
      first.robot.stepFor > 0.5 &&
      second.robot.stepFor > 0.45 &&
      Math.abs(distance(a, b) - span) < 0.1
    )
      next(job, 'ready');

    return;
  }

  if (job.time >= 0.63) release(job, crate);
};

/** A little downward give on impact, then recover, glance at the partner and turn to offer it. */
const give = (time: number) => Math.sin(Math.min(1, time / 0.34) * Math.PI) * Math.exp(-time * 3);

const steady = (job: Delivery, crate: Crate) => {
  const { first, second, time } = job;
  const { position } = crate.body;
  const saved = job.phase === 'saved';
  const brace = give(time) * (saved ? 0.5 : 1);
  const settle = smooth(time, 0.06, 0.47);
  const out = mix(
    saved ? distance(first.robot.body.position, job.target) : reach,
    cradle.out,
    settle,
  );
  const up = mix(job.target.y - first.robot.body.position.y, cradle.high, settle) - brace * 0.135;

  if (second !== null) {
    job.yaw = mix(
      receiving,
      facing(first.robot.body.position, second.robot.body.position),
      smooth(time, 0.49, 1.14),
    );
    first.wait.facing = position;
  }

  atHands(position, first.robot, job.yaw, out, up);

  if (time < (second === null ? 0.68 : 1.22)) return false;

  if (second === null) return true;

  first.wait.words = 'passing the build';
  second.wait.words = 'taking the build';
  second.wait.face = 'happy';
  next(job, 'pass');

  return false;
};

/** Move a single crate into both workers' hands. Their thumbs overlap in time, never in space. */
const pass = (job: Delivery, crate: Crate) => {
  const { first, second, time } = job;
  if (second === null) return true;

  const a = first.robot.body.position;
  const b = second.robot.body.position;
  const gap = distance(a, b);
  const offer = smooth(time, 0, 0.44);
  const take = smooth(time, 0.85, 1.36);
  const out = mix(mix(cradle.out, gap / 2, offer), gap - cradle.out, take);
  const up = cradle.high + 0.066 * (offer - take) - 0.025 * Math.sin(Math.PI * take);
  atHands(crate.body.position, first.robot, job.yaw, out, up);
  job.target.copy(crate.body.position);

  if (time >= 0.66 && crate.holder === first.robot) {
    hold(second.robot, crate);
    first.wait.face = 'proud';
    second.wait.words = 'taking the delivery to the hopper';
  }

  return time >= 1.46;
};

/** If the carrier is called away or picked up while four palms are closed, the other pair holds on. */
const save = (job: Delivery): Delivery | null => {
  const { first, second, crate, target, phase, time } = job;
  if (
    phase !== 'pass' ||
    second === null ||
    time < 0.53 ||
    time > 0.71 ||
    crate?.place !== 'loose' ||
    crate.grabbed ||
    crate.claimedBy !== null ||
    crate.holder !== null
  )
    return null;

  const helper = present(first) ? first : second;
  const { robot, wait } = helper;
  if (
    !present(helper) ||
    !waiting(helper) ||
    robot.carrying !== null ||
    distance(robot.body.position, target) > 0.58
  )
    return null;

  dismiss(helper === first ? second : first, null);
  hold(robot, crate);
  Object.assign(crate.body.position, target);
  wait.facing = target;
  wait.face = 'surprised';
  wait.words = 'saving the delivery';

  return {
    ...job,
    first: helper,
    second: null,
    time: 0,
    phase: 'saved',
    yaw: facing(robot.body.position, target),
  };
};

/** The courier can leave once it lets go. After that only a worker or the crate can interrupt. */
const flying = ({ phase }: Delivery) =>
  phase === 'fetch' || phase === 'approach' || phase === 'ready';

const advance = (world: World, job: Delivery, flight: Flight, free: boolean) => {
  const { first, second, phase, time, crate } = job;
  if (
    !present(first) ||
    (second !== null && !present(second)) ||
    (flying(job) && (!free || flight.mode !== 'flying')) ||
    time > 9
  )
    return true;

  if (phase === 'fetch') {
    if (flight.position.y < 5.7) return false;
    const build = dropBuild(world, flight.position);
    if (build === null) return true;

    build.place = 'courier';
    build.body.free = false;
    build.body.position.y -= slung;
    job.crate = build;
    job.course.copy(job.target).setY(hover + 0.4);
    next(job, 'approach');

    return false;
  }

  if (
    crate === null ||
    crate.grabbed ||
    (crate.place !== 'courier' && crate.holder !== first.robot && crate.holder !== second?.robot)
  )
    return true;

  switch (phase) {
    case 'approach':
    case 'ready':
      approach(job, flight, crate);
      break;

    case 'fall': {
      const { from, target } = job;
      const at = crate.body.position;
      const fraction = Math.min(1, time / Math.sqrt((2 * (from.y - target.y)) / gravity));
      const across = 1 - (1 - fraction) ** 2;
      at.x = mix(from.x, target.x, across);
      at.z = mix(from.z, target.z, across);
      at.y = mix(from.y, target.y, fraction * fraction);

      if (fraction < 1) break;

      hold(first.robot, crate);
      first.wait.face = 'happy';
      first.wait.words = 'steadying the build';
      next(job, 'caught');
      break;
    }

    case 'saved':
    case 'caught':
    case 'pass':
      if (
        second !== null &&
        Math.abs(distance(first.robot.body.position, second.robot.body.position) - span) > 0.11
      )
        return true;

      return phase === 'pass' ? pass(job, crate) : steady(job, crate);
  }

  return false;
};

/** Arm targets in world space. The giver slides its palms back to make room for the other pair. */
const poseFor = (job: Delivery, robot: Robot): CatchPose | null => {
  const { first, second, phase, time, crate, target } = job;
  if (crate === null || phase === 'fetch' || phase === 'approach') return null;

  const lead = first.robot === robot;
  if (!lead && second?.robot !== robot) return null;

  if (phase === 'saved')
    return {
      at: crate.body.position,
      yaw: job.yaw,
      weight: 1,
      spread: 0,
      back: cradle.back + 0.068 * (1 - smooth(time, 0, 0.46)),
      dip: give(time) * 0.5,
      nod: 0,
    };

  if (phase !== 'pass') {
    if (!lead) return null;

    let weight = 1;
    if (phase === 'ready') weight = smooth(time, 0, 0.44);

    if (phase === 'fall' && second === null) weight = smooth(time, 0, 0.14);

    return {
      at: phase === 'caught' ? crate.body.position : target,
      yaw: job.yaw,
      weight,
      spread: 0.055 * (phase === 'caught' ? 1 - smooth(time, 0, 0.075) : 1),
      back: cradle.back,
      dip: phase === 'caught' ? give(time) : 0,
      nod: 0,
    };
  }

  const opening = lead ? smooth(time, 0.68, 0.92) : 1 - smooth(time, 0.34, 0.53);
  const shared = lead ? smooth(time, 0, 0.39) : 1 - smooth(time, 0.86, 1.35);
  const nod = lead ? smooth(time, 0.85, 1.22) : smooth(time, 1, 1.42);

  return {
    at: crate.body.position,
    yaw: job.yaw + (lead ? 0 : Math.PI),
    weight: lead ? 1 - smooth(time, 0.81, 1.22) : smooth(time, 0, 0.43),
    spread: opening * 0.055,
    back: cradle.back + shared * 0.068,
    dip: 0,
    nod: Math.sin(Math.PI * nod),
  };
};

/**
 * One courier serves the whole room. Its flight lives in the scene, so appointments run on
 * the workshop clock beside that flight. A held drone can still drop a build anywhere.
 */
export const deliveriesOf = (world: World) => {
  let active: Delivery | null = null;
  let wait = 0.45;

  const step = (flight: Flight, seconds: number, free: boolean) => {
    if (world.prelude || !world.lively || seconds <= 0) return;

    if (active === null) {
      wait -= seconds;

      if (wait > 0 || !free || flight.mode !== 'flying' || world.dancing || world.fire.level > 0)
        return;

      wait = 1.2;

      if (!world.crates.some((crate) => crate.place === 'waiting')) return;

      const meeting = meetingOf(world);
      if (meeting === null) return;
      active = start(meeting);
    }

    const job = active;
    job.time += seconds;

    if (!advance(world, job, flight, free)) return;

    const saved = save(job);

    if (saved !== null) {
      active = saved;

      return;
    }

    const { first, second, crate } = job;

    if (crate?.place === 'courier') {
      // A visitor can take either robot or Zip out of the exchange. Don't pull a snatched crate back.
      loosen(world, crate);
      crate.body.free = true;
      crate.body.velocity.y = job.phase === 'fall' ? -gravity * job.time : -0.5;
    }

    dismiss(first, crate);

    if (second !== null) dismiss(second, crate);
    active = null;
    wait = crate?.holder ? 31 : 6;
  };

  return {
    step,
    receiver: (at: Vec) =>
      active === null && world.crates.some((crate) => crate.place === 'waiting')
        ? (receiverAt(world, { x: at.x, y: at.y - slung, z: at.z })?.robot ?? null)
        : null,
    drop: (at: Vec) => {
      const crate = dropBuild(world, { x: at.x, y: at.y - slung, z: at.z });
      if (active === null && crate !== null) active = offered(world, crate);

      return crate;
    },
    get active() {
      return active;
    },
    get course() {
      return active !== null && flying(active) ? active.course : null;
    },
    pose: (robot: Robot) => (active === null ? null : poseFor(active, robot)),
  };
};
