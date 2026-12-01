import {
  arms,
  belt,
  bench,
  bin,
  type Block,
  extinguisher,
  fixtures,
  groundAt,
  hatch,
  hauler as haulerLayout,
  heavy as heavyLayout,
  hopper,
  kicker,
  loop,
  press,
  type Reading,
  robotRadius,
  shelf,
  slotAt,
  socket,
  type Spot,
  type Station,
  type StationKind,
  stations as layoutStations,
} from './layout';
import type { CoatFlight } from './kit/coat-flight';
import { type Grid, gridOf } from './kit/paths';
import { isUpgradeSkill, slotOrder, type UpgradeSkill } from './upgrades';
import { type Sill, sillOf } from './kit/ledges';
import { type Limbo, limboOf, note } from './limbo';
import type { Body, Ledges, Vec } from './kit/physics';

/** The tools that rest on the benches, one of each. */
export const toolKinds = ['wrench', 'hammer', 'magnifier', 'screwdriver', 'oilcan'] as const;

/** A tool that rests on a bench, and any tool: one of the benches', or the fire extinguisher on its fire point. */
export type BenchTool = (typeof toolKinds)[number];

export type ToolKind = BenchTool | 'extinguisher';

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

/** What a robot's face shows on its visor. */
export type Face =
  | 'calm'
  | 'happy'
  | 'focus'
  | 'surprised'
  | 'dizzy'
  | 'annoyed'
  | 'curious'
  | 'proud'
  | 'lowBattery'
  | 'charging';

/** The mark that pops up over a robot's head for a moment, a light bulb among them, or none. */
export type Say = '!' | '?' | '♪' | '…' | '✓' | 'bulb' | null;

/**
 * Where a crate is: parked out of sight until a new build needs it, stacked in the hopper waiting
 * its turn, lifted by an arm, riding the belt, going round the retry loop, in the bin, loose on the
 * bench, or carried.
 */
export type CratePlace =
  | 'waiting'
  | 'queued'
  | 'lifted'
  | 'belt'
  | 'looped'
  | 'bin'
  | 'loose'
  | 'carried';

/**
 * A build in a crate. New until the gate checks it, then passed or failed; a failed one waits at
 * the gate until a robot fixes it. Its short hash is etched on its side.
 */
export type CrateCheck = 'new' | 'checking' | 'passed' | 'failed';

/** A tool or a crate: a body the physics moves, who carries it, who's coming for it, and since when it's lain loose. */
interface ThingOf<Kind extends string> {
  readonly id: number;
  readonly kind: Kind;
  readonly body: Body;
  holder: Robot | null;
  claimedBy: Robot | null;
  looseSince: number;
  grabbed: boolean;
}

/**
 * Where a tool lives: the point it rests at, on a bench or the extinguisher's bracket, the spot a
 * robot stands at to take it or put it back, and the point it faces to; and how the tool lies
 * there, turned about the up axis, on its side or standing up.
 */
export interface Home {
  readonly at: Vec;
  readonly stand: Spot;
  readonly face: Spot;
  readonly turn: number;
  readonly lies: boolean;
}

/**
 * Where a tool rests on a bench: the station's kind, how far across and back from its middle, in
 * the station's own turn, back toward the wall; which way the tool lies, in the station's turn;
 * how high its middle sits over the bench's top; and whether it lies on its side or stands up, as
 * the oil can does.
 */
export interface Rest {
  readonly on: StationKind;
  readonly across: number;
  readonly back: number;
  readonly turn: number;
  readonly high: number;
  readonly lies: boolean;
}

/** A tool: its kind, where it rests, or null for the extinguisher on its post, and whether it's put away there. */
export interface Tool extends ThingOf<'tool'> {
  readonly tool: ToolKind;
  readonly rest: Rest | null;
  stowed: boolean;
}

/**
 * A crate: where it is, its check, how long it's been checked and has waited to merge, its hash,
 * when it joined the hopper's stack and reached the bin, and whether a robot fixed it, its check
 * failed only as a flake, it went round the retry loop, the cache press looked it up, or the cache
 * passed it.
 */
export interface Crate extends ThingOf<'crate'> {
  place: CratePlace;
  check: CrateCheck;
  checking: number;
  merging: number;
  hash: string;
  queuedAt: number;
  binnedAt: number;
  fixed: boolean;
  flaky: boolean;
  retried: boolean;
  looked: boolean;
  cached: boolean;
}

/** Where an upgrade is: not made yet, carried, loose on the bench, or fitted in its socket on the belt. */
export type UpgradeState = 'unmade' | 'carried' | 'loose' | 'fitted';

/**
 * A skill's upgrade for the line, built at a workbench from the skill's book and fitted in its
 * socket on the belt's front: its skill and socket, where it is, whether new code broke it, when it
 * was made, and whether ci-doctor has checked it since it was fitted.
 */
export interface Upgrade extends ThingOf<'upgrade'> {
  readonly skill: UpgradeSkill;
  readonly slot: number;
  state: UpgradeState;
  broken: boolean;
  madeAt: number;
  checked: boolean;
}

export type Thing = Tool | Crate | Upgrade;

/**
 * The workshop's lights, each on its own switch in the switch box: the lamps hung over the line,
 * the floodlights on their stands, and the lamps on the walls.
 */
export type Circuit = 'ceiling' | 'floor' | 'wall';

export const circuits: ReadonlyArray<Circuit> = ['ceiling', 'floor', 'wall'];

/** A circuit's switch: whether it's on, when it last flipped, and whether the visitor flipped it. */
export interface Power {
  on: boolean;
  since: number;
  byVisitor: boolean;
}

/** Where a robot is headed: a point, a thing wherever it is, a station's spot, a tool's home, a book on the shelf, the gate, the belt's start, a socket, the switch box, the hauler's back, to climb on, or beside another robot where it stands. */
export type Target =
  | { readonly to: 'spot'; readonly spot: Spot }
  | { readonly to: 'thing'; readonly thing: Thing }
  | { readonly to: 'station'; readonly station: number }
  | { readonly to: 'home'; readonly tool: Tool }
  | { readonly to: 'book'; readonly book: number }
  | { readonly to: 'gate' }
  | { readonly to: 'feed' }
  | { readonly to: 'slot'; readonly slot: number }
  | { readonly to: 'switches' }
  | { readonly to: 'hauler' }
  | { readonly to: 'robot'; readonly robot: Robot };

/** What a step tells the story: ci-doctor noticed the line, measured a reading, wrote the plan, or cheered the line fixed. */
export type Mark = 'noticed' | Reading | 'planned' | 'cheered';

/**
 * What a robot coming back from offstage brings with it: a crate with a new build for the hopper,
 * as a new pull request arriving, or the part an upgrade needs, made out there.
 */
export type Bringing = 'build' | 'part';

/**
 * One step of a robot's job. It walks to a target, takes a thing, hangs a tool on its hook, feeds
 * a crate to the hopper (a `fresh` one, a new build, under the stack, else back on top of it),
 * picks up what it brings back from offstage, steps in from offstage on one `side` at the
 * opening, `behind` the robot ahead of it, fits an upgrade in its socket, works at a station, the
 * gate, a crate, an upgrade or a spot (making an upgrade, when it `makes` one), reacts, high-fives
 * a partner, flips a circuit's switch, charges on the pad for a while, plugged into the charger,
 * marks a turn in the story, switches its torch on or off, bows to the overlord in ci-doctor's
 * hologram, facing `to`, until the overlord zaps it, or, out of sight past one edge of the screen,
 * goes round behind the page to the other; hops down off the front of the stage, `from` a spot
 * at its edge, to sit on the card on the page below a while, and back; climbs on the hauler
 * and drives it, fetching the heavy box and taking it away, then parking it and climbing off;
 * wipes the foam off a robot the visitor foamed up, to free it; or hops into the paddling pool
 * `from` a spot by its side, floats round it for `floats` seconds, or, for null, for as long as
 * the radio plays its dance track, and hops back out. A robot that `run`s to
 * its target hurries. One back from the stop below takes the overlord over: `from` a spot on the
 * floor it leaps into the overlord's chest and stays in it until it blows apart, then comes out of
 * it, stands on the hub where it stood while the others cheer, and hops back down. The others
 * hail it, facing `to`: each runs round the points of a `ring`, or only goes to its point `from`
 * when it doesn't `lap`, stops and cheers a moment before the workshop's time is `bowAt`, and bows
 * from then until `until`.
 */
export type Step =
  | { readonly do: 'go'; readonly target: Target; readonly words: string; readonly run?: true }
  | { readonly do: 'take'; readonly thing: Thing }
  | { readonly do: 'stow'; readonly tool: Tool }
  | { readonly do: 'feed'; readonly crate: Crate; readonly fresh: boolean }
  | { readonly do: 'bring'; readonly what: Bringing }
  | { readonly do: 'enter'; readonly side: -1 | 1; readonly behind: number }
  | { readonly do: 'fit'; readonly upgrade: Upgrade }
  | {
      readonly do: 'work';
      readonly at: Work;
      readonly motion: Motion;
      readonly seconds: number;
      readonly tool: Tool | null;
      readonly makes: Upgrade | null;
      readonly words: string;
    }
  | {
      readonly do: 'react';
      readonly motion: Motion;
      readonly face: Face;
      readonly seconds: number;
      readonly say: Say;
      readonly facing: Spot | null;
    }
  | { readonly do: 'highFive'; readonly partner: Robot }
  | { readonly do: 'flip'; readonly circuit: Circuit; readonly on: boolean }
  | { readonly do: 'charge'; readonly seconds: number }
  | { readonly do: 'mark'; readonly mark: Mark }
  | { readonly do: 'torch'; readonly on: boolean }
  | { readonly do: 'bow'; readonly to: Spot }
  | { readonly do: 'round' }
  | { readonly do: 'sill'; readonly from: Spot }
  | { readonly do: 'drive' }
  | { readonly do: 'free'; readonly robot: Robot }
  | { readonly do: 'swim'; readonly from: Spot; readonly floats: number | null }
  | { readonly do: 'confide'; readonly to: Robot }
  | { readonly do: 'possess'; readonly from: Spot }
  | { readonly do: 'emerge'; readonly from: Spot }
  | {
      readonly do: 'hail';
      readonly to: Spot;
      readonly ring: ReadonlyArray<Spot>;
      readonly from: number;
      readonly lap: boolean;
      readonly bowAt: number;
      readonly until: number;
    };

/**
 * What a robot works on: a station, a skill's book it reads, the burning money it sprays, the
 * belt's gate, a failed crate, a fitted upgrade (to mend it, or, for ci-doctor, to check it), a
 * spot it measures, or a stain on the floor it sweeps up.
 */
