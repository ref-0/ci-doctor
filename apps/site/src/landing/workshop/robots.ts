import type { HaulPhase } from './models/hauler-model';
import type { ToolKind } from './models/things-model';
import type { Motion } from './models/motion';
import type { Circuit } from './models/lamps-model';
import type { Face, Say } from './kit/drawings';
import {
  belt,
  bench,
  floor,
  bin,
  bookAt,
  bookSpot,
  danceFloor,
  gateSpot,
  groundAt,
  hauler as haulerLayout,
  hopper,
  lookouts,
  pad,
  pile,
  pool,
  type Reading,
  roam,
  robotRadius,
  shelf,
  slotAt,
  slotSpot,
  sprayFrom,
  type StationKind,
  switchBox,
  switchSpot,
} from './layout';
import {
  boardSpot,
  deckSpot,
  haulStep,
  honking,
  park,
  setOff,
  stepHeavy,
  strand,
  takeOn,
} from './hauler';
import { aloftAt, flightOf, type Grounds, landedAt } from './kit/coat-flight';
import { arcAt, hop, hopAt } from './kit/ledges';
import { descend, leave, note, type Rider, stepLimbo, stop } from './limbo';
import { clearBetween, pathBetween, standBy, takenAt } from './kit/paths';
import {
  type Hit,
  resting,
  stepBodiesOn,
  type Vec,
  type Block,
  inside,
  type Spot,
} from './kit/physics';
import { lineOf, markStory, stepStory } from './story';
import { planOrder, type UpgradeSkill, upgrades } from './upgrades';
import {
  arrive,
  blocksOf,
  byShelf,
  catching,
  type Book,
  type Bringing,
  circuits,
  type Crate,
  foamAt,
  bowing,
  foamed,
  foaming,
  haulBlocks,
  haulerBlock,
  checkNow,
  confiding,
  emergingAt,
  haulerMoving,
  heavyEvery,
  hoist,
  homage,
  homeOf,
  inBin,
  onBelt,
  overShaft,
  possessing,
  restack,
  ride,
  recharging,
  type Robot,
  seat,
  settleFoam,
  shaftFall,
  shaftFloor,
  shaftOpen,
  shelfSpots,
  slick,
  type Stain,
  staining,
  type StationState,
  strolling,
  swimming,
  takingAt,
  type Step,
  stepBelt,
  type Target,
  type Thing,
  type Tool,
  sunk,
  type Upgrade,
  upFront,
  walkIn,
  type Work,
  type World,
} from './world';

/** Moves the workshop's free bodies on, on its floor. */
const stepBodies = stepBodiesOn(floor);

/** The floor the coated robot flies over and lands on: the bench, and a robot's width. */
const coatGrounds: Grounds = {
  halfWidth: bench.halfWidth,
  halfDepth: bench.halfDepth,
  groundAt,
  radius: robotRadius,
};

/** The motion and the words for working with each tool, or by hand, reading. */
const workWith: Readonly<Record<ToolKind | 'book', readonly [Motion, string]>> = {
  wrench: ['wrench', 'tightening'],
  hammer: ['hammer', 'hammering on'],
  magnifier: ['scan', 'inspecting'],
  screwdriver: ['poke', 'tuning'],
  oilcan: ['oil', 'oiling'],
  extinguisher: ['oil', 'spraying'],
  book: ['read', 'reading up at'],
};

/** The tool a bench's tune-up takes, and what the tune-up is called; the welding bench's is welded. */
const benchWork = new Map<StationKind, readonly [ToolKind | null, string]>([
  ['welding', [null, 'the welding bench']],
  ['electronics', ['screwdriver', 'the electronics bench']],
  ['assembly', ['wrench', 'the assembly bench']],
  ['printing', ['oilcan', 'the 3D printer']],
]);

/** How a welder builds and mends an upgrade that takes a tool: with its torch, behind its mask. */
const weldWith: readonly [Motion, string] = ['weld', 'welding'];

/** How fast a robot walks, and carrying, in units a second, how much faster ci-doctor walks, and how fast a robot turns, in radians a second. */
const pace = { walk: 1.75, carrying: 1.45, doctor: 1.3, run: 1.75, turn: 8 } as const;

/** How long a robot keeps walking toward a place before it settles for near enough, or gives up. */
const walkFor = 14;

/** How long a loose crate or upgrade lies before a robot tidies it, and a tool, which can wait longer, in seconds. */
const tidyAfter = 4.5;

const toolTidyAfter = 9;

/** What ci-doctor calls each reading as it measures it. */
const readingWords = new Map<Reading, string>([
  ['backlog', 'counting the builds waiting'],
  ['checks', 'timing the checks at the gate'],
  ['merges', 'timing the wait to merge'],
]);

/** The point straight out toward the viewer, which a robot faces to wave. */
const viewer = (robot: Robot): Spot => ({ x: robot.body.position.x * 0.8, z: 12 });

/** How far apart two points are on the bench. */
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** A body's place on the bench. */
const spotOf = (position: Vec): Spot => ({ x: position.x, z: position.z });

/**
 * Where a robot stands to take a thing: in front of where it rests, beside the belt, before its
 * socket, or beside it where it lies, on the free side nearest the robot, a little farther out
 * when it lies against a station.
 */
const reachFor = (world: World, thing: Thing, robot: Robot): Spot => {
  const { position } = thing.body;
  if (thing.kind === 'tool' && thing.stowed) return homeOf(world, thing).stand;

  if (thing.kind === 'crate' && thing.place === 'belt') {
    const atGate = Math.abs(position.x - belt.gate) < 0.5;

    return {
      x: atGate ? belt.gate - 0.74 : position.x,
      z: belt.z + belt.halfDepth + robotRadius + 0.12,
    };
  }

  if (thing.kind === 'upgrade' && thing.state === 'fitted') return slotSpot(thing.slot);

  const toward = Math.atan2(robot.body.position.x - position.x, robot.body.position.z - position.z);
  const reach = robotRadius + thing.body.radius + 0.06;

  for (const out of [0, 0.15, 0.3, 0.5])
    for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5, Math.PI]) {
      const spot = {
        x: position.x + Math.sin(toward + turn) * (reach + out),
        z: position.z + Math.cos(toward + turn) * (reach + out),
      };
      if (!takenAt(world.grid, spot)) return spot;
    }

  return spotOf(robot.body.position);
};

/**
 * Where a robot stands beside another to reach it: a robot's width from it, on the free side
 * nearest where the robot comes from.
 */
const besideOf = (world: World, robot: Robot, other: Robot): Spot => {
  const { position } = other.body;
  const toward = Math.atan2(robot.body.position.x - position.x, robot.body.position.z - position.z);
  const reach = robotRadius * 2 + 0.1;

  for (const out of [0, 0.15, 0.3])
    for (const turn of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8, 2.5, -2.5, Math.PI]) {
      const spot = {
        x: position.x + Math.sin(toward + turn) * (reach + out),
        z: position.z + Math.cos(toward + turn) * (reach + out),
      };
      if (!takenAt(world.grid, spot)) return spot;
    }

  return spotOf(robot.body.position);
};

/** Where a robot stands to put a dropped build back on the hopper's stack: in front of the hopper, toward the wall, clear of where ci-doctor counts the builds waiting. */
const feedSpot: Spot = { x: hopper.x - 0.25, z: hopper.z + 0.36 + robotRadius + 0.14 };

/**
 * Where a target is now, or null when it's gone, as a thing another robot took. A station's spot
 * is the free one nearest its own round its block, wherever the visitor left it.
 */
const placeOf = (world: World, robot: Robot, target: Target): Spot | null => {
  switch (target.to) {
    case 'spot':
      return target.spot;
    case 'thing':
      return target.thing.holder !== null && target.thing.holder !== robot
        ? null
        : reachFor(world, target.thing, robot);
    case 'station': {
      const station = world.stations[target.station]?.station;

      return station === undefined ? null : standBy(world.grid, station.block, station.spot);
    }

    case 'home':
      return homeOf(world, target.tool).stand;
    case 'book':
      return bookSpot(target.book);
    case 'gate':
      return gateSpot;
    case 'feed':
      return feedSpot;
    case 'slot':
      return slotSpot(target.slot);
    case 'switches':
      return switchSpot;
    case 'hauler':
      return boardSpot(world);
    case 'robot':
      return target.robot.mode === 'active' ? besideOf(world, robot, target.robot) : null;
  }
};

/** What a robot faces while it works: the station's middle, the book, the fire, the belt, the crate, the spot, or the stain. */
const facingOf = (world: World, work: Work): Spot => {
  switch (work.on) {
    case 'station': {
      const block = world.stations[work.station]?.station.block;

      return block ?? { x: 0, z: 0 };
    }

    case 'book':
      return bookAt(work.book);
    case 'fire':
      return pile;

    case 'gate':
      return { x: belt.gate, z: belt.z };
    case 'crate':
      return spotOf(work.crate.body.position);
    case 'upgrade':
      return { x: slotAt(work.upgrade.slot), z: belt.z };
    case 'spot':
      return work.spot;
    case 'stain':
      return { x: work.stain.x, z: work.stain.z };
  }
};

/** Shows a face, and a mark over the head for a moment when given one. */
const show = (robot: Robot, face: Face, say: Say = null) => {
  if (robot.face !== face) robot.faceFor = 0;
  robot.face = face;

  if (say === null) return;

  robot.say = say;
  robot.sayFor = 1.4;
};

/** Plays a motion, from its start when it's a new one. */
const play = (robot: Robot, motion: Motion) => {
  if (robot.motion === motion) return;

  robot.motion = motion;
  robot.motionFor = 0;
};

/** Lets go of everything a robot claimed: its station, the book it was reading, the gate, and the things it was going for. */
const release = (world: World, robot: Robot) => {
  world.stations.forEach((each) => {
    if (each.busyBy === robot) each.busyBy = null;
  });
  world.books.forEach((book) => {
    if (book.readBy === robot) book.readBy = null;
  });

  if (world.gateBy === robot) world.gateBy = null;

  if (world.gateClaim === robot) world.gateClaim = null;
  thingsOf(world).forEach((thing) => {
    if (thing.claimedBy === robot && thing.holder !== robot) thing.claimedBy = null;
  });
  world.stains.forEach((each) => {
    if (each.claimedBy === robot) each.claimedBy = null;
  });

  if (world.hauler.claimedBy === robot) world.hauler.claimedBy = null;
  world.robots.forEach((each) => {
    if (each.helper === robot) each.helper = null;
  });

  if (world.hauler.driver === robot) climbOff(world, robot);
};

/** Takes a robot off the hauler it drove, the job left: it steps down behind it, and the hauler stands where it is. */
const climbOff = (world: World, robot: Robot) => {
  const { position } = robot.body;
  const off = boardSpot(world);
  strand(world);
  const spot = takenAt(world.grid, off) ? spotOf(position) : off;
  Object.assign(position, { x: spot.x, y: groundAt(spot.x) + robotRadius, z: spot.z });
};

/** Every thing in the workshop a robot or the visitor can move: the tools, the crates and the upgrades. */
export const thingsOf = (world: World): ReadonlyArray<Thing> => [
  ...world.tools,
  ...world.crates,
  ...world.upgrades,
];

/** Marks a thing loose on the bench from now: a tool off its rest, a crate off the belt, an upgrade out of its socket. */
export const loosen = (world: World, thing: Thing) => {
  thing.looseSince = world.time;

  switch (thing.kind) {
    case 'tool':
      thing.stowed = false;
      break;
    case 'crate':
      thing.place = 'loose';
      break;
    case 'upgrade':
      thing.state = 'loose';
      break;
  }
};

/** Drops whatever a robot carries, tossed with the given speed, to lie loose until someone tidies it. */
const dropCarried = (world: World, robot: Robot, velocity: Vec) => {
  const thing = robot.carrying;
  if (thing === null) return;

  robot.carrying = null;
  thing.holder = null;
  thing.claimedBy = null;
  thing.body.free = true;
  loosen(world, thing);
  Object.assign(thing.body.velocity, {
    x: velocity.x * 0.7 + (world.random() - 0.5) * 1.5,
    y: Math.max(1.5, velocity.y * 0.5),
    z: velocity.z * 0.7 + (world.random() - 0.5) * 1.5,
  });
};

/** Sets down the tool a robot carries on the bench at its side, to free its hands, for whoever tidies next. */
const setDown = (world: World, robot: Robot) => {
  const thing = robot.carrying;
  if (thing === null) return;

  const { position } = robot.body;
  const spots = [Math.PI / 2, -Math.PI / 2, Math.PI].map((turn) => ({
    x: position.x + Math.sin(robot.heading + turn) * 0.42,
    z: position.z + Math.cos(robot.heading + turn) * 0.42,
  }));
  const spot = spots.find((each) => !takenAt(world.grid, each)) ?? spotOf(position);
  robot.carrying = null;
  thing.holder = null;
  thing.claimedBy = null;
  thing.body.free = true;
  loosen(world, thing);
  Object.assign(thing.body.position, { x: spot.x, y: 0.4, z: spot.z });
  Object.assign(thing.body.velocity, { x: 0, y: 0.6, z: 0 });
};

/** Ends a robot's job where it is: lets go of its claims and stands a moment before planning the next. */
const abandon = (world: World, robot: Robot, say: Say = null) => {
  release(world, robot);
  robot.job = [];
  robot.path = [];
  robot.pathTo = null;
  robot.stuck = 0;
  robot.idleFor = 0.5 + world.random() * 0.6;

  if (say !== null) show(robot, 'curious', say);
};

/** A reaction step: a motion and a face for a while, facing somewhere, with a mark over the head. */
const react = (
  motion: Motion,
  face: Face,
  seconds: number,
  say: Say = null,
  facing: Spot | null = null,
): Step => ({ do: 'react', motion, face, seconds, say, facing });

/** Whether a thing is free for a robot to go for: nobody carries it, claims it or holds it in the visitor's hand. */
const freeFor = (thing: Thing, robot: Robot) =>
  !thing.grabbed &&
  (thing.holder === null || thing.holder === robot) &&
  (thing.claimedBy === null || thing.claimedBy === robot);

/** The steps that put a carried thing away: a tool back where it rests, a crate on the belt, an upgrade in its socket. */
const putAway = (thing: Thing): ReadonlyArray<Step> => {
  switch (thing.kind) {
    case 'tool':
      return [
        {
          do: 'go',
          target: { to: 'home', tool: thing },
          words: `putting the ${thing.tool} back`,
        },
        { do: 'stow', tool: thing },
      ];
    case 'crate':
      return [
        { do: 'go', target: { to: 'feed' }, words: 'putting a build back in the hopper' },
        { do: 'feed', crate: thing, fresh: false },
      ];
    case 'upgrade':
      return fitting(thing);
  }
};

/** The steps that fit a carried upgrade: to its socket, and in. */
const fitting = (upgrade: Upgrade): ReadonlyArray<Step> => [
  {
    do: 'go',
    target: { to: 'slot', slot: upgrade.slot },
    words: `carrying the ${upgrade.skill} upgrade to the line`,
  },
  { do: 'fit', upgrade },
];

const pickUp = (tool: Tool): ReadonlyArray<Step> => [
  { do: 'go', target: { to: 'thing', thing: tool }, words: `fetching the ${tool.tool}` },
  { do: 'take', thing: tool },
];

/** The steps that fetch a tool, after putting away anything else the robot carries; none when it already has it. */
const fetch = (robot: Robot, tool: Tool | null): ReadonlyArray<Step> => {
  if (tool === null || robot.carrying === tool) return [];

  return [...(robot.carrying === null ? [] : putAway(robot.carrying)), ...pickUp(tool)];
};

/** The tools a failed build can be fixed with, the likeliest first. */
const fixWith: ReadonlyArray<ToolKind> = ['wrench', 'hammer', 'screwdriver'];

/**
 * A build that failed for real and no robot is fixing yet, on the belt or where the kicker pushed
 * it, with a free tool close by to fix it with, or by hand; one the kicker pushed off then goes
 * back on the belt. A flake needs no one: the gate reruns it.
 */
const fixJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  const crate = world.crates.find(
    (each) =>
      (each.place === 'belt' || (each.place === 'loose' && each.body.grounded)) &&
      each.check === 'failed' &&
      !each.flaky &&
      freeFor(each, robot),
  );
  if (crate === undefined) return null;

  const kicked = crate.place === 'loose';

  const tool =
    fixWith
      .flatMap((kind) => world.tools.filter((each) => each.tool === kind && freeFor(each, robot)))
      .find(
        (each) =>
          apart(spotOf(each.body.position), spotOf(robot.body.position)) < 3 ||
          robot.carrying === each,
      ) ?? null;
  crate.claimedBy = robot;

  if (tool !== null) tool.claimedBy = robot;

  return [
    ...fetch(robot, tool),
    { do: 'go', target: { to: 'thing', thing: crate }, words: `going to fix build ${crate.hash}` },
    {
      do: 'work',
      at: { on: 'crate', crate },
      motion: tool === null ? 'poke' : workWith[tool.tool][0],
      seconds: 2.4,
      tool,
      makes: null,
      words: `fixing build ${crate.hash}`,
    },
    ...(kicked
      ? [{ do: 'take', thing: crate } satisfies Step, ...putAway(crate)]
      : [react('hop', 'proud', 0.8, '✓')]),
  ];
};

/** Running the gate, when nobody does and builds are coming. */
const gateJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  const coming = world.crates.some((crate) => crate.place === 'belt' && crate.check === 'new');
  if (world.gateBy !== null || world.gateClaim !== null || !coming) return null;

  world.gateClaim = robot;

  return [
    ...(robot.carrying === null ? [] : putAway(robot.carrying)),
    { do: 'go', target: { to: 'gate' }, words: 'heading to the gate' },
    {
      do: 'work',
      at: { on: 'gate' },
      motion: 'scan',
      seconds: 14 + world.random() * 8,
      tool: null,
      makes: null,
      words: 'checking builds at the gate',
    },
  ];
};

/** Putting away a thing left loose a while: a tool back where it rests, a crate back on the belt. */
const tidyJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  const loose = thingsOf(world).find(
    (thing) =>
      freeFor(thing, robot) &&
      thing.holder === null &&
      world.time - thing.looseSince > waitFor(world, thing) &&
      lying(thing) &&
      thing.body.grounded &&
      thing.body.perched === 0,
  );
  if (loose === undefined) return null;

  loose.claimedBy = robot;

  return [
    ...(robot.carrying === null ? [] : putAway(robot.carrying)),
    { do: 'go', target: { to: 'thing', thing: loose }, words: `picking up ${nameOf(loose)}` },
    { do: 'take', thing: loose },
    ...putAway(loose),
  ];
};

/**
 * How far from a stain's middle a robot stands to sweep it up: at least this far, and out at its
 * edge for a wide one, such as the soot round the burning money, so it never stands in the pile.
 */
const sweepFrom = { least: 0.5, edge: 0.4 } as const;

/**
 * Sweeping up a stain left on the floor a while, the oldest first: a robot puts down what it
 * carries, goes to stand beside the stain, on the side it comes from, and sweeps until it's gone.
 */
const cleanJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  const left = world.stains
    .filter((each) => each.claimedBy === null && world.time - each.at > staining.waits)
    .sort((a, b) => a.at - b.at)[0];
  if (left === undefined) return null;

  const { x, z } = robot.body.position;
  const away = Math.max(1e-3, Math.hypot(x - left.x, z - left.z));
  const from = Math.max(sweepFrom.least, left.size * sweepFrom.edge);
  const stand = {
    x: left.x + ((x - left.x) / away) * from,
    z: left.z + ((z - left.z) / away) * from,
  };
  left.claimedBy = robot;
  const words = `sweeping up ${stainWords[left.kind]}`;

  return [
    ...(robot.carrying === null ? [] : putAway(robot.carrying)),
    { do: 'go', target: { to: 'spot', spot: stand }, words },
    {
      do: 'work',
      at: { on: 'stain', stain: left },
      motion: 'sweep',
      seconds: staining.sweeps,
      tool: null,
      makes: null,
      words,
    },
  ];
};

/** What a robot calls each kind of stain while it sweeps it up. */
const stainWords = { scorch: 'the soot', oil: 'the oil', scuff: 'a scuff' } as const;

