import { type Block, inside, type Spot } from './kit/physics';
import { floor, groundAt, hauler as size, heavy as box, roam, robotRadius } from './layout';
import { clearBetween, gridOf, pathBetween, takenAt } from './kit/paths';
import {
  blocksOf,
  haulerBlock,
  type HaulPhase,
  heavyBlock,
  heavyEvery,
  replan,
  type World,
} from './world';

/** How the hauler drives: its top speed, in units a second, how fast it turns, in radians a second, and how near a point on its way counts as reached. */
const driving = { speed: 1.45, turn: 2.6, near: 0.12 } as const;

/** How far the hauler keeps from blocks as it plans its way: about half its length, since it turns on the spot. */
const clearance = 0.56;

/**
 * How the hauler lifts a box, in seconds, and when each part of it runs, as shares of the whole:
 * its boom reaches out over the box, its beam comes on, the box rises off the floor, and the boom
 * draws it in to ride over the hauler's front.
 */
export const lifting = {
  seconds: 2.6,
  out: [0, 0.3],
  beam: [0.15, 0.4],
  raise: [0.35, 0.65],
  draw: [0.62, 1],
} as const;

/**
 * Where the box rides in the beam: how far ahead of the hauler's middle, out over its nose and
 * clear of its driver, how high its bottom floats, and how far it bobs.
 */
export const held = { ahead: 0.54, high: 0.74, bob: 0.025 } as const;

/** How far from the box's middle the hauler stops to lift it, its front clear of it. */
const standOff = size.halfLength + box.half + 0.3;

/** How a heavy box comes in: how high above the floor it falls from, how hard it falls, and how much of its speed it keeps bouncing up off the floor once. */
const dropping = { from: 7, gravity: 22, bounce: 0.12 } as const;

/** How far apart a box's drop and any robot or block must be for it to come down there. */
const dropClear = { robot: 1.1, block: 0.45 } as const;

/** How far a point is from another. */
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** Which way a heading faces, as a step along the floor. */
export const ahead = (heading: number): Spot => ({ x: Math.sin(heading), z: Math.cos(heading) });

/** How far along a share of a whole runs between `from` and `to`, 0 before and 1 after. */
export const across = (share: number, [from, to]: readonly [number, number]) =>
  Math.min(1, Math.max(0, (share - from) / (to - from)));

/** A share eased in and out. */
const eased = (share: number) => share * share * (3 - 2 * share);

/** Where the hauler's driver rides: on its deck, behind its middle. */
export const deckSpot = ({ hauler }: World): Spot => {
  const front = ahead(hauler.heading);

  return { x: hauler.x - front.x * size.ride, z: hauler.z - front.z * size.ride };
};

/** Where a robot stands to climb on the hauler, or steps down to: just behind it. */
export const boardSpot = ({ hauler }: World): Spot => {
  const front = ahead(hauler.heading);
  const back = size.halfLength + robotRadius + 0.1;

  return { x: hauler.x - front.x * back, z: hauler.z - front.z * back };
};

/** Where the box rides over the hauler's front, its bottom's height included, bobbing gently in the beam. */
const heldAt = (world: World) => {
  const { hauler } = world;
  const front = ahead(hauler.heading);
  const x = hauler.x + front.x * held.ahead;
  const z = hauler.z + front.z * held.ahead;

  return { x, z, y: groundAt(x) + held.high + Math.sin(world.time * 2.4) * held.bob };
};

/** Whether the hauler stands in its bay, turned the way it parks. */
const inBay = ({ hauler }: World) =>
  apart(hauler, size.park) < 0.15 &&
  Math.abs(
    Math.atan2(Math.sin(hauler.heading - size.heading), Math.cos(hauler.heading - size.heading)),
  ) < 0.08;

/** Puts the hauler into a phase, from its start, planning the robots' grid again when it starts or stops standing still. */
const enter = (world: World, phase: HaulPhase) => {
  const { hauler } = world;
  const still = (each: HaulPhase) => each === 'parked' || each === 'stranded';
  const changes = still(hauler.phase) !== still(phase);
  hauler.phase = phase;
  hauler.for = 0;
  hauler.path = [];
  hauler.pathTo = null;

  if (changes) replan(world);
};

/** The next drive a hauler with a driver on board makes: the box away if it holds one, else to the box if one waits, else back to its bay, or, in it, nothing. */
export const nextLeg = (world: World): HaulPhase => {
  if (world.heavy.state === 'held') return 'away';

  if (world.heavy.state === 'waiting') return 'fetching';

  return inBay(world) ? 'alighting' : 'back';
};

/** Takes a driver on: it's at the controls, and the hauler waits while it climbs on. */
export const takeOn = (world: World) => {
  const { hauler } = world;
  enter(world, 'boarding');
  hauler.claimedBy = null;
};

/** Sets the hauler off on its next drive, once its driver is on board. */
export const setOff = (world: World) => enter(world, nextLeg(world));

/**
 * Leaves the hauler where it is, its driver gone: parked if it stands in its bay with no box, else
 * stranded where it stands, the box still in its beam if it held one, for the next driver.
 */