export type Work =
  | { readonly on: 'station'; readonly station: number }
  | { readonly on: 'book'; readonly book: number }
  | { readonly on: 'fire' }
  | { readonly on: 'gate' }
  | { readonly on: 'crate'; readonly crate: Crate }
  | { readonly on: 'upgrade'; readonly upgrade: Upgrade }
  | { readonly on: 'spot'; readonly spot: Spot }
  | { readonly on: 'stain'; readonly stain: Stain };

/**
 * What a robot is doing with its body: working through its job, held by the visitor, flying after
 * a throw or a knock, down where it landed, getting up, sinking down the bin's elevator shaft
 * to main after the visitor dropped it in, or below, in the stop between the workshop and main,
 * when the visitor followed it down; or, for the coated robot let go by the visitor, aloft under
 * its own power, on the flight in `aloft`.
 */
export type Mode = 'active' | 'held' | 'flying' | 'down' | 'rising' | 'sinking' | 'below' | 'aloft';

/** Who a robot is: one of the workers, or ci-doctor, who measures the line, plans and checks the work. */
export type Role = 'worker' | 'doctor';

/**
 * What a robot wears and how it builds: a welder welds its upgrades behind a mask, with no tool; a
 * mechanic in a hard hat, a porter on tracks and a foreman in a vest work with the station's tool;
 * ci-doctor wears its head mirror and stethoscope.
 */
export type Trade = 'welder' | 'mechanic' | 'porter' | 'foreman' | 'doctor';

/** Each robot's trade, in the robots' order: ci-doctor last. */
const trades: ReadonlyArray<Trade> = [
  'welder',
  'mechanic',
  'porter',
  'welder',
  'foreman',
  'doctor',
];

/**
 * An arm behind the belt: where it stands, the build it holds, where it took that from and where it
 * puts it, how long into the swing it is, and how long until it's back over its pick to take the
 * next.
 */
export interface Arm {
  readonly base: Spot;
  crate: Crate | null;
  from: Vec;
  to: Vec;
  swung: number;
  back: number;
}

/**
 * A robot: its number and role, its body, which way it faces, what its body's doing, its job and how far
 * through the step it is, the way it's walking, what it carries, and what it shows: its motion, its
 * face, a mark over its head and where it glances; when the visitor poked it lately, and when they
 * last tickled it; whether it's dancing; how long it has left stuck in deep foam, and when it
 * last waded out; how covered it is in the foam the visitor sprayed over it, 0 clean to 1
 * covered, whether that foam holds it fast and since when, and the robot coming to wipe it off;
 * how long into a dip in the paddling pool it is, 0 out of it; whether it has its torch on,
 * its lamp lit wherever it stands; whether it wears the coat from the stop below; and the
 * flight it's on, while it's aloft.
 */
export interface Robot {
  readonly id: number;
  readonly role: Role;
  readonly trade: Trade;
  readonly body: Body;
  heading: number;
  mode: Mode;
  modeFor: number;
  hardest: number;
  job: Array<Step>;
  stepFor: number;
  path: ReadonlyArray<Spot>;
  pathTo: Spot | null;
  pathGrid: number;
  carrying: Thing | null;
  motion: Motion;
  motionFor: number;
  face: Face;
  faceFor: number;
  say: Say;
  sayFor: number;
  glance: Spot | null;
  glanceFor: number;
  pokes: Array<number>;
  tickledAt: number;
  words: string;
  idleFor: number;
  dancing: boolean;
  stuck: number;
  wadedAt: number;
  foam: number;
  caked: boolean;
  cakedAt: number;
  helper: Robot | null;
  swamFor: number;
  slippedAt: number;
  dunkedAt: number;
  torch: boolean;
  coat: boolean;
  aloft: CoatFlight | null;
}

/** A station in the world: what it is, where it stands, who works at it and when one last took it, and how lit its device and lamp are. */
export interface StationState {
  readonly index: number;
  readonly kind: StationKind;
  station: Station;
  busyBy: Robot | null;
  takenAt: number;
  working: number;
  done: number;
  lifted: boolean;
}

/** A skill's book on the shelf: its place there, its skill, and the robot reading it, if one is. */
export interface Book {
  readonly index: number;
  readonly skill: string;
  readBy: Robot | null;
}

/**
 * The money pile's fire: how high it burns, 0 out to 1 roaring, how much powder lies on it, how
 * burnt the money is, and when, on the workshop's clock, it catches: a few seconds into the
 * opening's chaos, or never, as while the workshop waits for the visitor.
 */
export interface Fire {
  level: number;
  powder: number;
  char: number;
  catchesAt: number;
}

/**
 * When the money catches fire in the opening's chaos, at random between `from` and `from + spread`
 * seconds in, so the workshop settles in view first, and how long it takes to flare up to roaring.
 */
export const catching = { from: 4, spread: 5, flares: 1.2 } as const;

/** Lays out `items` in a random order, drawn from `random`. */
const shuffled = <T>(items: ReadonlyArray<T>, random: () => number): Array<T> => {
  const out = [...items];

  for (let index = out.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    const [a, b] = [out[index], out[other]];
    if (a === undefined || b === undefined) continue;

    out[index] = b;
    out[other] = a;
  }

  return out;
};

/**
 * The bin's elevator, which takes the merged builds away: filling while the unloader stacks builds
 * on its floor; once it's full, or the visitor presses the merge button, an alarm while the beacon
 * turns, then lowering the stack out of sight, open at the bottom a while after a press, for the
 * visitor to drop robots and tools down the shaft, and rising again empty. `for` is how long it's
 * been in this phase, `depth` how far down its floor is, and `holds` how long it stays open at the
 * bottom this time.
 */
export interface Elevator {
  phase: 'filling' | 'alarm' | 'lowering' | 'open' | 'rising';
  for: number;
  depth: number;
  holds: number;
}

/** The cache press: the build under its head, if any, how far into its stroke it is, and when it last stamped one. */
export interface Press {
  crate: Crate | null;
  for: number;
  stampedAt: number;
}

/**
 * How the line runs, from the upgrades fitted on it: how long the gate takes to check a build, how
 * fast the belt moves, how often a check fails as a flake and for real, how often the cache passes
 * a build without one, how long a build waits at the end to merge, how fast the workers walk, and
 * whether the kicker pushes a failed build off the line, as a merge queue drops a failed PR, or the
 * failure holds up every build behind it.
 */
export interface Line {
  readonly checkSeconds: number;
  readonly beltSpeed: number;
  readonly flakyShare: number;
  readonly failShare: number;
  readonly cacheShare: number;
  readonly mergeSeconds: number;
  readonly pace: number;
  readonly ejects: boolean;
}

/** The line with no upgrades: slow checks, a crawling belt, a third of checks flaky, a long wait to merge, and every failure holding up the line. */
export const brokenLine: Line = {
  checkSeconds: 7,
  beltSpeed: 0.3,
  flakyShare: 0.3,
  failShare: 0.08,
  cacheShare: 0,
  mergeSeconds: 2.6,
  pace: 1,
  ejects: false,
};

/**
 * Where the story is: the line backed up; ci-doctor measuring it; the workers fixing it to the
 * plan; the line fast and green; or new code just landed and broke some upgrades.
 */
export type Phase = 'overwhelmed' | 'measuring' | 'fixing' | 'healthy' | 'drifting';

/**
 * The story: its phase and since when, whether ci-doctor's plan is written, what it has measured
 * and still has to, whether it cheered the line fixed, and how many times new code has broken it.
 */
export interface Story {
  phase: Phase;
  since: number;
  planned: boolean;
  readonly read: Set<Reading>;
  toRead: Array<Reading>;
  cheered: boolean;
  drifts: number;
}

/**
 * The whole workshop, as numbers: the clock, the stations, the skills' books, the tools, the
 * crates, the upgrades, the robots, the arms, the cache press, the bin's elevator, the money fire
 * and whether the line is still in the opening's chaos, the grid they plan on and its version, who runs the gate,
 * how many builds have merged, when the kicker last pushed one off, how many more wait past the hopper's stack,
 * when the next build arrives, how the line runs, the story, whether it's night and when day or night began,
 * each circuit's switch, whether the robots and the belt move on their own, whether the radio
 * plays a track to dance to, how far either way from the middle the screen shows the floor,
 * which the scene sets from its camera, so a robot strolling past it walks out of sight, the
 * foam the visitor's extinguisher left on the floor, the stains left on it, whether the workshop still waits for the
 * visitor in its prelude, where each robot stands when the line opens, when the next worker
 * goes to bow to the overlord in ci-doctor's hologram, where the middle of the overlord's chest
 * is at its full size, which the scene sets, null before it has, whether a robot has blown the
 * overlord apart, after which it's gone for good, when the next one strolls off the
 * screen, when ci-doctor next takes a dip in the paddling pool, and when the next worker goes to
 * charge; the ledges on the page round the workshop that things thrown up over it land on, which
 * the scene sets from its camera, null while there are none; the card on the page below that
 * a robot now and then hops down to sit on; and the hauler, and the heavy box it takes away.
 * `limbo` is the stop under the bin, between the workshop and main; `followed` is the robot the
 * visitor's camera follows down the shaft, and `below` the one down in the stop, if any.
 */
export interface World {
  time: number;
  readonly stations: Array<StationState>;
  readonly books: ReadonlyArray<Book>;
  readonly tools: ReadonlyArray<Tool>;
  readonly crates: ReadonlyArray<Crate>;
  readonly upgrades: ReadonlyArray<Upgrade>;
  readonly robots: ReadonlyArray<Robot>;
  readonly arms: { readonly loader: Arm; readonly retry: Arm; readonly unloader: Arm };
  readonly press: Press;
  readonly elevator: Elevator;
  readonly fire: Fire;
  chaos: boolean;
  grid: Grid;
  gridVersion: number;
  gateBy: Robot | null;
  gateClaim: Robot | null;
  merged: number;
  readonly limbo: Limbo;
  followed: Robot | null;
  below: Robot | null;
  kickedAt: number;
  overflow: number;
  nextArrival: number;
  line: Line;
  readonly story: Story;
  night: boolean;
  turnedAt: number;
  readonly power: ReadonlyMap<Circuit, Power>;
  readonly lively: boolean;
  readonly random: () => number;
  dancing: boolean;
  offstage: number;
  readonly foam: Array<Foam>;
  readonly stains: Array<Stain>;
  prelude: boolean;
  readonly places: ReadonlyArray<Spot>;
  nextBow: number;
  overlordAt: Vec | null;
  overlordGone: boolean;
  nextStroll: number;
  nextSwim: number;
  nextCharge: number;
  nextDuck: number;
  ledges: Ledges | null;
  readonly sill: Sill;
  readonly hauler: Hauler;
  readonly heavy: Heavy;
}