/**
 * Sweeps a stain a moment, fading it, a full one gone in `staining.sweeps` seconds; once it's gone,
 * or gone from the floor some other way, the floor loses it and the work is done.
 */
const sweep = (world: World, stain: Stain, seconds: number) => {
  stain.strength -= seconds / staining.sweeps;
  const index = world.stains.indexOf(stain);
  if (index >= 0 && stain.strength > 0) return false;

  if (index >= 0) world.stains.splice(index, 1);

  return true;
};

/** How long, in seconds, the fire extinguisher lies where the visitor left it while the workshop waits before a robot hangs it back. */
const rehangAfter = 2.5;

/**
 * While the workshop waits, a robot by the shelf fetches the fire extinguisher once the visitor
 * has left it lying a moment, wherever it landed, and hangs it back on its post.
 */
const rehangJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  const loose = world.tools.find(
    (tool) =>
      tool.tool === 'extinguisher' &&
      freeFor(tool, robot) &&
      tool.holder === null &&
      world.time - tool.looseSince > rehangAfter &&
      lying(tool) &&
      tool.body.grounded,
  );
  if (loose === undefined) return null;

  loose.claimedBy = robot;

  return [
    ...(robot.carrying === null ? [] : putAway(robot.carrying)),
    { do: 'go', target: { to: 'thing', thing: loose }, words: 'fetching the fire extinguisher' },
    { do: 'take', thing: loose },
    ...putAway(loose),
  ];
};

/** How long a loose thing lies before a robot tidies it: a tool waits longer, and longer still while the line is being fixed. */
const waitFor = (world: World, thing: Thing) => {
  if (thing.kind !== 'tool') return tidyAfter;

  return world.story.phase === 'healthy' ? toolTidyAfter : toolTidyAfter * 3;
};

/** Whether a thing lies loose, out of its place: a tool off its rest, a crate or an upgrade on the bench. */
const lying = (thing: Thing) => {
  switch (thing.kind) {
    case 'tool':
      return !thing.stowed;
    case 'crate':
      return thing.place === 'loose';
    case 'upgrade':
      return thing.state === 'loose';
  }
};

/** A thing as a robot calls it. */
const nameOf = (thing: Thing) => {
  switch (thing.kind) {
    case 'tool':
      return `the ${thing.tool}`;
    case 'crate':
      return 'a dropped build';
    case 'upgrade':
      return `the ${thing.skill} upgrade`;
  }
};

/**
 * A tune-up at the workbench nobody's been at longest, with the tool its work takes, when that's
 * free: the tool, the work, a hop, and maybe the tool put back. ci-doctor's console is its
 * own, so the workers leave it be.
 */
const stationJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  const open = world.stations.filter((each) => {
    const tool = benchTool(world, each.kind);

    return (
      each.kind !== 'hub' &&
      each.busyBy === null &&
      !each.lifted &&
      (tool === null || freeFor(tool, robot))
    );
  });
  const longest = open.toSorted((a, b) => a.takenAt - b.takenAt).slice(0, 2);
  const station = longest[Math.floor(world.random() * longest.length)];
  if (station === undefined) return null;

  const tool = benchTool(world, station.kind);
  const named = benchWork.get(station.kind)?.[1] ?? 'the bench';
  const [motion, verb] = tool === null ? weldWith : workWith[tool.tool];
  station.busyBy = robot;
  station.takenAt = world.time;

  if (tool !== null) tool.claimedBy = robot;

  return [
    ...fetch(robot, tool),
    {
      do: 'go',
      target: { to: 'station', station: station.index },
      words: `heading to ${named}`,
    },
    {
      do: 'work',
      at: { on: 'station', station: station.index },
      motion,
      seconds: 4.5 + world.random() * 3,
      tool,
      makes: null,
      words: `${verb} at ${named}`,
    },
    react('hop', 'happy', 0.7, world.random() < 0.5 ? '✓' : '♪'),
    ...(tool !== null && world.random() < 0.55 ? putAway(tool) : []),
  ];
};

/** The tool a skill's work takes, or null for one worked by hand. */
const toolOf = (world: World, skill: UpgradeSkill): Tool | null => {
  const kind = upgrades[skill].tool;

  return kind === null ? null : (world.tools.find((tool) => tool.tool === kind) ?? null);
};

/** The tool a bench's tune-up takes, or null for the welding bench, whose work is welded. */
const benchTool = (world: World, kind: StationKind): Tool | null => {
  const tool = benchWork.get(kind)?.[0] ?? null;

  return tool === null ? null : (world.tools.find((each) => each.tool === tool) ?? null);
};

/**
 * The free workbench a worker builds an upgrade at: the welding bench first for a welder, else the
 * one nobody's been at longest. None when every bench is taken or lifted off the bench.
 */
const benchFor = (world: World, robot: Robot): StationState | undefined => {
  const open = world.stations
    .filter((each) => each.kind !== 'hub' && each.busyBy === null && !each.lifted)
    .toSorted((a, b) => a.takenAt - b.takenAt);

  return (
    (robot.trade === 'welder' ? open.find((each) => each.kind === 'welding') : undefined) ?? open[0]
  );
};

/**
 * The steps that read a skill's book: up to the shelf in front of it, then a while pulling it out,
 * reading it in its hands and putting it back.
 */
const reading = (world: World, book: number, skill: string): ReadonlyArray<Step> => [
  { do: 'go', target: { to: 'book', book }, words: `fetching the ${skill} book` },
  {
    do: 'work',
    at: { on: 'book', book },
    motion: 'read',
    seconds: 3.6 + world.random() * 1.4,
    tool: null,
    makes: null,
    words: `reading the ${skill} skill`,
  },
];

/** Pick up a tool on the way to the shelf if that saves walking, even at carrying speed. */
const prepare = (world: World, robot: Robot, tool: Tool | null, book: Book, bench: Spot) => {
  const read = reading(world, book.index, book.skill);
  if (tool === null || robot.carrying === tool) return read;

  const start = robot.body.position;
  const shelf = bookSpot(book.index);
  const pick = reachFor(world, tool, robot);
  const between = apart(shelf, pick);
  const before = apart(start, pick) / pace.walk + (between + apart(shelf, bench)) / pace.carrying;
  const after = (apart(start, shelf) + between) / pace.walk + apart(pick, bench) / pace.carrying;

  return before < after ? [...pickUp(tool), ...read] : [...read, ...pickUp(tool)];
};

/**
 * The next upgrade in ci-doctor's plan a worker can take on, once the plan is written: one not
 * made yet, read up in its skill's book on the shelf, then built at a free workbench with its tool,
 * or welded by a welder, then carried to its socket and fitted; or one new code broke, mended in
 * its socket. Skips any whose tool or book someone else has.
 */
const upgradeJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  if (!world.story.planned) return null;

  for (const skill of planOrder) {
    const upgrade = world.upgrades.find((each) => each.skill === skill);
    const book = world.books.find((each) => each.skill === skill);
    const welds = robot.trade === 'welder' && upgrades[skill].tool !== null;
    const tool = welds ? null : toolOf(world, skill);
    if (upgrade === undefined || !freeFor(upgrade, robot)) continue;

    if (tool !== null && !freeFor(tool, robot)) continue;

    const [motion, verb] = welds ? weldWith : workWith[tool?.tool ?? 'book'];
    const station = upgrade.state === 'unmade' ? benchFor(world, robot) : undefined;

    if (station !== undefined && book !== undefined && book.readBy === null) {
      upgrade.claimedBy = robot;
      station.busyBy = robot;
      station.takenAt = world.time;
      book.readBy = robot;

      if (tool !== null) tool.claimedBy = robot;
      const named = benchWork.get(station.kind)?.[1] ?? 'the bench';

      return [
        ...(robot.carrying === null || robot.carrying === tool ? [] : putAway(robot.carrying)),
        ...prepare(world, robot, tool, book, station.station.spot),
        {
          do: 'go',
          target: { to: 'station', station: station.index },
          words: `heading to ${named} to build the ${skill} upgrade`,
        },
        {
          do: 'work',
          at: { on: 'station', station: station.index },
          motion,
          seconds: 2.8 + world.random() * 1.2,
          tool,
          makes: upgrade,
          words: `${welds ? 'welding' : 'building'} the ${skill} upgrade`,
        },
        ...fitting(upgrade),
        react('hop', 'proud', 0.8, '✓'),
      ];
    }

    if (upgrade.state === 'fitted' && upgrade.broken) {
      upgrade.claimedBy = robot;

      if (tool !== null) tool.claimedBy = robot;

      return [
        ...fetch(robot, tool),
        {
          do: 'go',
          target: { to: 'slot', slot: upgrade.slot },
          words: `going to mend the ${skill} upgrade`,
        },
        {
          do: 'work',
          at: { on: 'upgrade', upgrade },
          motion,
          seconds: 2.2 + world.random(),
          tool,
          makes: null,
          words: `${verb} the ${skill} upgrade`,
        },
        react('hop', 'proud', 0.8, '✓'),
        ...(tool !== null && world.random() < 0.5 ? putAway(tool) : []),
      ];
    }
  }

  return null;
};

/**
 * A worker with nothing it can do for the backed-up line while there's no plan: it goes to look at
 * the builds piling up, and frets.
 */
const worryJob = (world: World, robot: Robot): ReadonlyArray<Step> => {
  for (let tries = 0; tries < 12; tries++) {
    const spot = { x: -5.6 + world.random() * 11.2, z: -0.3 + world.random() * 0.25 };
    if (takenAt(world.grid, spot)) continue;

    const look = { x: spot.x + (world.random() - 0.5) * 2, z: belt.z };

    return [
      ...(robot.carrying === null ? [] : putAway(robot.carrying)),
      { do: 'go', target: { to: 'spot', spot }, words: 'looking at the builds piling up' },
      world.random() < 0.5
        ? react('shake', 'annoyed', 1.1, '…', look)
        : react('stand', 'surprised', 1.3, world.random() < 0.5 ? '!' : '?', look),
    ];
  }

  return [react('shake', 'annoyed', 1, '…')];
};

/** A reservation starts when the worker takes the job, before it walks over to the pad. */
export const chargerUser = (world: World) =>
  world.robots.find(
    (robot) => robot.mode === 'active' && robot.job.some((step) => step.do === 'charge'),
  );

/** Bring forward the next top-up. Let the scheduler finish urgent work first. */
export const requestCharge = (world: World) => {
  if (world.lively && chargerUser(world) === undefined)
    world.nextCharge = Math.min(world.time, world.nextCharge);
};

/**
 * A rest on the charging pad, when nobody else is on it: a flat battery flashing in its eyes as it
 * heads there, then a charge, plugged into the charger, and a hop when it's full. A `brief` one
 * is a quick top-up, for a robot with work waiting.
 */
const chargeJob = (world: World, robot: Robot, brief = false): ReadonlyArray<Step> | null => {
  if (chargerUser(world) !== undefined) return null;

  const taken = world.robots.some(
    (other) =>
      other !== robot && apart(spotOf(other.body.position), pad) < pad.radius + robotRadius,
  );
  if (taken) return null;

  return [
    react('stand', 'lowBattery', 1.2, '…', viewer(robot)),
    ...(robot.carrying === null ? [] : putAway(robot.carrying)),
    { do: 'go', target: { to: 'spot', spot: pad }, words: 'heading to charge' },
    { do: 'charge', seconds: brief ? 4 + world.random() * 1.5 : 6.5 + world.random() * 3 },
    react('hop', 'happy', 0.5, '♪'),
  ];
};

/**
 * A worker's turn on the charging pad, once it's time for the next and the opening's chaos is
 * over, so that every half minute or so one of them goes for a quick top-up, whatever the line is
 * up to. Null while the pad is taken.
 */
const rechargeJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  if (world.time < world.nextCharge || world.chaos || robot.role !== 'worker') return null;

  const charge = chargeJob(world, robot, true);
  if (charge === null) return null;

  world.nextCharge =
    world.time + recharging.least + world.random() * (recharging.most - recharging.least);

  return charge;
};

/** Whether ci-doctor can lend its duck an ear: on its feet, on the floor, with no fire to fight, not stuck, and not off somewhere out of reach. */
const lendsDuck = (world: World, doctor: Robot) =>
  doctor.mode === 'active' &&
  !doctor.caked &&
  world.fire.level === 0 &&
  !doctor.job.some((step) => outOfReach.includes(step.do));

/**
 * A worker's visit to ci-doctor's rubber duck, once it's time for the next and the opening's
 * chaos is over: it walks over to ci-doctor, explains its bug to the duck, sees the answer for
 * itself, and hops off. Null while ci-doctor is busy somewhere it can't be reached.
 */
const duckJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  if (world.time < world.nextDuck || world.chaos || robot.role !== 'worker') return null;

  const doctor = world.robots.find((each) => each.role === 'doctor');
  if (doctor === undefined || !lendsDuck(world, doctor)) return null;

  // Reserve one visit on the walk over. If it is interrupted, the next worker can try.
  if (world.robots.some((each) => each.job.some((step) => step.do === 'confide'))) return null;

  return [
    ...(robot.carrying === null ? [] : putAway(robot.carrying)),
    {
      do: 'go',
      target: { to: 'robot', robot: doctor },
      words: 'off to ask ci-doctor’s rubber duck',
    },
    { do: 'confide', to: doctor },
  ];
};

/**
 * Has a worker tell its bug to ci-doctor's duck, its `confide` step: ci-doctor stops and holds the
 * duck out to it, the worker explains, puzzled, trails off, and a light comes on: it has found the
 * answer itself, and hops. Over at once when ci-doctor is out of reach. Says whether it's done.
 */
const confide = (world: World, robot: Robot, doctor: Robot, seconds: number) => {
  const at = spotOf(doctor.body.position);
  const told = robot.stepFor;

  if (told === 0) {
    if (!lendsDuck(world, doctor) || apart(spotOf(robot.body.position), at) > freeReach)
      return true;

    world.nextDuck =
      world.time + confiding.least + world.random() * (confiding.most - confiding.least);

    const listens = react(
      'stand',
      'curious',
      confiding.tells + confiding.sees,
      null,
      spotOf(robot.body.position),
    );
    if (doctor.job[0]?.do === 'react') doctor.job[0] = listens;
    else doctor.job.unshift(listens);
    doctor.stepFor = 0;
  }

  turnToward(robot, at, seconds);
  const mark = marks.find(([from]) => told <= from && told + seconds > from)?.[1] ?? null;

  if (told < confiding.tells) {
    play(robot, told < confiding.tells * trailsOff ? 'wave' : 'stand');
    show(robot, 'curious', mark);
    robot.words = 'explaining its bug to ci-doctor’s rubber duck';

    return false;
  }

  play(robot, 'hop');
  show(robot, 'happy', mark);
  robot.words = 'never mind: found the bug while explaining it';

  return told >= confiding.tells + confiding.sees;
};

/** How far through its telling a robot trails off, as a share of it. */
const trailsOff = 0.6;

/** The marks a robot telling its bug shows, each from its own moment into the telling, in seconds: its question, the dots as it trails off, and the light bulb as it sees the answer. */
const marks: ReadonlyArray<readonly [number, Say]> = [
  [0, '?'],
  [confiding.tells * trailsOff, '…'],
  [confiding.tells, 'bulb'],
];

/** A free point on the bench, clear of its front and back, anywhere across or on one `side` of its middle, or null when a dozen tries find none. */
const freeSpot = (world: World, side: -1 | 0 | 1 = 0): Spot | null => {
  for (let tries = 0; tries < 12; tries++) {
    const across = side === 0 ? world.random() - 0.5 : side * (0.1 + world.random() * 0.4);
    const spot = {
      x: across * (bench.halfWidth - 1) * 2,
      z: -bench.halfDepth + 1.6 + world.random() * (bench.halfDepth * 2 - 2.2),
    };
    if (!takenAt(world.grid, spot)) return spot;
  }

  return null;
};

/** Whether a point lies past what the screen shows of the floor. */
const offstage = (world: World, spot: Spot) => Math.abs(spot.x) > world.offstage;

/**
 * A stroll out of sight and back: along the floor past the screen's edge on the robot's own side,
 * a look round out there, then back in to a free point on the bench and a wave at the viewer.
 * Some of the time it goes round behind the page and comes back in from the other side. Now and
 * then it comes back with something: a new build for the hopper, or, while ci-doctor's plan still
 * wants one, a part for an upgrade. One robot strolls off at a time, and none while another is out
 * there.
 */
const strollJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  const away = world.robots.some(
    (other) =>
      other !== robot &&
      (offstage(world, spotOf(other.body.position)) ||
        other.job.some(
          (step) =>
            step.do === 'go' && step.target.to === 'spot' && offstage(world, step.target.spot),
        )),
  );
  if (away) return null;

  const side = robot.body.position.x < 0 ? -1 : 1;
  const out = {
    x: side * Math.min(roam.halfWidth - 1, world.offstage + 0.8 + world.random() * 1.6),
    z: -1 + world.random() * 4,
  };

  const round = world.random() < roundShare;
  const other = side < 0 ? 1 : -1;
  const back = freeSpot(world, round ? other : side);
  if (back === null || takenAt(world.grid, out)) return null;

  const bring = world.random() < bringShare ? bringing(world) : null;

  return [
    ...(robot.carrying === null ? [] : putAway(robot.carrying)),
    { do: 'go', target: { to: 'spot', spot: out }, words: 'off for a stroll' },
    react('stand', 'curious', 1.5 + world.random() * 2.5),
    ...(round ? [{ do: 'round' } satisfies Step] : []),
    ...(bring === null ? [] : [{ do: 'bring', what: bring } satisfies Step]),
    { do: 'go', target: { to: 'spot', spot: back }, words: 'strolling back' },
    react('wave', 'happy', 1.3, null, viewer(robot)),
  ];
};

/** How often a robot strolling off comes back with something. */
const bringShare = 0.4;

/** How often a robot strolling off goes round behind the page and comes back in from the other side. */
const roundShare = 0.4;

/** What a robot out of sight could bring back: a part, while an upgrade in the plan isn't made yet, else a new build. */
const bringing = (world: World): Bringing =>
  world.story.planned && world.upgrades.some((upgrade) => upgrade.state === 'unmade')
    ? 'part'
    : 'build';

/**
 * Picks up what a robot out of sight brings back, into its hands: a crate with a new build, from
 * those waiting behind the wall, or a part, an upgrade in the plan nobody's made yet, made out
 * there. Then, instead of the rest of its stroll, it carries it in to the hopper or the part's
 * socket, glad of it. With nothing to bring, it strolls back empty-handed.
 */
const bring = (world: World, robot: Robot, what: Bringing) => {
  const build = world.crates.find((crate) => crate.place === 'waiting' && freeFor(crate, robot));
  const part = world.upgrades.find(
    (upgrade) => upgrade.state === 'unmade' && freeFor(upgrade, robot),
  );
  const thing = what === 'build' ? build : part;
  if (thing === undefined || robot.carrying !== null) return;

  robot.carrying = thing;
  thing.holder = robot;
  thing.claimedBy = robot;
  thing.body.free = false;
  Object.assign(thing.body.position, robot.body.position);
  carry(thing);

  if (thing.kind === 'upgrade') {
    thing.broken = false;
    thing.madeAt = world.time;
  }

  const deliver: ReadonlyArray<Step> =
    thing.kind === 'crate'
      ? [
          { do: 'go', target: { to: 'feed' }, words: 'bringing in a new build' },
          { do: 'feed', crate: thing, fresh: true },
        ]
      : putAway(thing);
  robot.job.splice(1, robot.job.length, ...deliver, react('hop', 'happy', 0.6, '♪'));
};

/**
 * Steps a robot in from offstage at the opening: it starts just past the screen's edge on its
 * side, behind any that came in ahead of it, and walks halfway in before heading to its place.
 */
const enter = (world: World, robot: Robot, side: -1 | 1, behind: number) => {
  const { position } = robot.body;
  position.x = side * Math.min(roam.halfWidth - 1, world.offstage + 0.8 + behind);
  position.y = groundAt(position.x) + robotRadius;
  robot.heading = -side * (Math.PI / 2);
  robot.path = [];
  robot.pathTo = null;
  robot.job.splice(1, 0, {
    do: 'go',
    target: { to: 'spot', spot: { x: (position.x + side * bench.halfWidth) / 2, z: position.z } },
    words: 'walking in',
  });
};