export const strand = (world: World) => {
  const { hauler } = world;
  hauler.driver = null;
  hauler.speed = 0;
  const empty = world.heavy.state !== 'held';
  enter(world, inBay(world) && empty ? 'parked' : 'stranded');

  if (world.heavy.state === 'falling' || world.heavy.state === 'held') return;

  hauler.lift = 0;
};

/** Parks the hauler, its driver stepped off. */
export const park = (world: World) => {
  world.hauler.driver = null;
  enter(world, 'parked');
};

/** The grid the hauler plans its way on: the blocks, the box waiting on the floor among them, each grown by the hauler's clearance. */
const haulGrid = (world: World) =>
  gridOf(
    floor,
    robotRadius,
    [
      ...blocksOf(world.stations),
      ...(world.heavy.state === 'waiting' ? [heavyBlock(world.heavy)] : []),
    ],
    clearance,
  );

/** Plans the hauler's way to a point, round the blocks, or straight there when nothing's in the way. */
const planTo = (world: World, to: Spot) => {
  const { hauler } = world;
  const grid = haulGrid(world);
  hauler.path = clearBetween(grid, hauler, to) ? [to] : pathBetween(grid, hauler, to);
  hauler.pathTo = to;
};

/** Turns the hauler toward a heading by up to its turn speed, and says how far it still has to turn, in radians. */
const turnTo = (world: World, want: number, seconds: number) => {
  const { hauler } = world;
  const off = Math.atan2(Math.sin(want - hauler.heading), Math.cos(want - hauler.heading));
  const turn = Math.sign(off) * Math.min(Math.abs(off), driving.turn * seconds);
  hauler.heading += turn;

  return Math.abs(off - turn);
};

/** Whether a robot on its feet stands just in front of the hauler, in its way. */
const blocked = (world: World) => {
  const { hauler } = world;
  const front = ahead(hauler.heading);
  const bumper = {
    x: hauler.x + front.x * (size.halfLength + 0.25),
    z: hauler.z + front.z * (size.halfLength + 0.25),
  };

  return world.robots.some(
    (robot) =>
      robot !== hauler.driver &&
      robot.mode === 'active' &&
      apart(robot.body.position, bumper) < robotRadius + 0.22,
  );
};

/**
 * Drives the hauler a step along its way to a point: turning toward the next point on it, slower
 * the more it still has to turn, and on toward it, planning the way again when the point changed.
 * Says whether it got there.
 */
const driveTo = (world: World, to: Spot, seconds: number) => {
  const { hauler } = world;
  if (hauler.pathTo === null || apart(hauler.pathTo, to) > 0.2) planTo(world, to);

  const next = hauler.path[0] ?? to;
  if (apart(hauler, next) < driving.near && hauler.path.length > 1)
    hauler.path = hauler.path.slice(1);

  const left = apart(hauler, to);

  if (left < 0.06) {
    hauler.speed = 0;

    return true;
  }

  const point = hauler.path[0] ?? to;
  const off = turnTo(world, Math.atan2(point.x - hauler.x, point.z - hauler.z), seconds);
  const slowing = Math.min(1, left / 0.5 + 0.25);
  const want = driving.speed * slowing * Math.max(0, Math.cos(Math.min(off, Math.PI / 2))) ** 3;
  hauler.speed += (want - hauler.speed) * Math.min(1, seconds * 5);
  const step = Math.min(hauler.speed * seconds, apart(hauler, point));
  const heading = Math.atan2(point.x - hauler.x, point.z - hauler.z);
  hauler.x += Math.sin(heading) * step;
  hauler.z += Math.cos(heading) * step;
  hauler.rolled += step;

  return false;
};

/** Where the hauler stops to lift the box: in front of it, on the side it comes from, or the next side round that's free. */
const liftSpot = (world: World): Spot => {
  const { hauler, heavy } = world;
  const grid = haulGrid(world);
  const toward = Math.atan2(hauler.x - heavy.x, hauler.z - heavy.z);
  const turns = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.2, -2.2, Math.PI];
  const spots = turns.map((turn) => ({
    x: heavy.x + Math.sin(toward + turn) * standOff,
    z: heavy.z + Math.cos(toward + turn) * standOff,
  }));

  return spots.find((spot) => !takenAt(grid, spot)) ?? spots[0] ?? heavy;
};

/** Where the hauler takes the box: off the floor's left, past the screen's edge, out of sight. */
const awaySpot = (world: World): Spot => ({
  x: -Math.min(roam.halfWidth - 1, world.offstage + 1.8),
  z: size.park.z + 0.4,
});

/**
 * Drives the hauler on a step of its leg, its driver on board: to the box, turning to face it and
 * lifting it; away past the screen's edge, where the box goes; or back to its bay, turning into it.
 * Says whether the leg is done and the driver can climb off.
 */