/**
 * What the hauler is doing: parked in its bay; taking its driver on; driving to the heavy box;
 * lifting it in its beam; taking it away past the screen's edge; driving back to its bay; letting
 * its driver off; or standing where a driver left it, the box still in its beam if it had it.
 */
export type HaulPhase =
  | 'parked'
  | 'boarding'
  | 'fetching'
  | 'lifting'
  | 'away'
  | 'back'
  | 'alighting'
  | 'stranded';

/**
 * The hauler: where it stands and which way it faces, what it's doing and for how long, who drives
 * it and who's coming to, the way it's driving and where to; how far its wheels have rolled and
 * how fast it goes; how far through lifting a box it is, 0 to 1, its boom stowed to its beam
 * holding the box; and when it last honked.
 */
export interface Hauler {
  x: number;
  z: number;
  heading: number;
  phase: HaulPhase;
  for: number;
  driver: Robot | null;
  claimedBy: Robot | null;
  path: ReadonlyArray<Spot>;
  pathTo: Spot | null;
  rolled: number;
  speed: number;
  lift: number;
  honkedAt: number;
}

/**
 * Whether a heavy box is about: none, one falling in from above, one on the floor waiting for the
 * hauler, or one held in the hauler's beam.
 */
export type HeavyState = 'none' | 'falling' | 'waiting' | 'held';

/**
 * The heavy box: whether it's about, where its middle is and its bottom's height, how fast it
 * falls, which way it's turned, where and how it last lay on the floor, when it last landed and
 * how many times it has come down, when the visitor last tried to shift it, when a robot may
 * first go for the hauler to fetch it, and when the next one comes.
 */
export interface Heavy {
  state: HeavyState;
  x: number;
  y: number;
  z: number;
  falls: number;
  turn: number;
  lay: { readonly x: number; readonly z: number; readonly turn: number };
  landedAt: number;
  landings: number;
  nudgedAt: number;
  wantedAt: number;
  nextAt: number;
}

/** The hauler as it starts: parked in its bay, nobody at its controls. */
const haulerOf = (): Hauler => ({
  ...haulerLayout.park,
  heading: haulerLayout.heading,
  phase: 'parked',
  for: 0,
  driver: null,
  claimedBy: null,
  path: [],
  pathTo: null,
  rolled: 0,
  speed: 0,
  lift: 0,
  honkedAt: -10,
});

/**
 * When a heavy box comes, in seconds: a first one after the line opens where none stands on the
 * floor from the start, and between one and the next, at least and at most; and how long after
 * the line opens a robot first goes for the hauler to fetch the one that does.
 */
export const heavyEvery = { first: 35, least: 45, most: 85, fetched: 6.5 } as const;

/** Where a heavy box stands when the workshop opens with one on its floor, and how it's turned. */
const heavyStart = { ...heavyLayout.drops[1], turn: 0.3 } as const;

/**
 * The heavy box as the workshop opens: `standing`, one waits on the floor from the start, for a
 * robot to fetch the hauler to once the line has been open a little, or never while the workshop
 * `waits` for the visitor; else there's none yet, the first due a while after the line opens.
 */
const heavyOf = (standing: boolean, waits: boolean): Heavy => {
  const lay = standing ? heavyStart : { x: 0, z: 0, turn: 0 };

  return {
    state: standing ? 'waiting' : 'none',
    x: lay.x,
    y: groundAt(lay.x),
    z: lay.z,
    falls: 0,
    turn: lay.turn,
    lay,
    landedAt: -60,
    landings: 0,
    nudgedAt: -10,
    wantedAt: waits ? Infinity : heavyEvery.fetched,
    nextAt: heavyEvery.first,
  };
};

/** The hauler as a block, where it stands now, as high as its deck. */
export const haulerBlock = (hauler: Hauler): Block => ({
  x: hauler.x,
  z: hauler.z,
  halfWidth: haulerLayout.halfWidth,
  halfDepth: haulerLayout.halfLength,
  turn: hauler.heading,
  top: haulerLayout.deck,
});

/** The heavy box as a block, where it sits. */
export const heavyBlock = (heavy: Heavy): Block => ({
  x: heavy.x,
  z: heavy.z,
  halfWidth: heavyLayout.half,
  halfDepth: heavyLayout.half,
  turn: heavy.turn,
  top: heavyLayout.half * 2,
});

/** Whether the hauler is on the move, with a driver at its controls, rather than standing still. */
export const haulerMoving = ({ hauler }: World) =>
  hauler.phase !== 'parked' && hauler.phase !== 'stranded';

/**
 * The blocks the hauler and the heavy box make for the robots to plan round: the hauler while it
 * stands still, and the box while it waits on the floor.
 */
export const haulBlocks = (world: World): ReadonlyArray<Block> => [
  ...(haulerMoving(world) ? [] : [haulerBlock(world.hauler)]),
  ...(world.heavy.state === 'waiting' ? [heavyBlock(world.heavy)] : []),
];

/** A body of the given size and weight, at rest at a point. */
const bodyAt = (
  x: number,
  y: number,
  z: number,
  radius: number,
  mass: number,
  bounce: number,
): Body => ({
  position: { x, y, z },
  velocity: { x: 0, y: 0, z: 0 },
  radius,
  mass,
  bounce,
  free: false,
  grounded: true,
  perched: 0,
});

/** A crate's size. */
export const crateSize = 0.4;

/**
 * Where each tool rests, scattered on the benches where it's used, near their fronts: the hammer
 * on the assembly bench, the wrench by the welder, the screwdriver on the electronics bench's mat,
 * and the magnifier and the oil can, standing, by the printer.
 */
const rests: Readonly<Record<BenchTool, Rest>> = {
  hammer: { on: 'assembly', across: -0.42, back: -0.22, turn: 0.5, high: 0.062, lies: true },
  wrench: { on: 'welding', across: 0.46, back: -0.24, turn: -0.7, high: 0.028, lies: true },
  screwdriver: {
    on: 'electronics',
    across: -0.5,
    back: -0.25,
    turn: 1.1,
    high: 0.047,
    lies: true,
  },
  magnifier: { on: 'printing', across: 0.12, back: -0.26, turn: 2.4, high: 0.024, lies: true },
  oilcan: { on: 'printing', across: 0.55, back: -0.2, turn: -0.5, high: 0.124, lies: false },
};

/** The fire extinguisher's home, on its post by the floor's right edge. */
const postHome: Home = {
  at: extinguisher.hang,
  stand: extinguisher.spot,
  face: { x: extinguisher.hang.x + 1, z: extinguisher.hang.z },
  turn: -Math.PI / 2,
  lies: false,
};

/** Where a tool resting on a bench lives, while the bench stands on `block`: turned with it, a robot reaching for it from the bench's front. */
const homeOn = (block: Block, rest: Rest): Home => {
  const [cos, sin] = [Math.cos(block.turn), Math.sin(block.turn)];
  const along = (across: number, back: number) => ({
    x: block.x + across * cos - back * sin,
    z: block.z - across * sin - back * cos,
  });
  const point = along(rest.across, rest.back);

  return {
    at: { x: point.x, y: block.top + rest.high, z: point.z },
    stand: along(rest.across, -(block.halfDepth + robotRadius + 0.16)),
    face: point,
    turn: block.turn + rest.turn,
    lies: rest.lies,
  };
};

/** Where a tool resting at `rest` lives among `stations`: the extinguisher, with no rest, on its post, any other tool on its bench. */
const homeAmong = (stations: ReadonlyArray<StationState>, rest: Rest | null): Home => {
  const block =
    rest === null ? undefined : stations.find((each) => each.kind === rest.on)?.station.block;

  return rest === null || block === undefined ? postHome : homeOn(block, rest);
};

/** Where a tool lives now: the extinguisher on its post, any other tool on its bench, wherever the bench now stands. */
export const homeOf = (world: World, tool: Tool): Home => homeAmong(world.stations, tool.rest);

/** How many crates there are, stacked, riding, waiting and binned, and how many the bin's elevator takes down at once. */
const crateCount = 36;

export const binHolds = 12;

/** A short hash for a build, seven hex digits. */
const hashOf = (random: () => number) =>
  Math.floor(random() * 0xfffffff)
    .toString(16)
    .padStart(7, '0');

/** Where each robot starts, spread along the aisles, the foreman by the extinguisher, and ci-doctor last, beside its console. */
const starts: ReadonlyArray<Spot> = [
  { x: -2, z: 0.5 },
  { x: 1.2, z: -2.5 },
  { x: -1.5, z: 2.1 },
  { x: -2.2, z: 3.9 },
  { x: 5.9, z: -1.5 },
  ...layoutStations.slice(0, 1).map(({ station }) => station.spot),
];

/**
 * How a workshop opens: in chaos, the belt racing, builds spilling off it and a pile of money on
 * fire, then backed up for ci-doctor to fix; or already fixed, as when nothing moves.
 */
export type Opening = 'chaos' | 'fixed';

/** An arm at rest over its pick, holding nothing. */
const armAt = (base: Spot): Arm => ({
  base,
  crate: null,
  from: { x: 0, y: 0, z: 0 },
  to: { x: 0, y: 0, z: 0 },
  swung: 0,
  back: 0,
});

/** A body hidden under the bench, as a parked crate or an upgrade not made yet. */
const hidden = (radius: number, mass: number) => bodyAt(bin.x, -4, bin.z, radius, mass, 0.3);

/**
 * A new workshop for the given skills: the stations, a book for each skill on the shelf, the tools
 * on their hooks, the crates, each skill's upgrade, and five workers and ci-doctor standing in the
 * aisles. In chaos, the belt races and the money burns, the hopper's stack is full and more builds
 * wait past it, a heavy box stands on the floor for the hauler, and no upgrade is made; fixed, every upgrade is fitted and the belt runs clear. `lively` says whether robots and the belt move
 * on their own; without it, they stand still until the visitor moves them. At `night` every light
 * starts on; by day, every light starts off. With `prelude`, a chaotic opening waits for the
 * visitor: the line, the money and the story hold still while two or three workers browse the
 * skills' shelf, until `begin` opens the line.
 */