/**
 * Where a robot bows to the overlord in ci-doctor's hologram: on the hub's left, a little toward
 * its front, clear of ci-doctor's place on its right; null while the hub is off the floor.
 */
const bowSpotOf = (world: World): Spot | null => {
  const hub = world.stations.find((each) => each.kind === 'hub');
  if (hub === undefined || hub.lifted) return null;

  const { block } = hub.station;
  const [cos, sin] = [Math.cos(block.turn), Math.sin(block.turn)];
  const [across, deep] = [-(block.halfWidth + robotRadius + 0.3), 0.35];

  return {
    x: block.x + across * cos + deep * sin,
    z: block.z - across * sin + deep * cos,
  };
};

/**
 * A worker's homage to the overlord in ci-doctor's hologram, once it's time for the next: it walks
 * up beside the hub, bows to it while the overlord speaks, takes its zap, and shakes it off,
 * dizzy. One robot at a time, and only while the hub stands on the floor.
 */
const homageJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  const hub = world.stations.find((each) => each.kind === 'hub');
  const spot = bowSpotOf(world);
  const taken = world.robots.some((other) => other.job.some((step) => step.do === 'bow'));
  const due = world.time >= world.nextBow && robot.role === 'worker' && !world.overlordGone;
  if (!due || hub === undefined || spot === null || taken || takenAt(world.grid, spot)) return null;

  const { block } = hub.station;
  world.nextBow = world.time + bowing.least + world.random() * (bowing.most - bowing.least);

  return [
    ...(robot.carrying === null ? [] : putAway(robot.carrying)),
    { do: 'go', target: { to: 'spot', spot }, words: 'off to bow to the overlord' },
    { do: 'bow', to: { x: block.x, z: block.z } },
    react('shake', 'dizzy', 1.1, '…'),
  ];
};

/**
 * A worker's stroll off the screen and back, once it's time for the next, so that every so often
 * one of them leaves the workshop's frame, whatever the line is up to.
 */
const outingJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  if (world.time < world.nextStroll || robot.role !== 'worker') return null;

  const stroll = strollJob(world, robot);
  if (stroll !== null)
    world.nextStroll =
      world.time + strolling.least + world.random() * (strolling.most - strolling.least);

  return stroll;
};

/**
 * A worker's hop down to the card on the page below, once it's time for the next and the card is
 * in view: it walks to the stage's front edge above the card, hops down onto it, sits there a
 * while, waving at the viewer, and hops back up when it has sat its longest or the visitor scrolls
 * back up. One robot at a time.
 */
const sillJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  const { sill } = world;
  const due = sill.open && sill.by === null && world.time >= sill.next;
  if (!due || robot.role !== 'worker' || robot.carrying !== null) return null;

  const edge = bench.halfWidth - 1.2;
  const from = {
    x: Math.max(-edge, Math.min(edge, sill.at.x)),
    z: bench.halfDepth - bench.rim - robotRadius - 0.1,
  };
  if (takenAt(world.grid, from)) return null;

  sill.by = robot.id;
  sill.upAt = null;
  sill.recall = false;
  sill.next = world.time + hop.wait + world.random() * hop.more;

  return [
    { do: 'go', target: { to: 'spot', spot: from }, words: 'off to the page below' },
    { do: 'sill', from },
    react('hop', 'happy', 0.6, '♪', viewer(robot)),
  ];
};

/** Where a robot stands to hop into the paddling pool: beside it, at the free spot nearest where the robot is. */
const poolSide = (world: World, robot: Robot): Spot | null => {
  const { position } = robot.body;
  const toward = Math.atan2(position.x - pool.x, position.z - pool.z);
  const out = pool.half + robotRadius + 0.14;
  const spots = [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, Math.PI].map((turn) => ({
    x: pool.x + Math.sin(toward + turn) * out,
    z: pool.z + Math.cos(toward + turn) * out,
  }));

  return spots.find((spot) => !takenAt(world.grid, spot)) ?? null;
};

/**
 * ci-doctor's dip in the paddling pool, once it's time for the next and the money isn't burning:
 * it walks to the pool's side, hops in, floats round a while on its duck floaty, hops back out,
 * and shakes the water off.
 */
const swimJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  if (world.time < world.nextSwim || world.fire.level > 0) return null;

  const from = poolSide(world, robot);
  if (from === null) return null;

  world.nextSwim = world.time + swimming.least + world.random() * (swimming.most - swimming.least);

  return [
    ...(robot.carrying === null ? [] : putAway(robot.carrying)),
    { do: 'go', target: { to: 'spot', spot: from }, words: 'off for a dip in the paddling pool' },
    { do: 'swim', from, floats: swimming.floats },
    react('shake', 'happy', 0.9, '♪', viewer(robot)),
  ];
};

/** Whether the robots dance now: the radio plays its dance track and the money isn't burning. */
const dancingNow = (world: World) => world.dancing && world.fire.level === 0;

/**
 * ci-doctor's pool party, when the radio plays its dance track: it runs to the pool's side, jumps
 * in, and floats round on its duck floaty for as long as the track plays, while the others dance.
 * Null when it can't get to the pool's side.
 */
const partyJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  const from = poolSide(world, robot);
  if (from === null) return null;

  world.nextSwim = Math.max(world.nextSwim, world.time + swimming.least);

  return [
    {
      do: 'go',
      target: { to: 'spot', spot: from },
      words: 'running to jump in the paddling pool',
      run: true,
    },
    { do: 'swim', from, floats: null },
    react('shake', 'happy', 0.9, '♪', viewer(robot)),
  ];
};

/**
 * How long a dip's float lasts now, in seconds, or null while the dance track holds the robot in
 * the pool: a robot in the water when the track comes on stays in, and one kept in by the track
 * starts its hop out the moment the track stops.
 */
const floatsNow = (world: World, robot: Robot, floats: number | null) => {
  const afloat = Math.max(0, robot.swamFor - swimming.hop);
  if (dancingNow(world) && robot.role === 'doctor')
    return floats === null || afloat < floats ? null : floats;

  return floats ?? afloat;
};

/**
 * Moves a robot through its dip in the paddling pool, its `swim` step: it hops in over the wall
 * from the spot by the pool's side, floats round the pool's middle, bobbing, turned the way it
 * drifts, and hops back out where it got in. Its time in the dip is its own, so a reaction in the
 * middle only pauses it. Says whether it's out.
 */
const swim = (
  world: World,
  robot: Robot,
  step: Extract<Step, { readonly do: 'swim' }>,
  seconds: number,
) => {
  const { position } = robot.body;
  const { from } = step;
  const since = robot.swamFor;
  const floats = floatsNow(world, robot, step.floats);
  if (floats !== step.floats) robot.job = [{ ...step, floats }, ...robot.job.slice(1)];

  const afloat = Math.min(floats ?? Infinity, Math.max(0, since - swimming.hop));
  const round = Math.atan2(from.x - pool.x, from.z - pool.z) + afloat * swimming.drift;
  Object.assign(hopFrom, { x: from.x, y: groundAt(from.x) + robotRadius, z: from.z });
  Object.assign(hopTo, {
    x: pool.x + Math.sin(round) * swimming.out,
    y: pool.water + swimming.rides + Math.sin(world.time * 2.2) * 0.012,
    z: pool.z + Math.cos(round) * swimming.out,
  });
  const glad = robot.role === 'doctor';
  robot.swamFor += seconds;
  robot.words = glad ? 'floating in the paddling pool' : 'dunked in the paddling pool';

  if (since < swimming.hop) {
    arcAt(hopFrom, hopTo, since / swimming.hop, position, swimming.rise);
    turnToward(robot, pool, seconds);
    play(robot, 'hop');
    show(robot, 'happy', since === 0 ? '♪' : null);

    return false;
  }

  const out = floats === null ? -1 : (since - swimming.hop - floats) / swimming.hop;

  if (out < 0) {
    Object.assign(position, hopTo);
    turnToward(
      robot,
      {
        x: pool.x + Math.sin(round + 1.2) * swimming.out,
        z: pool.z + Math.cos(round + 1.2) * swimming.out,
      },
      seconds * 0.35,
    );
    play(robot, glad ? 'float' : 'flail');
    show(robot, glad ? 'happy' : 'surprised');

    return false;
  }

  if (out < 1) {
    arcAt(hopTo, hopFrom, out, position, swimming.rise);
    turnToward(robot, from, seconds);
    play(robot, 'hop');
    show(robot, glad ? 'happy' : 'annoyed');

    return false;
  }

  Object.assign(position, hopFrom);
  robot.swamFor = 0;

  return true;
};

/**
 * Lifts a robot out of the paddling pool when its dip is cut short, its job dropped or swapped for
 * another: it stands at the nearest point on the floor it can.
 */
const climbOut = (world: World, robot: Robot) => {
  const { position } = robot.body;
  const [way] = pathBetween(world.grid, spotOf(position), spotOf(position));
  const spot = way ?? spotOf(position);
  robot.swamFor = 0;
  Object.assign(position, { x: spot.x, y: groundAt(spot.x) + robotRadius, z: spot.z });
};

/** Where a robot hops from and to on its way down to the page below, kept so a hop makes nothing. */
const [hopFrom, hopTo] = [
  { x: 0, y: 0, z: 0 },
  { x: 0, y: 0, z: 0 },
];

/**
 * Moves a robot on its hop to the card on the page below and back, from `from` at the stage's
 * front edge: it hops down onto the card, its torch on at night, out where no lamp shines, sits
 * there, waving at first, the visitor's way, and
 * hops back up once it has sat its longest, or at once when the card calls it back. It goes
 * nowhere unless it's the robot the card waits for and the card can be reached as it sets off.
 * Says whether it's back.
 */
const visitSill = (world: World, robot: Robot, from: Spot, seconds: number) => {
  const { sill } = world;

  if (sill.by !== robot.id || (robot.stepFor === 0 && !sill.open)) {
    if (sill.by === robot.id) sill.by = null;

    return true;
  }

  if (sill.recall && sill.upAt === null) sill.upAt = Math.max(hop.down, robot.stepFor);

  const { leg, share } = hopAt(robot.stepFor, sill.upAt);
  Object.assign(hopFrom, { x: from.x, y: groundAt(from.x) + robotRadius, z: from.z });
  Object.assign(hopTo, sill.at);
  turnToward(robot, viewer(robot), seconds);
  robot.words = 'sitting on the page below';

  switch (leg) {
    case 'down':
      if (world.night) robot.torch = true;

      arcAt(hopFrom, hopTo, share, robot.body.position);
      play(robot, 'hop');
      show(robot, 'surprised', robot.stepFor === 0 ? '!' : null);

      return false;

    case 'sit':
      Object.assign(robot.body.position, hopTo);
      play(robot, robot.stepFor < hop.down + 1.4 ? 'wave' : 'stand');
      show(robot, 'happy');

      return false;

    case 'up':
      arcAt(hopTo, hopFrom, share, robot.body.position);
      play(robot, 'hop');
      show(robot, 'happy');

      return false;

    case 'done':
      Object.assign(robot.body.position, hopFrom);
      sill.by = null;
      sill.upAt = null;

      return true;
  }
};

/** A stroll to a free point, a look round, and now and then a wave at the viewer; or, now and then, a stroll off the screen and back. */
const wanderJob = (world: World, robot: Robot): ReadonlyArray<Step> => {
  const charge = world.random() < 0.22 ? chargeJob(world, robot) : null;
  if (charge !== null) return charge;

  const stroll = world.random() < 0.3 ? strollJob(world, robot) : null;
  if (stroll !== null) return stroll;

  const spot = freeSpot(world);
  if (spot === null) return [react('stand', 'calm', 1)];

  return [
    ...(robot.carrying === null ? [] : putAway(robot.carrying)),
    { do: 'go', target: { to: 'spot', spot }, words: 'looking around' },
    world.random() < 0.35
      ? react('wave', 'happy', 1.3, null, viewer(robot))
      : react('stand', 'curious', 1.2 + world.random()),
  ];
};

/** The same steps with every walk in them run. */
const hurried = (steps: ReadonlyArray<Step>): ReadonlyArray<Step> =>
  steps.map((step): Step => (step.do === 'go' ? { ...step, run: true } : step));

/**
 * The steps that put out the burning money with the extinguisher: the robot starts at the sight,
 * runs to the extinguisher and takes it off its bracket, runs to the pile, sprays the fire out
 * from beside it, and hangs the extinguisher back.
 */
const fireSteps = (robot: Robot, tool: Tool): ReadonlyArray<Step> => [
  react('hop', 'surprised', 0.3, '!', pile),
  ...hurried(fetch(robot, tool)),
  { do: 'go', target: { to: 'spot', spot: sprayFrom }, words: 'running to the fire', run: true },
  {
    do: 'work',
    at: { on: 'fire' },
    motion: 'oil',
    seconds: 1,
    tool,
    makes: null,
    words: 'putting out the burning money',
  },
  react('hop', 'proud', 0.8, '✓', pile),
  ...putAway(tool),
];

/** The fire extinguisher, if a robot may go for it: nobody else carries it, claims it or holds it. */
const extinguisherFor = (world: World, robot: Robot) => {
  const tool = world.tools.find((each) => each.tool === 'extinguisher');

  return tool !== undefined && freeFor(tool, robot) ? tool : null;
};

/** Putting out the burning money: a job for any worker while it burns and nobody has the extinguisher. */
const fireJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  const tool = world.fire.level > 0 ? extinguisherFor(world, robot) : null;
  if (tool === null) return null;

  tool.claimedBy = robot;

  return fireSteps(robot, tool);
};

/**
 * The steps that free a robot the visitor foamed up: the robot starts at the sight, runs over,
 * wipes the foam off, and hops, proud.
 */
const freeSteps = (stuck: Robot): ReadonlyArray<Step> => [
  react('hop', 'surprised', 0.3, '!', spotOf(stuck.body.position)),
  {
    do: 'go',
    target: { to: 'robot', robot: stuck },
    words: 'running to a robot stuck in foam',
    run: true,
  },
  { do: 'free', robot: stuck },
  react('hop', 'proud', 0.6, '✓'),
];

/** The steps a robot is out of reach in: coming in from offstage, round behind the page, down on the card, driving the hauler, in the paddling pool, or taking the overlord over. */
const outOfReach: ReadonlyArray<Step['do']> = [
  'enter',
  'bring',
  'round',
  'sill',
  'drive',
  'swim',
  'possess',
  'emerge',
];

/**
 * Frees a robot from the foam that held it: it's clean, deep foam can't stick it for a while, and
 * it hops, glad, toward the robot that freed it, before it takes up its job where it left it.
 */
const comeFree = (world: World, robot: Robot, by: Robot | null) => {
  robot.caked = false;
  robot.foam = 0;
  robot.helper = null;
  robot.wadedAt = world.time;
  robot.job = [
    react('hop', 'happy', 0.7, '♪', by === null ? null : spotOf(by.body.position)),
    ...robot.job,
  ];
  robot.stepFor = 0;
};

/** A browse at the skills' shelf, the line fixed: a worker reads a book nobody's reading. */
const browseJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  const free = world.books.filter((book) => book.readBy === null);
  const book = free[Math.floor(world.random() * free.length)];
  if (book === undefined) return null;

  book.readBy = robot;

  return [
    ...(robot.carrying === null ? [] : putAway(robot.carrying)),
    ...reading(world, book.index, book.skill),
    react('stand', 'happy', 0.6, '♪'),
  ];
};

/** Where a robot by the shelf looks out at the visitor from while the workshop waits: back toward the camera, square on to the shelf. */
const shelfVisitor: Spot = { x: shelf.x - 6, z: shelf.z };

/**
 * A spot among `spots` that nobody else stands on, blocks or is headed for, and, unless the robot
 * may `stay`, one it isn't already on; null when there's none.
 */
const shelfSpotFor = (
  world: World,
  robot: Robot,
  spots: ReadonlyArray<Spot>,
  stay = false,
): Spot | null => {
  const free = spots.filter(
    (spot) =>
      (stay || apart(spot, spotOf(robot.body.position)) > 0.5) &&
      !takenAt(world.grid, spot) &&
      !takenBy(world, robot, spot) &&
      !world.robots.some(
        (other) =>
          other !== robot &&
          other.job.some(
            (step) =>
              step.do === 'go' && step.target.to === 'spot' && apart(step.target.spot, spot) < 0.5,
          ),
      ),
  );

  return free[Math.floor(world.random() * free.length)] ?? null;
};

/** Where a robot is bound: the spot it is walking to, or where it stands. */
const boundFor = (robot: Robot): Spot => {
  const going = robot.job.find((step) => step.do === 'go' && step.target.to === 'spot');

  return going?.do === 'go' && going.target.to === 'spot'
    ? going.target.spot
    : spotOf(robot.body.position);
};

/** Whether a robot is by the shelf or on its way there. */
const atShelf = (robot: Robot) =>
  byShelf(spotOf(robot.body.position)) ||
  robot.job.some(
    (step) => step.do === 'go' && step.target.to === 'spot' && byShelf(step.target.spot),
  );

/** Whether a robot at the shelf only stands about, free to be sent elsewhere: no walk, no book, no errand. */
const idleAt = (world: World, robot: Robot) =>
  robot.mode === 'active' &&
  robot.job.every((step) => step.do === 'react') &&
  !world.books.some((book) => book.readBy === robot);

/** A robot's walk to a spot by the shelf, then a look at one of its books. */
const browseAt = (world: World, spot: Spot): ReadonlyArray<Step> => [
  { do: 'go', target: { to: 'spot', spot }, words: 'browsing the shelf' },
  react(
    'stand',
    'curious',
    1.2 + world.random() * 1.6,
    null,
    bookAt(Math.floor(world.random() * world.books.length)),
  ),
];

/** Which end of the shelf a spot is by, as the visitor sees it: -1 the left, 1 the right. */
const endOf = (spot: Spot): -1 | 1 => (spot.z < shelf.z ? -1 : 1);

/** The spots among `spots` by one end of the shelf. */
const byEnd = (spots: ReadonlyArray<Spot>, end: -1 | 1) =>
  spots.filter((spot) => endOf(spot) === end);

/**
 * The spots at the back the one there may take: at the far end from the one up front, so the two
 * never line up one behind the other, or at either end with nobody up front.
 */
const backSpotsFor = (world: World, robot: Robot) => {
  const front = world.robots.find(
    (each) => each !== robot && atShelf(each) && upFront(boundFor(each)),
  );

  return front === undefined
    ? shelfSpots.back
    : byEnd(shelfSpots.back, endOf(boundFor(front)) === 1 ? -1 : 1);
};

/**
 * The two at the shelf, at its two ends, trading places, each staying at its own end: the one up
 * front stepping back and the one at the back stepping up, so neither layer ever holds both and
 * nobody crosses in front of the books; null when either has nowhere to go.
 */
const tradePlaces = (world: World, robot: Robot, other: Robot): ReadonlyArray<Step> | null => {
  const front = upFront(spotOf(robot.body.position));
  const [mySide, theirSide] = [endOf(robot.body.position), endOf(other.body.position)];
  const mine = shelfSpotFor(
    world,
    robot,
    byEnd(front ? shelfSpots.back : shelfSpots.front, mySide),
  );
  const theirs = shelfSpotFor(
    world,
    other,
    byEnd(front ? shelfSpots.front : shelfSpots.back, theirSide),
  );
  if (mySide === theirSide || mine === null || theirs === null) return null;

  Object.assign(other, { job: [...browseAt(world, theirs)], stepFor: 0, path: [], pathTo: null });

  return browseAt(world, mine);
};

/**
 * The one at the back slipping off round behind the shelf, out of the visitor's sight, switching
 * its torch on there and coming back with it lit to its end, away from the one up front, to shine
 * it on the books a while before it switches it off.
 */