export const haulStep = (world: World, seconds: number): boolean => {
  const { hauler, heavy } = world;
  hauler.for += seconds;

  switch (hauler.phase) {
    case 'fetching': {
      if (heavy.state !== 'waiting') {
        enter(world, nextLeg(world));

        return false;
      }

      const spot = hauler.pathTo ?? liftSpot(world);
      if (!driveTo(world, spot, seconds)) return false;

      if (turnTo(world, Math.atan2(heavy.x - hauler.x, heavy.z - hauler.z), seconds) > 0.03)
        return false;

      heavy.state = 'held';
      enter(world, 'lifting');
      replan(world);

      return false;
    }

    case 'lifting': {
      hauler.lift = Math.min(1, hauler.for / lifting.seconds);

      if (hauler.lift < 1) return false;

      enter(world, 'away');

      return false;
    }

    case 'away': {
      driveTo(world, awaySpot(world), seconds);

      if (Math.abs(hauler.x) < world.offstage + 0.9) return false;

      heavy.state = 'none';
      heavy.nextAt =
        world.time + heavyEvery.least + world.random() * (heavyEvery.most - heavyEvery.least);
      enter(world, 'back');

      return false;
    }

    case 'back': {
      if (!driveTo(world, size.park, seconds)) return false;

      if (turnTo(world, size.heading, seconds) > 0.02) return false;

      hauler.heading = size.heading;
      Object.assign(hauler, size.park);
      enter(world, 'alighting');

      return false;
    }

    default:
      return hauler.phase === 'alighting';
  }
};

/** Whether the hauler should honk at a robot in its way: on the move, blocked, and not honked lately. */
export const honking = (world: World) =>
  world.hauler.speed < 0.2 &&
  (world.hauler.phase === 'fetching' ||
    world.hauler.phase === 'away' ||
    world.hauler.phase === 'back') &&
  world.time - world.hauler.honkedAt > 3.5 &&
  blocked(world);

/** Where a heavy box may come down now: one of its drops, clear of every robot and block, or none. */
const dropSpot = (world: World): Spot | null => {
  const blocks: ReadonlyArray<Block> = [...blocksOf(world.stations), haulerBlock(world.hauler)];
  const open = box.drops.filter(
    (spot) =>
      world.robots.every((robot) => apart(robot.body.position, spot) > dropClear.robot) &&
      blocks.every((block) => !inside(block, spot, box.half + dropClear.block)),
  );

  return open[Math.floor(world.random() * open.length)] ?? null;
};

/** Sends a heavy box down from above onto a clear spot, if one is free; else tries again shortly. */
const dropHeavy = (world: World) => {
  const { heavy } = world;
  const spot = dropSpot(world);

  if (spot === null) {
    heavy.nextAt = world.time + 4;

    return;
  }

  Object.assign(heavy, {
    state: 'falling',
    x: spot.x,
    z: spot.z,
    y: groundAt(spot.x) + dropping.from,
    falls: 0,
    turn: (world.random() - 0.5) * 0.8,
  });
};

/**
 * Moves the heavy box on: a new one comes when it's due, once the line is open and out of its
 * chaos; one falling comes down, bouncing once on the floor and settling; and one held rides in
 * the hauler's beam, drawn in over its front as it lifts. Says whether a box landed this step.
 */
export const stepHeavy = (world: World, seconds: number): boolean => {
  const { heavy, hauler } = world;
  const ready = !world.chaos && !world.prelude && world.lively;
  if (heavy.state === 'none' && ready && world.time >= heavy.nextAt) dropHeavy(world);

  if (heavy.state === 'held') {
    const riding = heldAt(world);
    const lift = hauler.phase === 'lifting' ? hauler.lift : 1;
    const up = eased(across(lift, lifting.raise));
    const drawn = eased(across(lift, lifting.draw));
    const { lay } = heavy;
    const swing = Math.atan2(
      Math.sin(hauler.heading - lay.turn),
      Math.cos(hauler.heading - lay.turn),
    );
    heavy.x = lay.x + (riding.x - lay.x) * drawn;
    heavy.z = lay.z + (riding.z - lay.z) * drawn;
    heavy.y = groundAt(heavy.x) + (riding.y - groundAt(riding.x)) * up;
    heavy.turn = lay.turn + swing * drawn;

    return false;
  }

  if (heavy.state !== 'falling') {
    if (heavy.state === 'none' && hauler.lift > 0 && hauler.phase !== 'lifting')
      hauler.lift = Math.max(0, hauler.lift - seconds / 0.8);

    return false;
  }

  heavy.falls -= dropping.gravity * seconds;
  heavy.y += heavy.falls * seconds;
  const floor = groundAt(heavy.x);
  if (heavy.y > floor) return false;

  heavy.y = floor;
  const hard = heavy.falls < -4;
  heavy.falls = hard ? -heavy.falls * dropping.bounce : 0;

  if (hard) {
    heavy.landedAt = world.time;
    heavy.landings++;
  }

  if (heavy.falls > 0) return hard;

  heavy.state = 'waiting';
  heavy.wantedAt = world.time;
  heavy.lay = { x: heavy.x, z: heavy.z, turn: heavy.turn };
  replan(world);

  return hard;
};