export const worldOf = (
  names: ReadonlyArray<string>,
  {
    lively,
    random,
    opening,
    night = false,
    prelude = false,
  }: {
    readonly lively: boolean;
    readonly random: () => number;
    readonly opening: Opening;
    readonly night?: boolean;
    readonly prelude?: boolean;
  },
): World => {
  const fixed = opening === 'fixed';
  const stations = layoutStations.map(({ kind, station }, index) => ({
    index,
    kind,
    station,
    busyBy: null,
    takenAt: -random() * 40,
    working: 0,
    done: 0,
    lifted: false,
  }));
  const books = names.map((skill, index): Book => ({ index, skill, readBy: null }));
  const resting: ReadonlyArray<readonly [ToolKind, Rest | null]> = [
    ...toolKinds.map((tool): readonly [ToolKind, Rest] => [tool, rests[tool]]),
    ['extinguisher', null],
  ];
  const tools = resting.map(([tool, rest], id): Tool => {
    const { at } = homeAmong(stations, rest);

    return {
      id,
      kind: 'tool',
      tool,
      rest,
      stowed: true,
      body: bodyAt(at.x, at.y, at.z, 0.14, 0.6, 0.35),
      holder: null,
      claimedBy: null,
      looseSince: 0,
      grabbed: false,
    };
  });
  const crates = Array.from({ length: crateCount }, (_, index): Crate => ({
    id: 100 + index,
    kind: 'crate',
    place: 'waiting',
    check: 'new',
    checking: 0,
    merging: 0,
    hash: hashOf(random),
    queuedAt: 0,
    binnedAt: 0,
    fixed: false,
    flaky: false,
    retried: false,
    looked: false,
    cached: false,
    body: hidden(crateSize * 0.62, 0.8),
    holder: null,
    claimedBy: null,
    looseSince: 0,
    grabbed: false,
  }));
  const upgrades = names.flatMap((skill, index): ReadonlyArray<Upgrade> => {
    if (!isUpgradeSkill(skill)) return [];

    const slot = slotOrder.indexOf(skill);

    const upgrade: Upgrade = {
      id: 200 + index,
      kind: 'upgrade',
      skill,
      slot,
      state: 'unmade',
      broken: false,
      madeAt: -10,
      checked: fixed,
      body: hidden(0.13, 0.5),
      holder: null,
      claimedBy: null,
      looseSince: 0,
      grabbed: false,
    };
    if (fixed) seat(upgrade);

    return [upgrade];
  });
  const chaos = !fixed && lively;
  const waits = chaos && prelude;
  const doctorAt = starts.at(-1) ?? { x: 0, z: 0 };
  const places = chaos ? [...shuffled(starts.slice(0, -1), random), doctorAt] : starts;
  const robots = places.map((start, id): Robot => ({
    id,
    role: id === places.length - 1 ? 'doctor' : 'worker',
    trade: trades[id] ?? 'mechanic',
    body: bodyAt(start.x, robotRadius, start.z, robotRadius, 1.4, 0.35),
    heading: id === places.length - 1 ? -Math.PI / 2 : (random() - 0.5) * 1.2,
    mode: 'active',
    modeFor: 0,
    hardest: 0,
    job: [],
    stepFor: 0,
    path: [],
    pathTo: null,
    pathGrid: -1,
    carrying: null,
    motion: 'stand',
    motionFor: random() * 3,
    face: 'calm',
    faceFor: 0,
    say: null,
    sayFor: 0,
    glance: null,
    glanceFor: 0,
    pokes: [],
    tickledAt: -10,
    words: id === places.length - 1 ? 'watching the line' : 'looking around',
    idleFor: trades[id] === 'foreman' && !fixed ? 0.2 : 0.4 + id * 0.5,
    dancing: false,
    stuck: 0,
    wadedAt: -10,
    foam: 0,
    caked: false,
    cakedAt: 0,
    helper: null,
    swamFor: 0,
    slippedAt: -10,
    dunkedAt: -10,
    torch: false,
    coat: false,
    aloft: null,
  }));

  const hauler = haulerOf();
  const heavy = heavyOf(chaos, waits);
  const world: World = {
    time: 0,
    stations,
    books,
    tools,
    crates,
    upgrades,
    robots,
    arms: { loader: armAt(arms.loader), retry: armAt(arms.retry), unloader: armAt(arms.unloader) },
    press: { crate: null, for: 0, stampedAt: -10 },
    elevator: { phase: 'filling', for: 0, depth: 0, holds: 0 },
    limbo: limboOf(),
    followed: null,
    below: null,
    fire: {
      level: 0,
      powder: 0,
      char: 0,
      catchesAt: chaos && !waits ? catching.from + random() * catching.spread : Infinity,
    },
    chaos,
    grid: gridOf([
      ...blocksOf(stations),
      haulerBlock(hauler),
      ...(heavy.state === 'waiting' ? [heavyBlock(heavy)] : []),
    ]),
    gridVersion: 0,
    gateBy: null,
    gateClaim: null,
    merged: 1284,
    kickedAt: -10,
    overflow: fixed ? 0 : 9,
    nextArrival: chaos ? 0.6 + random() * 1.2 : 1.2,
    line: brokenLine,
    story: {
      phase: fixed ? 'healthy' : 'overwhelmed',
      since: 0,
      planned: fixed,
      read: new Set(fixed ? ['backlog', 'checks', 'merges'] : []),
      toRead: [],
      cheered: fixed,
      drifts: 0,
    },
    night,
    turnedAt: -60,
    power: new Map(
      circuits.map((circuit) => [circuit, { on: night, since: -60, byVisitor: false }]),
    ),
    lively,
    random,
    dancing: false,
    offstage: 11,
    foam: [],
    stains: [],
    prelude: waits,
    places,
    nextBow: bowing.first,
    overlordAt: null,
    overlordGone: false,
    nextStroll: strolling.first,
    nextSwim: swimming.first,
    nextCharge: recharging.first,
    nextDuck: confiding.first,
    ledges: null,
    sill: sillOf(),
    hauler,
    heavy,
  };
  fill(world, fixed);

  if (waits) gather(world);
  else if (world.chaos) walkIn(world, places);

  return world;
};

/** Where builds that spilled off the belt before the workshop opened may lie, in front of it. */
const spills: ReadonlyArray<Spot> = [
  { x: -3.2, z: -2.1 },
  { x: -1.3, z: -2.05 },
  { x: 1.1, z: -2.2 },
  { x: 3.1, z: -1.9 },
];

/** Two or three of the spots where spilled builds may lie, drawn at random and nudged a little, so no two openings look alike. */
const spillsOf = (random: () => number): ReadonlyArray<Spot> =>
  shuffled(spills, random)
    .slice(0, 2 + Math.floor(random() * 2))
    .map((spot) => ({ x: spot.x + (random() - 0.5) * 0.6, z: spot.z + (random() - 0.5) * 0.2 }));

/**
 * Puts the opening's builds in place. In chaos: one checking at the gate and three queued behind
 * it, for the builds racing down the belt to slam into, two past it riding to the bin, one going
 * round the retry loop after a flaky test, two or three already spilled on the floor, the
 * hopper's stack full, and two already merged. Fixed: three riding, spaced out, and two merged.
 */
const fill = (world: World, fixed: boolean) => {
  const riding: ReadonlyArray<number> = fixed
    ? [-2.4, 0.2, 3.4]
    : [...Array.from({ length: 4 }, (_, index) => belt.gate - index * crateGap), 2.7, 4.2];
  const stacked: ReadonlyArray<number> = fixed ? [] : [0, 1, 2];
  const parked = [...world.crates];
  riding.forEach((x) => {
    const crate = parked.shift();
    if (crate === undefined) return;

    ride(crate, x);

    if (x > belt.gate) crate.check = 'passed';
    else if (x === belt.gate) {
      crate.check = 'checking';
      crate.checking = 2.5;
    }
  });
  const looping = fixed ? undefined : parked.shift();

  if (looping !== undefined) {
    onLoop(looping);
    looping.body.position.x = -1.6;
  }

  (fixed ? [] : spillsOf(world.random)).forEach((spot) => {
    const crate = parked.shift();
    if (crate === undefined) return;

    crate.place = 'loose';
    crate.looseSince = -10;
    crate.body.free = true;
    Object.assign(crate.body.position, { x: spot.x, y: crateSize / 2, z: spot.z });
  });

  stacked.forEach((index) => {
    const crate = parked.shift();
    if (crate === undefined) return;

    queue(crate, world, index);
    Object.assign(crate.body.position, {
      x: hopper.x,
      y: stackAt(stacked.length - 1 - index),
      z: hopper.z,
    });
  });
  [-0.18, 0.2].forEach((offset, index) => {
    const crate = parked.shift();
    if (crate === undefined) return;

    crate.place = 'bin';
    crate.check = 'passed';
    crate.binnedAt = -10 + index;
    Object.assign(crate.body.position, { x: bin.x + offset, y: bin.top + 0.2, z: bin.z });
  });
};

/** The spots round the skills' shelf where its two workers stand while the workshop waits, by how near the visitor they are. */
export interface ShelfSpots {
  readonly front: ReadonlyArray<Spot>;
  readonly back: ReadonlyArray<Spot>;
  readonly behind: ReadonlyArray<Spot>;
}

/**
 * Where workers stand round the skills' shelf while the workshop waits for the visitor, beside
 * each end of it, clear of the books, so the camera square on to the shelf sees past them: up
 * front, toward the visitor, or back, level with the shelf; and behind it, out of the visitor's
 * sight, where the one at the back goes for its torch.
 */
export const shelfSpots: ShelfSpots = {
  front: [
    { x: shelf.x - 1.25, z: shelf.z - shelf.halfWidth - 0.55 },
    { x: shelf.x - 1.25, z: shelf.z + shelf.halfWidth + 0.3 },
  ],
  back: [
    { x: shelf.x - 0.15, z: shelf.z - shelf.halfWidth - 0.75 },
    { x: shelf.x - 0.1, z: shelf.z + shelf.halfWidth + 0.75 },
  ],
  behind: [
    { x: shelf.x + 1.3, z: shelf.z - 0.6 },
    { x: shelf.x + 1.3, z: shelf.z + 0.6 },
  ],
};

/** Whether a spot by the shelf is up front, toward the visitor, rather than back, level with the shelf or reading at it. */
export const upFront = (spot: Spot) => spot.x < shelf.x - 0.95;

/** Whether a point is by the skills' shelf, where robots browse while the workshop waits. */
export const byShelf = (spot: Spot) =>
  Math.abs(spot.x - shelf.x) < 2.8 && Math.abs(spot.z - shelf.z) < shelf.halfWidth + 1.6;

/**
 * Sends two workers to the shelf while the workshop waits for the visitor, one up front and one at
 * the back, at opposite ends of it, facing it, to browse its books. A worker whose place is by the
 * shelf goes first, so no third stands in sight; the other is drawn at random.
 */