const torchErrand = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  const left = robot.body.position.z < shelf.z;
  const out = shelfSpots.behind[left ? 0 : 1];
  const back = shelfSpotFor(world, robot, backSpotsFor(world, robot), true);
  if (out === undefined || back === null) return null;

  return [
    { do: 'go', target: { to: 'spot', spot: out }, words: 'fetching a torch' },
    react('stand', 'calm', 0.8 + world.random() * 1.4),
    { do: 'torch', on: true },
    { do: 'go', target: { to: 'spot', spot: back }, words: 'back with a torch' },
    react(
      'stand',
      'curious',
      2.6 + world.random() * 2,
      null,
      bookAt(Math.floor(world.random() * world.books.length)),
    ),
    { do: 'torch', on: false },
  ];
};

/**
 * A robot's next job, away from the shelf while the workshop waits: a worker goes to the shelf
 * when it has fewer than two, to the layer nobody holds; any other walks back to its place, as
 * one the visitor threw off would, unless its place is by the shelf; one at its place stands a
 * while.
 */
const awayJob = (world: World, robot: Robot): ReadonlyArray<Step> => {
  const cast = world.robots.filter((each) => each !== robot && atShelf(each));
  const fronted = cast.some((each) => upFront(boundFor(each)));
  const [kept] = cast;
  const fronts =
    kept === undefined
      ? shelfSpots.front
      : byEnd(shelfSpots.front, endOf(boundFor(kept)) === 1 ? -1 : 1);
  const spot =
    robot.role === 'worker' && cast.length < 2
      ? shelfSpotFor(world, robot, fronted ? backSpotsFor(world, robot) : fronts)
      : null;
  if (spot !== null) return browseAt(world, spot);

  const place = world.places[robot.id];
  if (place !== undefined && !byShelf(place) && apart(place, spotOf(robot.body.position)) > 1)
    return [{ do: 'go', target: { to: 'spot', spot: place }, words: 'walking back' }];

  return [react('stand', 'calm', 2 + world.random() * 3)];
};

/**
 * A robot's next job while the workshop waits for the visitor. Two workers keep the shelf, one up
 * front and one at the back, at opposite ends, and now and then trade places, each at its own end.
 * The one at the back reads a book when nobody is reading, slips off behind the shelf for its
 * torch, or goes back to its end; the one up front stays at its end, looking the
 * books over or out at the visitor, now and then with a wave. Anywhere else, a robot keeps to its
 * place.
 */
const preludeJob = (world: World, robot: Robot): ReadonlyArray<Step> => {
  const here = spotOf(robot.body.position);
  if (!byShelf(here)) return awayJob(world, robot);

  const rehang = rehangJob(world, robot);
  if (rehang !== null) return rehang;

  const front = upFront(here);
  const other = world.robots.find((each) => each !== robot && byShelf(spotOf(each.body.position)));
  const roll = world.random();
  const someoneReads = world.books.some((book) => book.readBy !== null);
  const read = !front && roll < 0.3 && !someoneReads ? browseJob(world, robot) : null;
  if (read !== null) return read;

  const errand = !front && roll < 0.5 ? torchErrand(world, robot) : null;
  if (errand !== null) return errand;

  const traded =
    roll < (front ? 0.45 : 0.7) && other !== undefined && idleAt(world, other)
      ? tradePlaces(world, robot, other)
      : null;
  if (traded !== null) return traded;

  const spot = !front && roll < 0.8 ? shelfSpotFor(world, robot, backSpotsFor(world, robot)) : null;
  if (spot !== null) return browseAt(world, spot);

  const book = bookAt(Math.floor(world.random() * world.books.length));
  if (world.random() < 0.5)
    return [react('stand', 'curious', 1.4 + world.random() * 1.8, null, book)];

  return [
    react(
      world.random() < 0.4 ? 'wave' : 'stand',
      'happy',
      1.1 + world.random(),
      null,
      shelfVisitor,
    ),
  ];
};

/** How long a light may sit wrong before the foreman sees to it: soon after night falls or day breaks, longer after the visitor flipped it. */
const lightsAfter = { turned: 1.2, visitor: 14 } as const;

/**
 * The foreman's round of the switch box: at night, it turns on every light that's off, and by day,
 * it turns off every light left on, taking along whatever tool it carries. Nobody else touches the
 * switches.
 */
const lightsJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  if (robot.trade !== 'foreman') return null;

  const wrong = circuits.filter((circuit) => {
    const power = world.power.get(circuit);
    if (power === undefined || power.on === world.night) return false;

    const since = world.time - Math.max(power.since, world.turnedAt);

    return since > (power.byVisitor ? lightsAfter.visitor : lightsAfter.turned);
  });
  if (wrong.length === 0) return null;

  const words = world.night ? 'switching the lights on' : 'switching the lights off for the day';

  return [
    { do: 'go', target: { to: 'switches' }, words },
    ...wrong.map((circuit): Step => ({ do: 'flip', circuit, on: world.night })),
    react('stand', 'proud', 0.6, '✓', switchBox),
  ];
};

/** How long a heavy box waits for the porter before any other worker runs to the hauler, in seconds. */
const porterFirst = 8;

/**
 * A job for a worker when the hauler needs a driver: a heavy box is down, or the hauler stands
 * where its last driver left it. The porter goes first, startled by the box, and runs to the
 * hauler; any other worker once the box has waited a while, or when the porter can't.
 */
const haulJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  const { hauler, heavy } = world;
  const due = heavy.state === 'waiting' && world.time >= heavy.wantedAt;
  const wanted = due || hauler.phase === 'stranded';
  if (!wanted || hauler.driver !== null || hauler.claimedBy !== null) return null;

  const porter = world.robots.find((each) => each.trade === 'porter' && each.mode === 'active');
  const porterCan = porter !== undefined && !porter.dancing && porter.carrying === null;
  const waited = world.time - heavy.wantedAt;
  if (robot.trade !== 'porter' && porterCan && waited < porterFirst) return null;

  hauler.claimedBy = robot;
  const words = heavy.state === 'waiting' ? 'running to the hauler' : 'going to park the hauler';

  return [
    react('stand', 'surprised', 0.45, '!', heavy.state === 'waiting' ? heavy : hauler),
    { do: 'go', target: { to: 'hauler' }, words, run: true },
    { do: 'drive' },
  ];
};

/**
 * The next job for a worker with none: the fire first, then a failed build, then the lights when
 * they're wrong for the time of day, then the hauler when it needs a driver, then the gate when
 * nobody runs it, then a bow to the
 * overlord, a stroll off the screen or a turn on the charging pad when one is due, then anything
 * left loose, then the next
 * upgrade in ci-doctor's plan. With nothing of those, it
 * frets at the backed-up line until there's a plan, strolls while the line's being fixed, and
 * once it's fixed reads, tunes up a station, strolls, or now and then strolls off the screen and
 * back.
 */
const workerPlan = (world: World, robot: Robot): ReadonlyArray<Step> => {
  const urgent =
    fireJob(world, robot) ??
    fixJob(world, robot) ??
    lightsJob(world, robot) ??
    haulJob(world, robot) ??
    gateJob(world, robot) ??
    homageJob(world, robot) ??
    outingJob(world, robot) ??
    rechargeJob(world, robot) ??
    duckJob(world, robot) ??
    sillJob(world, robot) ??
    tidyJob(world, robot) ??
    upgradeJob(world, robot);
  if (urgent !== null) return urgent;

  if (!world.story.planned) return worryJob(world, robot);

  if (world.story.phase !== 'healthy') return wanderJob(world, robot);

  const roll = world.random();
  if (roll < 0.12)
    return cleanJob(world, robot) ?? browseJob(world, robot) ?? wanderJob(world, robot);

  if (roll < 0.25) return browseJob(world, robot) ?? wanderJob(world, robot);

  if (roll < 0.4) return strollJob(world, robot) ?? wanderJob(world, robot);

  return roll < 0.8
    ? (stationJob(world, robot) ?? wanderJob(world, robot))
    : wanderJob(world, robot);
};

/** ci-doctor at its console a while, typing, saying what it's at. */
const consoleJob = (words: string, seconds: number): ReadonlyArray<Step> => [
  { do: 'go', target: { to: 'station', station: 0 }, words },
  {
    do: 'work',
    at: { on: 'station', station: 0 },
    motion: 'type',
    seconds,
    tool: null,
    makes: null,
    words,
  },
];

/** ci-doctor notices the line's in trouble: a start, a look at the belt, and it's on it. */
const noticeJob = (): ReadonlyArray<Step> => [
  react('stand', 'surprised', 1, '!', { x: belt.gate, z: belt.z }),
  { do: 'mark', mark: 'noticed' },
];

/**
 * ci-doctor measures what it still has to, each at its lookout, then writes the plan at its
 * console and tells the workers.
 */
const measureJob = (world: World): ReadonlyArray<Step> => [
  ...world.story.toRead.flatMap((reading): ReadonlyArray<Step> => {
    const lookout = lookouts.get(reading);
    const words = readingWords.get(reading) ?? 'measuring the line';
    if (lookout === undefined) return [{ do: 'mark', mark: reading }];

    return [
      { do: 'go', target: { to: 'spot', spot: lookout.stand }, words },
      {
        do: 'work',
        at: { on: 'spot', spot: lookout.face },
        motion: 'scan',
        seconds: 1.7,
        tool: null,
        makes: null,
        words,
      },
      { do: 'mark', mark: reading },
    ];
  }),
  ...consoleJob('writing the plan', 2.4),
  { do: 'mark', mark: 'planned' },
  react('wave', 'proud', 1, '!', { x: 0, z: 0 }),
];

/** ci-doctor checks an upgrade a worker just fitted, when there's one it hasn't. */
const checkJob = (world: World, robot: Robot): ReadonlyArray<Step> | null => {
  const upgrade = world.upgrades.find(
    (each) =>
      each.state === 'fitted' &&
      !each.broken &&
      !each.checked &&
      freeFor(each, robot) &&
      world.time - each.madeAt > 2,
  );
  if (upgrade === undefined) return null;

  upgrade.claimedBy = robot;

  return [
    {
      do: 'go',
      target: { to: 'slot', slot: upgrade.slot },
      words: `checking the ${upgrade.skill} upgrade`,
    },
    {
      do: 'work',
      at: { on: 'upgrade', upgrade },
      motion: 'scan',
      seconds: 1.1,
      tool: null,
      makes: null,
      words: `checking the ${upgrade.skill} upgrade`,
    },
    react('stand', 'happy', 0.5, '✓'),
  ];
};

/** ci-doctor at ease, the line fixed: at its console, by the bin watching builds merge, or charging. */
const restJob = (world: World, robot: Robot): ReadonlyArray<Step> => {
  const roll = world.random();
  const merges = lookouts.get('merges');

  if (roll < 0.25) {
    const charge = chargeJob(world, robot);
    if (charge !== null) return charge;
  }

  if (roll < 0.55 && merges !== undefined)
    return [
      { do: 'go', target: { to: 'spot', spot: merges.stand }, words: 'watching builds merge' },
      react('stand', 'happy', 2.5 + world.random() * 2, null, merges.face),
    ];

  return consoleJob('watching the line', 3 + world.random() * 2);
};

/**
 * The next job for ci-doctor: at its console while the line backs up, until it notices; then it
 * measures and writes the plan; while the workers fix the line it checks each upgrade they fit,
 * and takes a dip in the paddling pool now and then when none waits; fixed, it cheers once, then
 * rests, or takes its dip.
 */
const doctorPlan = (world: World, robot: Robot): ReadonlyArray<Step> => {
  const { story } = world;
  if (world.chaos)
    return world.random() < 0.5
      ? [react('shake', 'surprised', 1.1, '!', pile)]
      : [react('stand', 'surprised', 0.9, '!', { x: belt.gate, z: belt.z })];

  switch (story.phase) {
    case 'overwhelmed':
    case 'drifting':
      return world.time - story.since > (story.phase === 'overwhelmed' ? 2.5 : 1.5)
        ? noticeJob()
        : consoleJob('watching the line', 1);
    case 'measuring':
      return measureJob(world);
    case 'fixing':
      return (
        checkJob(world, robot) ?? swimJob(world, robot) ?? consoleJob('following the plan', 1.5)
      );
    case 'healthy':
      return story.cheered
        ? (swimJob(world, robot) ?? restJob(world, robot))
        : [
            { do: 'mark', mark: 'cheered' },
            react('hop', 'proud', 0.8, '♪'),
            react('wave', 'happy', 1.4, null, viewer(robot)),
          ];
  }
};

/** The dance moves a robot runs through, each a motion, a face and a mark, and how long each lasts, in seconds. */
const moves: ReadonlyArray<readonly [Motion, Face, Say]> = [
  ['groove', 'happy', '♪'],
  ['bot', 'focus', null],
  ['twirl', 'happy', null],
  ['disco', 'proud', '♪'],
  ['groove', 'happy', null],
  ['flail', 'dizzy', '!'],
];

const moveFor = 1.9;

/** A robot's place in the dance floor's ring, spread round it by its number. */
const danceSpot = (world: World, robot: Robot): Spot => {
  const angle = (robot.id / world.robots.length) * Math.PI * 2 + 0.4;

  return {
    x: danceFloor.x + Math.sin(angle) * danceFloor.across,
    z: danceFloor.z + Math.cos(angle) * danceFloor.deep,
  };
};

/**
 * A dance: the robot goes to its place in the ring on the dance floor and runs through the moves,
 * starting at its own, facing the ring's middle. When it's done it plans again, and dances on
 * while the track plays.
 */
const danceJob = (world: World, robot: Robot): ReadonlyArray<Step> => [
  { do: 'go', target: { to: 'spot', spot: danceSpot(world, robot) }, words: 'going to dance' },
  ...moves
    .map((move, index) => moves[(index + robot.id) % moves.length] ?? move)
    .map(([motion, face, say]) => react(motion, face, moveFor, say, danceFloor)),
];

/** The next job for a robot with none: browsing while the workshop waits; while the radio plays its dance track and the money doesn't burn, a dance, or for ci-doctor a jump in the paddling pool; else by its role. */
const planFor = (world: World, robot: Robot) => {
  if (world.prelude) return preludeJob(world, robot);

  if (dancingNow(world))
    return robot.role === 'doctor'
      ? (partyJob(world, robot) ?? danceJob(world, robot))
      : danceJob(world, robot);

  return robot.role === 'doctor' ? doctorPlan(world, robot) : workerPlan(world, robot);
};

/**
 * Starts or stops a robot's dance when the radio's track changes: it puts down what it carries
 * and drops its job to dance, or stops dancing to go back to work. A robot in the paddling pool
 * keeps its dip, which follows the track by itself.
 */
const keepTime = (world: World, robot: Robot) => {
  const dancing = dancingNow(world);
  if (robot.dancing === dancing) return;

  robot.dancing = dancing;

  if (robot.job[0]?.do === 'swim') return;

  setDown(world, robot);
  abandon(world, robot, dancing ? '♪' : null);
  robot.idleFor = dancing ? world.random() * 0.4 : 0.3;
};

/** Turns a robot toward a point by up to its turn speed, and says how far it still has to turn, in radians. */
const turnToward = (robot: Robot, point: Spot, seconds: number) => {
  const want = Math.atan2(point.x - robot.body.position.x, point.z - robot.body.position.z);
  const off = Math.atan2(Math.sin(want - robot.heading), Math.cos(want - robot.heading));
  const turn = Math.sign(off) * Math.min(Math.abs(off), pace.turn * seconds);
  robot.heading += turn;

  return Math.abs(off - turn);
};

/** Whether a robot is aloft over the others' heads, the coated robot flying, rather than coming down among them. */
const overHead = (robot: Robot) =>
  robot.mode === 'aloft' && robot.body.position.y > robotRadius + 0.7;

/**
 * Keeps a walking robot clear of the others: it steps aside from any it comes too close to, never
 * back, so in a narrow aisle it squeezes past rather than stalls. One `yielding`, waiting its turn
 * at a spot, steps back too, out of the way of the robot it walked into.
 */
const keepApart = (world: World, robot: Robot, yielding = false) => {
  const { position } = robot.body;
  const [fx, fz] = [Math.sin(robot.heading), Math.cos(robot.heading)];

  for (const other of world.robots) {
    if (other === robot || other.mode === 'held' || overHead(other)) continue;

    const [dx, dz] = [position.x - other.body.position.x, position.z - other.body.position.z];
    const distance = Math.hypot(dx, dz);
    const near = robotRadius * 2 + 0.04;
    if (distance >= near || distance < 1e-6) continue;

    const push = (near - distance) * 0.5;
    const [px, pz] = [(dx / distance) * push, (dz / distance) * push];
    const back = yielding ? 0 : Math.min(0, px * fx + pz * fz);
    const next = { x: position.x + px - back * fx, z: position.z + pz - back * fz };
    if (!takenAt(world.grid, next)) Object.assign(position, next);
  }
};

/** How near a robot comes to a spot another robot stands on before it stops to wait its turn. */
const waitShort = 1.05;

/**
 * Whether another robot on its feet has got to a spot and stands there, working or between jobs,
 * so a robot going there waits its turn. One still on its way, or waiting itself, doesn't count, so
 * two never wait on each other.
 */
const takenBy = (world: World, robot: Robot, point: Spot) =>
  world.robots.some(
    (other) =>
      other !== robot &&
      other.mode === 'active' &&
      other.job[0]?.do !== 'go' &&
      apart(spotOf(other.body.position), point) < robotRadius * 1.6,
  );

/** How near a robot must stand to one stuck in foam to wipe it clean. */
const freeReach = 1.6;

/** The turns off its heading a robot tries, nearest first, to step round a robot standing in its way. */
const swerves = [0, 0.6, -0.6, 1.2, -1.2] as const;

/**
 * Which way a robot steps this frame: straight on when nothing stands in its way, else a little to
 * one side, round the robot standing there, so it walks round it rather than into it; or straight
 * on when every way is blocked, to squeeze past.
 */
const stepAround = (world: World, robot: Robot, step: number): number => {
  const { position } = robot.body;
  const near = robotRadius * 2 + 0.02;
  const standing = world.robots.filter(
    (other) =>
      other !== robot &&
      other.mode === 'active' &&
      other.motion !== 'walk' &&
      other.motion !== 'run' &&
      apart(spotOf(other.body.position), spotOf(position)) < near + 0.5,
  );
  if (standing.length === 0) return robot.heading;

  const nearest = standing[0];
  const side =
    nearest === undefined
      ? 1
      : Math.sign(
          Math.sin(
            Math.atan2(nearest.body.position.x - position.x, nearest.body.position.z - position.z) -
              robot.heading,
          ),
        ) || 1;
  const free = (way: number) => {
    const to = {
      x: position.x + Math.sin(way) * Math.max(step, 0.02),
      z: position.z + Math.cos(way) * Math.max(step, 0.02),
    };

    return (
      !takenAt(world.grid, to) &&
      standing.every((other) => {
        const was = apart(spotOf(other.body.position), spotOf(position));
        const will = apart(spotOf(other.body.position), to);

        return will >= near || will > was;
      })
    );
  };

  for (const swerve of swerves) {
    const way = robot.heading - swerve * side;
    if (free(way)) return way;
  }

  return robot.heading;
};

/** How much of a robot's pace foam as deep as it piles takes away. */
const foamDrag = 0.75;

/**
 * Walks a robot along its way toward a point, planning the way again when the point or the bench
 * changed, or a bump put a block in its way, and slower the deeper the foam it wades through; or
 * runs it there, faster, when it hurries.
 */
const walkToward = (world: World, robot: Robot, point: Spot, seconds: number, run = false) => {
  const { position, velocity } = robot.body;
  const ahead = robot.path[0];
  const blocked = ahead !== undefined && !clearBetween(world.grid, spotOf(position), ahead);
  const stale =
    robot.pathTo === null ||
    apart(robot.pathTo, point) > 0.3 ||
    robot.pathGrid !== world.gridVersion ||
    blocked;

  if (stale) {
    robot.path = clearBetween(world.grid, spotOf(position), point)
      ? [point]
      : pathBetween(world.grid, spotOf(position), point);
    robot.pathTo = point;
    robot.pathGrid = world.gridVersion;
  }

  const next = robot.path[0] ?? point;
  if (apart(spotOf(position), next) < 0.1 && robot.path.length > 1)
    robot.path = robot.path.slice(1);

  const left = turnToward(robot, next, seconds);
  const speed =
    (robot.carrying === null ? pace.walk : pace.carrying) *
    (run ? pace.run : 1) *
    (robot.role === 'doctor' ? pace.doctor : world.line.pace) *
    (1 - foamDrag * foamAt(world, spotOf(position))) *
    Math.max(0, Math.cos(Math.min(left, Math.PI / 2))) ** 3;
  const step = Math.min(speed * seconds, apart(spotOf(position), next));
  const way = stepAround(world, robot, step);
  position.x += Math.sin(way) * step;
  position.z += Math.cos(way) * step;
  velocity.x = Math.sin(way) * speed;
  velocity.z = Math.cos(way) * speed;
  keepApart(world, robot);
  position.y = groundAt(position.x) + robotRadius;
  play(robot, run ? 'run' : 'walk');
};