const gather = (world: World) => {
  const { random } = world;
  const workers = shuffled(
    world.robots.filter((robot) => robot.role === 'worker'),
    random,
  );
  const near = workers.filter((robot) => byShelf(robot.body.position));
  const cast = [...near, ...workers.filter((robot) => !near.includes(robot))].slice(0, 2);
  const side = random() < 0.5 ? 0 : 1;
  const spots = [shelfSpots.front[side], shelfSpots.back[1 - side]];

  cast.forEach((robot, index) => {
    const spot = spots[index];
    if (spot === undefined) return;

    Object.assign(robot.body.position, { x: spot.x, z: spot.z });
    robot.heading = Math.atan2(shelf.x - spot.x, shelf.z - spot.z);
    robot.words = 'browsing the shelf';
  });
};

/**
 * Which robots start offstage in the opening's chaos, and the side each walks in from: two or
 * three workers, drawn at random, but never the foreman, so a worker is always on the floor to
 * fight the fire, nor any `staying` where it is, the first two from opposite sides.
 */
const entrantsOf = (
  world: World,
  staying: ReadonlySet<Robot>,
): ReadonlyArray<readonly [Robot, -1 | 1]> => {
  const { random } = world;
  const workers = world.robots.filter(
    (robot) => robot.role === 'worker' && robot.trade !== 'foreman' && !staying.has(robot),
  );
  const count = 2 + Math.floor(random() * 2);
  const first: -1 | 1 = random() < 0.5 ? -1 : 1;

  return shuffled(workers, random)
    .slice(0, count)
    .map((robot, index): readonly [Robot, -1 | 1] => {
      if (index === 0) return [robot, first];

      if (index === 1) return [robot, first === 1 ? -1 : 1];

      return [robot, random() < 0.5 ? -1 : 1];
    });
};

/** How far apart entrants on one side start, one behind the other. */
const entrantGap = 1.3;

/**
 * Starts the opening's entrants offstage, each to step in past the screen's edge once the scene
 * has said where that is, walk to its place on the floor, one of `places`, and wave. Robots
 * `staying` are never sent off.
 */
export const walkIn = (
  world: World,
  places: ReadonlyArray<Spot>,
  staying: ReadonlySet<Robot> = new Set(),
) => {
  const entrants = entrantsOf(world, staying);

  entrants.forEach(([robot, side], index) => {
    const place = places[robot.id];
    if (place === undefined) return;

    const behind =
      entrants.slice(0, index).filter(([, other]) => other === side).length * entrantGap;
    robot.body.position.x = side * (world.offstage + 0.8 + behind);
    robot.heading = -side * (Math.PI / 2);
    robot.words = 'walking in';
    robot.job = [
      { do: 'enter', side, behind },
      { do: 'go', target: { to: 'spot', spot: place }, words: 'walking in' },
      { do: 'react', motion: 'wave', face: 'happy', seconds: 1.1, say: '♪', facing: null },
    ];
  });
};

/** Every block standing on the bench: the fixtures and each station not lifted off it. */
export const blocksOf = (stations: ReadonlyArray<StationState>): ReadonlyArray<Block> => [
  ...fixtures,
  ...stations.flatMap((each) => (each.lifted ? [] : [each.station.block])),
];

/** Plans the grid again after a station moved, or the hauler or a heavy box, so robots walk round it where it now stands. */
export const replan = (world: World) => {
  world.grid = gridOf([...blocksOf(world.stations), ...haulBlocks(world)]);
  world.gridVersion++;
};

/** How close one crate may follow another on the belt. */
const crateGap = crateSize + 0.16;

/** How often a new build arrives, however fast the line runs, and in the opening's chaos, when they pour in. */
const arriveEvery = 2.8;

const pourEvery = 0.9;

/**
 * An arm's swing, in seconds: closing its grip on a build, carrying it over, and coming back over
 * its pick; and how high it lifts a build on the way.
 */
export const swing = { grip: 0.12, carry: 0.42, back: 0.18, lift: 0.3 } as const;

/** How many builds the hopper stacks on top of itself, and the most that wait past them. */
const stackMost = 3;

const overflowMost = 24;

/** The height a crate rides at on the belt, and where it stops at the belt's end to wait its merge. */
const rideHeight = belt.top + crateSize / 2;

const beltEnd = belt.to - crateSize / 2;

/** Where a build in the hopper's stack sits, the given number up: the lowest at the belt's height, on the magazine's floor. */
export const stackAt = (index: number) => rideHeight + index * (crateSize + 0.012);

/**
 * Moves the belt on, at the line's speed. Crates ride toward the bin, stopping behind the one
 * ahead, under the cache press while it stamps one, at the gate until its robot checks them, and
 * behind a failed one until a robot fixes it, unless the kicker works, which pushes a failed build
 * off the line past the gate. Once cache-ci is in, the press looks up each build as it passes and
 * stamps the ones the cache already passed, which ride through the gate unchecked. The rest take
 * the line's check time, and some fail, most as flakes; a flake rides on to the retry arm, which
 * lifts it onto the retry loop, to go round and be checked again. At the end each build waits its
 * turn to merge, then the unloader lifts it into the bin; when the bin is full, the oldest ships.
 * Without anyone at the gate, builds wait there. Then the press, the loop, the arms and the hopper
 * move on.
 */
export const stepBelt = (world: World, seconds: number) => {
  if (!world.lively) return;

  const { line } = world;
  const riding = world.crates
    .filter((crate) => crate.place === 'belt')
    .sort((a, b) => b.body.position.x - a.body.position.x);

  riding.forEach((crate, index) => {
    const ahead = riding[index - 1];
    const { position } = crate.body;
    const step = line.beltSpeed * seconds;
    const reaches = (x: number) =>
      Math.abs(position.x - x) < 0.04 || (position.x < x && position.x + step >= x);
    const stopped = ahead !== undefined && ahead.body.position.x - position.x <= crateGap + 0.001;
    const slams = world.chaos && stopped && crate.body.velocity.x > 0.5;

    if (slams && world.random() < 0.75) {
      throwOff(crate, world, {
        x: line.beltSpeed * 0.3,
        y: 2.2 + world.random() * 1.4,
        z: 1.4 + world.random() * 1.8,
      });

      return;
    }

    if (crate.check === 'checking') {
      crate.checking += seconds;

      if (crate.checking >= line.checkSeconds) checked(crate, world.random(), line);

      return;
    }

    if (world.press.crate === crate) {
      crate.body.velocity.x = 0;

      return;
    }

    if (crate.check === 'new' && !crate.looked && line.cacheShare > 0 && reaches(press.x)) {
      crate.looked = true;

      if (world.press.crate === null && world.random() < line.cacheShare) {
        world.press.crate = crate;
        world.press.for = 0;
        crate.body.velocity.x = 0;

        return;
      }
    }

    if (reaches(belt.gate) && crate.check === 'new') {
      position.x = belt.gate;

      if (world.gateBy === null) return;

      crate.check = 'checking';
      crate.checking = 0;

      return;
    }

    const failed = crate.check === 'failed' && !crate.flaky;

    if (crate.check === 'failed' && crate.flaky && position.x >= loop.pick - 0.001) {
      crate.body.velocity.x = 0;
      const clear = world.crates.every(
        (each) => each.place !== 'looped' || each.body.position.x < loopStart.x - crateGap,
      );
      if (ready(world.arms.retry) && clear) lift(world.arms.retry, crate, loopStart);

      return;
    }

    if (failed && !line.ejects && world.gateBy !== null && crate.claimedBy === null) {
      crate.checking += seconds;

      if (crate.checking >= line.checkSeconds + gateFixAfter) {
        crate.check = 'passed';
        crate.fixed = true;
      }

      return;
    }

    if (failed && line.ejects && position.x >= kicker.x - 0.001) {
      crate.body.velocity.x = 0;
      crate.checking += seconds;

      if (crate.checking >= kickAfter) kick(crate, world);

      return;
    }

    if ((failed && !line.ejects) || stopped) {
      crate.body.velocity.x = 0;

      return;
    }

    if (position.x >= beltEnd - 0.001) {
      const taking = ready(world.arms.unloader) && world.elevator.phase === 'filling';

      if (world.chaos && crate.body.velocity.x > 0.5 && !taking) {
        throwOff(crate, world, { x: 0.8, y: 2.4 + world.random(), z: 2.2 + world.random() * 1.2 });

        return;
      }

      crate.body.velocity.x = 0;
      crate.merging += seconds;

      if (crate.merging >= line.mergeSeconds && taking && binned(world).length < binHolds)
        lift(world.arms.unloader, crate, binSpot(world));

      return;
    }

    const stopAt = stopOf(crate);
    position.x = Math.min(
      position.x + step,
      ahead === undefined ? stopAt : Math.min(stopAt, ahead.body.position.x - crateGap),
    );
    position.y = rideHeight;
    position.z = belt.z;
    crate.body.velocity.x = line.beltSpeed;
  });

  stepPress(world, seconds);
  stepLoop(world, seconds);
  stepArm(world.arms.loader, seconds, (crate) => ride(crate, crate.body.position.x));
  stepArm(world.arms.retry, seconds, onLoop);
  stepArm(world.arms.unloader, seconds, (crate) => merge(crate, world));
  stepBin(world, seconds);
  stepElevator(world, seconds);
  sinkTools(world, seconds);
  keepStowed(world);
  stepHopper(world, seconds, riding);
};

/** Where a crate riding the belt stops: a flake at the retry arm, a real failure at the kicker, the rest at the belt's end. */
const stopOf = (crate: Crate) => {
  if (crate.check !== 'failed') return beltEnd;

  return crate.flaky ? loop.pick : kicker.x;
};

/**
 * The cache press's stroke, in seconds: its head coming down on a build, resting on it as it
 * stamps, and rising again, after which the build rides on.
 */
export const stamp = { down: 0.16, hold: 0.12, up: 0.26 } as const;

/**
 * Moves the cache press on: its head comes down on the build under it and stamps it passed from
 * the cache, then rises and lets it go. A build the visitor snatches from under it, it lets go.
 */
const stepPress = (world: World, seconds: number) => {
  const { press: pressing } = world;
  const { crate } = pressing;
  if (crate === null) return;

  if (crate.place !== 'belt') {
    pressing.crate = null;

    return;
  }

  pressing.for += seconds;

  if (!crate.cached && pressing.for >= stamp.down) {
    crate.cached = true;
    crate.check = 'passed';
    pressing.stampedAt = world.time;
  }

  if (pressing.for >= stamp.down + stamp.hold + stamp.up) pressing.crate = null;
};

/** How fast the retry loop runs, and the height a crate rides at on it. */
const loopSpeed = 0.75;

const loopRide = loop.top + crateSize / 2;