/**
 * How a robot handles a book at the shelf, in seconds: pulling it off its ledge into its hands
 * and opening it, and closing it and putting it back.
 */
const leafing = { take: 0.9, back: 0.8 } as const;

/**
 * How far a robot reading at the shelf has its book off the shelf, from 0, on its ledge, to 1,
 * open in its hands; 0 for a robot not reading.
 */
export const bookHeldOf = (robot: Robot) => {
  const step = robot.job[0];
  if (robot.mode !== 'active' || step?.do !== 'work' || step.at.on !== 'book') return 0;

  const out = robot.stepFor / leafing.take;
  const back = (step.seconds - robot.stepFor) / leafing.back;

  return Math.max(0, Math.min(1, out, back));
};

/**
 * How a charge on the pad goes, in seconds: the charger's cable reaching to plug into the back of
 * the robot's head, the jolt as the plug clicks in, the robot's wiggle of delight at it, and the
 * cable pulling out at the end.
 */
const plugging = { reach: 0.9, jolt: 0.35, delight: 1.3, unplug: 0.7 } as const;

/**
 * How far the charger's cable has reached toward a robot charging on the pad, from 0, stowed on
 * its post, to 1, plugged into the back of its head; 0 for a robot not charging.
 */
export const plugOf = (robot: Robot) => {
  const step = robot.job[0];
  if (robot.mode !== 'active' || step?.do !== 'charge') return 0;

  const out = robot.stepFor / plugging.reach;
  const back = (step.seconds - robot.stepFor) / plugging.unplug;

  return Math.max(0, Math.min(1, out, back));
};

/** Fill the meter only while the plug is seated. The full ring holds until unplugged. */
export const chargeLevel = (robot: Robot) => {
  const step = robot.job[0];
  if (robot.mode !== 'active' || step?.do !== 'charge') return null;

  const duration = Math.max(0.001, step.seconds - plugging.reach - plugging.unplug);

  return Math.max(0, Math.min(1, (robot.stepFor - plugging.reach) / duration));
};

/**
 * Charges a robot on the pad, turned to the viewer: flat battery eyes while the charger's cable
 * reaches for the back of its head, a jolt as the plug clicks in, a happy wiggle, then thunderbolt
 * eyes until the cable pulls out. Says whether the charge is done.
 */
const charge = (robot: Robot, full: number, seconds: number) => {
  const { reach, jolt, delight } = plugging;
  const at = robot.stepFor;
  turnToward(robot, viewer(robot), seconds);
  robot.words = at < reach ? 'plugging in' : 'charging';

  if (at < reach) {
    play(robot, 'stand');
    show(robot, 'lowBattery');
  } else if (at < reach + jolt) {
    play(robot, 'hop');
    show(robot, 'surprised', robot.face === 'surprised' ? null : '!');
  } else if (at < reach + jolt + delight) {
    play(robot, 'groove');
    show(robot, 'happy', robot.face === 'happy' ? null : '♪');
  } else {
    play(robot, 'stand');
    show(robot, 'charging');
  }

  return at >= full;
};

/** Moves on the step a robot is on, says whether it finished. */
const runStep = (world: World, robot: Robot, step: Step, seconds: number): boolean => {
  switch (step.do) {
    case 'go': {
      const point = placeOf(world, robot, step.target);
      robot.words = step.words;

      if (point === null) {
        abandon(world, robot, '?');

        return false;
      }

      const left = apart(spotOf(robot.body.position), point);
      const planned =
        robot.pathTo !== null &&
        apart(robot.pathTo, point) <= 0.3 &&
        robot.pathGrid === world.gridVersion;
      const last = planned && robot.path.length === 1 ? robot.path[0] : undefined;
      const atLast =
        last !== undefined &&
        apart(last, point) > 0.01 &&
        apart(spotOf(robot.body.position), last) < 0.09;
      const queued = left < waitShort && takenBy(world, robot, point);
      const closeEnough =
        atLast || (robot.stepFor > 3 && left < 0.3) || (robot.stepFor > walkFor && left < 0.6);
      // An ordinary errand can stop short in traffic. Four hands need the same point in reach.
      const meeting = robot.job[1]?.do === 'delivery';
      if (meeting ? left < 0.045 : left < 0.09 || (closeEnough && !queued)) return true;

      if (robot.stepFor > walkFor) {
        abandon(world, robot, '?');

        return false;
      }

      if (queued) {
        play(robot, 'stand');
        turnToward(robot, point, seconds);
        keepApart(world, robot, true);

        return false;
      }

      walkToward(world, robot, point, seconds, step.run === true);

      return false;
    }

    case 'delivery':
      // The two workers wait for each other. The courier releases them together.
      play(robot, 'stand');
      show(robot, step.face);
      turnToward(robot, step.facing, seconds);
      robot.words = step.words;

      return false;

    case 'take': {
      const { thing } = step;

      if (thing.grabbed) {
        play(robot, 'stand');
        show(robot, 'curious', robot.say === null ? '?' : null);
        turnToward(robot, spotOf(thing.body.position), seconds);

        return false;
      }

      if (thing.holder !== null && thing.holder !== robot) {
        abandon(world, robot, '?');

        return false;
      }

      const here = spotOf(robot.body.position);
      const near =
        apart(here, reachFor(world, thing, robot)) <= 0.45 ||
        apart(here, spotOf(thing.body.position)) <= robotRadius + thing.body.radius + 0.75;

      if (!near && robot.stepFor > 0) {
        abandon(world, robot, '?');

        return false;
      }

      if (!near) {
        robot.job.unshift({ do: 'go', target: { to: 'thing', thing }, words: robot.words });

        return false;
      }

      // A worker lifting a repaired build has to put its tool down first.
      if (robot.carrying !== null && robot.carrying !== thing) setDown(world, robot);
      play(robot, 'reach');
      turnToward(robot, spotOf(thing.body.position), seconds);

      if (robot.stepFor < 0.32) return false;

      robot.carrying = thing;
      thing.holder = robot;
      thing.claimedBy = robot;
      thing.body.free = false;
      carry(thing);

      return robot.stepFor >= 0.5;
    }

    case 'stow': {
      const { tool } = step;
      const home = homeOf(world, tool);
      const lifted = world.stations.some((each) => each.lifted && each.kind === tool.rest?.on);

      if (lifted) {
        setDown(world, robot);

        return true;
      }

      turnToward(robot, home.face, seconds);
      play(robot, 'reach');

      if (robot.stepFor < 0.4) return false;

      if (robot.carrying === tool) {
        robot.carrying = null;
        tool.holder = null;
        tool.claimedBy = null;
        tool.stowed = true;
        tool.body.free = false;
        Object.assign(tool.body.position, home.at);
        Object.assign(tool.body.velocity, { x: 0, y: 0, z: 0 });
      }

      return robot.stepFor >= 0.55;
    }

    case 'feed': {
      const { crate } = step;
      turnToward(robot, hopper, seconds);
      play(robot, 'reach');

      if (robot.stepFor < 0.4) return false;

      if (robot.carrying === crate) {
        robot.carrying = null;

        if (step.fresh) arrive(world, crate);
        else restack(world, crate);
      }

      return true;
    }

    case 'bring':
      bring(world, robot, step.what);

      return true;

    case 'enter':
      enter(world, robot, step.side, step.behind);

      return true;

    case 'fit':
      return fit(world, robot, step.upgrade, seconds);

    case 'mark':
      markStory(world, step.mark);

      return true;

    case 'work':
      return work(world, robot, step, seconds);

    case 'react':
      play(robot, step.motion);
      show(robot, step.face, robot.stepFor === 0 ? step.say : null);

      if (step.face === 'lowBattery') robot.words = 'low on battery';

      if (step.facing !== null) turnToward(robot, step.facing, seconds);

      return robot.stepFor >= step.seconds;

    case 'flip': {
      turnToward(robot, switchBox, seconds);
      play(robot, 'reach');
      robot.words = step.on ? 'switching the lights on' : 'switching the lights off';

      if (robot.stepFor >= 0.3 && world.power.get(step.circuit)?.on !== step.on)
        switchLights(world, step.circuit, step.on, false);

      return robot.stepFor >= 0.6;
    }

    case 'charge':
      return charge(robot, step.seconds, seconds);

    case 'bow': {
      const struck = robot.stepFor >= homage.bow;
      turnToward(robot, step.to, seconds);
      play(robot, struck ? 'flail' : 'bow');
      show(robot, struck ? 'dizzy' : 'happy', struck && robot.face !== 'dizzy' ? '!' : null);
      robot.words = struck ? 'zapped by the overlord' : 'bowing to the overlord';

      return robot.stepFor >= homage.bow + homage.zap;
    }

    case 'round':
      robot.body.position.x = -robot.body.position.x;

      return true;

    case 'sill':
      return visitSill(world, robot, step.from, seconds);

    case 'possess':
      return possess(world, robot, step.from, seconds);

    case 'emerge':
      return emerge(world, robot, step.from, seconds);

    case 'hail':
      return hail(world, robot, step, seconds);

    case 'drive':
      return drive(world, robot, seconds);

    case 'swim':
      return swim(world, robot, step, seconds);

    case 'torch':
      play(robot, 'reach');
      robot.words = step.on ? 'switching its torch on' : 'switching its torch off';

      if (robot.stepFor >= 0.25) robot.torch = step.on;

      return robot.stepFor >= 0.5;

    case 'highFive': {
      const { partner } = step;
      const reply = partner.job[0];
      if (
        partner.mode !== 'active' ||
        partner.caked ||
        reply?.do !== 'highFive' ||
        reply.partner !== robot
      )
        return true;

      const here = spotOf(robot.body.position);
      const there = spotOf(partner.body.position);
      const withinReach =
        robot.carrying === null && partner.carrying === null && apart(here, there) <= 1;
      turnToward(robot, there, seconds);
      play(robot, withinReach ? 'highFive' : 'wave');
      show(robot, 'happy', robot.stepFor === 0 ? '♪' : null);

      return robot.stepFor >= 1;
    }

    case 'confide':
      return confide(world, robot, step.to, seconds);

    case 'free': {
      const { robot: stuck } = step;
      const at = spotOf(stuck.body.position);
      const reached = apart(spotOf(robot.body.position), at) < freeReach;
      robot.words = 'wiping the foam off a stuck robot';

      if (!stuck.caked || stuck.mode !== 'active' || !reached) {
        if (stuck.helper === robot) stuck.helper = null;

        return true;
      }

      turnToward(robot, at, seconds);
      play(robot, 'sweep');
      show(robot, 'focus');
      stuck.foam = Math.max(0, stuck.foam - seconds / foamed.wipes);

      if (stuck.foam > 0) return false;

      comeFree(world, stuck, robot);

      return true;
    }
  }
};

/** How long a robot takes to climb on the hauler's deck, or step down off it, in seconds, and how high it hops doing it. */
const climbing = { seconds: 0.55, hop: 0.28 } as const;

/** What a robot driving the hauler is doing, by the hauler's phase. */
const drivingWords: Readonly<Record<HaulPhase, string>> = {
  parked: 'parking the hauler',
  boarding: 'climbing on the hauler',
  fetching: 'driving the hauler to the heavy box',
  lifting: 'lifting the heavy box in the hauler’s beam',
  away: 'taking the heavy box away',
  back: 'driving the hauler back',
  alighting: 'climbing off the hauler',
  stranded: 'driving the hauler',
};

/** Moves a robot between the ground behind the hauler and its deck, `share` of the way up, hopping over its tail, turned the way the hauler faces. */
const climb = (world: World, robot: Robot, share: number) => {
  const [low, high] = [boardSpot(world), deckSpot(world)];
  const x = low.x + (high.x - low.x) * share;
  const z = low.z + (high.z - low.z) * share;
  const y =
    groundAt(x) +
    robotRadius +
    haulerLayout.deck * share +
    Math.sin(share * Math.PI) * climbing.hop;
  Object.assign(robot.body.position, { x, y, z });
  robot.heading = world.hauler.heading;
  play(robot, 'hop');
};

/** Stands a robot driving the hauler at its controls on the deck, wherever the hauler now is, facing the way it does, hands on the controls. */
const atControls = (world: World, robot: Robot) => {
  const at = deckSpot(world);
  Object.assign(robot.body.position, {
    x: at.x,
    y: groundAt(at.x) + haulerLayout.deck + robotRadius,
    z: at.z,
  });
  robot.heading = world.hauler.heading;
  play(robot, 'reach');
};

/**
 * Drives the hauler, a step: a robot behind it climbs on, takes the controls and drives it to the
 * heavy box, lifts it in the beam and takes it away past the screen's edge, then back to its bay;
 * or drives it back from where another left it. It honks at a robot in its way. Parked, it climbs
 * off, its job done.
 */
const drive = (world: World, robot: Robot, seconds: number): boolean => {
  const { hauler } = world;

  if (hauler.driver !== robot) {
    const near = apart(spotOf(robot.body.position), boardSpot(world)) < 0.6;

    if (hauler.driver !== null || !near) {
      abandon(world, robot, '?');

      return false;
    }

    hauler.driver = robot;
    takeOn(world);
  }

  robot.words = drivingWords[hauler.phase];

  if (hauler.phase === 'boarding' || hauler.phase === 'alighting') {
    hauler.for += seconds;
    const share = Math.min(1, hauler.for / climbing.seconds);
    climb(world, robot, hauler.phase === 'boarding' ? share : 1 - share);

    if (share < 1) return false;

    if (hauler.phase === 'boarding') {
      setOff(world);

      return false;
    }

    park(world);
    robot.body.position.y = groundAt(robot.body.position.x) + robotRadius;

    return true;
  }

  atControls(world, robot);

  if (honking(world)) {
    hauler.honkedAt = world.time;
    show(robot, 'annoyed', '!');
  }

  haulStep(world, seconds);
  atControls(world, robot);

  return false;
};

/**
 * Keeps robots on their feet out from under the hauler as it drives: one it drives into steps
 * aside, out of its way, where the floor's free.
 */
const shoveAside = (world: World) => {
  if (!haulerMoving(world)) return;

  const block = haulerBlock(world.hauler);

  for (const robot of world.robots) {
    if (robot === world.hauler.driver || robot.mode !== 'active') continue;

    const { position } = robot.body;
    if (!inside(block, position, robotRadius)) continue;

    const [dx, dz] = [position.x - block.x, position.z - block.z];
    const away = Math.hypot(dx, dz) || 1;
    const next = { x: position.x + (dx / away) * 0.06, z: position.z + (dz / away) * 0.06 };
    if (!takenAt(world.grid, next)) Object.assign(position, next);
  }
};

/**
 * A heavy box landed: a robot it came down on is knocked flying out from under it, and those
 * near turn to it, startled.
 */
const startle = (world: World) => {
  const { heavy } = world;

  for (const robot of world.robots) {
    if (robot.mode !== 'active' || robot === world.hauler.driver) continue;

    const [dx, dz] = [robot.body.position.x - heavy.x, robot.body.position.z - heavy.z];
    const away = Math.hypot(dx, dz);

    if (away < 0.75) {
      fling(world, robot, { x: (dx / (away || 1)) * 3.2, y: 3.4, z: (dz / (away || 1)) * 3.2 });
      continue;
    }

    if (away < 2.6) show(robot, 'surprised', '!');
  }

  glanceAt(world, heavy);
};

/** The visitor clicks the hauler: it honks, and robots near it look round. */
export const honk = (world: World) => {
  world.hauler.honkedAt = world.time;
  glanceAt(world, world.hauler);
};

/** The visitor tries to shift the heavy box: it won't budge, only rocks, and robots near it look over. */
export const nudge = (world: World) => {
  world.heavy.nudgedAt = world.time;
  glanceAt(world, world.heavy);
};

/** How long spraying takes to put the fire out, from roaring, in seconds. */
const sprayFor = 2.8;

/** How long a robot the visitor holds giggles and flails, tickled, in seconds. */
const tickles = 1.3;

/** Sprays the fire for a moment, by a robot or the visitor: it dies down and the powder settles on the pile. */
export const douse = (world: World, seconds: number) => {
  world.fire.level = Math.max(0, world.fire.level - seconds / sprayFor);
  world.fire.powder = Math.min(1, world.fire.powder + seconds / sprayFor);
};

/** Whether a build that failed for real sits at the gate with no robot coming to fix it, so the gate's robot fixes it itself. */
const failedAtGate = (world: World) =>
  world.crates.some(
    (crate) =>
      crate.place === 'belt' &&
      crate.check === 'failed' &&
      !crate.flaky &&
      crate.claimedBy === null &&
      Math.abs(crate.body.position.x - belt.gate) < 0.05,
  );

/** The motion a robot works a step with: its own, or the hammer at the gate while a build that failed for real waits there. */
const workMotion = (world: World, step: Extract<Step, { do: 'work' }>) =>
  step.at.on === 'gate' && failedAtGate(world) ? 'hammer' : step.motion;

/**
 * Works at a station, the gate or a failed crate, claiming it while it does; or reads a book at the
 * shelf, facing it to pull the book out and put it back, and turned to the viewer to read it in its
 * hands. Says whether it's done.
 */
const work = (world: World, robot: Robot, step: Extract<Step, { do: 'work' }>, seconds: number) => {
  const { at } = step;
  const station = at.on === 'station' ? world.stations[at.station] : undefined;
  robot.words = step.words;

  if (step.tool !== null && robot.carrying !== step.tool) {
    robot.job.unshift(...fetch(robot, step.tool));

    return false;
  }

  if (
    station !== undefined &&
    (station.lifted || (station.busyBy !== null && station.busyBy !== robot))
  ) {
    abandon(world, robot, station.lifted ? '!' : '…');

    return false;
  }

  if (at.on === 'crate' && at.crate.check !== 'failed') {
    at.crate.claimedBy = null;

    return true;
  }

  if (
    at.on === 'upgrade' &&
    (at.upgrade.state !== 'fitted' || (robot.role === 'worker' && !at.upgrade.broken))
  ) {
    at.upgrade.claimedBy = null;

    return true;
  }

  if (station !== undefined) station.busyBy = robot;

  if (at.on === 'gate') {
    world.gateBy = robot;
    world.gateClaim = robot;
  }

  const book = at.on === 'book' ? world.books[at.book] : undefined;

  if (book !== undefined && book.readBy !== null && book.readBy !== robot) {
    abandon(world, robot, '…');

    return false;
  }

  if (book !== undefined) book.readBy = robot;

  const reading = book !== undefined && bookHeldOf(robot) === 1;
  turnToward(robot, reading ? viewer(robot) : facingOf(world, at), seconds);
  play(robot, book !== undefined && !reading ? 'reach' : workMotion(world, step));
  show(robot, 'focus');

  if (at.on === 'fire') {
    douse(world, seconds);

    return world.fire.level <= 0 && robot.stepFor >= step.seconds;
  }

  if (at.on === 'stain') return sweep(world, at.stain, seconds);

  if (robot.stepFor < step.seconds) return false;

  if (book !== undefined) book.readBy = null;

  if (station !== undefined) {
    station.busyBy = null;
    station.done = 1;
  }

  if (at.on === 'gate') {
    world.gateBy = null;
    world.gateClaim = null;
  }

  if (at.on === 'crate') {
    at.crate.check = 'passed';
    at.crate.fixed = true;
    at.crate.claimedBy = null;
  }

  if (at.on === 'upgrade') {
    at.upgrade.claimedBy = null;

    if (robot.role === 'doctor') at.upgrade.checked = true;
    else {
      at.upgrade.broken = false;
      at.upgrade.checked = false;
      at.upgrade.madeAt = world.time;
    }
  }

  if (step.makes !== null) make(world, robot, step.makes);

  return true;
};