/** Where the retry arm sets a flaky build on the loop, and where the loop stops it for the loader. */
const loopStart: Vec = { x: loop.to - crateSize / 2 - 0.04, y: loopRide, z: loop.z };

const loopEnd = loop.from + crateSize / 2 + 0.08;

/** Moves the retry loop on: its builds ride back toward the loader, each stopping behind the one ahead, and the first at the loop's end. */
const stepLoop = (world: World, seconds: number) => {
  const looped = world.crates
    .filter((crate) => crate.place === 'looped')
    .sort((a, b) => a.body.position.x - b.body.position.x);

  looped.forEach((crate, index) => {
    const ahead = looped[index - 1];
    const { position } = crate.body;
    const stopAt = ahead === undefined ? loopEnd : ahead.body.position.x + crateGap;
    const next = Math.max(stopAt, position.x - loopSpeed * seconds);
    crate.body.velocity.x = next < position.x ? -loopSpeed : 0;
    Object.assign(position, { x: next, y: loopRide, z: loop.z });
  });
};

/** A flaky build the retry arm set on the loop: it goes round to be checked again, and won't flake twice. */
const onLoop = (crate: Crate) => {
  crate.place = 'looped';
  crate.check = 'new';
  crate.flaky = false;
  crate.retried = true;
  crate.checking = 0;
  crate.body.free = false;
  Object.assign(crate.body.position, { y: loopRide, z: loop.z });
  Object.assign(crate.body.velocity, { x: 0, y: 0, z: 0 });
};

/** Whether an arm is free and back over its pick, to take a build. */
const ready = (arm: Arm) => arm.crate === null && arm.back === 0;

/** An arm grips a build where it stands, to carry it to a point. */
const lift = (arm: Arm, crate: Crate, to: Vec) => {
  crate.place = 'lifted';
  crate.body.free = false;
  Object.assign(crate.body.velocity, { x: 0, y: 0, z: 0 });
  arm.crate = crate;
  arm.from = { ...crate.body.position };
  arm.to = to;
  arm.swung = 0;
};

/** A point's turn and distance round an arm's base, the turn from straight forward, toward the viewer. */
const polarOf = (base: Spot, point: Vec) =>
  [
    Math.atan2(point.x - base.x, point.z - base.z),
    Math.hypot(point.x - base.x, point.z - base.z),
  ] as const;

/**
 * Moves an arm on: it grips its build, swings it round its base, lifting it over whatever's between,
 * and sets it down where it goes, which `land` then takes; then it swings back. A build the visitor
 * snatches from it, it lets go.
 */
const stepArm = (arm: Arm, seconds: number, land: (crate: Crate) => void) => {
  const { crate } = arm;

  if (crate === null) {
    arm.back = Math.max(0, arm.back - seconds);

    return;
  }

  if (crate.place !== 'lifted') {
    arm.crate = null;
    arm.back = swing.back;

    return;
  }

  arm.swung += seconds;
  const share = Math.min(1, Math.max(0, (arm.swung - swing.grip) / swing.carry));
  const eased = share * share * (3 - 2 * share);
  const [fromTurn, fromReach] = polarOf(arm.base, arm.from);
  const [toTurn, toReach] = polarOf(arm.base, arm.to);
  const turn =
    fromTurn + Math.atan2(Math.sin(toTurn - fromTurn), Math.cos(toTurn - fromTurn)) * eased;
  const reach = fromReach + (toReach - fromReach) * eased;
  Object.assign(crate.body.position, {
    x: arm.base.x + Math.sin(turn) * reach,
    y: arm.from.y + (arm.to.y - arm.from.y) * eased + Math.sin(eased * Math.PI) * swing.lift,
    z: arm.base.z + Math.cos(turn) * reach,
  });

  if (arm.swung < swing.grip + swing.carry) return;

  arm.crate = null;
  arm.back = swing.back;
  land(crate);
};

/** How long a build that failed for real sits at the gate, with no robot coming to fix it, before the gate's own robot fixes it, in seconds. */
const gateFixAfter = 4;

/** How long a failed build waits at the kicker before it's pushed off the line, in seconds. */
const kickAfter = 0.35;

/** The kicker pushes a failed build off the belt, out onto the walkway in front, for a worker to fix. */
const kick = (crate: Crate, world: World) => {
  throwOff(crate, world, { x: 0.4, y: 3.2, z: 3.9 });
  world.kickedAt = world.time;
};

/** A build leaves the belt flying, at the given speed, to lie loose where it lands until a robot puts it back. */
const throwOff = (crate: Crate, world: World, velocity: Vec) => {
  crate.place = 'loose';
  crate.looseSince = world.time;
  crate.checking = 0;
  crate.body.free = true;
  crate.body.grounded = false;
  crate.body.position.y += 0.14;
  Object.assign(crate.body.velocity, velocity);
};

/** A build's check ends: it fails, as a flake (once; a rerun doesn't flake again) or for real, or passes. */
const checked = (crate: Crate, roll: number, line: Line) => {
  const flaky = !crate.retried && roll < line.flakyShare;
  crate.check = flaky || roll > 1 - line.failShare ? 'failed' : 'passed';
  crate.flaky = flaky;
  crate.checking = 0;
};

/**
 * Checks a build on the spot, wherever it is, when it hasn't been checked or its check is still
 * running: it passes or fails as it would at the gate. Says whether it checked one.
 */
export const checkNow = (world: World, crate: Crate) => {
  if (crate.check !== 'new' && crate.check !== 'checking') return false;

  checked(crate, world.random(), world.line);

  return true;
};

/** A build the unloader set in the bin merges, and counts. */
const merge = (crate: Crate, world: World) => {
  crate.place = 'bin';
  crate.binnedAt = world.time;
  crate.body.free = false;
  world.merged++;
};

/** The builds in the bin, oldest first. */
const binned = (world: World) =>
  world.crates.filter((crate) => crate.place === 'bin').sort((a, b) => a.binnedAt - b.binnedAt);

/** How high the bin's elevator floor stands now, where its builds' bottoms rest. */
const binFloor = (world: World) => bin.top - world.elevator.depth;

/** Where the unloader sets the next build in the bin: the next free place, or on top when it's full. */
const binSpot = (world: World): Vec => {
  const count = binned(world).length;
  const [x, up, z] = binSpots[Math.min(count, binSpots.length - 1)] ?? [0, 1, 0];

  return { x: bin.x + x, y: binFloor(world) + crateSize / 2 + up * crateSize, z: bin.z + z };
};

/** Where each build in the bin rests, oldest first: three layers of four, side by side. */
const binSpots: ReadonlyArray<readonly [number, number, number]> = [0, 1, 2].flatMap((up) => [
  [-0.21, up, -0.2] as const,
  [0.21, up, -0.2] as const,
  [-0.21, up, 0.21] as const,
  [0.21, up, 0.21] as const,
]);

/**
 * Settles the builds in the bin: each slides to its place on the elevator's floor, oldest first.
 * One thrown in rests where it lands until it's still, then takes its place; one thrown out lies
 * loose. Past what the elevator holds, the oldest ship at once.
 */
const stepBin = (world: World, seconds: number) => {
  const all = binned(world);
  const kept = all.slice(Math.max(0, all.length - binHolds));
  all.slice(0, all.length - kept.length).forEach((crate) => park(crate, world));

  kept.forEach((crate, index) => {
    const { body } = crate;

    if (body.free) {
      if (body.grounded && inBin(crate)) body.free = false;
      else if (body.grounded) {
        crate.place = 'loose';
        crate.looseSince = world.time;
      }

      return;
    }

    const [x, up, z] = binSpots[index] ?? [0, 1, 0];
    const follow = 1 - Math.exp(-14 * seconds);
    const floor = binFloor(world) + crateSize / 2 + up * crateSize;
    body.position.x += (bin.x + x - body.position.x) * follow;
    body.position.y =
      world.elevator.phase === 'lowering'
        ? floor
        : body.position.y + (floor - body.position.y) * follow;
    body.position.z += (bin.z + z - body.position.z) * follow;
    Object.assign(body.velocity, { x: 0, y: 0, z: 0 });
  });
};

/**
 * The elevator's timing: how long the alarm turns before it lowers, how far down it goes, how fast
 * it lowers and rises, in units a second, and how long it stays open at the bottom after the
 * visitor presses the merge button, in seconds.
 */
export const hoist = { alarm: 1.6, depth: 1.25, down: 1.1, up: 1.3, open: 6 } as const;

/** Ships the builds in the bin to main: each is noted for the stop below, red if its check failed, and put out of sight. */
const ship = (world: World) => {
  binned(world).forEach((crate) => {
    note(world.limbo, 'build', crate.hash, crate.check === 'failed');
    park(crate, world);
  });
};

/**
 * Runs the bin's elevator: once the unloader has stacked a full load and the arm is back, or the
 * visitor pressed the merge button, the beacon turns a while, the floor lowers the stack out of
 * sight and the builds ship; after a press it stays open a while, and builds dropped down the
 * shaft ship too; then the floor rises empty for the next load. Tools dropped down the shaft come
 * back on their hooks.
 */
const stepElevator = (world: World, seconds: number) => {
  const { elevator } = world;
  elevator.for += seconds;

  switch (elevator.phase) {
    case 'filling': {
      const settled = binned(world).filter((crate) => !crate.body.free);

      if (settled.length >= binHolds && world.arms.unloader.crate === null) {
        elevator.phase = 'alarm';
        elevator.for = 0;
      }

      return;
    }

    case 'alarm':
      if (elevator.for < hoist.alarm) return;

      elevator.phase = 'lowering';
      elevator.for = 0;

      return;
    case 'lowering':
      elevator.depth = Math.min(hoist.depth, elevator.depth + hoist.down * seconds);

      if (elevator.depth < hoist.depth) return;

      world.limbo.batch += 1;
      ship(world);
      elevator.phase = elevator.holds > 0 ? 'open' : 'rising';
      elevator.for = 0;

      return;
    case 'open':
      if (elevator.for < elevator.holds) return;

      ship(world);
      elevator.phase = 'rising';
      elevator.for = 0;
      elevator.holds = 0;

      return;
    case 'rising':
      elevator.depth = Math.max(0, elevator.depth - hoist.up * seconds);

      if (elevator.depth > 0) return;

      elevator.phase = 'filling';
      elevator.for = 0;
  }
};

/** Whether the elevator's shaft stands open for something to drop down it: its floor lowering, or open at the bottom, far enough down. */
export const shaftOpen = (world: World) =>
  (world.elevator.phase === 'lowering' || world.elevator.phase === 'open') &&
  world.elevator.depth > 0.3;

/** Whether a point lies over the bin, inside its walls, where something falls down the open shaft. */
export const overShaft = (at: Vec) =>
  Math.abs(at.x - bin.x) < bin.halfWidth && Math.abs(at.z - bin.z) < bin.halfDepth;

/**
 * How high something riding the elevator down rests: on its floor, or on the builds stacked there,
 * while the floor lowers; once the floor is down, it sinks on out of sight, to `sunk`.
 */
export const shaftFloor = (world: World) => {
  if (world.elevator.phase !== 'lowering') return sunk;

  const layers = Math.ceil(binned(world).filter((crate) => !crate.body.free).length / 4);

  return binFloor(world) + layers * crateSize;
};

/** How far down the shaft something sinks before it's gone to main, well under the bench's top. */
export const sunk = -1.4;

/** How fast something dropped down the open shaft falls, in units a second squared, as the world's pull. */
export const shaftFall = 22;

/**
 * Drops tools down the open shaft: one resting over it falls, rides the floor down and sinks out
 * of sight, then comes back where it rests, as if main sent it back up.
 */
const sinkTools = (world: World, seconds: number) => {
  const open = shaftOpen(world);

  for (const tool of world.tools) {
    const { body } = tool;
    const loose = !tool.stowed && tool.holder === null && !tool.grabbed;
    if (!loose || !overShaft(body.position)) continue;

    if (body.free) {
      if (!open || body.position.y > bin.top + body.radius + 0.2) continue;

      body.free = false;
      body.velocity.y = Math.min(0, body.velocity.y);
    }

    const floor = shaftFloor(world) + body.radius;
    const follow = 1 - Math.exp(-6 * seconds);
    body.velocity.y -= shaftFall * seconds;
    body.position.x += (bin.x - body.position.x) * follow;
    body.position.z += (bin.z - body.position.z) * follow;
    body.position.y = Math.max(floor, body.position.y + body.velocity.y * seconds);

    if (body.position.y <= floor) body.velocity.y = 0;

    if (body.position.y > sunk + body.radius) continue;

    tool.stowed = true;
    Object.assign(body.position, homeOf(world, tool).at);
    Object.assign(body.velocity, { x: 0, y: 0, z: 0 });
  }
};

/** Keeps each tool put away where it rests, riding along on its bench as the bench slides. */
const keepStowed = (world: World) => {
  for (const tool of world.tools)
    if (tool.stowed && tool.holder === null && !tool.grabbed)
      Object.assign(tool.body.position, homeOf(world, tool).at);
};

/**
 * A bow to the overlord in ci-doctor's hologram, in seconds: how long a robot bows while the
 * overlord speaks and raises its hand, and how long the overlord's bolt then zaps it.
 */
export const homage = { bow: 2.4, zap: 0.6 } as const;

/**
 * How a robot back from the stop below takes the overlord over, in seconds: how long it squares
 * up to it, its leap into its chest, how long the overlord struggles, how long its light takes to
 * turn to code, how long that code is rewritten, and how long it takes to blow apart; then how
 * long the robot hangs in the air where the overlord was, its drop onto the hub, how long it
 * stands there while the others cheer and bow, and its hop back down. After those, how high its
 * leap rises, how far over the hub's top the overlord's chest is when the scene hasn't said, how
 * far over that top a robot stands on it, how far from the hub's middle the others run round it,
 * how many points that ring has, how long after the overlord blows apart the others bow, how
 * long they bow for, and how long before they bow they stop running.
 */
export const possessing = {
  squares: 1.9,
  leaps: 0.6,
  struggles: 2.8,
  codes: 1.4,
  changes: 1.5,
  bursts: 0.45,
  hangs: 1,
  drops: 0.45,
  stands: 9.5,
  hops: 0.6,
  rise: 0.5,
  chest: 1.1,
  deck: 0.07,
  ring: 1.75,
  points: 10,
  cheers: 5.5,
  bows: 4.5,
  settles: 1.3,
} as const;

/**
 * Where a robot taking the overlord over is: squaring up to it, leaping into it, or inside it;
 * how far through that it is, 0 to 1; and what it does to the overlord, each 0 to 1: how hard the
 * overlord struggles, how far its light has turned to code, how fast that code is rewritten, and
 * how far it has blown apart.
 */
export interface Taking {
  readonly leg: 'squaring' | 'leaping' | 'inside';
  readonly share: number;
  readonly struggle: number;
  readonly code: number;
  readonly change: number;
  readonly burst: number;
}

/** A share of a span of seconds, from 0 before it to 1 after it. */
const shareOf = (into: number, lasts: number) => Math.min(1, Math.max(0, into / lasts));

/** How long a robot is inside the overlord, from its leap's end until the overlord has blown apart. */
export const possessedFor =
  possessing.struggles + possessing.codes + possessing.changes + possessing.bursts;

/** Where a robot `into` its taking of the overlord, in seconds, is. */
export const takingAt = (into: number): Taking => {
  const { squares, leaps, struggles, codes, changes, bursts } = possessing;
  const inside = into - squares - leaps;
  const held = {
    struggle: shareOf(inside, 0.4),
    code: shareOf(inside - struggles, codes),
    change: shareOf(inside - struggles - codes, changes),
    burst: shareOf(inside - struggles - codes - changes, bursts),
  };
  if (into < squares) return { leg: 'squaring', share: into / squares, ...held };

  if (inside < 0) return { leg: 'leaping', share: 1 + inside / leaps, ...held };

  return { leg: 'inside', share: shareOf(inside, possessedFor), ...held };
};

/**
 * Where a robot that came out of the overlord is, and how far through that, 0 to 1: hanging in
 * the air where it was, dropping onto the hub, standing on it, hopping back down, or done.
 */
export interface Emerging {
  readonly leg: 'hanging' | 'dropping' | 'standing' | 'hopping' | 'done';
  readonly share: number;
}

/** Where a robot `into` its coming out of the overlord, in seconds, is. */
export const emergingAt = (into: number): Emerging => {
  const { hangs, drops, stands, hops } = possessing;
  if (into < hangs) return { leg: 'hanging', share: into / hangs };

  if (into < hangs + drops) return { leg: 'dropping', share: (into - hangs) / drops };

  if (into < hangs + drops + stands)
    return { leg: 'standing', share: (into - hangs - drops) / stands };

  const hopping = into - hangs - drops - stands;

  return hopping < hops ? { leg: 'hopping', share: hopping / hops } : { leg: 'done', share: 1 };
};

/** How long, in seconds, until the first worker bows to the overlord once the line opens, and between one bow and the next, at least and at most. */
export const bowing = { first: 12, least: 25, most: 45 } as const;

/** How long, in seconds, until the first worker strolls off the screen once the line opens, and between one stroll and the next, at least and at most. */
export const strolling = { first: 7, least: 14, most: 26 } as const;

/** How long, in seconds, until the first worker goes to rest on the charging pad once the line opens, and between one worker's charge and the next's, at least and at most. */
export const recharging = { first: 16, least: 24, most: 40 } as const;

/**
 * A worker's visits to ci-doctor's rubber duck: how long, in seconds, until the first once the
 * line opens, and between one and the next, at least and at most; how long the worker explains
 * its bug to the duck, and how long it hops after, the answer found.
 */
export const confiding = { first: 28, least: 45, most: 85, tells: 2.6, sees: 1 } as const;

/**
 * How a robot slips on spilled oil: how strong a slick must still be, and how far past its edge
 * the robot's middle can be, its feet still on it; how fast the robot slides on, the way it was
 * going, and how high it's thrown, in units a second; and how long before it can slip again, in
 * seconds.
 */
export const slick = { strength: 0.2, reach: 0.2, slides: 3.2, tosses: 2.8, grace: 6 } as const;

/**
 * ci-doctor's dips in the paddling pool: how long, in seconds, until the first once the line
 * opens, and between one and the next, at least and at most; how long its hop in or out takes and
 * how high it arches; how long it floats; how far from the pool's middle it drifts round, and how
 * fast, in radians a second; how high over the water its middle rides, its floaty on the
 * surface; and how long a worker thrown in splutters before it scrambles out.
 */
export const swimming = {
  first: 20,
  least: 40,
  most: 70,
  hop: 0.6,
  rise: 0.42,
  floats: 9,
  out: 0.22,
  drift: 0.6,
  rides: 0.2,
  splutters: 1.7,
} as const;

/** The builds stacked on the hopper, lowest first. */
export const stackOf = (world: World) =>
  world.crates.filter((crate) => crate.place === 'queued').sort((a, b) => a.queuedAt - b.queuedAt);

/**
 * Moves the hopper on. It's a lift: a new build arrives every few seconds, rolling in through the
 * hatch under its stack while there's room, else waiting unseen behind the wall, and the stack
 * rises to take it, so the oldest is always on top. When the belt's start is clear, the loader
 * lifts a build back from the retry loop onto it first, else the top build, and the next waiting
 * build rolls in under the rest.
 */
const stepHopper = (world: World, seconds: number, riding: ReadonlyArray<Crate>) => {
  const stack = stackOf(world);
  world.nextArrival -= seconds;

  if (world.nextArrival <= 0) {
    world.nextArrival = world.chaos ? pourEvery : arriveEvery;
    const parked = world.crates.find((crate) => crate.place === 'waiting');
    if (stack.length < stackMost && parked !== undefined && world.overflow === 0)
      queue(parked, world, stack.length);
    else world.overflow = Math.min(overflowMost, world.overflow + 1);
  }

  const { loader } = world.arms;
  stack.forEach((crate, index) => {
    const { position } = crate.body;
    const across = Math.min(1, seconds * 4);
    position.x += (hopper.x - position.x) * across;
    position.z += (hopper.z - position.z) * across;
    position.y += (stackAt(stack.length - 1 - index) - position.y) * Math.min(1, seconds * 7);
  });

  const startClear = riding.every((crate) => crate.body.position.x > belt.from + crateGap + 0.3);
  const flying = world.crates.some(
    (crate) =>
      crate.place === 'loose' && !crate.body.grounded && crate.body.position.x < belt.from + 1,
  );
  const oldest = stack[0];
  const back = world.crates.find(
    (crate) => crate.place === 'looped' && crate.body.position.x <= loopEnd + 0.01,
  );
  const onto: Vec = { x: belt.from + crateSize / 2 + 0.1, y: rideHeight, z: belt.z };
  if (!ready(loader) || !startClear || flying) return;

  if (back !== undefined) {
    lift(loader, back, onto);

    return;
  }

  if (oldest === undefined) return;

  lift(loader, oldest, onto);
  const parked = world.crates.find((crate) => crate.place === 'waiting');

  if (world.overflow > 0 && parked !== undefined) {
    world.overflow--;
    queue(parked, world, stack.length);
  }
};