/** A thing a robot takes is carried: off its rest, off the belt or bench, or out of its socket. */
const carry = (thing: Thing) => {
  switch (thing.kind) {
    case 'tool':
      thing.stowed = false;
      break;
    case 'crate':
      thing.place = 'carried';
      break;
    case 'upgrade':
      thing.state = 'carried';
      break;
  }
};

/** A robot finishes making an upgrade: it sets its tool down beside it and lifts the new upgrade off the station. */
const make = (world: World, robot: Robot, upgrade: Upgrade) => {
  setDown(world, robot);
  robot.carrying = upgrade;
  upgrade.holder = robot;
  upgrade.claimedBy = robot;
  upgrade.state = 'carried';
  upgrade.broken = false;
  upgrade.madeAt = world.time;
  upgrade.body.free = false;
};

/**
 * Fits a carried upgrade in its socket: the robot reaches in and seats it, then bolts it home, and
 * it starts working on the line. Away from its socket, the robot walks there first.
 */
const fit = (world: World, robot: Robot, upgrade: Upgrade, seconds: number) => {
  if (upgrade.holder !== robot && upgrade.state !== 'fitted') {
    abandon(world, robot, '?');

    return false;
  }

  if (
    upgrade.holder === robot &&
    apart(spotOf(robot.body.position), slotSpot(upgrade.slot)) > 0.45
  ) {
    robot.job.unshift(...fitting(upgrade).slice(0, 1));

    return false;
  }

  turnToward(robot, { x: slotAt(upgrade.slot), z: belt.z }, seconds);
  play(robot, robot.stepFor < 0.45 ? 'reach' : 'wrench');
  show(robot, 'focus');

  if (robot.stepFor >= 0.45 && upgrade.holder === robot) {
    robot.carrying = null;
    seat(upgrade);
    upgrade.checked = false;
    upgrade.madeAt = world.time;
  }

  if (robot.stepFor < 1.3) return false;

  upgrade.claimedBy = null;

  return true;
};

/** A partner near enough and idle enough to high-five a robot that just finished a job. */
const partnerFor = (world: World, robot: Robot) =>
  world.robots.find(
    (other) =>
      other !== robot &&
      other.mode === 'active' &&
      !other.caked &&
      other.carrying === null &&
      other.job.every(
        (step) => step.do === 'react' || (step.do === 'go' && step.target.to === 'spot'),
      ) &&
      apart(spotOf(other.body.position), spotOf(robot.body.position)) < 2.4 &&
      clearBetween(world.grid, robot.body.position, other.body.position),
  );

/**
 * Whether a robot stands on the spot another robot is about to reach, which waits its turn for
 * it, so it should step aside.
 */
const inTheWay = (world: World, robot: Robot) => {
  const here = spotOf(robot.body.position);

  return world.robots.some((other) => {
    const step = other.job[0];
    if (other === robot || other.mode !== 'active' || step?.do !== 'go') return false;

    const point = placeOf(world, other, step.target);

    return (
      point !== null &&
      apart(here, point) < robotRadius * 1.6 &&
      apart(spotOf(other.body.position), point) < waitShort + 0.5
    );
  });
};

/**
 * Whether a point is clear of every other robot: of where each stands, and of where each is
 * walking to, so a robot stepping aside never steps into another's way.
 */
const clearOfOthers = (world: World, robot: Robot, point: Spot) =>
  world.robots.every((other) => {
    if (other === robot || other.mode !== 'active') return true;

    const step = other.job[0];
    const bound = step?.do === 'go' ? placeOf(world, other, step.target) : null;

    return (
      apart(spotOf(other.body.position), point) > robotRadius * 2 &&
      (bound === null || apart(bound, point) > robotRadius * 2)
    );
  });

/**
 * A step aside for a robot between jobs standing in another's way: to the nearest free point a
 * little off, round where it stands, clear of the other robots and where they're going. Null when
 * it's in nobody's way, or nowhere near is free.
 */
const makeWay = (world: World, robot: Robot): Step | null => {
  if (!inTheWay(world, robot)) return null;

  const { position } = robot.body;
  const turns = [0, 1, -1, 2, -2, 3, -3, Math.PI].map((turn) => robot.heading + Math.PI + turn);
  const spot = turns
    .map((turn) => ({ x: position.x + Math.sin(turn) * 0.9, z: position.z + Math.cos(turn) * 0.9 }))
    .find((each) => !takenAt(world.grid, each) && clearOfOthers(world, robot, each));

  return spot === undefined
    ? null
    : { do: 'go', target: { to: 'spot', spot }, words: 'making way' };
};

/** How long a robot stays stuck in deep foam at least, and at most longer, and how long after wading out deep foam can't stick it again, in seconds. */
const stuckFor = { least: 2.2, more: 1.6, grace: 4 } as const;

/**
 * Whether a robot is stuck in deep foam this moment. A robot walking into foam deeper than sticks
 * it is stuck a few seconds, struggling, cross, then wades on out, slowed, with a while before
 * deep foam can stick it again. Stuck, its step waits.
 */
const struggling = (world: World, robot: Robot, step: Step, seconds: number) => {
  if (robot.stuck > 0) {
    robot.stuck -= seconds;
    play(robot, 'flail');
    show(robot, 'annoyed');
    robot.words = 'stuck in the foam';

    if (robot.stuck <= 0) robot.wadedAt = world.time;

    return true;
  }

  const deep = foamAt(world, spotOf(robot.body.position)) > foaming.sticks;
  if (step.do !== 'go' || !deep || world.time - robot.wadedAt < stuckFor.grace) return false;

  robot.stuck = stuckFor.least + world.random() * stuckFor.more;
  play(robot, 'flail');
  show(robot, 'annoyed', '!');
  robot.words = 'stuck in the foam';

  return true;
};

/**
 * Whether a robot walking slips on spilled oil this moment: stepping on a slick still strong
 * enough, it's thrown off its feet the way it was going, dropping what it carries,
 * and can't slip again for a while. The robot sweeping the slick up doesn't, nor one braced.
 */
const slipping = (world: World, robot: Robot, step: Step) => {
  if (step.do !== 'go' || world.time - robot.slippedAt < slick.grace || braced(world, robot))
    return false;

  const { position } = robot.body;
  const oil = world.stains.find(
    (each) =>
      each.kind === 'oil' &&
      each.strength > slick.strength &&
      each.claimedBy !== robot &&
      Math.hypot(each.x - position.x, each.z - position.z) < each.size / 2 + slick.reach,
  );
  if (oil === undefined) return false;

  robot.slippedAt = world.time;
  fling(world, robot, {
    x: Math.sin(robot.heading) * slick.slides,
    y: slick.tosses,
    z: Math.cos(robot.heading) * slick.slides,
  });

  return true;
};

/**
 * Whether the foam the visitor sprayed over a robot holds it fast this moment: it struggles where
 * it stands, cross, its job waiting, until another robot wipes it clean or the foam gives way.
 */
const heldFast = (robot: Robot) => {
  if (!robot.caked) return false;

  play(robot, 'flail');
  show(robot, 'annoyed');
  robot.words = 'foamed up and stuck fast';

  return true;
};

/** Runs an active robot's job: plans one when it has none and its wait is over, then works through its steps, unless it's stuck in foam. */
const think = (world: World, robot: Robot, seconds: number) => {
  keepTime(world, robot);
  const step = robot.job[0];
  robot.body.velocity.x = 0;
  robot.body.velocity.z = 0;

  if (heldFast(robot)) return;

  if (robot.swamFor > 0 && !robot.job.some((each) => each.do === 'swim')) climbOut(world, robot);

  if (step === undefined) {
    const aside = makeWay(world, robot);

    if (aside !== null) {
      robot.job = [aside];
      robot.stepFor = 0;

      return;
    }

    play(robot, 'stand');
    show(robot, 'calm');
    robot.idleFor -= seconds;

    if (robot.idleFor > 0 || !world.lively) return;

    robot.job = [...(owedTakeover(world, robot) ?? planFor(world, robot))];
    robot.stepFor = 0;

    return;
  }

  if (struggling(world, robot, step, seconds) || slipping(world, robot, step)) return;

  const finished = runStep(world, robot, step, seconds);
  robot.stepFor += seconds;

  if (!finished || robot.job[0] !== step) return;

  robot.job.shift();
  robot.stepFor = 0;

  if (robot.job.length > 0) return;

  robot.idleFor = robot.role === 'doctor' ? 0.25 : 0.3 + world.random() * 1.2;
  const partner =
    step.do === 'react' && step.motion === 'hop' && world.random() < 0.4 && !inTheWay(world, robot)
      ? partnerFor(world, robot)
      : undefined;
  if (partner === undefined) return;

  release(world, partner);
  partner.job = [{ do: 'highFive', partner: robot }];
  partner.stepFor = 0;
  robot.job = [{ do: 'highFive', partner }];
};

/** How long a robot lies after landing, by how hard it landed, in seconds. */
const downFor = (hardest: number) => Math.min(1.9, Math.max(0.15, (hardest - 2) / 3.2));

/**
 * Whether a robot thrown or lying over the bin drops down the elevator's open shaft: loose, over
 * the bin, and down at its walls' height or on what the shaft's floor holds.
 */
const dropsIn = (world: World, robot: Robot) =>
  (robot.mode === 'flying' || robot.mode === 'down' || robot.mode === 'rising') &&
  shaftOpen(world) &&
  overShaft(robot.body.position) &&
  robot.body.position.y < Math.max(shaftFloor(world), bin.top) + robotRadius + 0.35;

/**
 * Whether a robot thrown or dropped lands in the paddling pool: loose, over its water, falling or
 * lying, and down at its wall's height.
 */
const plungesIn = (robot: Robot) => {
  const { position, velocity } = robot.body;

  return (
    (robot.mode === 'flying' || robot.mode === 'down') &&
    velocity.y <= 0 &&
    position.y < pool.wall + robotRadius + 0.14 &&
    Math.hypot(position.x - pool.x, position.z - pool.z) < pool.radius - 0.06
  );
};

/**
 * Plunges a robot that landed in the paddling pool into its water, which washes the foam off it:
 * ci-doctor has a float on its duck, glad of it; a worker splutters a moment and scrambles out to
 * shake itself dry. Nothing happens when there's nowhere beside the pool to climb out.
 */
const plunge = (world: World, robot: Robot) => {
  const from = poolSide(world, robot);
  if (from === null) return;

  const doctor = robot.role === 'doctor';
  release(world, robot);
  Object.assign(robot.body.velocity, { x: 0, y: 0, z: 0 });
  robot.body.free = false;
  Object.assign(robot, {
    mode: 'active',
    modeFor: 0,
    hardest: 0,
    stepFor: 0,
    stuck: 0,
    foam: 0,
    caked: false,
    helper: null,
    swamFor: swimming.hop,
    dunkedAt: world.time,
    path: [],
    pathTo: null,
  });
  robot.job = [
    { do: 'swim', from, floats: doctor ? swimming.floats : swimming.splutters },
    react('shake', doctor ? 'happy' : 'annoyed', 0.9, doctor ? '♪' : '!', viewer(robot)),
  ];
  show(robot, doctor ? 'happy' : 'surprised', '!');
};

/** Drops a robot down the elevator's open shaft: it turns to face the viewer, surprised, and falls. */
const dropIn = (robot: Robot) => {
  const { velocity } = robot.body;
  robot.mode = 'sinking';
  robot.modeFor = 0;
  robot.body.free = false;
  robot.heading = 0;
  Object.assign(robot, { foam: 0, caked: false, helper: null, swamFor: 0 });
  Object.assign(velocity, { x: 0, y: Math.min(0, velocity.y), z: 0 });
  show(robot, 'surprised', '!');
};

/** How long a robot dropped down the shaft stops with its head over the walls, waving goodbye, before it sinks, from when it dropped in, in seconds. */
const goodbye = 1.2;

/**
 * Moves a robot down the elevator's shaft: it drifts to the middle and falls in, flailing, stops
 * a moment with its head over the walls, waving goodbye, then sinks at the elevator's pace, or
 * rides its floor down, on out of sight to main, to walk back in from offstage.
 */
const sink = (world: World, robot: Robot, seconds: number) => {
  const { position, velocity } = robot.body;
  const perch = robot.modeFor < goodbye ? bin.top + 0.2 : sunk;
  const floor = Math.max(shaftFloor(world) + robotRadius, perch);
  const follow = 1 - Math.exp(-6 * seconds);
  const inside = position.y < bin.top + robotRadius;
  velocity.y = inside
    ? velocity.y + (-hoist.down - velocity.y) * (1 - Math.exp(-8 * seconds))
    : velocity.y - shaftFall * seconds;
  position.x += (bin.x - position.x) * follow;
  position.z += (bin.z - position.z) * follow;
  position.y = Math.max(floor, position.y + velocity.y * seconds);

  if (position.y <= floor) velocity.y = 0;
  const riding = world.followed === robot && position.y <= stop.chute.entry;
  play(robot, riding ? 'stand' : inside ? 'wave' : 'flail');
  show(robot, inside && !riding ? 'happy' : 'surprised');

  if (position.y > sunk + robotRadius) return;

  note(world.limbo, 'robot', serial(robot), false);

  if (world.followed === robot && world.below === null) goBelow(world, robot);
  else backFromMain(world, robot);
};

/** A robot's name: ci-doctor, or a worker's serial. */
export const serial = (robot: Pick<Robot, 'id' | 'role'>) =>
  robot.role === 'doctor' ? 'ci-doctor' : `R-0${robot.id + 1}`;

/**
 * Sends a robot that sank down the shaft with the visitor's camera on it down to the stop below,
 * between the workshop and main, falling in from where it is.
 */
const goBelow = (world: World, robot: Robot) => {
  robot.mode = 'below';
  robot.modeFor = 0;
  world.below = robot;
  world.followed = null;
  descend(world.limbo, robot.body.position.y - stop.at.y);
};

/** What a robot in the stop plays and shows: flailing down the chute, lying where it landed and getting up, walking or standing, by itself or steered, running at the train's door, flailing back from the keeper's shove, lying where that left it and getting up, held still for its stamp, and hands up on the way back out. */
const poseBelow = (rider: Rider): readonly [Motion, Face] => {
  switch (rider.act) {
    case 'falling':
      return ['flail', 'surprised'];
    case 'down':
      return [rider.for < 0.7 ? 'lie' : 'rise', 'dizzy'];
    case 'led':
    case 'free':
      return [Math.hypot(rider.velocity.x, rider.velocity.z) > 0.3 ? 'walk' : 'stand', 'curious'];
    case 'charging':
      return [Math.hypot(rider.velocity.x, rider.velocity.z) > 0.3 ? 'run' : 'stand', 'annoyed'];
    case 'flung':
      return ['flail', 'surprised'];
    case 'floored':
      return [rider.prone > 0.6 ? 'lie' : 'rise', 'dizzy'];
    case 'still':
      return ['stand', 'surprised'];
    case 'rising':
      return ['handsUp', 'happy'];
  }
};

/**
 * Runs the stop below, and the robot in it: it stands where its rider does, and once it has gone
 * back up the chute, or the visitor gave up, it walks back in from offstage, in a long black coat
 * if the keeper stamped it.
 */
const stepBelow = (world: World, seconds: number) => {
  const { limbo } = world;
  stepLimbo(limbo, seconds);

  const [robot, rider] = [world.below, limbo.rider];
  if (robot === null || rider === null) return;

  if (limbo.sent) {
    robot.coat = robot.coat || limbo.stamped;
    world.below = null;
    leave(limbo);
    backFromMain(world, robot);

    return;
  }

  const [motion, face] = poseBelow(rider);
  Object.assign(robot.body.position, {
    x: stop.at.x + rider.position.x,
    y: stop.at.y + rider.position.y,
    z: stop.at.z + rider.position.z,
  });

  // Face the cutaway on the way down, then turn toward the train while getting up.
  if (rider.act === 'falling') robot.heading = Math.sin(rider.for * 5.8) * 0.28;
  else if (rider.act === 'down')
    robot.heading = Math.PI * Math.min(1, Math.max(0, (rider.for - 0.61) / 0.55));
  else robot.heading = rider.heading;
  play(robot, motion);
  show(robot, face);
};

/** The hub, while it stands on the floor; null while it's lifted off it. */
const standingHub = (world: World) => {
  const hub = world.stations.find((each) => each.kind === 'hub');

  return hub === undefined || hub.lifted ? null : hub;
};

/**
 * Where a robot leaps at the overlord from: a free point on the floor behind the hub, on the
 * bin's side first; null while the hub is off the floor or none is free.
 */
const leapSpotOf = (world: World): Spot | null => {
  const hub = standingHub(world);
  if (hub === null) return null;

  const { block } = hub.station;
  const spots = (
    [
      [2.5, -0.9],
      [2.7, -0.1],
      [1.6, -1.9],
      [-2.5, -0.9],
      [-2.7, -0.1],
      [-1.6, -1.9],
    ] as const
  ).map(([x, z]) => ({ x: block.x + x, z: block.z + z }));

  return spots.find((spot) => !takenAt(world.grid, spot)) ?? null;
};

/** Where the middle of the overlord's chest is at its full size: where the scene says, or straight over the hub. */
const heartOver = (world: World, block: Block, out: Vec) =>
  Object.assign(
    out,
    world.overlordAt ?? { x: block.x, y: block.top + possessing.chest, z: block.z },
  );

/** Whether a robot is taking the overlord over, in it or coming out of it: nothing the visitor does reaches it then. */
export const takingOver = (robot: Robot) => {
  const step = robot.job[0];

  return step?.do === 'possess' || step?.do === 'emerge';
};

/** Drops a robot out of taking the overlord over, the hub gone from under it: it lets go of its job and falls from where it is. */
const fallOut = (world: World, robot: Robot) => {
  abandon(world, robot);
  robot.mode = 'flying';
  robot.modeFor = 0;
  robot.hardest = 0;
  robot.body.free = true;
};

/**
 * Takes the overlord over a step, `from` where the robot stands: it squares up to the hologram,
 * leaps into its chest, and stays in it, out of sight, while the overlord struggles, turns to
 * code and blows apart. No bow starts meanwhile. If the hub leaves the floor the robot falls out
 * of it, and the overlord is gone all the same if it had begun to blow apart. Says whether the
 * overlord has blown apart.
 */
const possess = (world: World, robot: Robot, from: Spot, seconds: number) => {
  const hub = standingHub(world);

  if (hub === null) {
    if (takingAt(robot.stepFor).burst > 0) world.overlordGone = true;
    fallOut(world, robot);

    return true;
  }

  const { block } = hub.station;
  const { position, velocity } = robot.body;
  const taking = takingAt(robot.stepFor);
  Object.assign(hopFrom, { x: from.x, y: groundAt(from.x) + robotRadius, z: from.z });
  heartOver(world, block, hopTo);
  Object.assign(velocity, { x: 0, y: 0, z: 0 });
  robot.words = 'taking the overlord over';
  world.nextBow = Math.max(world.nextBow, world.time + bowing.least);

  switch (taking.leg) {
    case 'squaring':
      Object.assign(position, hopFrom);
      turnToward(robot, block, seconds);
      play(robot, 'stand');
      show(robot, 'focus');

      return false;

    case 'leaping':
      arcAt(hopFrom, hopTo, taking.share, position, possessing.rise);
      turnToward(robot, block, seconds);
      play(robot, 'hop');
      show(robot, 'focus');

      return false;

    case 'inside':
      Object.assign(position, hopTo);
      play(robot, 'stand');
      show(robot, 'calm');

      return taking.burst >= 1;
  }
};

/** The free points of the ring the others run round the hub on, in order round it. */
const cheerRing = (world: World, block: Block): ReadonlyArray<Spot> =>
  Array.from({ length: possessing.points }, (_, index) => {
    const angle = (index / possessing.points) * Math.PI * 2;

    return {
      x: block.x + Math.sin(angle) * possessing.ring,
      z: block.z + Math.cos(angle) * possessing.ring * 0.85,
    };
  }).filter((spot) => !takenAt(world.grid, spot));

/**
 * Whether a robot can drop what it's doing to cheer: one on its feet on the floor, not stuck in
 * foam, not with the hauler, not freeing another, not fighting the fire, and within reach.
 */
const ableToCheer = (world: World, robot: Robot) =>
  robot.mode === 'active' &&
  !robot.caked &&
  world.hauler.driver !== robot &&
  world.hauler.claimedBy !== robot &&
  !robot.job.some(
    (step) =>
      outOfReach.includes(step.do) ||
      step.do === 'free' ||
      (step.do === 'work' && step.at.on === 'fire'),
  );

/**
 * Has the others hail the robot that blew the overlord apart: every robot that can sets down what
 * it carries and drops its job. A worker runs round the ring about the hub from the point nearest
 * it, all the same way round and each from a point of its own, so none blocks another; ci-doctor
 * throws its hands up, startled, and comes to its point. They stop, cheer, and all bow to the hub
 * together.
 */
const cheer = (world: World, hero: Robot, block: Block) => {
  const ring = cheerRing(world, block);
  const to = { x: block.x, z: block.z };
  const bowAt = world.time + possessing.cheers;
  const started = new Set<number>();

  world.robots.forEach((robot) => {
    if (robot === hero || !ableToCheer(world, robot)) return;

    const here = spotOf(robot.body.position);
    const nearest = ring
      .map((spot, index) => ({ index, far: apart(spot, here) + (started.has(index) ? 100 : 0) }))
      .toSorted((a, b) => a.far - b.far)[0];
    const lap = robot.role === 'worker';
    const bow: Step = {
      do: 'hail',
      to,
      ring,
      from: nearest?.index ?? 0,
      lap,
      bowAt,
      until: bowAt + possessing.bows,
    };

    started.add(bow.from);
    setDown(world, robot);
    abandon(world, robot);
    robot.job = lap ? [bow] : [react('handsUp', 'surprised', 1.6, '!', to), bow];
    robot.stepFor = 0;
    robot.idleFor = 0;
  });
};

/**
 * Hails the robot on the hub a step: while it laps, a robot runs on to the ring's point after the
 * one nearest it, and so round; one that doesn't lap runs to its own point. Once the running is
 * over it faces the hub where it stands, hopping and throwing its hands up by turns, and from the
 * time to bow it bows until the bowing is over. Says whether it is.
 */
const hail = (world: World, robot: Robot, step: Extract<Step, { do: 'hail' }>, seconds: number) => {
  const bowing = world.time >= step.bowAt;
  const lapping = step.lap && world.time < step.bowAt - possessing.settles;
  const here = spotOf(robot.body.position);
  const nearest = step.ring
    .map((spot, index) => ({ index, far: apart(spot, here) }))
    .toSorted((a, b) => a.far - b.far)[0];
  const next = ((nearest?.index ?? 0) + 1) % Math.max(1, step.ring.length);
  const mine = step.lap ? undefined : step.ring[step.from];
  const point = lapping ? step.ring[next] : mine;
  const running = !bowing && point !== undefined && apart(here, point) > 0.3;
  robot.words = bowing ? 'bowing to the one who took the overlord' : 'cheering';
  show(robot, 'happy', robot.stepFor === 0 ? '♪' : null);

  if (running) {
    walkToward(world, robot, point, seconds, true);

    return false;
  }

  const cheering = Math.floor(robot.stepFor / 0.7) % 2 === 0 ? 'hop' : 'handsUp';
  turnToward(robot, step.to, seconds);
  play(robot, bowing ? 'bow' : cheering);

  return world.time >= step.until;
};

/**
 * Brings a robot out of the overlord it blew apart, a step: it hangs in the air where the
 * overlord's chest was, as the others start to cheer, drops onto the hub's top, stands there,
 * looking at the viewer, and hops back down to the spot it leapt `from`. If the hub leaves the
 * floor it falls from where it is. Says whether it's back down.
 */
const emerge = (world: World, robot: Robot, from: Spot, seconds: number) => {
  const hub = standingHub(world);

  if (hub === null) {
    world.overlordGone = true;
    fallOut(world, robot);

    return true;
  }

  const { block } = hub.station;
  const { position, velocity } = robot.body;
  const emerging = emergingAt(robot.stepFor);
  const top = block.top + possessing.deck + robotRadius;
  Object.assign(hopFrom, { x: from.x, y: groundAt(from.x) + robotRadius, z: from.z });
  heartOver(world, block, hopTo);
  Object.assign(velocity, { x: 0, y: 0, z: 0 });
  robot.words = 'out of the overlord';
  world.nextBow = Math.max(world.nextBow, world.time + bowing.least);

  if (robot.stepFor === 0) {
    world.overlordGone = true;
    cheer(world, robot, block);
  }

  turnToward(robot, viewer(robot), seconds);
  play(robot, emerging.leg === 'hopping' ? 'hop' : 'stand');
  show(robot, 'calm');

  switch (emerging.leg) {
    case 'hanging':
      Object.assign(position, hopTo);

      return false;

    case 'dropping': {
      const eased = emerging.share * emerging.share;
      Object.assign(position, {
        x: hopTo.x + (block.x - hopTo.x) * eased,
        y: hopTo.y + (top - hopTo.y) * eased,
        z: hopTo.z + (block.z - hopTo.z) * eased,
      });

      return false;
    }

    case 'standing':
      Object.assign(position, { x: block.x, y: top, z: block.z });

      return false;

    case 'hopping':
      Object.assign(hopTo, { x: block.x, y: top, z: block.z });
      arcAt(hopTo, hopFrom, emerging.share, position, possessing.rise);

      return false;

    case 'done':
      Object.assign(position, hopFrom);

      return true;
  }
};

/**
 * The steps a robot back from the stop below, in its coat, takes the overlord over in: it walks
 * to a point behind the hub, leaps into the hologram, and comes out of it once it has blown apart;
 * or null while it can't, the overlord gone already, the hub off the floor, no point free, or the
 * money burning.
 */
const takeover = (world: World): ReadonlyArray<Step> | null => {
  const from = leapSpotOf(world);
  if (from === null || world.overlordGone || world.fire.level > 0) return null;

  return [
    { do: 'go', target: { to: 'spot', spot: from }, words: 'back up from main' },
    { do: 'possess', from },
    { do: 'emerge', from },
    react('stand', 'calm', 1.2, null, { x: from.x * 0.8, z: 12 }),
  ];
};

/**
 * The takeover a robot in its coat still owes the overlord, kept from it when it came back, by
 * the visitor's hand or the money burning, and taken up again when it's next free: null for a
 * robot without a coat, while another is at it, while the visitor is down at the stop with
 * another, where they wouldn't see it, or while it can't.
 */
const owedTakeover = (world: World, robot: Robot) =>
  robot.coat && world.below === null && !world.robots.some(takingOver) ? takeover(world) : null;

/**
 * Brings a robot back from main after it sank down the shaft: it steps in from offstage on the
 * bin's side, shakes off the ride, dizzy, and waves to the viewer, or, in the coat it earned in
 * the stop below, takes the overlord over, or only stands and looks at them when it can't, then
 * plans a new job. Its merge is reverted.
 */
const backFromMain = (world: World, robot: Robot) => {
  const { position, velocity } = robot.body;
  const x = Math.min(roam.halfWidth - 1, world.offstage + 0.8);
  const z =
    [-1 + world.random() * 4, 1, 2, 0].find((each) => !takenAt(world.grid, { x, z: each })) ?? 1;
  Object.assign(position, { x, y: groundAt(x) + robotRadius, z });
  Object.assign(velocity, { x: 0, y: 0, z: 0 });
  robot.mode = 'active';
  robot.modeFor = 0;
  robot.hardest = 0;
  robot.heading = -Math.PI / 2;
  robot.path = [];
  robot.pathTo = null;

  const back = freeSpot(world, 1) ?? { x: (x + bench.halfWidth) / 2, z };
  const toViewer = { x: back.x * 0.8, z: 12 };
  const walkBack: Step = {
    do: 'go',
    target: { to: 'spot', spot: back },
    words: 'back up from main',
  };
  const plain = [
    walkBack,
    react('shake', 'dizzy', 0.9, '…'),
    react('wave', 'happy', 1.2, '♪', toViewer),
  ];
  const coated = takeover(world) ?? [walkBack, react('stand', 'calm', 1.6, null, toViewer)];
  robot.job = [...(robot.coat ? coated : plain)];
  robot.stepFor = 0;
  world.limbo.log.forEach((merge) => {
    if (merge.what === 'robot') merge.reverted = true;
  });
};

/**
 * Moves every robot on by `seconds`: an active one works its job; a held one dangles, surprised
 * and then cross; a flying one tumbles until it comes to rest, lies there for as long as the
 * landing was hard, gets up, shakes it off and plans a new job. One that comes down on the bin
 * while the elevator's shaft is open drops down it to main, and walks back in from offstage. The
 * coated robot aloft goes on along its flight.
 */
const stepRobots = (world: World, seconds: number) => {
  stepBelow(world, seconds);

  for (const robot of world.robots) {
    robot.modeFor += seconds;
    robot.motionFor += seconds;
    robot.faceFor += seconds;
    robot.sayFor -= seconds;
    robot.glanceFor -= seconds;

    if (robot.sayFor <= 0) robot.say = null;

    if (robot.glanceFor <= 0) robot.glance = null;

    if (dropsIn(world, robot)) dropIn(robot);
    else if (plungesIn(robot)) plunge(world, robot);

    switch (robot.mode) {
      case 'active':
        think(world, robot, seconds);
        break;

      case 'held': {
        if (world.time - robot.tickledAt < tickles) {
          play(robot, 'flail');
          show(robot, 'happy');
          break;
        }

        play(robot, 'dangle');
        show(robot, robot.modeFor < 1.4 ? 'surprised' : 'annoyed');
        break;
      }

      case 'flying': {
        const { velocity } = robot.body;
        robot.hardest = Math.max(robot.hardest, Math.hypot(velocity.x, velocity.y, velocity.z));
        play(robot, 'tumble');
        show(robot, robot.hardest > 4 ? 'dizzy' : 'surprised');

        if (!resting(robot.body) || robot.modeFor < 0.15) break;

        robot.mode = 'down';
        robot.modeFor = 0;
        break;
      }

      case 'down':
        play(robot, 'lie');

        if (!robot.body.grounded) {
          robot.mode = 'flying';
          robot.modeFor = 0;
          break;
        }

        if (robot.modeFor < downFor(robot.hardest) || robot.body.perched > 0) break;

        robot.mode = 'rising';
        robot.modeFor = 0;
        break;

      case 'rising':
        play(robot, 'rise');

        if (robot.modeFor < 0.6) break;

        stand(world, robot);
        break;

      case 'sinking':
        sink(world, robot, seconds);
        break;

      case 'aloft':
        fly(robot, seconds);
        break;

      case 'below':
        break;
    }
  }
};

/** Puts a robot that got up back on its feet, at the nearest point it can stand, to shake it off and plan anew. */
const stand = (world: World, robot: Robot) => {
  const { position, velocity } = robot.body;
  robot.mode = 'active';
  robot.modeFor = 0;
  robot.swamFor = 0;
  robot.body.free = false;
  position.y = robotRadius;
  Object.assign(velocity, { x: 0, y: 0, z: 0 });

  if (takenAt(world.grid, spotOf(position))) {
    const [way] = pathBetween(world.grid, spotOf(position), spotOf(position));
    if (way !== undefined) Object.assign(position, { x: way.x, z: way.z });
  }

  position.y = groundAt(position.x) + robotRadius;

  robot.job =
    robot.hardest > 4
      ? [react('shake', 'dizzy', 0.9, '…'), react('stand', 'annoyed', 0.5, null, viewer(robot))]
      : [react('hop', 'happy', 0.5, '♪')];
  robot.stepFor = 0;
  robot.hardest = 0;
};

/**
 * What a robot does with a tool the visitor handed it: puts out the fire with the extinguisher
 * while the money burns; works a while with any other at the free station whose tune-up takes it,
 * unless it's a welder, who welds by hand, or ci-doctor; else puts the tool back where it rests.
 */
const handedWork = (world: World, robot: Robot, tool: Tool): ReadonlyArray<Step> => {
  if (tool.tool === 'extinguisher' && world.fire.level > 0)
    return [
      {
        do: 'go',
        target: { to: 'spot', spot: sprayFrom },
        words: 'running to the fire',
        run: true,
      },
      {
        do: 'work',
        at: { on: 'fire' },
        motion: 'oil',
        seconds: 1,
        tool,
        makes: null,
        words: 'putting out the burning money',
      },
      react('hop', 'proud', 0.8, '✓', pile),
      ...putAway(tool),
    ];

  const uses = robot.role === 'worker' && robot.trade !== 'welder';
  const station = uses
    ? world.stations.find(
        (each) =>
          each.busyBy === null && !each.lifted && benchWork.get(each.kind)?.[0] === tool.tool,
      )
    : undefined;
  if (station === undefined) return putAway(tool);

  const named = benchWork.get(station.kind)?.[1] ?? 'the bench';
  const [motion, verb] = workWith[tool.tool];
  station.busyBy = robot;
  station.takenAt = world.time;

  return [
    { do: 'go', target: { to: 'station', station: station.index }, words: `heading to ${named}` },
    {
      do: 'work',
      at: { on: 'station', station: station.index },
      motion,
      seconds: 4 + world.random() * 2,
      tool,
      makes: null,
      words: `${verb} at ${named}`,
    },
    react('hop', 'happy', 0.7, '✓'),
    ...putAway(tool),
  ];
};

/**
 * The visitor hands a robot a tool, letting go of it on or beside it. An active robot with its
 * hands free takes it, glad of it ('♪'). When its job was going to fetch that tool, it skips the
 * fetching and carries on with the job; else it drops its job and works with the tool where its
 * trade uses it, or puts it back where it rests. Returns whether the robot took the tool: not when
 * it's busy with its body, carrying something, or another robot holds the tool.
 */
export const handTool = (world: World, robot: Robot, tool: Tool): boolean => {
  const free =
    robot.mode === 'active' &&
    robot.carrying === null &&
    bookHeldOf(robot) === 0 &&
    (tool.holder === null || tool.holder === robot);
  if (!free) return false;

  const fetching = robot.job.findIndex((step) => step.do === 'take' && step.thing === tool);
  // A gift replaces just the pickup. Keep a trip to the shelf that comes before it.
  const walk = robot.job[fetching - 1];
  const from =
    walk?.do === 'go' && walk.target.to === 'thing' && walk.target.thing === tool
      ? fetching - 1
      : fetching;
  const rest =
    fetching < 0 ? null : [...robot.job.slice(0, from), ...robot.job.slice(fetching + 1)];
  if (rest === null) abandon(world, robot);

  robot.carrying = tool;
  tool.holder = robot;
  tool.claimedBy = robot;
  tool.grabbed = false;
  tool.body.free = false;
  Object.assign(tool.body.velocity, { x: 0, y: 0, z: 0 });
  carry(tool);

  robot.job = [
    react('hop', 'happy', 0.7, '♪', viewer(robot)),
    ...(rest ?? handedWork(world, robot, tool)),
  ];
  robot.stepFor = 0;
  robot.path = [];
  robot.pathTo = null;

  return true;
};

/** The visitor picks a robot up, or catches the coated robot out of the air: it drops what it carries and lets go of its job, or its flight. */
export const grab = (world: World, robot: Robot) => {
  if (robot.mode === 'below' || takingOver(robot)) return;

  dropCarried(world, robot, { x: 0, y: 2, z: 0.6 });
  abandon(world, robot);
  robot.aloft = null;
  robot.mode = 'held';
  robot.modeFor = 0;
  robot.body.free = false;
  show(robot, 'surprised', '!');
};

/**
 * The visitor takes a thing in hand: a robot holding it lets go, surprised, its job ended with
 * every claim it made, and the thing is the visitor's, loose, claimed by nobody.
 */
export const snatch = (world: World, thing: Thing) => {
  const holder = thing.holder;

  if (holder !== null) {
    holder.carrying = null;
    abandon(world, holder);
    holder.say = '!';
    holder.sayFor = 1.2;
    holder.face = 'surprised';
  }

  thing.holder = null;
  thing.claimedBy = null;
  thing.grabbed = true;
  thing.body.free = false;
  loosen(world, thing);
};

/** Sends a robot flying, let go by the visitor or knocked by something thrown, at the given speed. */
export const fling = (world: World, robot: Robot, velocity: Vec) => {
  if (robot.mode === 'below' || takingOver(robot)) return;

  if (robot.mode === 'active') {
    dropCarried(world, robot, velocity);
    abandon(world, robot);
    show(robot, 'surprised', '!');
  }

  robot.mode = 'flying';
  robot.modeFor = 0;
  robot.hardest = Math.hypot(velocity.x, velocity.y, velocity.z);
  robot.body.free = true;
  Object.assign(robot.body.velocity, velocity);
};

/**
 * Whether a point of the floor is free for the coated robot to land on: clear of every block, the
 * shaft and every other robot.
 */
const landable = (world: World, robot: Robot) => (spot: Spot) =>
  !takenAt(world.grid, spot) &&
  !overShaft({ x: spot.x, y: 0, z: spot.z }) &&
  world.robots.every(
    (other) =>
      other === robot ||
      other.mode === 'below' ||
      apart(spotOf(other.body.position), spot) > robotRadius * 2.4,
  );

/**
 * The visitor lets go of a robot they held, at the speed their pointer left it: any robot flies,
 * but the coated robot takes its flight, `coat-flight.ts`'s, falling being beneath it; under
 * reduced motion, `still`, it's set on its feet on the floor at once.
 */
export const letGoOf = (world: World, robot: Robot, velocity: Vec, still: boolean) => {
  if (!robot.coat || takingOver(robot) || robot.mode === 'below') {
    fling(world, robot, velocity);

    return;
  }

  robot.aloft = flightOf({
    from: { ...robot.body.position },
    velocity: still ? { x: 0, y: 0, z: 0 } : velocity,
    heading: robot.heading,
    edge: world.offstage,
    free: landable(world, robot),
    grounds: coatGrounds,
  });
  robot.mode = 'aloft';
  robot.modeFor = 0;
  robot.hardest = 0;
  robot.body.free = false;

  if (still) alight(robot);
};

/**
 * Ends the coated robot's flight with it on its feet on the floor where it lands, composed, facing
 * the viewer, to plan anew: when it touches down, or at once, where the flight can't play.
 */
const alight = (robot: Robot) => {
  const landed = robot.aloft === null ? null : landedAt(robot.aloft);
  const { position, velocity } = robot.body;
  if (landed !== null) Object.assign(position, landed.position);

  Object.assign(velocity, { x: 0, y: 0, z: 0 });
  robot.aloft = null;
  robot.mode = 'active';
  robot.modeFor = 0;
  robot.body.free = false;
  robot.heading =
    landed?.heading ?? Math.atan2(viewer(robot).x - position.x, viewer(robot).z - position.z);
  robot.job = [react('stand', 'calm', 0.8, null, viewer(robot))];
  robot.stepFor = 0;
  play(robot, 'stand');
};

/** Sets every coated robot still in the air down on the floor at once, where no frame will come to finish its flight: the tab hidden, or the workshop resting. */
export const bringDown = (world: World) => {
  world.robots.forEach((robot) => {
    if (robot.mode === 'aloft') alight(robot);
  });
};

/**
 * Moves the coated robot along its flight to where it is `robot.modeFor` seconds in, at the speed
 * that takes it there, holding itself as the flight says, till it touches down.
 */
const fly = (robot: Robot, seconds: number) => {
  const flight = robot.aloft;

  if (flight === null) {
    alight(robot);

    return;
  }

  const at = aloftAt(flight, robot.modeFor);
  const { position, velocity } = robot.body;
  if (seconds > 0)
    Object.assign(velocity, {
      x: (at.position.x - position.x) / seconds,
      y: (at.position.y - position.y) / seconds,
      z: (at.position.z - position.z) / seconds,
    });

  Object.assign(position, at.position);
  robot.heading = at.heading;
  play(robot, at.bearing);
  show(robot, 'calm');

  if (at.phase === 'landed') alight(robot);
};