/** Puts a build at the bottom of the hopper's stack, rolling in through the hatch in the back wall; `order` keeps builds queued at once in turn. */
const queue = (crate: Crate, world: World, order: number) => {
  crate.place = 'queued';
  crate.check = 'new';
  crate.queuedAt = world.time + order * 1e-3;
  crate.body.free = false;
  Object.assign(crate.body.position, { x: hatch.x, y: hatch.y, z: hatch.z });
  Object.assign(crate.body.velocity, { x: 0, y: 0, z: 0 });
};

/**
 * Puts a build a robot tidied back on top of the hopper's stack, to go onto the belt next. The
 * stack takes one more than it fills to on its own; past that, the build drops behind the wall,
 * to wait its turn with the rest.
 */
export const restack = (world: World, crate: Crate) => {
  const stack = stackOf(world);
  crate.holder = null;
  crate.claimedBy = null;

  if (stack.length > stackMost) {
    park(crate, world);
    world.overflow = Math.min(overflowMost, world.overflow + 1);

    return;
  }

  crate.place = 'queued';
  crate.check = 'new';
  crate.queuedAt = (stack[0]?.queuedAt ?? world.time) - 1e-3;
  crate.body.free = false;
  Object.assign(crate.body.velocity, { x: 0, y: 0, z: 0 });
};

/** Puts a crate out of sight, waiting to drop again as a new build. */
const park = (crate: Crate, world: World) => {
  crate.place = 'waiting';
  crate.check = 'new';
  crate.fixed = false;
  crate.flaky = false;
  crate.retried = false;
  crate.looked = false;
  crate.cached = false;
  crate.checking = 0;
  crate.merging = 0;
  crate.hash = hashOf(world.random);
  crate.body.free = false;
  Object.assign(crate.body.position, { x: bin.x, y: -4, z: bin.z });
  Object.assign(crate.body.velocity, { x: 0, y: 0, z: 0 });
};

/** Puts a crate on the belt's start, as a robot feeding it does, or as one lands there. */
export const ride = (crate: Crate, x: number) => {
  crate.place = 'belt';
  crate.body.free = false;
  Object.assign(crate.body.position, { x, y: rideHeight, z: belt.z });
  Object.assign(crate.body.velocity, { x: 0, y: 0, z: 0 });
};

/** Whether a loose crate has come to rest on the belt, to ride it from where it lies. */
export const onBelt = (crate: Crate) => {
  const { position } = crate.body;

  return (
    crate.place === 'loose' &&
    crate.body.grounded &&
    position.x > belt.from &&
    position.x < belt.to - crateSize &&
    Math.abs(position.z - belt.z) < belt.halfDepth &&
    position.y > belt.top
  );
};

/** Seats an upgrade in its socket on the belt's front, working. */
export const seat = (upgrade: Upgrade) => {
  upgrade.state = 'fitted';
  upgrade.broken = false;
  upgrade.holder = null;
  upgrade.body.free = false;
  Object.assign(upgrade.body.position, {
    x: slotAt(upgrade.slot),
    y: socket.y,
    z: socket.z + 0.06,
  });
  Object.assign(upgrade.body.velocity, { x: 0, y: 0, z: 0 });
};

/** Whether a crate has landed in the bin, from a throw or off the belt. */
export const inBin = (crate: Crate) => {
  const { position } = crate.body;

  return (
    Math.abs(position.x - bin.x) < bin.halfWidth &&
    Math.abs(position.z - bin.z) < bin.halfDepth &&
    position.y > bin.top - 0.1
  );
};

/** What a stain on the floor is: soot where something burned or blew up, oil the oil can dripped, or a scuff where something landed hard. */
export type StainKind = 'scorch' | 'oil' | 'scuff';

/**
 * A stain left on the floor: what it is, where its middle lies, how far across it spreads, which
 * way it lies, the seed its shape is drawn from, how strong it shows, from 0 gone to 1, when it was
 * left, and the robot that has gone to sweep it up, if one has.
 */
export interface Stain {
  readonly kind: StainKind;
  readonly x: number;
  readonly z: number;
  size: number;
  readonly turn: number;
  readonly seed: number;
  strength: number;
  at: number;
  claimedBy: Robot | null;
}

/**
 * How stains lie: how near a new one joins one of its kind already there, the most the floor
 * keeps, the widest one grows, how long, in seconds, one lies before a robot may sweep it up, and
 * how long a robot takes to sweep a full one away.
 */
export const staining = { join: 0.4, most: 24, widest: 3, waits: 25, sweeps: 3.5 } as const;

/**
 * Leaves a stain on the floor: into one of its kind already within a join's reach, which shows
 * stronger and grows a little with it, else a new one, the faintest going when the floor holds the most.
 * Off the bench, where the page is, nothing stains.
 */
export const stain = (
  world: World,
  kind: StainKind,
  at: Spot,
  { size, strength }: { readonly size: number; readonly strength: number },
): void => {
  const off =
    Math.abs(at.x) > bench.halfWidth - bench.rim || Math.abs(at.z) > bench.halfDepth - bench.rim;
  if (off || strength <= 0) return;

  const near = world.stains.find(
    (each) => each.kind === kind && Math.hypot(each.x - at.x, each.z - at.z) < staining.join,
  );

  if (near !== undefined) {
    near.strength = Math.min(1, near.strength + strength);
    near.size = Math.min(staining.widest, Math.max(near.size, size) + size * 0.25 * strength);
    near.at = world.time;

    return;
  }

  if (world.stains.length >= staining.most) {
    const faintest = world.stains.reduce(
      (best, each, index) => (each.strength < (world.stains[best]?.strength ?? 2) ? index : best),
      0,
    );
    world.stains.splice(faintest, 1);
  }

  world.stains.push({
    kind,
    x: at.x,
    z: at.z,
    size: Math.min(staining.widest, size),
    turn: world.random() * Math.PI,
    seed: Math.floor(world.random() * 1e6),
    strength: Math.min(1, strength),
    at: world.time,
    claimedBy: null,
  });
};

/**
 * A patch of foam the visitor's extinguisher left on the floor: where its middle lies, and how
 * deep it is, from 0, gone, to 1, as deep as foam piles.
 */
export interface Foam {
  readonly x: number;
  readonly z: number;
  depth: number;
}

/**
 * How foam lies: how near a spill joins a patch already there, the most patches the floor keeps,
 * the deepest a patch piles, how many seconds a full patch takes to settle away, how deep foam
 * sticks a robot wading in, and how far a patch reaches round its middle.
 */
export const foaming = {
  join: 0.5,
  most: 24,
  deepest: 1,
  settle: 60,
  sticks: 0.6,
  reach: 0.55,
} as const;

/**
 * How the visitor's spray foams a robot up: how many seconds of spray cover it, how covered it
 * must be to stick fast, how many seconds a covering short of that takes to melt off, how many
 * another robot takes to wipe a covered one clean, how many a stuck one waits for help before the
 * foam gives way by itself, and how near the spray must pass a robot to reach it.
 */
export const foamed = {
  fills: 0.9,
  sticks: 0.7,
  melts: 5,
  wipes: 1.3,
  lasts: 30,
  reach: 0.5,
} as const;

/** How far a patch of foam's middle lies from a spot. */
const foamFrom = (patch: Foam, spot: Spot) => Math.hypot(patch.x - spot.x, patch.z - spot.z);

/**
 * Adds foam at a spot: into the nearest patch within a join's reach, piling no deeper than the
 * deepest, else as a new patch. With the floor already holding the most patches it keeps, the
 * shallowest gives way to the new one.
 */
export const spill = (world: World, at: Spot, amount: number): void => {
  if (amount <= 0) return;

  const near = world.foam.reduce<Foam | null>((best, patch) => {
    const from = foamFrom(patch, at);
    if (from > foaming.join) return best;

    return best === null || from < foamFrom(best, at) ? patch : best;
  }, null);

  if (near !== null) {
    near.depth = Math.min(foaming.deepest, near.depth + amount);

    return;
  }

  if (world.foam.length >= foaming.most) {
    const shallowest = world.foam.reduce(
      (best, patch, index) => (patch.depth < (world.foam[best]?.depth ?? 2) ? index : best),
      0,
    );
    world.foam.splice(shallowest, 1);
  }

  world.foam.push({ x: at.x, z: at.z, depth: Math.min(foaming.deepest, amount) });
};

/** How deep the foam is at a spot: the deepest patch reaching it, thinning toward its edge. */
export const foamAt = (world: World, spot: Spot) =>
  world.foam.reduce((deepest, patch) => {
    const share = foamFrom(patch, spot) / foaming.reach;

    return Math.max(deepest, patch.depth * Math.max(0, 1 - share * share));
  }, 0);

/** Settles the foam on the floor a moment: a full patch is gone in a minute, a shallow one sooner. */
export const settleFoam = (world: World, seconds: number) => {
  world.foam.forEach((patch) => {
    patch.depth -= seconds / foaming.settle;
  });

  for (let index = world.foam.length - 1; index >= 0; index--)
    if ((world.foam[index]?.depth ?? 0) <= 0) world.foam.splice(index, 1);
};

/**
 * Merges the builds in the bin now, as the visitor's red button by the elevator does: when the
 * elevator is filling and the unloader has no build in its grip, it starts the alarm, then lowers
 * whatever builds the bin holds to main, even none, and stays open at the bottom a while, for the
 * visitor to drop robots, tools and builds down the shaft, before it rises empty. Returns whether
 * it started.
 */
export const mergeNow = (world: World): boolean => {
  const { elevator } = world;
  const ready = elevator.phase === 'filling' && world.arms.unloader.crate === null;
  if (!ready) return false;

  elevator.phase = 'alarm';
  elevator.for = 0;
  elevator.holds = hoist.open;

  return true;
};

/** The elevator's phases while a merge is under way: the alarm turning, the floor lowering, open at the bottom, then rising empty. */
export const merging: ReadonlyArray<Elevator['phase']> = ['alarm', 'lowering', 'open', 'rising'];

/**
 * Puts a new build a robot brought in from offstage into the hopper, under its stack, to wait its
 * turn behind the builds already there. With the stack full, or builds already waiting past it,
 * it drops behind the wall to wait with them.
 */
export const arrive = (world: World, crate: Crate) => {
  const stack = stackOf(world);
  crate.holder = null;
  crate.claimedBy = null;

  if (stack.length >= stackMost || world.overflow > 0) {
    park(crate, world);
    world.overflow = Math.min(overflowMost, world.overflow + 1);

    return;
  }

  crate.place = 'queued';
  crate.check = 'new';
  crate.queuedAt = world.time;
  crate.body.free = false;
  Object.assign(crate.body.velocity, { x: 0, y: 0, z: 0 });
};