/**
 * The visitor pokes a robot: it turns and waves, or, poked three times in four seconds, shakes its
 * head, cross. Either way it then carries on with its job.
 */
export const poke = (world: World, robot: Robot) => {
  if (robot.mode !== 'active' || takingOver(robot)) return;

  robot.pokes = [...robot.pokes.filter((at) => world.time - at < 4), world.time];
  const cross = robot.pokes.length >= 3;
  robot.job.unshift(
    cross
      ? react('shake', 'annoyed', 0.9, '!', viewer(robot))
      : react('wave', 'happy', 1.1, world.random() < 0.5 ? '♪' : null, viewer(robot)),
  );
  robot.stepFor = 0;

  if (cross) robot.pokes = [];
};

/**
 * What the visitor does to a robot with a tool in their hand: knocks it on the head with the
 * hammer, tunes it with the wrench or the screwdriver, oils it, or looks it over with the
 * magnifier; scans it or photographs it with a drone; or only holds the hammer or the
 * extinguisher near it, which makes it flinch or surrender.
 */
export type Treat = 'knock' | 'tune' | 'oil' | 'inspect' | 'scan' | 'pose' | 'flinch' | 'surrender';

/** How a robot takes each treat: what it does, how it looks and what it says, for how long. */
const treats: Readonly<Record<Treat, { motion: Motion; face: Face; say: Say; seconds: number }>> = {
  knock: { motion: 'shake', face: 'dizzy', say: '!', seconds: 1.3 },
  tune: { motion: 'groove', face: 'happy', say: '♪', seconds: 1.4 },
  oil: { motion: 'groove', face: 'happy', say: '♪', seconds: 1.4 },
  inspect: { motion: 'stand', face: 'curious', say: '?', seconds: 1.2 },
  scan: { motion: 'bot', face: 'proud', say: '✓', seconds: 1.8 },
  pose: { motion: 'wave', face: 'happy', say: '♪', seconds: 1.5 },
  flinch: { motion: 'cower', face: 'surprised', say: '!', seconds: 0.9 },
  surrender: { motion: 'handsUp', face: 'surprised', say: '!', seconds: 1.2 },
};

/** The treats a robot takes facing where they came from, not the viewer. */
const faced: ReadonlySet<Treat> = new Set(['inspect', 'pose', 'flinch', 'surrender']);

/**
 * The visitor works on a robot on its feet with a tool or a drone from `from`: knocked, it shakes
 * its head, dizzy; tuned or oiled, it grooves, pleased; looked over, it looks up at the tool,
 * curious; scanned, it does the robot, proud of its pass; photographed, it turns to the camera and
 * waves; under a hammer held near, it cowers; and with the extinguisher's horn on it, it puts its
 * hands up. A treat in the middle of another's reaction takes its place, so a robot knocked again and
 * again shakes its head on; then it carries on with its job.
 */
export const treat = (robot: Robot, how: Treat, from: Spot) => {
  if (robot.mode !== 'active' || takingOver(robot)) return;

  const { motion, face, say, seconds } = treats[how];
  const facing = faced.has(how) ? from : viewer(robot);
  const step = react(motion, face, seconds, say, facing);
  if (robot.job[0]?.do === 'react') robot.job[0] = step;
  else robot.job.unshift(step);
  robot.stepFor = 0;
};

/**
 * The courier drone drops a new build at `at`, one of the builds waiting out of sight, to fall
 * loose to the floor for a robot to carry to the line; none when no build waits. Says which.
 */
export const dropBuild = (world: World, at: Vec): Crate | null => {
  const build = world.crates.find(
    (crate) => crate.place === 'waiting' && crate.holder === null && crate.claimedBy === null,
  );
  if (build === undefined) return null;

  loosen(world, build);
  build.body.free = true;
  Object.assign(build.body.position, at);
  Object.assign(build.body.velocity, { x: 0, y: -0.5, z: 0 });

  return build;
};

/**
 * The visitor passes a failed build by hand, shaking a flake out of it or knocking it right: it
 * counts as fixed, and a robot on its way to fetch it gives up. Says whether it passed one.
 */
export const passByHand = (world: World, crate: Crate) => {
  if (crate.check !== 'failed') return false;

  const taker = crate.claimedBy;
  if (taker !== null && crate.holder !== taker) abandon(world, taker, '?');
  Object.assign(crate, { check: 'passed', fixed: true, flaky: false });

  return true;
};

/** The visitor checks a build on the spot with the scanner drone: it passes or fails there and then. Says whether it checked one. */
export const checkByHand = (world: World, crate: Crate) => checkNow(world, crate);

/**
 * The visitor mends a broken upgrade in its socket with a tool: it works again, as new, and a
 * robot on its way to mend it gives up. Says whether it mended one.
 */
export const mendByHand = (world: World, upgrade: Upgrade) => {
  if (!upgrade.broken || upgrade.state !== 'fitted') return false;

  const taker = upgrade.claimedBy;
  if (taker !== null) abandon(world, taker, '?');
  Object.assign(upgrade, { broken: false, checked: false, madeAt: world.time });

  return true;
};

/** The visitor tickles a robot they hold: it giggles and flails, happy, for a moment. */
export const tickle = (world: World, robot: Robot) => {
  if (robot.mode !== 'held') return;

  robot.tickledAt = world.time;
  show(robot, 'happy', '♪');
};

/**
 * Throws a circuit's switch, by the visitor or a robot. When the lamps over the line go out at
 * night, every robot on its feet looks up, startled.
 */
export const switchLights = (world: World, circuit: Circuit, on: boolean, byVisitor: boolean) => {
  const power = world.power.get(circuit);
  if (power === undefined) return;

  power.on = on;
  power.since = world.time;
  power.byVisitor = byVisitor;

  if (on || circuit !== 'ceiling' || !world.night) return;

  world.robots.forEach((robot) => {
    if (robot.mode === 'active' && robot.say === null) show(robot, 'surprised', '!');
  });
};

/**
 * Turns night or day, as the page's theme does: dark, it's night. The foreman, unless it's busy
 * with the line, stops what it's doing and looks round, startled, then goes to the switch box.
 * In the prelude, where nobody goes to the switch box, every light goes on or off with the night
 * at once.
 */
export const nightfall = (world: World, night: boolean) => {
  if (world.night === night) return;

  world.night = night;
  world.turnedAt = world.time;

  if (world.prelude) {
    circuits.forEach((circuit) => switchLights(world, circuit, night, false));

    return;
  }

  const foreman = world.robots.find((robot) => robot.trade === 'foreman');
  const free =
    foreman !== undefined &&
    foreman.mode === 'active' &&
    world.gateBy !== foreman &&
    (foreman.carrying === null || foreman.carrying.kind === 'tool') &&
    foreman.job.every((step) => step.do !== 'fit' && step.do !== 'feed' && step.do !== 'flip');
  if (!free) return;

  release(world, foreman);
  foreman.job = [react('stand', 'surprised', lightsAfter.turned + 0.2, '!')];
  foreman.stepFor = 0;
  foreman.path = [];
  foreman.pathTo = null;
  foreman.words = night ? 'noticing it’s getting dark' : 'noticing the sun’s up';
};

/** Robots near a point on the bench glance at it for a moment, as when the visitor clicks there. */
export const glanceAt = (world: World, spot: Spot) => {
  for (const robot of world.robots) {
    if (robot.mode !== 'active' || apart(spotOf(robot.body.position), spot) > 4.5) continue;

    robot.glance = spot;
    robot.glanceFor = 1.6 + world.random() * 0.6;
  }
};

/**
 * A station the visitor lifted off the bench: whoever works there or is headed there stops,
 * surprised, and each tool put away on it slides off and falls to the floor.
 */
export const lift = (world: World, index: number) => {
  const kind = world.stations[index]?.kind;

  for (const robot of world.robots)
    if (
      robot.job.some(
        (step) =>
          (step.do === 'work' && step.at.on === 'station' && step.at.station === index) ||
          (step.do === 'go' && step.target.to === 'station' && step.target.station === index),
      )
    )
      abandon(world, robot, '!');

  for (const tool of world.tools) {
    if (!tool.stowed || tool.rest?.on !== kind) continue;

    loosen(world, tool);
    tool.body.free = true;
    Object.assign(tool.body.velocity, {
      x: (world.random() - 0.5) * 1.2,
      y: 0.8,
      z: 0.6 + world.random() * 0.5,
    });
  }
};

/** Whether a robot is on its way to put the burning money out, or at it, or held fast in foam: then nothing flying about knocks it off its feet. */
const braced = (world: World, robot: Robot) =>
  robot.caked ||
  (world.fire.level > 0 && robot.job.some((step) => step.do === 'work' && step.at.on === 'fire'));

/**
 * Settles what the physics did this step. A thing hit hard while it hangs, rides the belt or is
 * walked about gets knocked loose: a tool off its rest, a crate off the belt, a robot off its
 * feet, unless it's fighting the fire. A loose crate that comes to rest on the belt rides it, and
 * one that lands in the bin is merged.
 */
export const settle = (world: World, hits: ReadonlyArray<Hit>) => {
  for (const { body, other, speed } of hits) {
    if (other === null || speed < 2.4) continue;

    const [still, moving] = body.free ? [other, body] : [body, other];
    const knocked = {
      x: moving.velocity.x * 0.7,
      y: 2.2 + speed * 0.25,
      z: moving.velocity.z * 0.7,
    };
    const robot = world.robots.find((each) => each.body === still);

    if (robot !== undefined && robot.mode === 'active') {
      if (!braced(world, robot)) fling(world, robot, knocked);

      continue;
    }

    const thing = thingsOf(world).find((each) => each.body === still);
    if (thing === undefined || thing.holder !== null || thing.grabbed) continue;

    thing.body.free = true;
    loosen(world, thing);
    Object.assign(thing.body.velocity, knocked);
  }

  for (const crate of world.crates) {
    if (crate.grabbed || crate.holder !== null) continue;

    if (onBelt(crate)) ride(crate, crate.body.position.x);
    else if (crate.place === 'loose' && crate.body.grounded && inBin(crate)) {
      crate.place = 'bin';
      crate.binnedAt = world.time;
      world.merged++;
    }
  }
};

/**
 * Whether a robot can drop what it's doing to free another from foam: a worker on its feet and
 * on the floor, not stuck itself, not with the hauler, not already freeing one, and not fighting
 * the fire.
 */
const ableToFree = (world: World, robot: Robot) =>
  robot.role === 'worker' &&
  robot.mode === 'active' &&
  !robot.caked &&
  world.hauler.driver !== robot &&
  world.hauler.claimedBy !== robot &&
  !robot.job.some(
    (step) =>
      outOfReach.includes(step.do) ||
      step.do === 'free' ||
      (step.do === 'work' && step.at.on === 'fire'),
  );

/**
 * Calls the nearest robot that can come to one stuck fast in foam: it puts down what it carries,
 * drops its job, and runs over to wipe the foam off.
 */
const callHelp = (world: World, stuck: Robot) => {
  const at = spotOf(stuck.body.position);
  const [nearest] = world.robots
    .filter((robot) => robot !== stuck && ableToFree(world, robot))
    .toSorted((a, b) => apart(spotOf(a.body.position), at) - apart(spotOf(b.body.position), at));
  if (nearest === undefined) return;

  setDown(world, nearest);
  abandon(world, nearest);
  stuck.helper = nearest;
  nearest.job = [...freeSteps(stuck)];
  nearest.stepFor = 0;
  nearest.idleFor = 0;
};

/** Whether the visitor's spray can foam a robot up: it's on its feet, on the floor in the room, and not driving the hauler. */
const foamable = (world: World, robot: Robot) => {
  const step = robot.job[0];

  return (
    robot.mode === 'active' &&
    world.hauler.driver !== robot &&
    (step === undefined || !outOfReach.includes(step.do))
  );
};

/**
 * Sprays a robot with the visitor's extinguisher for a moment: the foam piles up on it, and once
 * it's covered enough it sticks fast where it stands, startled, and the nearest robot that can
 * comes running to free it. Only a robot on its feet on the floor is foamed.
 */
export const foamUp = (world: World, robot: Robot, seconds: number) => {
  if (!foamable(world, robot)) return;

  robot.foam = Math.min(1, robot.foam + seconds / foamed.fills);

  if (robot.caked || robot.foam < foamed.sticks) return;

  robot.caked = true;
  robot.cakedAt = world.time;
  show(robot, 'surprised', '!');
  callHelp(world, robot);
};

/**
 * The robots the visitor's spray falls on as it goes from one spot toward another, the nearest to
 * its path first: each one it can foam up that stands within the spray's reach of that path.
 */
export const inSpray = (world: World, from: Spot, to: Spot): ReadonlyArray<Robot> => {
  const [wayX, wayZ] = [to.x - from.x, to.z - from.z];
  const long = wayX * wayX + wayZ * wayZ;
  const off = ({ body }: Robot) => {
    const [x, z] = [body.position.x - from.x, body.position.z - from.z];
    const along = long === 0 ? 0 : Math.min(1, Math.max(0, (x * wayX + z * wayZ) / long));

    return Math.hypot(x - wayX * along, z - wayZ * along);
  };

  return world.robots
    .filter((robot) => foamable(world, robot) && off(robot) < foamed.reach)
    .toSorted((a, b) => off(a) - off(b));
};

/**
 * Lets the foam on the robots go a moment: a covering too thin to hold a robot melts off; one
 * that holds a robot fast stays until another robot wipes it off, called again if none is on its
 * way, and gives way by itself once the robot has waited long enough.
 */
const meltFoam = (world: World, seconds: number) => {
  for (const robot of world.robots) {
    if (robot.foam <= 0) continue;

    if (!robot.caked) {
      robot.foam = Math.max(0, robot.foam - seconds / foamed.melts);
      continue;
    }

    if (robot.mode !== 'active') continue;

    if (world.time - robot.cakedAt < foamed.lasts) {
      if (robot.helper === null) callHelp(world, robot);
      continue;
    }

    robot.foam = Math.max(0, robot.foam - seconds / foamed.wipes);

    if (robot.foam === 0) comeFree(world, robot, null);
  }
};

/** How long the opening's chaos lasts at most after the money catches fire, if nobody puts it out, in seconds. */
const chaosMost = 40;

/**
 * The money catching fire, a few seconds into the opening's chaos: every robot on the floor looks
 * round, startled, and the nearest worker runs for the extinguisher. The two under the courier
 * only break off their catch when nobody else can go.
 */
const catchFire = (world: World) => {
  const { hauler } = world;
  const about = world.robots.filter(
    (robot) => robot.mode === 'active' && robot.job[0]?.do !== 'enter',
  );
  about.forEach((robot) => {
    show(robot, 'surprised', '!');
  });

  const tool = world.tools.find((each) => each.tool === 'extinguisher');
  if (tool === undefined) return;

  const away = (robot: Robot) =>
    Math.hypot(
      robot.body.position.x - tool.body.position.x,
      robot.body.position.z - tool.body.position.z,
    );
  const responders = about
    .filter(
      (robot) =>
        robot.role === 'worker' &&
        !robot.caked &&
        hauler.driver !== robot &&
        hauler.claimedBy !== robot &&
        freeFor(tool, robot),
    )
    .toSorted((a, b) => away(a) - away(b));
  const nearest =
    responders.find((robot) => !robot.job.some((step) => step.do === 'delivery')) ?? responders[0];
  if (nearest === undefined) return;

  setDown(world, nearest);
  abandon(world, nearest);
  tool.claimedBy = nearest;
  nearest.job = [...fireSteps(nearest, tool)];
  nearest.stepFor = 0;
  nearest.idleFor = 0;
};

/**
 * Flares the fire up once the money catches, burns the money while it's lit, blackening it, and
 * lets the powder on it settle away once it's out. The chaos ends once the fire is out, and the
 * line, slow and backed up, waits for ci-doctor to notice it.
 */
const stepFire = (world: World, seconds: number) => {
  const { fire, story } = world;
  const since = world.time - fire.catchesAt;
  if (world.chaos && since >= 0 && since - seconds < 0) catchFire(world);

  if (world.chaos && since >= 0 && since < catching.flares)
    fire.level = Math.min(1, fire.level + seconds / catching.flares);

  if (fire.level > 0) fire.char = Math.min(1, fire.char + seconds / 30);
  else if (
    !world.robots.some((robot) => robot.job[0]?.do === 'work' && robot.job[0].at.on === 'fire')
  )
    fire.powder = Math.max(0, fire.powder - seconds / 30);

  if (!world.chaos || since < catching.flares || (fire.level > 0 && since < chaosMost)) return;

  world.chaos = false;
  fire.level = 0;
  story.since = world.time;
};

/**
 * Has a robot turn to the visitor and wave, then stand facing them, smiling, for `seconds` while
 * it speaks to them, dropping whatever it was at. Returns false, leaving it be, when it is off its
 * feet.
 */
export const greet = (world: World, robot: Robot, seconds: number) => {
  if (robot.mode !== 'active') return false;

  abandon(world, robot);
  robot.job = [
    react('wave', 'happy', 1.6, null, shelfVisitor),
    react('stand', 'happy', seconds, null, shelfVisitor),
  ];
  robot.stepFor = 0;

  return true;
};

/**
 * Opens the line as the visitor comes in from the prelude, into the opening's chaos as it always
 * began: the money catches fire a few seconds on, and the story starts overwhelmed. Every robot
 * drops what it was at; those by the shelf hurry back to their places, a few others step
 * offstage to walk in, and the rest start where they stand.
 */
export const begin = (world: World) => {
  if (!world.prelude) return;

  world.prelude = false;
  world.fire.catchesAt = world.time + catching.from + world.random() * catching.spread;
  world.nextBow = world.time + bowing.first;
  world.nextStroll = world.time + strolling.first;
  world.nextSwim = world.time + swimming.first;
  world.nextCharge = world.time + recharging.first;
  world.nextDuck = world.time + confiding.first;
  world.heavy.nextAt = world.time + heavyEvery.first;

  if (world.heavy.state === 'waiting') world.heavy.wantedAt = world.time + heavyEvery.fetched;
  world.story.since = world.time;
  const browsing = new Set(world.robots.filter((robot) => byShelf(spotOf(robot.body.position))));

  world.robots.forEach((robot) => {
    abandon(world, robot);
    robot.torch = false;
    robot.idleFor = robot.trade === 'foreman' ? 0.2 : 0.4 + robot.id * 0.5;
    const place = world.places[robot.id];
    if (!browsing.has(robot) || place === undefined) return;

    robot.job = [{ do: 'go', target: { to: 'spot', spot: place }, words: 'hurrying back' }];
  });
  walkIn(world, world.places, browsing);
};

/**
 * Steps the whole workshop on by a moment: the clock, the foam settling, how the line runs from the upgrades on it,
 * the belt, everything loose falling and bumping, what those bumps knock over, the robots, then
 * the story. While the workshop waits for the visitor, only the clock and the robots move.
 * Returns the bumps, for the scene to show.
 */
export const stepWorkshop = (world: World, seconds: number): ReadonlyArray<Hit> => {
  world.time += seconds;

  if (world.prelude) {
    const hits = stepBodies(
      world.robots.map((robot) => robot.body),
      [...blocksOf(world.stations), haulerBlock(world.hauler)],
      seconds,
    );
    settle(world, hits);
    stepRobots(world, seconds);

    return hits;
  }

  stepFire(world, seconds);
  settleFoam(world, seconds);
  meltFoam(world, seconds);
  world.line = lineOf(world);
  stepBelt(world, seconds);

  const crates = world.crates.filter((crate) => crate.place !== 'waiting');
  const upgrades = world.upgrades.filter((upgrade) => upgrade.state !== 'unmade');
  const bodies = [...world.robots, ...world.tools, ...crates, ...upgrades].map((each) => each.body);
  const blocks = [
    ...blocksOf(world.stations),
    ...(haulerMoving(world) ? [haulerBlock(world.hauler)] : []),
    ...haulBlocks(world),
  ];
  const hits = stepBodies(bodies, blocks, seconds, world.ledges);
  settle(world, hits);

  if (stepHeavy(world, seconds)) startle(world);

  stepRobots(world, seconds);
  shoveAside(world);
  stepStory(world);

  return hits;
};
