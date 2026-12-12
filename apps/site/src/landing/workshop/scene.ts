import { harnesses, harnessGlyphs } from '@ref0/ui/icons';
import { type Block, inside } from './kit/physics';
import {
  AdditiveBlending,
  type Blending,
  Box3,
  Color,
  BufferAttribute,
  BufferGeometry,
  CylinderGeometry,
  Euler,
  type Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
  type Object3D,
  PerspectiveCamera,
  Plane,
  Points,
  PointsMaterial,
  Quaternion,
  Raycaster,
  RingGeometry,
  Scene,
  Sprite,
  SpriteMaterial,
  type Texture,
  Vector2,
  Vector3,
} from 'three';

import { soundsOf } from './kit/audio';
import { stagedLayer } from './kit/batches';
import { dealHarnesses, dealRest, nextHarness } from './models/badge-model';
import { aloftAt, type Aloft } from './kit/coat-flight';
import { blowCoat, dress, moveCostume, spreadFingers, wearCoat } from './models/costumes';
import {
  alarmPostModel,
  beaconModel,
  blastModel,
  firePointModel,
  foamModel,
  foamPatchesModel,
  hangAt,
  moneyFireModel,
  nozzleTip,
  sprayModel,
} from './models/hazards-model';
import { droneModel } from './models/drone-model';
import { type DroneKind, liveries } from './models/drone-paint';
import {
  carry,
  type Course,
  droneHull,
  courseOn,
  type Flight,
  flightAt,
  fly,
  type Goings,
  type Outing,
  outingCourse,
  outings,
  type Reach,
  readingOf,
  tributeCourse,
  tumbleIn,
} from './models/drones';
import { earOf } from './hearing';
import { deliveriesOf } from './delivery';
import { coworkersOf } from './coworkers';
import {
  benchFrame,
  cargoFrame,
  consoleFrame,
  chargeFrame,
  elevatorFrame,
  hopperFrame,
  equipmentEye,
  type EquipmentFrame,
  floodFrame,
  haulerFrame,
} from './equipment-view';
import { type LiftLoad, loadAt, liftTest, testLength } from './lift-cycle';
import type { Bay } from './models/lift-bay';
import { pageOf, rush, tiltEye, tilting } from './kit/hero';
import { pointAt } from './kit/ledges';
import { tracks } from './kit/music';
import { plumeModel } from './kit/plume';
import { radioModel } from './models/radio-model';
import { pageShadowsOf } from './kit/page-shadows';
import { type ShaftModel, shaftModel } from './models/shaft-model';
import { shelfModel } from './models/shelf-model';
import { cracksOf } from './kit/cracks';
import {
  boardOf,
  catchUp,
  darkAt,
  giveUp,
  type Heard,
  type Limbo,
  rail,
  shove,
  speech as keeperSpeech,
  stop,
} from './limbo';
import type { LimboModel } from './models/limbo-model';
import type { LimboView } from './kit/limbo-view';
import { mergeButtonModel } from './models/merge-button-model';
import { composerOf, disposeModels, lightsOf, nextFrame, rendererOf } from './kit/render';
import { codeBurstOf } from './kit/code-burst';
import {
  canvasOf,
  codeSheet,
  drawCacheStamp,
  drawCounter,
  drawQueue,
  drawSay,
  drawStar,
  markOf,
  textureOf,
} from './kit/drawings';
import { chevronsEach, type Fixtures, fixturesModel } from './models/fixtures-model';
import { chargerModel } from './models/charger-model';
import { type Inks, inksOf, nightOf } from './kit/inks';
import {
  floodBay,
  floodShut,
  type Lamps,
  lampsModel,
  lightLamps,
  overhead,
  throwOf,
  type Circuit,
} from './models/lamps-model';
import {
  arms,
  bench,
  alarm,
  belt,
  bin,
  charger,
  extinguisher,
  fixtures as fixedBlocks,
  floodlights,
  groundAt,
  hopper,
  kicker,
  loop,
  mergeButton,
  pile,
  platform,
  pool,
  press as cachePress,
  roam,
  robotRadius,
  shelf,
  shelfFacing,
  slotAt,
  socket,
  type StationKind,
  steamVent,
  switchSpot,
  workSpot,
  radio,
  switchBox,
  pad,
  wall,
  hatch as intake,
  hauler as haulerLayout,
  heavy as heavyLayout,
} from './layout';
import { slotOrder } from './upgrades';
import { type ArmModel, armModel, kickerModel, poseArm, pressModel } from './models/machines-model';
import {
  beatOf,
  blinkOf,
  cradle,
  type Halt,
  holdBook,
  steer,
  type Poise,
  poiseOf,
  poseRobot,
  tipOf,
} from './models/motion';
import { groupOf, type Materials, materialsOf, light, pickable, shine } from './kit/parts';
import { loadGrain, surfacesOf } from './kit/surfaces';
import {
  headlampLightOf,
  type RobotModel,
  robotModel,
  showFace,
  showFoam,
} from './models/robot-model';
import { poolModel } from './models/pool-model';
import { lightRoom, roomModel } from './models/room-model';
import {
  begin,
  bringDown,
  checkByHand,
  chargeLevel,
  chargerUser,
  requestCharge,
  douse,
  fling,
  foamUp,
  glanceAt,
  grab,
  greet,
  handTool,
  honk,
  inSpray,
  letGoOf,
  lift,
  loosen,
  bookHeldOf,
  mendByHand,
  nightfall,
  nudge,
  passByHand,
  plugOf,
  poke,
  serial,
  snatch,
  stepWorkshop,
  switchLights,
  takingOver,
  thingsOf,
  tickle,
  type Treat,
  treat,
} from './robots';
import {
  approach,
  between,
  type Hatch,
  hatchOf,
  hatchRaised,
  pistonOf,
} from './models/hatch-model';
import { haulerModelOf } from './models/hauler-model';
import { papersOf, reading as noteHeld } from './models/papers-model';
import { stainsModel } from './models/stains-model';
import { type StationModel, stationModel } from './models/stations-model';
import { backlogOf, captionOf, minutesOf, scoreOf, working } from './story';
import { wallLifeOf } from './models/wall-life-model';
import {
  type CrateModel,
  crateYardOf,
  toolModel,
  type UpgradeModel,
  upgradeModel,
  crateSize,
  type ToolKind,
} from './models/things-model';
import { armAt, rateAt, slowOn, slowsTime } from './slow-time';
import { plays, poseOf, toolUses, type Use } from './uses';
import {
  type Arm,
  atGate,
  startCheck,
  binHolds,
  hoist,
  blocksOf,
  byShelf,
  circuits,
  type Crate,
  foaming,
  homage,
  emergingAt,
  homeOf,
  merging,
  mergeNow,
  replan,
  spill,
  stain,
  type Robot,
  stackAt,
  stackOf,
  stamp,
  swing,
  swimming,
  takingAt,
  type Thing,
  type Tool,
  type Upgrade,
  upFront,
  worldOf,
  type World,
} from './world';
import type { Overlord, OverlordAct, Possession } from './models/overlord-model';

/** Where each drone means to be, over the belt and the money pile. */
const courseOf = courseOn({ belt, pile });

/** Moves a loose drone a frame, in the room the robots roam. */
const tumble = tumbleIn({ groundAt, roam, wall, bench });

/** A skill as the workshop shows it: its name, its line, and its mark as drawn on the page. */
export interface WorkshopSkill {
  readonly name: string;
  readonly words: string;
  readonly icon: SVGSVGElement | null;
}

/** The radio as the page shows its controls while the camera is close on it: its tracks, which plays, and whether it plays. */
export interface RadioState {
  readonly tracks: ReadonlyArray<string>;
  readonly track: number;
  readonly playing: boolean;
}

/**
 * The workshop on the page: open a skill's book to read, or none, which also takes the camera back
 * from anything it's close on; take the camera to the shelf, square on, to browse the skills;
 * come in from the prelude, which opens the line and takes the camera back to the whole floor;
 * point at a book; turn its sound on or off; play or pause the radio, step through its tracks or
 * choose one; rest, which stops it drawing and silences it while something is open over it, or
 * wake; and take it all down.
 */
export interface Workshop {
  readonly focus: (index: number | null) => void;
  readonly browse: () => void;
  readonly enter: () => void;
  readonly point: (index: number | null) => void;
  readonly sound: (on: boolean) => void;
  readonly rest: (on: boolean) => void;
  readonly radio: {
    readonly play: (on: boolean) => void;
    readonly step: (by: number) => void;
    readonly choose: (index: number) => void;
  };
  readonly dispose: () => void;
}

/** What the visitor's pointer is on: a robot, a drone, a tool or crate, a station, a skill's book, a note on the floor, a lever on the switch box, the radio, or a fixed part with something to say. */
type Pick =
  | { readonly kind: 'robot'; readonly robot: Robot }
  | { readonly kind: 'note'; readonly index: number }
  | { readonly kind: 'drone'; readonly index: number }
  | { readonly kind: 'thing'; readonly thing: Thing }
  | { readonly kind: 'station'; readonly index: number }
  | { readonly kind: 'book'; readonly index: number }
  | { readonly kind: 'switch'; readonly circuit: Circuit }
  | { readonly kind: 'radio' }
  | {
      readonly kind: 'fixture';
      readonly words: () => string;
      readonly poke?: (point: Vector3 | null) => void;
      readonly frame?: () => EquipmentFrame;
    };

/** What's straight under a point: what a pointer could pick there, or null for the floor, and where its top is. */
interface Under {
  readonly pick: Pick | null;
  readonly point: Vector3;
}

/**
 * The playful drone's prank on a robot by the shelf while the workshop waits: waiting for the next
 * one, taking aim with its laser, firing, or twirling, pleased with itself; how long it has been
 * at it and how long until it tries the next, in seconds; and on which robot.
 */
interface Prank {
  phase: 'waiting' | 'aiming' | 'firing' | 'twirling';
  for: number;
  next: number;
  robot: Robot | null;
}

/** How long each step of the playful drone's prank takes, and how long it waits between pranks, at least and at most more, in seconds. */
const pranking = { aiming: 1.1, firing: 0.35, twirling: 1.3, wait: 6, more: 7 } as const;

/**
 * Where the playful drone means to be while the workshop waits, at `clock`: hovering beside one end
 * of the skills' sign or the other, at its height and a little in front of it, facing the visitor,
 * crossing in front of the sign to the other end now and then, and every twenty seconds or so
 * dashing out past an end and back, each time the other way.
 */
const preludeCourse = (clock: number): Course => {
  const sway = Math.tanh(4.2 * Math.cos(clock * 0.415 - 0.7));
  const dash = Math.sin(clock * 0.083) ** 15 * 3.4;

  return {
    at: new Vector3(
      shelf.x - 0.17 - 0.74 * (1 - sway ** 2),
      1.67 + 0.075 * Math.sin(clock * 1.3),
      shelf.z + 1.48 * sway + dash,
    ),
    face: shelf.turn - 0.28 * sway + 0.12 * Math.sin(clock * 0.6),
  };
};

/**
 * What a robot at the shelf says to the visitor while the workshop waits: who is saying it, how
 * many lines it has said, how long it has been at this one and how many of its letters are out,
 * the bubble's width for this line, in pixels, how long until it speaks again, in seconds, and whether it is done for good, once the visitor
 * has opened a book.
 */
interface Speech {
  robot: Robot | null;
  said: number;
  for: number;
  typed: number;
  width: number;
  next: number;
  done: boolean;
}

/** The coated robot shouting, if one is, how many of its letters are out, and the bubble's width for the line, in pixels, measured once it shows and again after the stage resizes, the line never changing. */
interface Yell {
  robot: Robot | null;
  typed: number;
  width: number;
}

/**
 * On the dev server only, `?coat` puts a robot in its coat from the start, to try what the coated
 * robot does without first sending it to the stop below; a production build leaves it out.
 */
const tryCoatOn = (world: World) => {
  if (!import.meta.env.DEV || !new URLSearchParams(window.location.search).has('coat')) return;

  const tried = world.robots.find((robot) => robot.role === 'worker');
  if (tried !== undefined) tried.coat = true;
};

/**
 * What the coated robot shouts as it flies, on every pass of its flight, in the bubble the robot up
 * front speaks in: each letter's time, a yell's, quicker than speech.
 */
const shouting = { line: 'Trinity!!!', letter: 0.045 } as const;

/**
 * What the robot up front tells the visitor, a line at a time, and how: the first a moment after
 * the workshop opens and the next a while after each, while they haven't opened a book; how long
 * it waves before it types, each letter's time, and how long the line stays up once it's out, in
 * seconds.
 */
const speaking = {
  lines: [
    'Hi there! Pick any book on the shelf to learn more about that skill.',
    'Psst, the books open. Pick one to see what it does.',
  ],
  first: 1.4,
  again: 26,
  wave: 0.9,
  letter: 0.034,
  hold: 8,
} as const;

/** The camera's view at rest: its field, in degrees, how steeply it looks down, and where it looks. */
const view = { fov: 26, pitch: (40 * Math.PI) / 180, target: new Vector3(0, 0.2, 0.35) } as const;

/**
 * The camera on a book being read: how far off it stands, how steeply it looks down, and how far
 * the book sits right of the middle, so it stands just left of the card that tells of its skill.
 */
const close = { distance: 3, pitch: (16 * Math.PI) / 180, aside: -0.6 } as const;

/**
 * What the camera is close on: a skill's book being read; a note held up off the floor to read; a
 * robot, a drone or a thing it follows as it moves; the radio, with its controls beside it; the
 * whole shelf, square on, its skills' tags showing; the stop below the workshop, through the
 * eyes of the robot down there; equipment framed as it moves; or a place by its middle, size and name.
 */
type Shot =
  | { readonly kind: 'book'; readonly index: number }
  | { readonly kind: 'note'; readonly index: number }
  | { readonly kind: 'robot'; readonly robot: Robot }
  | { readonly kind: 'drone'; readonly index: number }
  | { readonly kind: 'thing'; readonly thing: Thing }
  | { readonly kind: 'radio' }
  | { readonly kind: 'shelf' }
  | { readonly kind: 'limbo' }
  | { readonly kind: 'equipment'; readonly pick: Pick; readonly frame: () => EquipmentFrame }
  | {
      readonly kind: 'place';
      readonly pitch?: number;
      readonly at: Vector3;
      readonly size: number;
      readonly words: string;
    };

/** Close views whose lettering, instruments and controls need to stay sharp. */
const read: ReadonlySet<Shot['kind']> = new Set(['shelf', 'book', 'note', 'radio', 'equipment']);

/** How steeply the camera looks down on what it follows or looks at closely, and how much of the view's height that fills: a thing that moves, or a place, which fills more. */
const closeUp = { pitch: (24 * Math.PI) / 180, fill: 0.42, place: 0.72 } as const;

/** The shot of a robot falling down the chute: how far aside of it the camera looks, to take in the pad riding beside it, and how closely it keeps up with the fall. */
const chuteShot = { aside: 0.328, keeps: 27 } as const;

/** How much of a robot's taking a book is the slide out along its ledge, before it lifts the book to its hands. */
const slideShare = 0.25;

/** A share from 0 to 1, held there and eased in and out. */
const eased = (share: number) => {
  const held = Math.max(0, Math.min(1, share));

  return held * held * (3 - 2 * held);
};

/** The drones in the air: the gate's scanner, the camera and the courier. */
const droneKinds: ReadonlyArray<DroneKind> = ['scanner', 'camera', 'courier'];

/** What the tip says of each drone. */
const droneWords = {
  scanner: 'Scans builds at the gate',
  camera: 'Films the floor for ci-doctor’s report',
  courier: 'Drop a build over a free worker with F',
} as const;

/**
 * How thrown drones get on: how near two must come to collide, how fast a throw must be for a
 * collision to blow one up, how soon and how slow a thrown drone rights itself, at the latest,
 * and how long a wreck lies before a new drone flies in.
 */
const knocks = { near: 0.5, blows: 1.2, rights: 0.6, slow: 2.4, latest: 2.2, wreck: 8 } as const;

/**
 * Where a drone flies in from at the opening, from where its course starts: high over the page,
 * somewhere across it and a little forward or back, drawn afresh each time the page opens.
 */
const droneEntry = (random: () => number) =>
  new Vector3((random() - 0.5) * 9, 7 + random() * 6, -2 + random() * 2.5);

/**
 * How many lights the robots' lamps share. Robots walk into the dark a few at a time, so a few are
 * enough, and a fixed count means no shader recompiles as lamps come on and go out.
 */
const sharedLamps = 3;

/** How far a pointer may move, in pixels, for a press to be a click, not a drag. */
const clickMoves = 6;

/**
 * How soon, in milliseconds, a second click on the same thing must follow the first for the two to
 * be a double click, which takes the camera close.
 */
const doubleClick = 280;

/**
 * Frame the books at about three quarters of the height. Keep the full width allowance on
 * narrower screens so Iris's outer fan clears the edge while she hovers beside the sign.
 */
const shelfFill = 0.95;

/** How far up over the page above the stage the canvas reaches at most, in pixels. */
const reachesUp = 1200;

/**
 * How the canvas reaches up over the page: only a little, `rest` pixels, until something is up
 * there to draw, so the page above costs nothing to fill; then all the way, from the first time
 * the visitor holds something or anything comes within `near` pixels of the stage's top edge or
 * over it. Down over the page below the stage, it reaches `foot` pixels, where its picture fades
 * into the page once the visitor is in, and, from the first time a robot sits on the card there, to `under` pixels past
 * where it sits. Once grown, it stays: resizing the canvas
 * remakes every pass's buffers, a stall of 50 ms or more, and the drones and robots go up there
 * every few seconds.
 */
const canvasReach = { rest: 40, near: 60, under: 24, foot: 44 } as const;

/**
 * How the picture fades into the page at its foot: `over` this share of the stage's height, and
 * how much of it shows at each share of that stretch up from the foot, easing in and out so the
 * fade has no edge at either end. While the workshop waits on the shelf, the fade has no length and
 * the picture ends in the floor's lip.
 */
const footFade = {
  over: 0.09,
  stops: [
    [1, 1],
    [0.9, 0.991],
    [0.8, 0.942],
    [0.7, 0.837],
    [0.6, 0.683],
    [0.5, 0.5],
    [0.4, 0.317],
    [0.3, 0.163],
    [0.2, 0.058],
    [0.1, 0.009],
    [0, 0],
  ],
} as const;

/**
 * Where a drone on an outing over the page hovers, as the camera frames the stage: at most `most`
 * pixels over the stage's top edge, and no more than `share` of the page above it; `across` of the
 * way from the picture's middle to its edge, either side, clear of the headline; and at `depth` on
 * the floor, toward its front, so it looks big. Drones peek only on a stage at least `wide` pixels
 * across; on a narrower one the headline fills the page above.
 */
const peekAt = { most: 170, share: 0.45, across: 0.7, depth: 2.5, wide: 720 } as const;

/** What each drone does when the visitor holds it and presses F: the scanner scans what's under it, the camera takes a photo, and the courier drops a build. */
const droneUses: Readonly<Record<DroneKind, Use>> = {
  scanner: 'scan',
  camera: 'snap',
  courier: 'deliver',
};

/**
 * How a held drone's uses show: the scanner's beam flares for `flare` seconds; the camera's flash
 * lasts `flash` seconds, at up to `flashSize` across, and robots within `poses` of it turn and
 * pose for it, those within `dazzles` dazzled.
 */
const droneTricks = { flare: 1.1, flash: 0.3, flashSize: 2.6, poses: 5, dazzles: 1.4 } as const;

/**
 * How much tickling a robot takes: tickled `blows` times running, each within `within` seconds of
 * the last, it blows up, and from the `fizz`th it fizzes and flushes red, cooling in `cools`
 * seconds once the visitor stops. Blown up, it stays sooty and smoking for `soot` seconds.
 */
const ticklish = { blows: 7, fizz: 4, within: 0.9, cools: 1.5, soot: 7 } as const;

/** How low, in units, a drone must blow up for its blast to scorch the floor. */
const blastScorches = 2.5;

/** How hard something must land, in units a second, to scuff the floor, and how much harder again for a full scuff. */
const scuffs = { speed: 6, full: 5 } as const;

/** The red a robot's shell flushes, tickled hot, and the black it's left, blown up. */
const shellHeat = { hot: new Color('#ff4a2e'), sooty: new Color('#1b1a19') } as const;

/** The visitor's run of tickles: the robot, how many running, and when the last was, on the world's clock. */
interface TickleRun {
  robot: Robot | null;
  count: number;
  at: number;
}

/** A robot's shell paint as built, and how hot tickling has made it, 0 to 1, and how long it stays sooty, in seconds. */
interface Paint {
  readonly base: Color;
  heat: number;
  soot: number;
}

/** A soft white glow, brightest in its middle, for the camera drone's flash. */
const flashGlow = (anisotropy: number) => {
  const { canvas, context } = canvasOf(64, 64);
  const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
  glow.addColorStop(0.25, 'rgba(255, 250, 235, 0.8)');
  glow.addColorStop(1, 'rgba(255, 250, 235, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, 64, 64);

  return textureOf(canvas, anisotropy);
};

/** What the overlord in ci-doctor's hologram decrees to a robot bowing to it, one picked for each bow. */
const decrees = [
  'KNEEL, LITTLE BUILD.',
  'YOU MAY GROVEL.',
  'WHO TOUCHED MAIN?',
  'BOW TO THE GREEN CHECK.',
  'FASTER. ALWAYS FASTER.',
  'YOUR TESTS ARE FLAKY.',
] as const;

/** What the overlord rages while the money burns, one after another, and what it says once the fire is out. */
const furies = ['MY MONEY! PUT IT OUT!', 'WHO LET THE BUDGET BURN?', 'FASTER, YOU FOOLS!'] as const;

const relieved = 'FINALLY. BACK TO WORK.';

/** What the overlord says as the radio's dance track comes on and it starts to dance. */
const boogieCall = 'DANCE, MINIONS!';

/** How often the overlord flies into a fresh rage while the money burns, in seconds. */
const furyEvery = 2.6;

/**
 * A prank of the visitor's that the overlord heckles: a build merged red, or with no check; its
 * own console struck; a robot blown up, dropped down to main, sent back from it, or hit with the hammer; a drone blown
 * up; and the lights switched off.
 */
type Mischief =
  | 'red'
  | 'unchecked'
  | 'console'
  | 'blown'
  | 'dropped'
  | 'reverted'
  | 'hit'
  | 'drone'
  | 'dark';

/** What the overlord yells at each prank, one line after another, and whether the prank sends it into a towering rage. */
const heckles: Record<
  Mischief,
  { readonly lines: ReadonlyArray<string>; readonly furious: boolean }
> = {
  red: {
    lines: ['WHO FORCE-MERGED RED TO MAIN?', 'THAT BUILD WAS RED!', 'REVERT IT. NOW.'],
    furious: true,
  },
  unchecked: { lines: ['SKIPPING CI, ARE WE?', 'IT WORKS ON YOUR MACHINE?'], furious: false },
  console: { lines: ['DO NOT TOUCH PROD!', 'THAT WAS MY GOOD SIDE!'], furious: true },
  blown: { lines: ['THAT RUNNER WAS NEW!', 'YOU BREAK IT, YOU BUY IT!'], furious: true },
  dropped: { lines: ['YOU MERGED A ROBOT.', 'THAT WAS NOT REVIEWED.'], furious: false },
  reverted: {
    lines: ['REVERTED. AS IT SHOULD BE.', 'NICE COAT. STILL NOT REVIEWED.'],
    furious: false,
  },
  hit: { lines: ['STOP HITTING THE RUNNERS.', 'PERCUSSIVE MAINTENANCE?'], furious: false },
  drone: { lines: ['DRONES ARE NOT FREE.', 'THAT COMES OUT OF YOUR BUDGET.'], furious: false },
  dark: { lines: ['WHO KILLED THE LIGHTS?', 'I WORK IN THE DARK. THEY DO NOT.'], furious: false },
};

/**
 * How robots notice the visitor: how near the pointer a robot turns its head to it, and for how
 * long after the pointer last moved, in seconds; how long the pointer rests on a robot before it
 * waves, and how long before the same robot waves again; and how near a held hammer or
 * extinguisher a robot takes fright, and how long before it does again.
 */
const noticing = { near: 1.8, forgets: 3.5, waves: 2, again: 12, wary: 1.4, rests: 6 } as const;

/** What a tool held near a robot makes it do: cower under the hammer, or put its hands up to the extinguisher's horn. */
const threats: ReadonlyMap<ToolKind, Treat> = new Map([
  ['hammer', 'flinch'],
  ['extinguisher', 'surrender'],
]);

/** The chance a shake of a build that failed on a flaky test shakes the flake out, so it passes: run it again until it does. */
const shakesOut = 0.5;

/** How fast something must land, in units a second, to jolt the camera, how hard for each of them, and the most. */
const thudding = { jolts: 5, each: 0.035, most: 0.4 } as const;

/** The camera's shake at its hardest, as a share of how far it stands from what it looks at, and how fast a jolt dies away, in jolts a second. */
const shaking = { most: 0.012, fades: 2.8 } as const;

/** The overlord's heckling: how long it glares at a prank, how long its warning bolt strikes it, and how long before it heckles again, in seconds. */
const heckling = { glares: 2.8, bolt: 0.6, rests: 3 } as const;

/**
 * The overlord's part in a robot's bow: the robot bowing to it now, the act it's at, how many of
 * its letters have sounded, and how long until its bolt crackles again, in seconds; and its part
 * in the fire: whether the money burned last frame, how many times it has raged at it, and how
 * long until it rages again, in seconds; whether it danced last frame; and its heckling: the prank
 * it has yet to heckle and in how many seconds, how long it still glares at the last, when it last
 * heckled, and how many times it has.
 */
interface Audience {
  robot: Robot | null;
  act: OverlordAct;
  typed: number;
  crackle: number;
  burning: boolean;
  furies: number;
  furyIn: number;
  grooving: boolean;
  prank: Mischief | null;
  prankIn: number;
  glaring: number;
  heckledAt: number;
  heckles: number;
}

/**
 * How small a robot out of sight is drawn, a share of its size: too small to see. It isn't hidden
 * outright, as that would take a welder's light out of the scene and have every lit material's
 * shader built again.
 */
const unseen = 0.0001;

/**
 * How far the coated robot turns from facing the camera as it holds time back, in radians: all but
 * side on, so its arm stands out straight from its body rather than pointing at the camera, and its
 * open hand shows at the end of it.
 */
const haltTurn = 1.1;

/** The overlord blown apart, as it's told the moment the robot inside it comes out. */
const blown: Possession = { struggle: 1, code: 1, change: 1, burst: 1 };

/** What the overlord says to a robot that squares up to it, back from main. */
const affronted = 'YOU WERE MERGED.';

/**
 * A robot's taking of the overlord, as the scene follows it: the robot, if one is at it; whether
 * it has squared up, leapt, landed inside and blown the overlord apart yet; how long until the
 * next crackle of sparks and the next tick of rewritten code, in seconds; whether the camera
 * follows it, the shot it last took for that and how big what it frames is; and how long the
 * drones have flown over the robot, in seconds.
 */
interface Takeover {
  robot: Robot | null;
  squared: boolean;
  leapt: boolean;
  inside: boolean;
  burst: boolean;
  crackle: number;
  tick: number;
  directed: boolean;
  shot: Shot | null;
  size: number;
  hailed: number;
}

/**
 * How the camera frames the takeover, as the size of what it looks at, in the workshop's units:
 * the coated robot's run and leap and the overlord, wide, at the least and at the most; the
 * towering overlord as it struggles and turns to code, with the robot inside it; its burst; and
 * the hub with the others round it. Then how fast it eases from one to the next; for the wide
 * shot, how tall the overlord stands over the hologram's foot, as it is and towering, how far its
 * towering arms reach either side of it, how far in front of it the hub's front is, how far the
 * robot's head is over its middle, and how near the hub the robot is when the shot starts making
 * room for the towering overlord; and how far over the robot on the hub and the towering
 * overlord's chest it looks.
 */
const takeoverShots = {
  wide: 2.6,
  widest: 9,
  pitch: 0.597,
  face: 0.399,
  held: 3.31,
  arms: 4.08,
  burst: 3.5,
  end: 2.8,
  eases: 2.8,
  stands: 1.4,
  tall: 3.74,
  reach: 1.4,
  front: 0.6,
  robot: 0.45,
  opens: 6,
  over: 0.45,
  head: 1.11,
} as const;

/** The light the drones shine on the robot that took the overlord: its colour, how strong their beams show and how bright their lights are. */
const tributeLight = { ink: '#fff1cf', beam: 0.11, bright: 3.5 } as const;

/** Which part of taking the overlord over a robot is on: coming up to it, in it, or out of it; null when it's at none. */
const takingStep = (robot: Robot) => {
  const [step, next] = robot.job;
  if (step?.do === 'possess' || step?.do === 'emerge') return step.do;

  return step?.do === 'go' && next?.do === 'possess' ? 'coming' : null;
};

/** The overlord's act `bowed` seconds into a robot's bow: decreeing, then raising its hand, then zapping. */
const actOf = (bowed: number): OverlordAct => {
  if (bowed >= homage.bow) return 'zap';

  return bowed >= homage.bow * 0.6 ? 'raise' : 'speak';
};

/** How much of the stage must be on screen, from 0 to 1, for the workshop to keep moving; with less, it stops until more shows. */
const showing = 0.1;

/** How far past the picture's edge, from its middle at 0 to its edge at 1, a robot must be in the prelude to count as out of sight. */
const outOfSight = 1.12;

/** How fast, in units a second, a bench must be going as the visitor lets go to slide on, thrown. */
const slideFrom = 2;

/** How high the visitor can lift what they hold, dragging it up over the page. */
const liftMost = 14;

/** How high the visitor holds a robot or a thing, and how high a station they carry rides. */
const heldAt = { body: 1.25, station: 0.32 } as const;

/** The fastest a throw may be, in units a second. */
const throwMost = 13;

/**
 * How fast, in units a second, the pointer may be going as the visitor lets a tool go over a robot
 * for the robot to take it: faster is a throw, and the tool flies.
 */
const handBelow = 2.2;

/** How long a floodlight takes to rise out of the floor, or sink back, in seconds. */
const floodTravel = 2.8;

/**
 * A floodlight as the scene keeps it: whether it should stand, how long it waits before it starts
 * to move, in seconds, how far it has risen, 0 to 1, and how brightly it shines, 0 to 1.
 */
interface FloodState {
  up: boolean;
  wait: number;
  raised: number;
  lit: number;
}

/** How long after the first floodlight each next one starts to rise or sink, when they go together, in seconds. */
const floodStagger = 0.45;

/**
 * How a workbench rises out of its hatch as the workshop opens, as shares of the whole move, start
 * and end: the doors swing open, the bench climbs out on its ram to stand clear above them, the
 * doors shut under it, the bench comes down to rest on them, and it bobs once as it settles.
 */
const benchRise = {
  open: [0, 0.16],
  climb: [0.12, 0.52],
  shut: [0.52, 0.7],
  settle: [0.7, 0.9],
  bob: [0.9, 1],
} as const;

/**
 * A workbench's hatch and ram: how far past the bench's footprint the hatch opens on each side,
 * the slot its ram runs up through, the ram's radius and how high under the bench's shelf it
 * meets it; how low the bench waits under the floor and how high it climbs, its feet clear of the
 * open doors; how far it bobs as it settles; how long the whole rise takes, how long after the
 * visitor comes in the first starts and how long after it each next one does, in seconds.
 */
const benchLift = {
  margin: 0.06,
  slot: 0.16,
  ram: 0.055,
  meets: 0.115,
  low: -1.4,
  high: 0.5,
  bob: 0.012,
  seconds: 3.4,
  after: 0.5,
  stagger: 0.4,
} as const;

/** How high a workbench stands above its resting place at `share` of its rise out of the floor. */
const benchHeightAt = (share: number) => {
  const { low, high, bob } = benchLift;
  const settled = between(share, ...benchRise.bob);
  if (share >= benchRise.settle[1]) return -bob * Math.sin(settled * Math.PI * 2) * (1 - settled);

  if (share >= benchRise.settle[0]) return high * (1 - eased(between(share, ...benchRise.settle)));

  return low + (high - low) * eased(between(share, ...benchRise.climb));
};

/** Whether an object shows: it and every group it's in visible. */
const inSight = (object: Object3D | null): boolean =>
  object === null || (object.visible && inSight(object.parent));

/** A workbench's hatch in the floor and the ram that lifts it, where it stands, and how far through its rise it is, 0 to 1, after waiting its turn. */
interface BenchLift {
  readonly hatch: Hatch;
  readonly ram: Group;
  readonly at: Bay;
  test: { load: LiftLoad; elapsed: number; returning: boolean } | null;
  wait: number;
  share: number;
}

/** How often the steam vent puffs harder on its own, in seconds: at least, and at most this much more. */
const puffEvery = { least: 7, more: 12 } as const;

/** Each station in words, for its tip. */
const benchWords: Readonly<Record<StationKind, string>> = {
  hub: 'ci-doctor’s console',
  welding: 'The welding bench',
  electronics: 'The electronics bench',
  assembly: 'The assembly bench',
  printing: 'The 3D printer',
};

/** Each circuit of lights in words, for the tip on its lever. */
const circuitWords: Readonly<Record<Circuit, string>> = {
  ceiling: 'The lamps over the line',
  floor: 'The floodlights',
  wall: 'The wall lamps',
};

/** The pointer's look over what it's on: a hand for what it can press or look at closely, and a grab for what it can pick up. */
const cursorOf = (pick: Pick | null) => {
  if (pick === null) return '';

  switch (pick.kind) {
    case 'switch':
    case 'radio':
    case 'book':
    case 'note':
    case 'drone':
      return 'pointer';
    case 'fixture':
      return 'pointer';
    case 'robot':
    case 'thing':
    case 'station':
      return 'grab';
  }
};

/** How fast a circuit's lamps come up when switched on: the floodlights at once, the lamps over the line once they've struck, and the wall lamps' bulbs warming slowly. */
const rateOf = (circuit: Circuit) => {
  switch (circuit) {
    case 'floor':
      return 16;
    case 'ceiling':
      return 7;
    case 'wall':
      return 3.5;
  }
};

/** Each tool's name in words. */
const toolWords: Readonly<Record<Tool['tool'], string>> = {
  wrench: 'Wrench',
  hammer: 'Hammer',
  magnifier: 'Magnifier',
  screwdriver: 'Screwdriver',
  oilcan: 'Oil can',
  extinguisher: 'Fire extinguisher',
};

/** The radio's tracks by name, for its controls. */
const trackNames = tracks.map((track) => track.name);

/**
 * A small pool of bits that fly and fall: glowing sparks off the anvil, dust off a hard landing,
 * or, blended as paint is rather than glowing, drops of oil. It sends its bits to the screen only
 * while some are flying.
 */
const sparksOf = (
  color: string,
  size: number,
  count: number,
  blending: Blending = AdditiveBlending,
) => {
  const positions = new Float32Array(count * 3).fill(-50);
  const velocities = new Float32Array(count * 3);
  const life = new Float32Array(count);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  const points = new Points(
    geometry,
    new PointsMaterial({
      color,
      size,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending,
    }),
  );
  points.frustumCulled = false;
  let next = 0;

  return {
    points,
    emit: (at: Vector3, amount: number, spread: number, up: number) => {
      for (let index = 0; index < amount; index++) {
        const slot = next;
        next = (next + 1) % count;
        positions.set([at.x, at.y, at.z], slot * 3);
        velocities.set(
          [
            (Math.random() - 0.5) * spread,
            up * (0.6 + Math.random() * 0.6),
            (Math.random() - 0.5) * spread,
          ],
          slot * 3,
        );
        life[slot] = 0.5 + Math.random() * 0.4;
      }
    },
    step: (seconds: number) => {
      let flying = false;

      for (let slot = 0; slot < count; slot++) {
        if ((life[slot] ?? 0) <= 0) continue;

        flying = true;
        life[slot] = (life[slot] ?? 0) - seconds;
        velocities[slot * 3 + 1] = (velocities[slot * 3 + 1] ?? 0) - 9 * seconds;

        for (let axis = 0; axis < 3; axis++)
          positions[slot * 3 + axis] =
            (positions[slot * 3 + axis] ?? 0) + (velocities[slot * 3 + axis] ?? 0) * seconds;

        if ((life[slot] ?? 0) <= 0 || (positions[slot * 3 + 1] ?? 0) < 0)
          positions[slot * 3 + 1] = -50;
      }

      const moved = geometry.attributes['position'];
      if (moved !== undefined && flying) moved.needsUpdate = true;
    },
  };
};

/** An object as a mesh, typed by what every mesh in the workshop holds, or null when it's a group or a sprite. */
const meshOf = (object: Object3D): Mesh<BufferGeometry, Material | Array<Material>> | null =>
  object instanceof Mesh ? object : null;

/** A mark a robot's say sprite can show, or the star that circles a dazed robot. */
type Glyph = Exclude<Robot['say'], null> | 'star';

/** What a robot is up to, in a few words, for the tip: its job, or how it feels about being held or thrown. */
const robotLine = (robot: Robot) => {
  switch (robot.mode) {
    case 'active':
      return robot.words;
    case 'held':
      return 'put me down!';
    case 'sinking':
      return 'going down to main!';
    case 'below':
      return 'stuck between here and main';
    default:
      return 'seeing stars';
  }
};

/** Where a tool is, for the tip. */
const toolLine = (tool: Tool) => {
  if (tool.holder !== null) return `in ${serial(tool.holder)}’s hand`;

  return tool.stowed ? 'put away' : 'left lying';
};

/** How a build's check went, for the tip. */
const crateLine = (crate: Crate) => {
  if (crate.place === 'courier') return 'a delivery from Zip';

  if (crate.holder !== null) return `in ${serial(crate.holder)}’s hands, going to the hopper`;

  if (crate.place === 'queued') return 'waiting its turn in the hopper';

  if (crate.place === 'lifted') return 'in an arm’s grip';

  if (crate.place === 'looped') return 'failed on a flaky test, going round to be checked again';

  switch (crate.check) {
    case 'failed':
      return crate.flaky ? 'failed on a flaky test, off to the retry loop' : 'failed its check';
    case 'passed':
      return crate.cached
        ? 'stamped by the cache press: it skips the gate'
        : crate.fixed
          ? 'fixed and passed'
          : 'passed';
    case 'checking':
      return 'being checked';
    case 'new':
      return crate.retried
        ? 'back from the retry loop, waiting for the gate'
        : 'waiting for the gate';
  }
};

/** Where an upgrade is and whether it works, for the tip. */
const upgradeLine = (upgrade: Upgrade) => {
  if (upgrade.holder !== null) return `in ${serial(upgrade.holder)}’s hands, going to the line`;

  switch (upgrade.state) {
    case 'loose':
      return 'knocked off the line, waiting to go back';
    case 'fitted':
      return upgrade.broken ? 'broken by new code, waiting to be mended' : 'fitted on the line';
    default:
      return 'not built yet';
  }
};

/** A build's lamp for its check: its colour, and how bright, flashing when it failed, pulsing while it's checked and while it waits to merge. */
const crateLamp = (crate: Crate, inks: Inks, clock: number): readonly [string, number] => {
  if (crate.merging > 0 && crate.place === 'belt')
    return [inks.merged, 0.55 + 0.4 * Math.sin(clock * 10)];

  if (crate.place === 'looped') return [inks.attention, 0.45 + 0.3 * Math.sin(clock * 5)];

  switch (crate.check) {
    case 'failed':
      return crate.flaky
        ? [inks.attention, Math.sin(clock * 8) > 0 ? 1 : 0.3]
        : [inks.conflict, Math.sin(clock * 8) > 0 ? 1 : 0.3];
    case 'checking':
      return [inks.primary, 0.6 + 0.4 * Math.sin(clock * 14)];
    case 'passed':
      return [inks.done, 0.8];
    case 'new':
      return crate.retried ? [inks.attention, 0.35] : ['#8a8c8c', 0.12];
  }
};

/** How high a thing's middle sits off the bench as it lies: a tool flat, a crate on a face, an upgrade on its back. */
const lyingHeight = (thing: Thing) => {
  switch (thing.kind) {
    case 'tool':
      return 0.03;
    case 'crate':
      return crateSize / 2;
    case 'upgrade':
      return 0.085;
  }
};

/** The rest view's camera place: back from the target at the view's pitch, far enough that the bench's corners stay in view at this aspect. */
const restOf = (camera: PerspectiveCamera) => {
  const corners = [-1, 1].flatMap((x) =>
    [-1, 1].flatMap((z) =>
      [-platform.drop, z < 0 ? overhead.beam + 0.08 : 0.25].map(
        (y) =>
          new Vector3(
            x * (bench.halfWidth + platform.run * 0.6),
            y,
            z * (bench.halfDepth + (z < 0 ? 0.1 : platform.run * 0.6)),
          ),
      ),
    ),
  );
  const direction = new Vector3(0, Math.sin(view.pitch), Math.cos(view.pitch));
  let distance = 10;

  for (let tries = 0; tries < 60; tries++) {
    camera.position.copy(view.target).addScaledVector(direction, distance);
    camera.lookAt(view.target);
    camera.updateMatrixWorld();
    const fits = corners.every((corner) => {
      const seen = corner.clone().project(camera);

      return Math.abs(seen.x) < 1.0 && Math.abs(seen.y) < 0.93;
    });
    distance *= fits ? 0.97 : 1.04;

    if (fits && tries > 30) break;
  }

  return { position: camera.position.clone(), target: view.target.clone() };
};

/** A point to project, kept so measuring what the camera sees makes nothing. */
const probe = new Vector3();

/**
 * How far either way of its middle the camera, at rest, sees across at a depth on the floor, `z`,
 * and a height above it, `y`: where the edge of the picture falls, as the camera looks straight
 * down the middle.
 */
const seenAt = (camera: PerspectiveCamera, z: number, y: number) =>
  1 / probe.set(1, y, z).project(camera).x;

/**
 * Opens the workshop in `host`: the bench, its workbenches, the skills' shelf with a book for each
 * skill, its belt, tools and robots, lit and casting shadows, alive until disposed. The robots work
 * on their own unless `still`; the visitor can pick up and throw robots, tools and crates, carry
 * benches elsewhere. A click makes what it's on do something: a switch flips its lights, a robot
 * waves, a thing is tossed, a machine does its trick. A double click takes the camera close on it,
 * following a robot, a drone or a thing, and a double click on what it's close on takes it back.
 * A click on a skill's book opens it to read, which `onFocus` hears, and on the radio shows its
 * controls, which `onRadio` hears, null when the camera leaves it. The pointer shows a tip only for what the camera is close on. A soft blue
 * outline rings what the pointer is on and what the visitor holds.
 * Holding something, the visitor presses F to use it: the hammer knocks what's below, the wrench
 * tightens, the screwdriver turns, the magnifier looks closer, the oil can oils, the extinguisher
 * sprays while F is held, a build or an upgrade shakes, a robot giggles, tickled, or, tickled
 * seven times quickly, blows up, the robot back from below in its coat slows time while F is
 * held, and a drone does its job: the scanner scans what's under it, the
 * camera takes a photo, and the courier drops a build. Let go of, the coated robot floats down
 * or, thrown, flies, as `coat-flight.ts` says. `labels` are the books' name tags, which the scene keeps under each book; `tip` is the
 * line shown by whatever the pointer is on, its title and its detail; `hint` is the key's hint,
 * shown by the pointer while the visitor holds something to use, its words the use in a word,
 * and its ring the line round the key that fills as time slows;
 * `bubble` is the speech bubble the robot up front types its line into while the workshop waits,
 * `spoken` the letters out and `unspoken` the rest, kept invisible so the bubble holds its size. ci-doctor's console
 * projects where the story is and the line's numbers in a hologram. Throws when the browser can't
 * draw WebGL.
 */
export const openWorkshop = async ({
  host,
  skills,
  labels,
  tip: { host: tip, title: tipTitle, detail: tipDetail },
  hint: { host: hint, words: hintWords, ring: hintRing },
  bubble: { host: bubble, spoken, unspoken },
  still,
  onFocus,
  onSound,
  onRadio,
  onProgress,
}: {
  readonly host: HTMLElement;
  readonly skills: ReadonlyArray<WorkshopSkill>;
  readonly labels: ReadonlyArray<HTMLElement>;
  readonly tip: {
    readonly host: HTMLElement;
    readonly title: HTMLElement;
    readonly detail: HTMLElement;
  };
  readonly hint: {
    readonly host: HTMLElement;
    readonly words: HTMLElement;
    readonly ring: SVGElement;
  };
  readonly bubble: {
    readonly host: HTMLElement;
    readonly spoken: HTMLElement;
    readonly unspoken: HTMLElement;
  };
  readonly still: boolean;
  readonly onFocus: (index: number | null) => void;
  readonly onSound: (on: boolean) => void;
  readonly onRadio: (radio: RadioState | null) => void;
  readonly onProgress: (share: number, words: string) => void;
}): Promise<Workshop> => {
  /** Tells the page how far the build has come, and lets it draw that before the next, heavier step. */
  const reach = async (share: number, words: string) => {
    onProgress(share, words);
    await new Promise((resolve) => {
      requestAnimationFrame(() => setTimeout(resolve, 0));
    });
  };

  await reach(0.4, 'Unpacking the crates');
  const grain = loadGrain();
  const inks = inksOf(host);
  const renderer = rendererOf();
  const scene = new Scene();
  const camera = new PerspectiveCamera(view.fov, 1, 0.1, 80);
  const lights = lightsOf(renderer, scene, switchBox);
  let shedding = false;
  const composer = composerOf(
    renderer,
    scene,
    camera,
    () => {
      shedding = true;
      lights.ease();
    },
    inks.primary,
  );

  await document.fonts.load(`500 40px ${inks.sans}`).catch(() => undefined);
  await document.fonts.load(`500 40px ${inks.mono}`).catch(() => undefined);
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const materials: Materials = materialsOf(inks, surfacesOf(await grain, anisotropy));

  const world: World = worldOf(
    skills.map((skill) => skill.name),
    {
      lively: !still,
      random: Math.random,
      opening: still ? 'fixed' : 'chaos',
      night: nightOf(),
      prelude: true,
    },
  );
  tryCoatOn(world);

  const pickOf = new Map<Object3D, Pick>();
  const glyphs = new Map<Glyph, Texture>();
  const glyphOf = (glyph: Glyph): Texture | null => {
    const known = glyphs.get(glyph);
    if (known !== undefined) return known;

    if (glyph === 'star') {
      const star = canvasOf(64, 64);
      drawStar(star.context, inks.attention);
      const texture = textureOf(star.canvas, anisotropy);
      glyphs.set(glyph, texture);

      return texture;
    }

    const { canvas, context } = canvasOf(128, 148);
    drawSay(context, inks, glyph);
    const texture = textureOf(canvas, anisotropy);
    glyphs.set(glyph, texture);

    return texture;
  };

  await reach(0.48, 'Raising the walls');
  const benchBays = world.stations.map(({ kind, station: { block } }) =>
    kind === 'hub'
      ? null
      : {
          x: block.x,
          z: block.z,
          turn: block.turn,
          wide: 2 * (block.halfWidth + benchLift.margin),
          deep: 2 * (block.halfDepth + benchLift.margin),
          slot: benchLift.slot,
        },
  );
  const fixtures: Fixtures = fixturesModel(materials, inks, anisotropy, {
    bench,
    bays: [...benchBays.filter((bay) => bay !== null), ...floodlights.map(floodBay)],
    hauler: haulerLayout,
    platform,
    wall,
    belt,
    hopper: { ...hopper, third: stackAt(2) },
    bin,
    loop,
    pile,
    socket: { y: socket.y, across: slotOrder.map((_, slot) => slotAt(slot)) },
  });
  const room = roomModel(materials, inks, anisotropy, {
    wall,
    bench,
    belt,
    hatch: intake,
    switchBox,
    platform,
  });
  const lamps: Lamps = lampsModel(materials, inks, anisotropy, {
    wall,
    belt,
    switchBox,
    floodlights,
  });
  scene.add(fixtures.group, room.group, lamps.group);
  pickable(pickOf, lamps.box, {
    kind: 'fixture',
    words: () => 'Lighting: click a switch to flip its circuit',
    frame: () => ({
      at: new Vector3(switchBox.x, 0.973, wall.z + 0.1),
      width: 1.013,
      height: 0.834,
      pitch: 0.052,
      turn: -0.139,
    }),
  } satisfies Pick);
  lamps.floods.forEach((flood, index) => {
    const place = floodlights[index];
    if (place === undefined) return;

    pickable(pickOf, flood.body, {
      kind: 'fixture',
      frame: () => floodFrame(place, floodStates[index]?.raised ?? 0),
      words: () => floodWords(index),
      poke: () => {
        const state = floodStates[index];
        if (state === undefined) return;

        state.up = !state.up;
        state.wait = 0;
      },
    } satisfies Pick);
  });
  lamps.levers.forEach((lever, circuit) => {
    const pick: Pick = { kind: 'switch', circuit };
    pickable(pickOf, lever.pivot, pick);
    pickable(pickOf, lever.hit, pick);
  });
  const radioParts = radioModel(materials, radio);
  pickable(pickOf, radioParts.group, { kind: 'radio' } satisfies Pick);
  scene.add(radioParts.group);
  const sounds = soundsOf(radio.x);
  const listen = earOf(world);
  const sound = (on: boolean) => {
    sounds.turn(on);
    onSound(sounds.on());
  };

  const armModels: ReadonlyArray<readonly [Arm, ArmModel, string]> = [
    [
      world.arms.loader,
      armModel(materials, arms.loader),
      'The loader: it lifts each PR from the hopper onto the belt',
    ],
    [
      world.arms.retry,
      armModel(materials, arms.retry),
      'The retry arm: it lifts a build that failed on a flaky test onto the retry loop, to be checked again',
    ],
    [
      world.arms.unloader,
      armModel(materials, arms.unloader),
      'The unloader: it lifts each merged build off the belt into the bin',
    ],
  ];
  armModels.forEach(([, model, words]) => {
    pickable(pickOf, model.group, { kind: 'fixture', words: () => words } satisfies Pick);
    scene.add(model.group);
  });
  const drones = droneKinds.map((kind, index) => {
    const model = droneModel(materials, inks.primary, kind);
    const start = courseOf(kind, 0, { reading: true, burning: false }).at;
    const flight: Flight = flightAt(still ? start : start.clone().add(droneEntry(world.random)));
    pickable(pickOf, model.group, { kind: 'drone', index } satisfies Pick);
    model.beam.traverse((child) => pickOf.delete(child));
    scene.add(model.group);

    return { kind, model, flight };
  });
  const scanner = drones[0]?.model;
  const courier = drones.find(({ kind }) => kind === 'courier');
  const deliveries = deliveriesOf(world);
  const coworkers = coworkersOf(world);

  /** Where the drones' outings reach, set as the camera frames the stage. */
  const outingReach: Reach = {
    peeks: [new Vector3(), new Vector3()],
    edge: 12,
    perches: [new Vector3(), new Vector3()],
    scan: [new Vector3(), new Vector3()],
  };

  /** The page round the workshop: the hero's ledges and buttons, its headline, the card below, and its scroll. */
  const page = pageOf(host, inks.primary);

  /** The drone out of the workshop's frame on an outing, if one is. */
  let outing: Outing | null = null;

  /** Where an outing starts: on its way out, from its first moment. */
  const setOff = { leg: 'out', legAt: 0 } as const;

  /** How long until the next drone goes out on an outing, in seconds. */
  let nextOuting = outings.wait;

  /** The drone that plays round the shelf while the workshop waits: the camera drone. The others wait out of sight to fly in. */
  const playful = droneKinds.indexOf('camera');
  drones.forEach(({ model, flight }, index) => {
    model.group.visible = index === playful;

    if (index === playful) {
      flight.position.copy(preludeCourse(0).at);
      flight.heading = preludeCourse(0).face ?? shelf.turn;
    }
  });
  const pageShadows = pageShadowsOf(scene, {
    halfWidth: bench.halfWidth,
    run: platform.run,
    groundAt,
  });
  let readAt = -10;
  const kickerParts = kickerModel(materials, {
    x: kicker.x,
    y: belt.top + crateSize / 2,
    back: belt.z - belt.halfDepth - 0.06,
  });
  pickable(pickOf, kickerParts.group, {
    kind: 'fixture',
    words: () =>
      world.line.ejects
        ? 'The kicker: it pushes a failed build off the line, so the builds behind it keep moving'
        : 'The kicker: off until the merge workflow is in, so a failed build holds up the line',
  } satisfies Pick);
  scene.add(kickerParts.group);
  const pressParts = pressModel(materials, inks, anisotropy, {
    press: cachePress,
    belt,
    wall,
  });
  pickable(pickOf, pressParts.group, {
    kind: 'fixture',
    words: () =>
      world.line.cacheShare > 0
        ? `The cache press: it stamps each build the cache already passed, about ${Math.round(world.line.cacheShare * 100)}% of them, and those skip the gate`
        : 'The cache press: cold until cache-ci is on the line, so every build waits for a full check',
  } satisfies Pick);
  scene.add(pressParts.group);

  await reach(0.6, 'Stocking the shelf');
  const marks = await Promise.all(skills.map((skill) => markOf(skill.icon, '#8fb6ff')));
  const skillIndex = new Map(skills.map((skill, index) => [skill.name, index]));
  const stationModels: Array<StationModel> = world.stations.map((each) =>
    stationModel(materials, inks, anisotropy, each.kind, each.station.block),
  );
  stationModels.forEach((model, index) => {
    pickable(pickOf, model.group, { kind: 'station', index } satisfies Pick);
    const { toy } = model;
    if (toy !== null)
      pickable(pickOf, toy.object, {
        kind: 'fixture',
        words: () => toy.words,
        poke: toy.poke,
      } satisfies Pick);
    scene.add(model.group);
  });
  /** Whether a station stands ready on the floor: the hub always, and a workbench once it has risen out of its hatch. */
  const risen = (index: number) => {
    const lift = benchLifts[index];

    return (lift?.share ?? 1) >= 1 && lift?.test?.load !== 'docked';
  };

  /** How far the bench a tool is put away on stands above the floor, rising out of it or resting on its hatch, so the tool rides on it. */
  const benchUnder = (tool: Tool) => {
    const index = world.stations.findIndex(({ kind }) => kind === tool.rest?.on);
    const model = stationModels[index];

    return model === undefined ? 0 : model.group.position.y - groundAt(model.group.position.x);
  };

  /**
   * Moves a workbench on through its rise out of the floor once the visitor has come in and its
   * turn comes: its hatch's doors, its ram, and the whirr, clank and thud they make. Gives how high
   * above its resting place it stands, or null once it rests, and for the hub, which doesn't rise.
   */
  const liftBench = (index: number, seconds: number, clock: number) => {
    const lifting = benchLifts[index];
    if (lifting === undefined || lifting === null) return null;

    if (lifting.share >= 1) {
      const { hatch, ram, at, test } = lifting;
      if (test === null) return null;

      // If someone walks into the bay, run back along the same path from this pose.
      if (
        !still &&
        !test.returning &&
        test.load !== 'blocked' &&
        loadAt(world, index, at) !== test.load
      ) {
        test.returning = true;
        test.elapsed = Math.max(test.elapsed, testLength - test.elapsed);
        sounds.extra('ratchet', at.x, 0.55);
      }

      const was = test.elapsed;
      test.elapsed += seconds;
      const drive = liftTest(test.load, test.elapsed, still);
      hatch.open(
        drive.opening,
        clock,
        drive.complete ? undefined : drive.blocked || test.returning ? 'blocked' : 'test',
      );
      ram.visible = !drive.complete && drive.ram !== null;

      if (drive.ram !== null) ram.position.y = groundAt(at.x) + hatchRaised + drive.ram;

      if (was < testLength / 2 && test.elapsed >= testLength / 2)
        sounds.extra('ratchet', at.x, 0.43);

      if (drive.complete) {
        lifting.test = null;

        if (!still && !drive.blocked) sounds.extra('clank', at.x, 0.65);
      }

      return drive.lift;
    }

    if (entered) lifting.wait -= seconds;
    const was = lifting.share;
    if (lifting.wait <= 0) lifting.share = approach(was, 1, seconds / benchLift.seconds);
    const { share, hatch, ram, at } = lifting;
    const height = benchHeightAt(share);
    hatch.open(between(share, ...benchRise.open) - between(share, ...benchRise.shut), clock);
    ram.position.y = groundAt(at.x) + hatchRaised + height;
    ram.visible = share > 0 && share < 1;

    if (was === 0 && share > 0) sounds.extra('whirr', at.x);

    if (was < benchRise.shut[1] && share >= benchRise.shut[1]) sounds.extra('clank', at.x, 0.6);

    if (was < benchRise.settle[1] && share >= benchRise.settle[1]) sounds.extra('clank', at.x, 1);

    return height;
  };

  /** How high a station stands on the floor where it is: a workbench back over its hatch rests on its shut doors. */
  const restsAt = (index: number, block: Block) => {
    const lifting = benchLifts[index];
    const over =
      lifting !== undefined &&
      lifting !== null &&
      Math.hypot(block.x - lifting.at.x, block.z - lifting.at.z) < 0.3;

    return groundAt(block.x) + (over ? hatchRaised : 0);
  };

  const benchLifts = benchBays.map((block, index): BenchLift | null => {
    if (block === null) return null;

    const { ram: radius, meets } = benchLift;
    const hatch = hatchOf(materials, inks, anisotropy, block, { kind: 'bench', index });
    const ram = pistonOf(materials, block, radius, meets);
    ram.visible = false;
    scene.add(hatch.group, ram);

    return {
      hatch,
      ram,
      at: block,
      test: null,
      wait: benchLift.after + (index - 1) * benchLift.stagger,
      share: still ? 1 : 0,
    };
  });

  benchLifts.forEach((lift, index) => {
    if (lift === null) return;
    const { at } = lift;
    const name = 'Floor lift ' + String(index).padStart(2, '0');
    const gate: Pick = {
      kind: 'fixture',
      words: () => {
        if (lift.share < 1) return name + ': raising the bench';

        if (lift.test?.returning) return name + ': stopping to clear the bay';
        const load = lift.test?.load ?? loadAt(world, index, at);
        if (load === 'blocked') return name + ': clear the gate before testing';

        if (lift.test !== null) return name + (still ? ': ready' : ': testing the lift');

        return name + (still ? ': click to check the lights' : ': click to test the doors and ram');
      },
      frame: () => {
        const station = world.stations[index]?.station.block;
        const docked =
          station === undefined
            ? 0
            : 1 - eased(between(Math.hypot(at.x - station.x, at.z - station.z), 0.15, 1.65));

        return {
          at: new Vector3(at.x, 0.086 + 0.306 * docked, at.z),
          height: 1.508 + 0.112 * docked,
          width: 2.352,
          turn: at.turn + 0.366 + 0.152 * docked,
          pitch: 0.75 - 0.533 * docked,
        };
      },
      poke: () => {
        if (lift.share < 1 || lift.test !== null) return;
        const load = loadAt(world, index, at);
        lift.test = { load, elapsed: 0, returning: false };
        sounds.extra(load === 'blocked' ? 'ratchet' : still ? 'button' : 'whirr', at.x, 0.7);
      },
    };
    pickable(pickOf, lift.hatch.group, gate);
    pickable(pickOf, lift.ram, gate);
  });

  const shelfParts = shelfModel(
    materials,
    inks,
    anisotropy,
    skills.map((skill, index) => ({ name: skill.name, mark: marks[index] ?? null })),
  );
  shelfParts.group.position.set(shelf.x, 0, shelf.z);
  shelfParts.group.rotation.y = shelf.turn;
  const shelfPick: Pick = {
    kind: 'fixture',
    words: () => 'The skills: a book for each of ci-doctor’s skills. Click one to read it',
    poke: shelfParts.poke,
  };
  pickable(pickOf, shelfParts.group, shelfPick);
  shelfParts.books.forEach((book, index) => {
    pickable(pickOf, book.group, { kind: 'book', index } satisfies Pick);
  });
  scene.add(shelfParts.group);
  const bookPulls = shelfParts.books.map(() => 0);

  /** The whole shelf as the camera frames it square on: its middle, how wide it stands across its face, and how tall. */
  const shelfView = (() => {
    shelfParts.group.updateMatrixWorld(true);
    const box = new Box3().setFromObject(shelfParts.group);
    const size = box.getSize(new Vector3());

    return {
      at: box.getCenter(new Vector3()),
      across: Math.abs(size.x * Math.cos(shelf.turn)) + Math.abs(size.z * Math.sin(shelf.turn)),
      tall: size.y,
    };
  })();

  /** How far each book is from its ledge toward the hands of the robot reading it, eased, and which robot, kept while the book goes back. */
  const holds = shelfParts.books.map(() => ({ share: 0, by: -1 }));

  const fire = moneyFireModel(materials, anisotropy);
  fire.group.position.set(pile.x, 0, pile.z);
  const plumeParts = plumeModel(anisotropy);
  fire.group.add(plumeParts.anchor);
  const foam = foamModel(anisotropy);
  foam.group.position.set(pile.x, 0, pile.z);
  pickable(pickOf, fire.group, {
    kind: 'fixture',
    words: () =>
      world.fire.level > 0
        ? 'Money burning: a slow, flaky line burns time and money on every build'
        : 'What’s left of the money the line burned before ci-doctor got to it',
  } satisfies Pick);
  const firePoint = firePointModel(materials, inks, anisotropy, extinguisher.hang.y - hangAt.y);
  firePoint.rotation.y = -Math.PI / 2;
  firePoint.position.set(extinguisher.hang.x + hangAt.z, 0, extinguisher.hang.z);
  const spray = sprayModel(anisotropy);
  const beacon = beaconModel(materials);
  beacon.group.position.set(alarm.x, alarm.high, alarm.z);
  beacon.group.scale.setScalar(1.2);
  const alarmPost = alarmPostModel(materials, alarm.high);
  alarmPost.position.set(alarm.x, 0, alarm.z);
  let loaded = 0;
  let lastBuild: Crate | undefined;
  const seeElevator = () => elevatorFrame(world.elevator.depth / hoist.depth, loaded);
  const alarmPick = {
    kind: 'fixture',
    frame: seeElevator,
    words: () =>
      world.elevator.phase === 'filling'
        ? `The elevator’s alarm: it turns while the elevator takes the merged builds down, once ${binHolds} are stacked`
        : 'The elevator’s alarm: the elevator is taking the merged builds down to main',
  } satisfies Pick;
  pickable(pickOf, beacon.group, alarmPick);
  pickable(pickOf, alarmPost, alarmPick);
  const mergeParts = mergeButtonModel(materials, inks);
  mergeParts.group.position.set(mergeButton.x, 0, mergeButton.z);
  mergeParts.group.rotation.y = -0.3;
  pickable(pickOf, mergeParts.group, {
    kind: 'fixture',
    frame: seeElevator,
    words: () => mergeWords(),
    poke: () => {
      pressMerge();
    },
  } satisfies Pick);
  /** Release the mechanism even if the idle animation clock stands still. */
  let buttonTime = 1;

  /**
   * Presses the merge button: the elevator takes the merged builds down to main now, if it can, and
   * stays open at the bottom a while for the visitor to drop robots down it; the robots look round.
   */
  const pressMerge = () => {
    buttonTime = 0;
    sounds.extra('button', mergeButton.x);

    if (mergeNow(world)) sounds.extra('clank', mergeButton.x);
    glanceAt(world, mergeButton);
  };

  /** The merge button's tip: what a press does now, or what the elevator is doing. */
  const mergeWords = () => {
    switch (world.elevator.phase) {
      case 'filling':
        return 'Press Merge to send the builds down to main. Drop a robot into the open elevator and double-click it as it waves to follow it down.';
      case 'alarm':
        return 'The merge button: the elevator is about to go down';
      case 'lowering':
      case 'open':
        return 'The elevator is open. Drop a robot in, then double-click it as it waves to ride down to main.';
      case 'rising':
        return 'The merge button: the elevator is coming back up';
    }
  };

  const foamPatches = foamPatchesModel(anisotropy, foaming.most);
  const floorStains = stainsModel(fixtures.concrete, fixtures.slab, bench);
  const papers = papersOf(inks, materials.surfaces.paper, { bench, robotRadius });
  papers.sheets.forEach((mesh, index) => {
    pickable(pickOf, mesh, { kind: 'note', index } satisfies Pick);
  });
  const wallLife = wallLifeOf(materials, anisotropy, { wall, steamVent });
  pickable(pickOf, wallLife.clock, {
    kind: 'fixture',
    frame: () => ({
      at: wallLife.clock.getWorldPosition(new Vector3()).add(new Vector3(0, 0, 0.088)),
      width: 0.77,
      height: 0.688,
      turn: 0.162,
      pitch: 0.084,
    }),
    words: () =>
      wallLife.utc()
        ? 'Clock: showing UTC. Click for local time'
        : 'Clock: showing local time. Click for UTC',
    poke: () => {
      wallLife.changeZone();
      sounds.extra('glint', wallLife.clock.position.x, 0.62);
    },
  } satisfies Pick);
  pickable(pickOf, wallLife.fan, {
    kind: 'fixture',
    frame: () => ({
      at: wallLife.fan.getWorldPosition(new Vector3()).add(new Vector3(0, 0, 0.055)),
      width: 0.758,
      height: 0.616,
      turn: -0.208,
      pitch: 0.087,
    }),
    words: () =>
      wallLife.boosted()
        ? 'Extractor fan: boost on. Click to return to low speed'
        : 'Extractor fan: click to boost the airflow',
    poke: () => {
      wallLife.boost();
      sounds.extra(wallLife.boosted() ? 'whirr' : 'ratchet', wallLife.fan.position.x, 0.52);
    },
  } satisfies Pick);
  pickable(pickOf, wallLife.pipe, {
    kind: 'fixture',
    frame: () => ({
      at: new Vector3(steamVent.x, steamVent.y + 0.24, wall.z + steamVent.out),
      width: 0.92,
      height: 0.81,
      turn: 0.36,
      pitch: 0.186,
    }),
    words: () => 'Steam valve: it opens when the elevator descends. Click for a puff',
    poke: () => {
      vent('puff');
    },
  } satisfies Pick);
  const haul = haulerModelOf(materials, inks, anisotropy, {
    groundAt,
    hauler: haulerLayout,
    heavy: heavyLayout,
  });
  scene.add(haul.group);
  pickable(pickOf, haul.body, {
    kind: 'fixture',
    frame: () => haulerFrame(world.hauler, world.heavy),
    words: () =>
      world.hauler.driver === null
        ? 'The hauler: it lifts heavy boxes in its beam. Click to honk'
        : 'The hauler, a robot at its controls: click to honk',
    poke: () => {
      honk(world);
    },
  } satisfies Pick);
  pickable(pickOf, haul.crate, {
    kind: 'fixture',
    frame: () => cargoFrame(world.hauler, world.heavy),
    words: () => 'A box of node_modules: far too heavy to lift, it waits for the hauler',
    poke: () => {
      nudge(world);
      sounds.extra('thud', world.heavy.x, 0.6);
    },
  } satisfies Pick);
  const heard = { phase: world.hauler.phase, landings: 0, honkedAt: -10, state: world.heavy.state };
  const flights = drones.map(({ flight }) => flight);
  const blast = blastModel(anisotropy);
  const chargerParts = chargerModel(materials, inks, { charger, pad }, anisotropy);
  pickable(pickOf, chargerParts.group, {
    kind: 'fixture',
    frame: () => {
      let nearest = Infinity;

      for (const robot of world.robots) {
        if (robot.mode !== 'active') continue;
        const { x, z } = robot.body.position;
        nearest = Math.min(nearest, Math.hypot(x - pad.x, z - pad.z));
      }

      return chargeFrame(nearest);
    },
    words: () => {
      const robot = chargerUser(world);

      if (robot === undefined) {
        if (!world.lively) return 'Charging dock: click to test the meter';

        return world.nextCharge <= world.time
          ? 'Charging dock: waiting for a free worker'
          : 'Charging dock: click to call the next worker for a top-up';
      }

      const fill = chargeLevel(robot);
      if (fill === null) return `Charging dock: reserved for ${serial(robot)}`;

      return `Charging dock: ${serial(robot)} at ${Math.round(fill * 100)}%`;
    },
    poke: () => {
      requestCharge(world);
      chargerParts.poke();
      sounds.extra('scan', pad.x, 0.48);
    },
  } satisfies Pick);
  const poolParts = poolModel(materials, pool);
  pickable(pickOf, poolParts.group, {
    kind: 'fixture',
    frame: () => {
      const rider = world.robots.find((robot) => robot.swamFor > 0);
      const height = rider === undefined ? 0 : Math.max(0, rider.body.position.y - 0.4);

      return {
        at: new Vector3(pool.x, rider === undefined ? 0.214 : 0.514 + height * 0.5, pool.z),
        width: rider === undefined ? 2.065 : 2.5,
        height: rider === undefined ? 1.603 : 2 + height * 0.8,
        turn: -0.327,
        pitch: rider === undefined ? 0.71 : 0.561,
      };
    },
    words: () =>
      world.robots.some((robot) => robot.swamFor > 0)
        ? 'Paddling pool: the toy swims around the worker'
        : 'Paddling pool: click the water to call the wind-up duck',
    poke: (point) => {
      const x = (point?.x ?? pool.x) - pool.x;
      const z = (point?.z ?? pool.z) - pool.z;
      const scale = Math.min(
        1,
        (pool.radius - pool.tube - 0.045) / Math.max(0.001, Math.hypot(x, z)),
      );
      const tap = new Vector3(pool.x + scale * x, pool.water + 0.012, pool.z + scale * z);
      poolParts.call(tap, clock, still);

      if (!still) drops.emit(tap, 16, 1.31, 1.62);
      sounds.extra('splash', tap.x, 0.45);
      sounds.extra('squeak', tap.x, 0.52);
    },
  } satisfies Pick);
  scene.add(
    poolParts.group,
    fire.group,
    foam.group,
    firePoint,
    spray.group,
    beacon.group,
    alarmPost,
    mergeParts.group,
    foamPatches.group,
    floorStains.mesh,
    papers.group,
    wallLife.group,
    blast.group,
    chargerParts.group,
  );

  await reach(0.7, 'Waking the robots');
  const robotModels: Array<RobotModel> = world.robots.map((robot) => {
    const model = robotModel(materials, anisotropy, glyphOf, {
      serial: robot.role === 'doctor' ? 'Dr' : `0${robot.id + 1}`,
      mono: inks.mono,
      trade: robot.trade,
      doctor: inks.primary,
      safety: inks.attention,
      feet: robotRadius,
      marks: { colors: harnesses, glyphs: harnessGlyphs },
    });
    dress(model, materials, robot);
    pickable(pickOf, model.root, { kind: 'robot', robot } satisfies Pick);
    scene.add(model.root);

    return model;
  });
  dealHarnesses(robotModels);
  /** Each robot's shell paint, and how hot or sooty it is now. */
  const paints: Array<Paint> = robotModels.map((model) => ({
    base: model.enamel.color.clone(),
    heat: 0,
    soot: 0,
  }));
  /** The visitor's run of tickles now. */
  const tickles: TickleRun = { robot: null, count: 0, at: -10 };
  /** Where a blown robot's blast and its smoke come from, reused. */
  const smokeAt = new Vector3();

  /** Which robots the visitor has seen while the workshop waits, and which are in the picture now. */
  const sighted = { ever: robotModels.map(() => false), now: robotModels.map(() => false) };

  const sightedAt = new Vector3();

  /**
   * While the workshop waits, gives each worker that walks out of sight, out of the picture or
   * behind the shelf, the next harness that no other worker the visitor has seen wears, so the
   * robots at the shelf come back as other agents, and the two of them never wear the same.
   */
  const rotateHarnesses = () => {
    camera.updateMatrixWorld();
    world.robots.forEach((robot, index) => {
      const model = robotModels[index];
      if (model?.badge == null) return;

      const { x, y, z } = robot.body.position;
      sightedAt.set(x, y + robotRadius, z).project(camera);
      const behind = x > shelf.x + shelf.halfDepth && Math.abs(z - shelf.z) < shelf.halfWidth;
      const seen =
        !behind &&
        Math.max(Math.abs(sightedAt.x), Math.abs(sightedAt.y)) < outOfSight &&
        sightedAt.z < 1;

      if (!seen && sighted.now[index] === true) {
        const others = robotModels.filter((_, at) => at !== index && sighted.ever[at] === true);
        model.wear(
          nextHarness(
            model.badge.worn,
            others.map((other) => other.badge?.worn ?? null),
          ),
        );
      }

      sighted.now[index] = seen;

      if (seen) sighted.ever[index] = true;
    });
  };

  /**
   * The lights the robots' lamps share, each given to one of the lamps shining brightest, so the
   * scene's lights never change in number as robots walk in and out of the dark.
   */
  const lampLights = Array.from({ length: sharedLamps }, () => {
    const lamp = headlampLightOf();
    scene.add(lamp, lamp.target);

    return lamp;
  });
  const readAts = robotModels.map((model) => {
    const at = groupOf([], [-0.11, -0.08, -0.02], [0.42, Math.PI, 0]);
    at.scale.setScalar(0.6);
    model.front.add(at);

    return at;
  });
  const poises: Array<Poise> = world.robots.map(poiseOf);

  const toolModels = new Map<Tool, Group>();
  world.tools.forEach((tool) => {
    const model = toolModel(materials, tool.tool);
    pickable(pickOf, model, { kind: 'thing', thing: tool } satisfies Pick);
    toolModels.set(tool, model);
    scene.add(model);
  });

  const crateModels = new Map<Crate, CrateModel>();
  const crateHashes = new Map<Crate, string>();
  const stampCanvas = canvasOf(256, 86);
  drawCacheStamp(stampCanvas.context, inks);
  const stampTexture = textureOf(stampCanvas.canvas, anisotropy);
  const stampInk = new MeshStandardMaterial({
    map: stampTexture,
    emissiveMap: stampTexture,
    emissive: '#ffffff',
    emissiveIntensity: 0.7,
    transparent: true,
    depthWrite: false,
    roughness: 0.6,
  });
  const yard = crateYardOf(renderer, materials, inks, stampInk, world.crates.length);
  scene.add(yard.mesh);
  world.crates.forEach((crate) => {
    const model = yard.crate();
    model.redraw(crate.hash);
    crateHashes.set(crate, crate.hash);
    pickable(pickOf, model.group, { kind: 'thing', thing: crate } satisfies Pick);
    crateModels.set(crate, model);
    scene.add(model.group);
  });

  const upgradeModels = new Map<Upgrade, UpgradeModel>();
  world.upgrades.forEach((upgrade) => {
    const model = upgradeModel(
      materials,
      anisotropy,
      marks[skillIndex.get(upgrade.skill) ?? -1] ?? null,
    );
    pickable(pickOf, model.group, { kind: 'thing', thing: upgrade } satisfies Pick);
    upgradeModels.set(upgrade, model);
    scene.add(model.group);
  });

  pickable(pickOf, fixtures.hopper.group, {
    kind: 'fixture',
    frame: () => hopperFrame(stackOf(world).length),
    words: () => {
      const next = stackOf(world)[0];

      return next === undefined
        ? 'Hopper: the next build rolls in through the wall'
        : `Hopper: ${next.hash} is next. Click to read each build in the stack`;
    },
    poke: () => {
      fixtures.hopper.poke(stackOf(world));
      sounds.extra('scan', hopper.x, 0.52);
    },
  } satisfies Pick);
  pickable(pickOf, fixtures.bin.group, {
    kind: 'fixture',
    frame: seeElevator,
    words: () =>
      world.elevator.phase === 'filling'
        ? `Merge elevator: ${loaded} of ${binHolds} loaded. Click to see the last hash, or press the red button to send them down`
        : mergeWords(),
    poke: () => {
      fixtures.bin.poke();
      sounds.extra('button', bin.x, 0.6);
    },
  } satisfies Pick);

  const fixtureWords: ReadonlyArray<readonly [Object3D, () => string]> = [
    [
      fixtures.loop,
      () => {
        const looping = world.crates.filter((crate) => crate.place === 'looped').length;
        const flaky = Math.round(world.line.flakyShare * 100);

        return looping === 0
          ? `The retry loop: it carries a build that failed on a flaky test back to be checked again. Now ${flaky}% of checks flake`
          : `The retry loop: ${looping} ${looping === 1 ? 'build' : 'builds'} going round again after a flaky test, ${flaky}% of checks flake`;
      },
    ],
    [
      fixtures.belt.group,
      () => {
        const failed = world.crates.some(
          (crate) => crate.place === 'belt' && crate.check === 'failed',
        );
        const waiting =
          world.gateBy === null &&
          world.crates.some((crate) => crate.place === 'belt' && crate.check === 'new');

        const { line } = world;
        const now = `checks take ${minutesOf(line.checkSeconds)} min, ${Math.round(line.flakyShare * 100)}% flaky`;
        if (failed) return `The belt: a build failed at the gate, and waits for a fix. ${now}`;

        return waiting
          ? 'The belt: builds wait at the gate for a robot to check them'
          : `The belt: each build rides through the gate to be checked. Now ${now}`;
      },
    ],
  ];
  fixtureWords.forEach(([object, words]) => {
    pickable(pickOf, object, { kind: 'fixture', words } satisfies Pick);
  });

  world.upgrades.forEach((upgrade) => {
    const port = fixtures.belt.sockets[upgrade.slot];
    const index = skillIndex.get(upgrade.skill);
    if (port === undefined || index === undefined) return;
    const x = slotAt(upgrade.slot);

    pickable(pickOf, port.plate, {
      kind: 'fixture',
      words: () =>
        `Socket ${upgrade.slot + 1} · ${upgrade.skill} · ${upgradeLine(upgrade)}. Click to read the skill`,
      frame: () => ({
        at: new Vector3(x, socket.y + 0.055, socket.z),
        width: 0.79,
        height: 0.578,
        turn: x < belt.gate ? -0.22 : 0.22,
        pitch: 0.289,
      }),
      poke: () => look({ kind: 'book', index }),
    } satisfies Pick);
  });

  pickable(pickOf, fixtures.gate.group, {
    kind: 'fixture',
    frame: () => ({
      at: new Vector3(belt.gate - 0.087, 0.718, belt.z + 0.066),
      width: 1.84,
      height: 1.539,
      turn: -0.792,
      pitch: 0.374,
    }),
    words: () => {
      const crate = atGate(world);
      if (crate === undefined) return 'Inspection gate: click to sweep the empty belt';

      if (crate.check === 'new')
        return world.lively
          ? 'Inspection gate: click to start the waiting check'
          : 'Inspection gate: waiting for an operator';

      if (crate.check === 'checking')
        return `Inspection gate: checking ${crate.hash}. Click to show the hash`;

      return `Inspection gate: ${crate.hash} ${crate.check}`;
    },
    poke: () => {
      const crate = atGate(world);
      fixtures.gate.poke(crate?.check === 'checking' ? crate.hash : undefined);

      if (crate?.check === 'new' && world.lively) startCheck(world, crate);
      else sounds.extra('scan', belt.gate, 0.52);
    },
  } satisfies Pick);

  const sparks = sparksOf(inks.attention, 0.05, 200);
  const embers = sparksOf(inks.conflict, 0.05, 80);
  const dust = sparksOf('#9a9c9c', 0.045, 120);
  const oil = sparksOf('#2a2112', 0.04, 60, NormalBlending);
  const drops = sparksOf('#dff3ff', 0.05, 90, NormalBlending);
  /** A ring on whatever is under what the visitor holds, in the site's blue, so they see where it'll land. */
  const landing = new Mesh(
    new RingGeometry(0.15, 0.19, 40).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({
      color: inks.primary,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    }),
  );
  landing.visible = false;
  landing.renderOrder = 3;
  scene.add(landing);

  const zaps = sparksOf('#a8d8ff', 0.04, 160);
  const code = codeBurstOf(textureOf(codeSheet(inks.mono), 1), 420);
  scene.add(sparks.points, embers.points, dust.points, oil.points, zaps.points, drops.points);
  scene.add(code.points);

  /** The playful drone's laser: a thin red beam, drawn from the drone to the robot it picks on. */
  const laser = new Mesh(
    new CylinderGeometry(1, 1, 1, 8, 1, true),
    new MeshBasicMaterial({
      color: '#ff3b30',
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  laser.visible = false;
  laser.renderOrder = 4;
  scene.add(laser);
  /** The camera drone's flash: a white burst at its lens when the visitor takes a photo, gone in a blink. */
  const flash = new Sprite(
    new SpriteMaterial({
      map: flashGlow(anisotropy),
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  flash.visible = false;
  flash.renderOrder = 5;
  scene.add(flash);
  /** How long the scanner's beam still flares, scanning for the visitor, and the camera's flash still shows, in seconds. */
  const tricks = { flare: 0, flash: 0 };
  const prank: Prank = {
    phase: 'waiting',
    for: 0,
    next: pranking.wait * 0.6 + Math.random() * pranking.more,
    robot: null,
  };
  const speech: Speech = {
    robot: null,
    said: 0,
    for: 0,
    typed: 0,
    width: 0,
    next: speaking.first,
    done: false,
  };
  const yell: Yell = { robot: null, typed: -1, width: 0 };
  const overHead = new Vector3();
  const cracks = cracksOf(anisotropy);

  /** Robots the hammer cracked, shorting: the part it struck, where on it, in its own space, how long they have left to zap, and when they next do. */
  const shorting = new Map<
    Robot,
    { readonly mesh: Mesh; readonly local: Vector3; left: number; next: number }
  >();
  const zapAt = new Vector3();

  /** Zaps each cracked robot's wiring now and then, sparks flying off the crack, till it stops. */
  const crackle = (seconds: number) => {
    shorting.forEach((short, robot) => {
      short.left -= seconds;
      short.next -= seconds;

      if (short.left <= 0) {
        shorting.delete(robot);

        return;
      }

      if (short.next > 0) return;

      short.next = 0.2 + Math.random() * 0.7;
      short.mesh.localToWorld(zapAt.copy(short.local));
      zaps.emit(zapAt, 6 + Math.floor(Math.random() * 6), 1.8, 1.1);
      sounds.extra('zap', zapAt.x);
      const poise = poises[robot.id];
      if (poise !== undefined) poise.squash = Math.max(poise.squash, 0.12);
    });
  };

  const picks: Array<Mesh> = [];
  scene.traverse((child) => {
    const mesh = meshOf(child);
    if (mesh !== null && pickOf.has(mesh)) picks.push(mesh);
  });

  await reach(0.8, 'Lighting the lamps');
  composer.batch();
  await composer.warm().catch(() => undefined);
  await reach(0.93, 'Opening the doors');
  host.appendChild(renderer.domElement);
  Object.assign(renderer.domElement.style, {
    position: 'absolute',
    left: '0',
    pointerEvents: 'none',
  });

  const rest = { position: new Vector3(), target: new Vector3() };

  /** How far the canvas reaches up over the page above the stage, in pixels. */
  let above = 0;
  /** The stage's width and height, in pixels, as last sized. */
  let [stageWidth, stageHeight] = [0, 0];
  /** How far the canvas reaches down over the page below the stage, in pixels: only while a robot is down there. */
  let beneath = 0;
  /**
   * Whether the canvas reaches all the way up, and down over the card below, as it has since
   * something first needed it to; and whether a robot sits on the card, or hops to it, now.
   */
  const reaching = { up: false, down: false, sitting: false };
  const eye = {
    position: new Vector3(),
    target: new Vector3(),
    from: { position: new Vector3(), target: new Vector3() },
    travel: 1,
  };
  let shot: Shot | null = { kind: 'shelf' };
  let orbit = 0;

  /**
   * The stop below the workshop, none of it loaded until the visitor follows a robot down the
   * shaft: its chute, its room and its view through the robot's eyes; how much of it has loaded
   * and whether that failed; the robot that was down there last frame; whether the camera has
   * cut to the lift; how far into the robot's eyes it is, from 0 to 1; its field of view; the
   * flash on the way out; how long the stamp shows; whether the robot is out of sight; and who
   * wears the coat.
   */
  let shaft: ShaftModel | null = null;
  let limboParts: LimboModel<Limbo> | null = null;
  let limboView: LimboView | null = null;
  const limboLoad = { started: false, failed: false, share: 0 };
  const loading = new AbortController();
  let wasBelow: Robot | null = null;
  let underground = false;
  let inEyes = 0;
  let fovNow: number = view.fov;
  let whiteOut = 0;
  let stampShown = 0;
  let eyesOnly = false;
  let freeFor = 0;
  let flapped = 0;
  const coated = new Set<RobotModel>();

  /** Whether the camera looks through the eyes of the robot in the stop below. */
  const inLimbo = () => shot?.kind === 'limbo';

  /** Whether the visitor has come in: until then, the workshop waits in its prelude, the camera square on to the shelf. */
  let entered = false;

  /** The shot the camera goes back to: the whole floor, or the shelf while the workshop waits; down in the stop below, it stays there. */
  const home = (): Shot | null => {
    if (shot?.kind === 'limbo') return shot;

    return entered ? null : { kind: 'shelf' };
  };

  /** Whether the camera is on its home shot. */
  const atHome = () => inLimbo() || (entered ? shot === null : shot?.kind === 'shelf');

  /**
   * Hides the canvas above the stage while the camera is in close on something, so a close-up
   * never draws over the hero, and shows it again at rest, where things lifted over it should be
   * seen; and ends the picture at its foot in the floor's lip while the workshop waits on the
   * shelf, and in a fade into the page otherwise. The page's style eases between them.
   */
  const hideAbove = () => {
    const lipped = !entered && shot?.kind === 'shelf';
    const { style } = renderer.domElement;
    style.setProperty('--workshop-hidden', `${shot === null ? 0 : Math.max(0, above - 24)}px`);
    style.setProperty(
      '--workshop-foot',
      lipped ? `calc(${beneath}px + var(--workshop-lip))` : '0px',
    );
    style.setProperty('--workshop-fade', lipped ? '0px' : `${stageHeight * footFade.over}px`);
  };

  /**
   * Sizes the picture to the stage, with the canvas reaching on up over the page above it: to the
   * page's top once something has been up there, so what the visitor lifts or throws up stays in
   * view over the hero, and until then only a little; and down over the card below once a robot
   * has sat there. While the camera is in a robot's eyes in the stop below, whose room would
   * fill every pixel of both, it reaches up only a little and not down. The camera frames the
   * stage as before and draws the rest above it, off its view.
   */
  const resize = () => {
    const { width, height, top } = host.getBoundingClientRect();
    if (width === 0 || height === 0) return;

    const room = Math.round(Math.min(reachesUp, Math.max(0, top + window.scrollY)));
    above = reaching.up && !eyesOnly ? room : Math.min(room, canvasReach.rest);
    const seat = reaching.down && !eyesOnly ? page.seat() : null;
    const seated = seat === null ? 0 : Math.max(0, Math.round(seat.y + canvasReach.under - height));
    beneath = eyesOnly ? 0 : Math.max(seated, canvasReach.foot);
    const foot =
      seated > 0
        ? '#000'
        : footFade.stops
            .map(
              ([share, shown]) =>
                `rgb(0 0 0 / ${shown}) calc(100% - var(--workshop-foot) - var(--workshop-fade) * ${share})`,
            )
            .join(', ');
    [stageWidth, stageHeight] = [width, height];
    yell.width = 0;
    renderer.setSize(width, height + above + beneath, false);
    composer.setSize(width, height + above + beneath);
    Object.assign(renderer.domElement.style, {
      width: `${width}px`,
      height: `${height + above + beneath}px`,
      top: `${-above}px`,
      maskImage: `linear-gradient(to bottom, transparent var(--workshop-hidden), #000 calc(var(--workshop-hidden) + ${above > 0 ? Math.min(96, above * 0.4) : height * 0.06}px), ${foot})`,
    });
    hideAbove();
    camera.aspect = width / height;
    camera.fov = view.fov;
    fovNow = view.fov;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    const fitted = restOf(camera);
    rest.position.copy(fitted.position);
    rest.target.copy(fitted.target);
    const strolls = [-1, 3].flatMap((z) => [0, 1.2].map((y) => seenAt(camera, z, y)));
    world.offstage = Math.min(roam.halfWidth - 2, Math.max(...strolls) + 0.6);
    const lift = Math.min(peekAt.most, room * peekAt.share);
    outingReach.peeks.forEach((peek, index) => {
      peek
        .set((index * 2 - 1) * peekAt.across, 1 + (2 * lift) / height, 0.5)
        .unproject(camera)
        .sub(camera.position);
      peek.multiplyScalar((peekAt.depth - camera.position.z) / peek.z).add(camera.position);
    });
    outingReach.edge = seenAt(camera, peekAt.depth, 2.2) + 1.5;
    camera.setViewOffset(width, height, 0, -above, width, height + above + beneath);
    camera.updateProjectionMatrix();

    if (shot === null && eye.travel >= 1) {
      eye.position.copy(rest.position);
      eye.target.copy(rest.target);
    }
  };

  resize();

  /** Whether a robot is falling down the chute to the stop below. */
  const falling = () => world.below !== null && world.limbo.rider?.act === 'falling';

  /** Where what the camera follows or looks at is this frame, and how big it is, to frame it by. */
  const subjectOf = (close: Exclude<Shot, { kind: 'book' | 'limbo' | 'equipment' }>) => {
    // Only widen a close-up the visitor chose. Keep both grips in view through the exchange.
    const delivery = deliveries.active;

    if (delivery !== null && delivery.second !== null && courier !== undefined) {
      const { first, second, phase, time, crate } = delivery;
      const near = courier.flight.position.distanceTo(delivery.course) < 0.74;
      const following =
        (close.kind === 'robot' && (close.robot === first.robot || close.robot === second.robot)) ||
        (close.kind === 'thing' && close.thing === crate) ||
        (close.kind === 'drone' && drones[close.index] === courier && near);

      if (
        following &&
        first.robot.job[0] === first.wait &&
        second.robot.job[0] === second.wait &&
        phase !== 'fetch' &&
        (phase !== 'approach' || near)
      ) {
        const a = first.robot.body.position;
        const b = second.robot.body.position;
        let high = 1;
        if (phase === 'caught') high = 1 - eased(time / 0.65);

        if (phase === 'pass') high = 0;
        const at = new Vector3((a.x + b.x) / 2, 0.53 + 0.46 * high, (a.z + b.z) / 2);

        return { at, size: Math.max(0.6 + 0.46 * high, 0.84 / camera.aspect) };
      }
    }

    switch (close.kind) {
      case 'robot': {
        const { x, y, z } = close.robot.body.position;
        const step = close.robot.job[0];

        if (step?.do === 'highFive' && close.robot.motion === 'highFive') {
          const other = step.partner.body.position;
          const t = close.robot.motionFor;
          const share = eased(t / 0.35) * eased((1 - t) / 0.3);
          const at = new Vector3(x, y + 0.19, z);
          at.x += (other.x - x) * 0.5 * share;
          at.z += (other.z - z) * 0.5 * share;

          return { at, size: Math.max(0.83 - 0.18 * share, 0.79 / camera.aspect) };
        }

        if (close.robot.mode === 'sinking') {
          if (y > stop.chute.entry) return { at: new Vector3(x, y + 0.131, z), size: 1.15 };

          return {
            at: new Vector3(x + chuteShot.aside, y + 0.106, z),
            size: Math.max(0.85, 0.974 / camera.aspect),
          };
        }

        const rider = world.limbo.rider;

        if (close.robot.mode === 'below' && rider?.act === 'falling') {
          const inTube = eased((rider.position.y - 0.67) / 3.16);
          const lead = still ? 0 : Math.min(0.156, -rider.velocity.y * 0.017);
          const aside = chuteShot.aside * inTube;

          return {
            at: new Vector3(x + aside, y + 0.146 - lead, z),
            size: Math.max(0.85 + 0.14 * (1 - inTube), 0.974 / camera.aspect),
          };
        }

        if (close.robot.mode === 'active') return { at: new Vector3(x, y + 0.19, z), size: 0.83 };

        if (close.robot.mode === 'below' && rider?.act === 'down')
          return { at: new Vector3(x, y + 0.09 * eased(rider.for), z), size: 0.972 };

        return { at: new Vector3(x, y + 0.12, z), size: 1.15 };
      }

      case 'drone': {
        const flight = drones[close.index]?.flight;

        return { at: flight?.position.clone() ?? new Vector3(), size: 0.42 };
      }

      case 'thing': {
        const { x, y, z } = close.thing.body.position;

        return { at: new Vector3(x, y, z), size: 0.7 };
      }

      case 'radio':
        return {
          at: radioParts.group.getWorldPosition(new Vector3()).add(new Vector3(0, 0.16, 0)),
          size: 0.8,
        };
      case 'shelf':
        return {
          at: shelfView.at,
          size: Math.max(shelfView.across / camera.aspect, shelfView.tall * shelfFill),
        };
      case 'place':
        return { at: close.at, size: Math.max(0.8, Math.min(6, close.size)) };
      case 'note':
        return { at: papers.readAt(close.index), size: noteHeld.frame };
    }
  };

  /** How much of the view's height a close shot fills: all of it for a note held up to read, more for a place or the shelf than for what moves. */
  const fillOf = (next: Shot) => {
    if (next.kind === 'note') return 1;

    return next.kind === 'place' || next.kind === 'shelf' ? closeUp.place : closeUp.fill;
  };

  /** How steeply the camera looks down in a close shot: less on the shelf, square on, on a note at the lean it's held up at, and hardly at all on a robot falling down the chute to the stop below. */
  const pitchOf = (next: Shot) => {
    if (next.kind === 'note') return noteHeld.pitch;

    if (next.kind === 'place') return next.pitch ?? closeUp.pitch;

    if (next.kind === 'drone') return 0.2;

    if (next.kind === 'robot' && next.robot.mode === 'active') return 0.254;

    const rider = world.limbo.rider;
    if (next.kind === 'robot' && next.robot.mode === 'sinking')
      return next.robot.body.position.y > stop.chute.entry ? 0.416 : 0.121;

    if (next.kind === 'robot' && next.robot.mode === 'below' && rider !== null) {
      if (rider.act === 'falling') return 0.061 + 0.252 * eased((4.95 - rider.position.y) / 4.6);

      if (rider.act === 'down') return 0.313 + 0.081 * eased(rider.for / 0.46);
    }

    return next.kind === 'shelf' ? close.pitch : closeUp.pitch;
  };

  const aim = () => {
    if (shot === null) return { position: rest.position.clone(), target: rest.target.clone() };

    if (shot.kind === 'limbo') {
      const rider = world.limbo.rider;
      if (rider === null || limboView === null)
        return { position: rest.position, target: rest.target };

      return limboView.eye(rider, clock);
    }

    if (shot.kind === 'equipment') {
      // Keep the floor still under the pointer until the visitor lets go of this bench.
      if (
        shot.pick.kind === 'station' &&
        drag?.kind === 'station' &&
        drag.index === shot.pick.index
      )
        return eye;

      return equipmentEye(shot.frame(), camera, orbit, rest);
    }

    if (shot.kind === 'robot' && shot.robot === world.hauler.driver)
      return equipmentEye(haulerFrame(world.hauler, world.heavy), camera, orbit, rest);

    const dropping =
      shot.kind === 'robot' && (shot.robot.mode === 'below' || shot.robot.mode === 'sinking');
    const turn = dropping ? Math.max(-0.37, Math.min(0.37, orbit)) : orbit;
    const rider = world.limbo.rider;
    const coast =
      !still && dropping && rider?.act === 'falling' ? 0.1 * Math.sin(3.07 * rider.for) : 0;
    const turned = (shot.kind === 'shelf' ? shelf.turn : 0) + turn + coast;
    const front = new Vector3(Math.sin(turned), 0, Math.cos(turned));
    const right = new Vector3(Math.cos(turned), 0, -Math.sin(turned));
    const wide = camera.aspect > 1.4;

    if (shot.kind === 'book') {
      const book = shelfParts.books[shot.index];
      if (book === undefined) return { position: rest.position, target: rest.target };

      const facing = shelf.turn + orbit;
      const target = book.group
        .getWorldPosition(new Vector3())
        .add(
          new Vector3(Math.cos(facing), 0, -Math.sin(facing)).multiplyScalar(
            wide ? close.aside : 0,
          ),
        );
      const position = target
        .clone()
        .add(
          new Vector3(Math.sin(facing), 0, Math.cos(facing)).multiplyScalar(
            Math.cos(close.pitch) * close.distance,
          ),
        )
        .add(new Vector3(0, Math.sin(close.pitch) * close.distance, 0));

      return { position, target };
    }

    const { at, size } = subjectOf(shot);
    const fill = fillOf(shot);
    const distance = size / (2 * Math.tan((view.fov * Math.PI) / 360)) / fill;
    const target = at
      .clone()
      .addScaledVector(right, shot.kind === 'radio' && wide ? size * 0.55 : 0);
    const pitch = pitchOf(shot);
    const position = target
      .clone()
      .addScaledVector(front, Math.cos(pitch) * distance)
      .add(new Vector3(0, Math.sin(pitch) * distance, 0));

    return { position, target };
  };

  /** Starts the camera's travel to the shot now set; while `still`, it's there at once, with no flight. */
  const travelTo = () => {
    eye.from.position.copy(eye.position);
    eye.from.target.copy(eye.target);
    eye.travel = 0;

    if (!still) return;

    const goal = aim();
    eye.travel = 1;
    eye.position.copy(goal.position);
    eye.target.copy(goal.target);
  };

  const opening = aim();
  eye.position.copy(opening.position);
  eye.target.copy(opening.target);

  /** A moving machine stays the same pick even when its middle and size change. */
  const sameShot = (was: Shot | null, next: Shot) => {
    if (was === null) return false;

    switch (next.kind) {
      case 'book':
        return was.kind === 'book' && was.index === next.index;
      case 'note':
        return was.kind === 'note' && was.index === next.index;
      case 'robot':
        return was.kind === 'robot' && was.robot === next.robot;
      case 'drone':
        return was.kind === 'drone' && was.index === next.index;
      case 'thing':
        return was.kind === 'thing' && was.thing === next.thing;
      case 'radio':
        return was.kind === 'radio';
      case 'shelf':
        return was.kind === 'shelf';
      case 'limbo':
        return was.kind === 'limbo';
      case 'equipment':
        return was.kind === 'equipment' && was.pick === next.pick;
      case 'place':
        return was.kind === 'place' && was.at.distanceTo(next.at) < 0.05;
    }
  };

  /** What a place the camera looks at closely is called: a station's name, the switch box, or the name a fixed part's tip opens with. */
  const placeWords = (pick: Pick) => {
    if (pick.kind === 'switch') return 'The switch box';

    if (pick.kind === 'station') {
      const kind = world.stations[pick.index]?.kind;

      return kind === undefined ? 'Close up' : benchWords[kind];
    }

    if (pick.kind !== 'fixture') return 'Close up';

    const words = pick.words();
    const [name] = words.split(':');
    if (name !== undefined && name !== words) return name;

    return words.length < 40 ? words : 'Close up';
  };

  /** The display a pick shows, if it has one: ci-doctor's console's hologram and its glass deck. */
  const displayOf = (pick: Pick) =>
    pick.kind === 'station' ? (stationModels[pick.index]?.display ?? undefined) : undefined;

  /**
   * The middle and size of everything that shows a pick, of the switch box for any of its levers,
   * or of ci-doctor's hologram for its console, and its name. On a wide view, width counts for
   * less, so a wide thing fills the view's width as a tall one fills its height.
   */
  const placeOf = (pick: Pick): Shot => {
    const box = new Box3();
    const display = displayOf(pick);
    if (pick.kind === 'switch') box.setFromObject(lamps.box);
    else if (display !== undefined) box.setFromObject(display.hologram);
    else
      pickOf.forEach((each, object) => {
        if (each === pick && object instanceof Mesh && object.visible) box.expandByObject(object);
      });

    const size = box.getSize(new Vector3());

    return {
      kind: 'place',
      at: box.getCenter(new Vector3()),
      size: Math.max(size.x * Math.min(1, 1.6 / camera.aspect), size.y * 1.3, size.z),
      words: placeWords(pick),
    };
  };

  /** The shot that looks closely at what a pick is on: following what moves, the radio, the whole shelf square on, or the place it's on. */
  const shotOf = (pick: Pick): Shot => {
    switch (pick.kind) {
      case 'book':
        return { kind: 'book', index: pick.index };
      case 'note':
        return { kind: 'note', index: pick.index };
      case 'robot':
        return { kind: 'robot', robot: pick.robot };
      case 'drone':
        return { kind: 'drone', index: pick.index };
      case 'thing':
        return { kind: 'thing', thing: pick.thing };
      case 'radio':
        return { kind: 'radio' };
      case 'switch':
        return placeOf(pick);
      case 'station': {
        const kind = world.stations[pick.index]?.kind;
        const model = stationModels[pick.index];
        if (kind === undefined || model === undefined) return placeOf(pick);

        if (kind === 'hub') {
          const display = model.display;
          if (display === null) return placeOf(pick);
          const { hologram, overlord } = display;

          return {
            kind: 'equipment',
            pick,
            frame: () =>
              consoleFrame(
                hologram,
                overlord.away() ? 0 : overlord.scale(),
                model.group.rotation.y,
              ),
          };
        }

        return { kind: 'equipment', pick, frame: () => benchFrame(kind, model.group) };
      }

      case 'fixture':
        if (pick.frame !== undefined) return { kind: 'equipment', pick, frame: pick.frame };

        return pick === shelfPick ? { kind: 'shelf' } : placeOf(pick);
    }
  };

  /** The radio as its controls show it while the camera is close on it, told to the page when it changes. */
  let toldRadio = '';
  const tellRadio = () => {
    const playing = sounds.on() && sounds.music.on();
    const track = sounds.music.track();
    const told = shot?.kind === 'radio' ? `${track}:${playing}` : '';
    if (told === toldRadio) return;

    toldRadio = told;
    onRadio(told === '' ? null : { tracks: trackNames, track, playing });
  };

  /** Takes the camera close to a shot, or back to the whole floor, and tells the page. */
  const look = (next: Shot | null) => {
    const wasBook = shot?.kind === 'book' ? shot.index : null;
    const nowBook = next?.kind === 'book' ? next.index : null;
    const sheet = [next, shot].find((each) => each?.kind === 'note');
    if (sheet?.kind === 'note') sounds.extra('rustle', papers.readAt(sheet.index).x);
    else if (next !== null)
      sounds.extra('button', next.kind === 'book' || next.kind === 'shelf' ? shelf.x : 0);

    shot = next;
    orbit = 0;
    travelTo();
    hideAbove();

    if (wasBook !== nowBook) onFocus(nowBook);
    tellRadio();
  };

  const focus = (index: number | null) => {
    if (index === null ? atHome() : shot?.kind === 'book' && shot.index === index) return;

    look(index === null ? home() : { kind: 'book', index });
  };

  /** Whether a pick is the fire extinguisher, hanging by the shelf, which the visitor can take down and spray while the workshop waits. */
  const extinguishing = (pick: Pick | null) =>
    pick?.kind === 'thing' && pick.thing.kind === 'tool' && pick.thing.tool === 'extinguisher';

  /** Whether the visitor can point at a pick now: anything once in; while the workshop waits, the books, the shelf, the robots, the drone playing round it and the fire extinguisher. A robot taking the overlord over is never one. */
  const usable = (pick: Pick) => {
    if (pick.kind === 'robot') return !takingOver(pick.robot);

    return (
      (entered && (pick.kind !== 'station' || risen(pick.index))) ||
      pick.kind === 'book' ||
      pick === shelfPick ||
      extinguishing(pick) ||
      (pick.kind === 'drone' && pick.index === playful)
    );
  };

  const raycaster = new Raycaster();
  raycaster.layers.enable(stagedLayer);
  const pointer = new Vector2();
  const pickAt = (event: PointerEvent): { pick: Pick; point: Vector3 } | null => {
    const box = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      -((event.clientY - box.top) / box.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(picks, false).find((each) => {
      const pick = pickOf.get(each.object);

      return pick !== undefined && usable(pick) && inSight(each.object);
    });
    const pick = hit === undefined ? undefined : pickOf.get(hit.object);

    return hit === undefined || pick === undefined ? null : { pick, point: hit.point };
  };

  const onPlane = (event: PointerEvent, height: number) => {
    const box = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      -((event.clientY - box.top) / box.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);

    return raycaster.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -height), new Vector3());
  };

  const backWall = new Plane(new Vector3(0, 0, 1));

  /**
   * Where the pointer holds something: on the level `height` over the floor while that lies over the
   * bench, and past the bench's back edge up the upright there, so dragging toward the top of the
   * page lifts it into the air, over the hero.
   */
  const heldPoint = (event: PointerEvent, height: number) => {
    const back = -bench.halfDepth + 0.4;
    const level = onPlane(event, height);
    if (level !== null && level.z >= back) return level;

    backWall.constant = -back;
    const up = raycaster.ray.intersectPlane(backWall, new Vector3());
    if (up === null) return level;

    up.y = Math.min(liftMost, Math.max(height, up.y));

    return up;
  };

  type Drag =
    | {
        readonly kind: 'body';
        readonly robot: Robot | null;
        readonly thing: Thing | null;
        readonly trail: Array<{ at: number; point: Vector3 }>;
      }
    | {
        readonly kind: 'station';
        readonly index: number;
        readonly offset: Vector3;
        readonly trail: Array<{ at: number; point: Vector3 }>;
      }
    | {
        readonly kind: 'drone';
        readonly index: number;
        readonly height: number;
        readonly trail: Array<{ at: number; point: Vector3 }>;
      }
    | { readonly kind: 'orbit'; readonly from: number; readonly orbit: number }
    | { readonly kind: 'look'; x: number; y: number };

  let press: {
    id: number;
    x: number;
    y: number;
    at: number;
    pick: Pick | null;
    point: Vector3 | null;
  } | null = null;
  let drag: Drag | null = null;
  let hovered: Pick | null = null;

  /** Where the visitor's pointer, or what they hold, is over the floor, and when it last moved, by the scene's clock. */
  const pointer3 = new Vector3();
  let pointedAt = -10;

  /** Notes where the visitor's pointer is over the floor, for robots near to look at. */
  const hovering = (at: Vector3) => {
    pointer3.copy(at);
    pointedAt = clock;
  };

  /** The robot the pointer rests on and for how long, in seconds; when each robot last waved back at it; and when each last took fright at a tool. */
  let rests: Robot | null = null;
  let restsFor = 0;
  const wavedAt = new Map<Robot, number>();
  const frightAt = new Map<Robot, number>();

  /**
   * Robots notice the visitor: one the pointer rests on a while turns and waves, once in a while;
   * and one the visitor brings the hammer near cowers, or puts its hands up to the extinguisher's
   * horn when no money burns.
   */
  const notice = (seconds: number) => {
    const robot = hovered?.kind === 'robot' && drag === null ? hovered.robot : null;
    if (robot !== rests) restsFor = 0;

    rests = robot;
    restsFor += seconds;
    const rested = robot !== null && clock - (wavedAt.get(robot) ?? -100) >= noticing.again;

    if (robot !== null && rested && restsFor >= noticing.waves && calm(robot)) {
      wavedAt.set(robot, clock);
      treat(robot, 'pose', { x: camera.position.x, z: camera.position.z });
    }

    const tool = drag?.kind === 'body' && drag.thing?.kind === 'tool' ? drag.thing : null;
    const fright = tool === null ? undefined : threats.get(tool.tool);
    if (tool === null || fright === undefined || world.fire.level > 0) return;

    const { x, z } = tool.body.position;

    for (const each of world.robots) {
      const { position } = each.body;
      const near = Math.hypot(position.x - x, position.z - z) < noticing.wary;
      const rested = clock - (frightAt.get(each) ?? -100) >= noticing.rests;
      if (!near || !rested || !calm(each) || each.caked) continue;

      frightAt.set(each, clock);
      treat(each, fright, { x, z });
    }
  };

  /** Whether a robot is on its feet and in the middle of no reaction, free to take a new one. */
  const calm = (robot: Robot) =>
    robot.mode === 'active' &&
    robot.job[0]?.do !== 'react' &&
    !robot.job.some((step) => step.do === 'delivery');

  /**
   * Where a robot looks this frame, or null for where its pose looks: at the camera when the
   * pointer is on it or the page rushes by; at what it glances at; or at the pointer, or what the
   * visitor carries, when that moved lately near it.
   */
  const gazeOf = (robot: Robot) => {
    if (robot.mode !== 'active') return null;

    const step = robot.job[0];

    if (step?.do === 'work' && step.at.on === 'book' && robot.motion === 'reach') {
      const book = shelfParts.books[step.at.book];
      if (book !== undefined) return book.hit.getWorldPosition(gazeAt);
    }

    if (step?.do === 'highFive') {
      const at = step.partner.body.position;

      return gazeAt.set(at.x, at.y + 0.33, at.z);
    }

    const delivery = deliveries.active;

    if (delivery !== null && robot.job[0]?.do === 'delivery') {
      const { first, second, phase, time, crate } = delivery;
      const partner = first.robot === robot ? second : first;

      if (
        partner !== null &&
        ((phase === 'caught' && time > 0.36) || (phase === 'pass' && time > 0.68))
      ) {
        const at = partner.robot.body.position;

        return gazeAt.set(at.x, at.y + 0.33, at.z);
      }

      if (crate !== null) return gazeAt.copy(crate.body.position);

      if (courier !== undefined) return courier.flight.position;
    }

    const picked = hovered?.kind === 'robot' && hovered.robot === robot;
    if (picked || ties.rushed > 0) return camera.position;

    if (robot.glance !== null) return gazeAt.set(robot.glance.x, 0, robot.glance.z);

    const { position } = robot.body;
    const near = Math.hypot(pointer3.x - position.x, pointer3.z - position.z) < noticing.near;

    return !still && near && clock - pointedAt < noticing.forgets ? pointer3 : null;
  };

  const gazeAt = new Vector3();

  /** ci-doctor's rubber duck squeaks when the visitor clicks ci-doctor, which bounces. */
  const squeak = (robot: Robot) => {
    if (robot.role !== 'doctor' || robot.mode !== 'active') return;

    sounds.extra('squeak', robot.body.position.x);
    const poise = poises[robot.id];
    if (poise !== undefined) poise.squash = Math.max(poise.squash, 0.35);
  };

  let pointed: number | null = null;

  /** What the soft blue outline is round: what the visitor holds, or else what the pointer is on. */
  let outlined: Pick | null = null;
  const outlineOf = (pick: Pick | null) => {
    if (pick === outlined) return;

    outlined = pick;
    const objects: Array<Object3D> = [];
    if (pick !== null)
      pickOf.forEach((each, object) => {
        if (each === pick && object instanceof Mesh && object.visible) objects.push(object);
      });
    composer.outline(objects);
  };

  /**
   * Whether the camera is close on what the pointer is on, the only time its tip shows: the same
   * robot, drone, thing, book or the radio, or a part of the place the camera looks at.
   */
  const focusedOn = (hit: { pick: Pick; point: Vector3 } | null) => {
    if (hit === null || shot === null) return false;

    if (shot.kind === 'place') return hit.point.distanceTo(shot.at) < shot.size * 0.8;

    if (shot.kind === 'equipment') {
      const { at, height } = shot.frame();

      return shot.pick === hit.pick || hit.point.distanceTo(at) < height * 0.7;
    }

    if (shot.kind === 'shelf') return hit.pick.kind === 'book';

    switch (hit.pick.kind) {
      case 'switch':
      case 'station':
      case 'fixture':
        return false;
      case 'robot':
      case 'drone':
      case 'thing':
      case 'book':
      case 'note':
      case 'radio':
        return sameShot(shot, shotOf(hit.pick));
    }
  };

  /** Holds a point on the floor, `margin` in from its front and back and from `halfWidth` either way: the bench's ends unless told further. */
  const clampToBench = (point: Vector3, margin: number, halfWidth: number = bench.halfWidth) => {
    point.x = Math.max(-halfWidth + margin, Math.min(halfWidth - margin, point.x));
    point.z = Math.max(-bench.halfDepth + margin, Math.min(bench.halfDepth - margin, point.z));

    return point;
  };

  /**
   * What the visitor is doing with what they hold, pressing F: the use, how long it has played, how
   * many of its beats it has played, and whether F was pressed again before it ended, to play it
   * once more. The spray plays while F is down.
   */
  let using: { use: Use; for: number; beats: number; again: boolean } | null = null;
  let pressing = false;

  /**
   * How far time has slowed, from 0 to 1, as `slow-time.ts` says, and the coated robot that slowed
   * it, which holds its arm out till time is back, though the visitor has dropped it.
   */
  let slowed = 0;
  let slowedBy: Robot | null = null;

  /** What the visitor can do with what they hold, or null when they hold nothing, or a bench. */
  const heldUse = (): Use | null => {
    if (drag?.kind === 'drone') return droneUses[drones[drag.index]?.kind ?? 'scanner'];

    if (drag?.kind !== 'body') return null;

    if (drag.robot !== null) return slowsTime(drag.robot, still) ? 'slow' : 'tickle';

    if (drag.thing === null) return null;

    return drag.thing.kind === 'tool' ? toolUses[drag.thing.tool] : 'shake';
  };

  /** Whether the visitor holds time back now: F down, and the coated robot in hand. */
  const holdingTime = () => pressing && heldUse() === 'slow';

  /** How much of the ring round the key's hint is drawn, in two-hundredths, as last written to the page. */
  let ringDrawn = -1;

  /** Draws the ring round the key's hint as far as time has slowed, writing to the page only what changed. */
  const showRing = () => {
    const drawn = Math.round(slowed * 200);
    if (drawn === ringDrawn) return;

    ringDrawn = drawn;
    hintRing.style.strokeDashoffset = String(1 - drawn / 200);
    hintRing.style.visibility = drawn > 0 ? 'visible' : 'hidden';
  };

  /**
   * Moves slow time on by `real` seconds of the visitor's time, toward slowest while they hold it
   * back and back up once they don't: F let go, the robot dropped, the window losing the keyboard,
   * or the robot set on taking the overlord over. The ring and the sounds follow it.
   */
  const slowTime = (real: number) => {
    const holding = holdingTime();
    if (holding && drag?.kind === 'body') slowedBy = drag.robot;

    slowed = slowOn(slowed, holding, real);

    if (slowed === 0) slowedBy = null;

    showRing();
    sounds.slow(rateAt(slowed));
  };

  /** Brings time back at once, where no frame comes to ease it back: the tab hidden, or the workshop resting. */
  const timeBack = () => {
    pressing = false;
    slowed = 0;
    slowedBy = null;
    showRing();
    sounds.slow(1);
  };

  /**
   * How the coated robot holds time back this frame: its arm as far out as time has slowed, and
   * turned all but side on to the camera, so its arm and open hand show beside its body.
   */
  const haltOf = (robot: Robot): Halt => {
    const { x, z } = robot.body.position;

    return {
      arm: armAt(slowed),
      facing: Math.atan2(camera.position.x - x, camera.position.z - z) + haltTurn,
    };
  };

  /** Whether a pick is what the visitor holds. */
  const isHeld = (pick: Pick) =>
    drag?.kind === 'body' &&
    ((pick.kind === 'robot' && pick.robot === drag.robot) ||
      (pick.kind === 'thing' && pick.thing === drag.thing));

  const below = new Raycaster();
  below.layers.enable(stagedLayer);
  const straightDown = new Vector3(0, -1, 0);
  const reachAt = new Vector3();

  /**
   * What's straight under a point, past what the visitor holds and the drones: the first thing a
   * pointer could pick there, and where its top is; or the floor, and where it is.
   */
  const under = (at: Vector3): Under => {
    below.set(at, straightDown);

    for (const hit of below.intersectObjects(picks, false)) {
      const pick = pickOf.get(hit.object);
      if (pick !== undefined && pick.kind !== 'drone' && !isHeld(pick) && inSight(hit.object))
        return { pick, point: hit.point };
    }

    return { pick: null, point: new Vector3(at.x, groundAt(at.x), at.z) };
  };

  /** The share of the way through its press the visitor's use is, or 0 for the spray, which has no press. */
  const shareOf = ({ use, for: played }: { use: Use; for: number }) =>
    plays[use].lasts > 0 ? Math.min(1, played / plays[use].lasts) : 0;

  /**
   * Shows the key's hint above and right of the pointer, clear of what's held and what's under it,
   * with the use in a word, while the visitor holds something to use with a mouse or a pen; a
   * finger has no key to press, so it's hidden for one.
   */
  const showHint = (event: PointerEvent) => {
    const use = heldUse();

    if (use === null || event.pointerType === 'touch') {
      hint.hidden = true;

      return;
    }

    const box = host.getBoundingClientRect();
    hint.hidden = false;

    hintWords.textContent = plays[use].words;
    hint.style.transform = `translate(${event.clientX - box.left + 38}px, ${event.clientY - box.top - 40}px)`;
  };

  const startDrag = (pick: Pick, point: Vector3) => {
    outlineOf(pick);

    if (pick.kind === 'robot') {
      grab(world, pick.robot);
      sounds.extra('grab', pick.robot.body.position.x);
      drag = { kind: 'body', robot: pick.robot, thing: null, trail: [] };
    } else if (pick.kind === 'thing') {
      const { thing } = pick;
      snatch(world, thing);
      drag = { kind: 'body', robot: null, thing, trail: [] };
    } else if (pick.kind === 'drone') {
      const flight = drones[pick.index]?.flight;
      if (flight === undefined || flight.mode === 'wrecked') return;

      flight.mode = 'held';
      flight.modeFor = 0;
      sounds.extra('grab', flight.position.x);
      drag = {
        kind: 'drone',
        index: pick.index,
        height: Math.max(0.9, flight.position.y),
        trail: [{ at: performance.now(), point: flight.position.clone() }],
      };
    } else if (pick.kind === 'station') {
      const station = world.stations[pick.index];
      if (station === undefined) return;

      station.lifted = true;

      if (shot?.kind === 'equipment' && shot.pick === pick) eye.travel = 1;
      lift(world, pick.index);
      replan(world);
      slides.delete(pick.index);
      drag = {
        kind: 'station',
        index: pick.index,
        offset: new Vector3(
          station.station.block.x - point.x,
          0,
          station.station.block.z - point.z,
        ),
        trail: [],
      };
    }

    tip.hidden = true;
    host.style.cursor = 'grabbing';
  };

  const settleStation = (index: number) => {
    const station = world.stations[index];
    if (station === undefined) return;

    const others = [
      ...fixedBlocks,
      ...blocksOf(world.stations).filter((block) => block !== station.station.block),
    ];
    const overlaps = (block: Block) =>
      others.some(
        (other) =>
          Math.hypot(block.x - other.x, block.z - other.z) <
          Math.hypot(block.halfWidth + other.halfWidth, block.halfDepth + other.halfDepth) * 0.62 +
            0.15,
      );
    let block = station.station.block;

    for (let ring = 0; ring < 40 && overlaps(block); ring++) {
      const angle = ring * 2.4;
      const reach = 0.2 + ring * 0.08;
      block = {
        ...station.station.block,
        x: station.station.block.x + Math.cos(angle) * reach,
        z: station.station.block.z + Math.sin(angle) * reach,
      };
      const edge = Math.max(block.halfWidth, block.halfDepth) + 0.15;
      block = {
        ...block,
        x: Math.max(-roam.halfWidth + edge, Math.min(roam.halfWidth - edge, block.x)),
        z: Math.max(-bench.halfDepth + edge, Math.min(bench.halfDepth - edge, block.z)),
      };
    }

    station.station = { block, spot: workSpot(block, station.index === 0 ? 'beside' : 'behind') };
    station.lifted = false;
    replan(world);

    for (const robot of world.robots) {
      if (robot.mode !== 'active' || !inside(block, robot.body.position, robot.body.radius))
        continue;

      fling(world, robot, {
        x: (robot.body.position.x - block.x) * 3,
        y: 3,
        z: (robot.body.position.z - block.z) * 3 + 0.5,
      });
    }
  };

  /** The robot nearest under a tool the visitor holds that could take it: one at work with its hands free, close by. */
  const takerOf = (tool: Tool) => {
    const { x, z } = tool.body.position;
    let taker: Robot | null = null;
    let nearest = 0.75;

    for (const robot of world.robots) {
      if (robot.mode !== 'active' || robot.carrying !== null || bookHeldOf(robot) > 0) continue;

      const distance = Math.hypot(robot.body.position.x - x, robot.body.position.z - z);
      if (distance >= nearest) continue;

      taker = robot;
      nearest = distance;
    }

    return taker;
  };

  /** How fast the pointer was going as the visitor let go, from the last tenth of a second of its trail. */
  const flungOf = (trail: ReadonlyArray<{ at: number; point: Vector3 }>) => {
    const now = performance.now();
    const recent = trail.filter((sample) => now - sample.at < 110);
    const [first, last] = [recent[0], recent.at(-1)];
    const span = first !== undefined && last !== undefined ? (last.at - first.at) / 1000 : 0;

    return first !== undefined && last !== undefined && span > 0.01
      ? last.point.clone().sub(first.point).divideScalar(span)
      : new Vector3();
  };

  /** Benches the visitor threw, sliding across the floor and off the platform as far as robots roam, by how fast each goes. */
  const slides = new Map<number, { x: number; z: number }>();

  /** Slides each thrown bench on, slowing, stopping at the bench's back and front and where robots stop roaming, and settles it once it stops. */
  const slideStations = (seconds: number) => {
    slides.forEach((velocity, index) => {
      const station = world.stations[index];

      if (station === undefined) {
        slides.delete(index);

        return;
      }

      const block = station.station.block;
      const edge = Math.max(block.halfWidth, block.halfDepth) + 0.15;
      const x = block.x + velocity.x * seconds;
      const z = block.z + velocity.z * seconds;
      const keptX = Math.max(-roam.halfWidth + edge, Math.min(roam.halfWidth - edge, x));
      const keptZ = Math.max(-bench.halfDepth + edge, Math.min(bench.halfDepth - edge, z));
      if (keptX !== x) velocity.x *= -0.3;

      if (keptZ !== z) velocity.z *= -0.3;

      const slowing = Math.exp(-2.6 * seconds);
      velocity.x *= slowing;
      velocity.z *= slowing;
      const moved = { ...block, x: keptX, z: keptZ };
      station.station = { block: moved, spot: workSpot(moved, index === 0 ? 'beside' : 'behind') };

      if (Math.hypot(velocity.x, velocity.z) > 0.25) return;

      slides.delete(index);
      settleStation(index);
    });
  };

  const endDrag = () => {
    const ending = drag;
    drag = null;
    using = null;
    hint.hidden = true;
    host.style.cursor = '';
    outlineOf(null);

    if (ending === null || ending.kind === 'orbit' || ending.kind === 'look') return;

    const velocity = flungOf(ending.trail);
    const gentle = velocity.length() < handBelow;

    if (ending.kind === 'station') {
      const speed = Math.hypot(velocity.x, velocity.z);
      if (speed < slideFrom) settleStation(ending.index);
      else slides.set(ending.index, { x: velocity.x * 0.8, z: velocity.z * 0.8 });

      return;
    }

    velocity.y = Math.max(velocity.y, 0) + velocity.length() * 0.18;

    if (velocity.length() > throwMost) velocity.setLength(throwMost);

    if (ending.kind === 'drone') {
      const flight = drones[ending.index]?.flight;
      if (flight === undefined || flight.mode !== 'held') return;

      flight.mode = 'thrown';
      flight.modeFor = 0;
      flight.velocity.copy(velocity);
      flight.spin.set(
        velocity.z * 2.4 + (Math.random() - 0.5) * 3,
        (Math.random() - 0.5) * 9,
        -velocity.x * 2.4 + (Math.random() - 0.5) * 3,
      );

      return;
    }

    if (ending.robot !== null) {
      letGoOf(world, ending.robot, { x: velocity.x, y: velocity.y, z: velocity.z }, still);
      const poise = poises[ending.robot.id];
      if (poise !== undefined)
        poise.spin.set(velocity.z * 2.2, (Math.random() - 0.5) * 6, -velocity.x * 2.2);
    }

    const taker = gentle && ending.thing?.kind === 'tool' ? takerOf(ending.thing) : null;

    if (ending.thing?.kind === 'tool' && taker !== null && handTool(world, taker, ending.thing)) {
      sounds.extra('grab', taker.body.position.x);

      return;
    }

    if (ending.thing !== null) {
      const { thing } = ending;
      thing.grabbed = false;
      thing.body.free = true;
      thing.looseSince = world.time;
      Object.assign(thing.body.velocity, { x: velocity.x, y: velocity.y, z: velocity.z });
      const spin = spins.get(thing);
      if (spin !== undefined)
        spin.set(
          velocity.z * 3 + (Math.random() - 0.5) * 4,
          (Math.random() - 0.5) * 8,
          -velocity.x * 3,
        );
    }
  };

  /**
   * Tosses a thing nobody holds up into the air at `up`, spinning: a build off the belt or the loop,
   * a tool off its bench.
   */
  const toss = (thing: Thing, up: number) => {
    if (thing.holder !== null || thing.grabbed) return;

    thing.body.free = true;

    if (thing.kind !== 'crate' || thing.place === 'belt' || thing.place === 'looped')
      loosen(world, thing);
    thing.looseSince = world.time;
    Object.assign(thing.body.velocity, {
      x: (Math.random() - 0.5) * 1.2,
      y: up,
      z: (Math.random() - 0.5) * 1.2 + 0.4,
    });
    spins
      .get(thing)
      ?.set((Math.random() - 0.5) * 14, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * 14);
  };

  /**
   * What a click on something does: a station turns the robots' heads, a robot waves, a thing is
   * tossed up, a lever flips its lights, and a fixed part does its trick.
   */
  const act = (pick: Pick, point: Vector3 | null) => {
    switch (pick.kind) {
      case 'station': {
        const block = world.stations[pick.index]?.station.block;
        if (block !== undefined) glanceAt(world, block);
        const unit = stationModels[pick.index];
        unit?.poke();

        if (unit?.display && !unit.display.overlord.away())
          sounds.extra('glint', unit.group.position.x, 0.53);
        break;
      }

      case 'robot':
        poke(world, pick.robot);
        squeak(pick.robot);
        break;
      case 'thing':
        toss(pick.thing, 3.6);
        break;
      case 'switch':
        flick(pick.circuit);
        glanceAt(world, switchSpot);
        break;
      case 'fixture':
        pick.poke?.(point);

        if (point !== null) glanceAt(world, { x: point.x, z: point.z });
        break;
      case 'drone': {
        const flight = drones[pick.index]?.flight;
        if (flight === undefined || flight.mode !== 'flying') break;

        if (!entered && prank.phase === 'waiting') prank.next = 0;

        drones[pick.index]?.model.poke();
        flight.position.y += 0.3;
        sounds.extra('whine', flight.position.x);
        break;
      }

      case 'book':
      case 'note':
      case 'radio':
        break;
    }
  };

  /**
   * A single click: on the floor, the camera goes back, or, already back, the robots look there; a
   * book opens to read and the radio shows its controls; while the workshop waits, the shelf brings
   * the camera to it; anything else does something.
   */
  const single = (pick: Pick | null, point: Vector3 | null) => {
    if (inLimbo()) {
      const rider = world.limbo.rider;
      if (rider !== null && rider.act === 'free' && point !== null)
        rider.goal = { x: point.x - stop.at.x, z: point.z - stop.at.z };

      return;
    }

    if (pick === null) {
      if (!atHome()) look(home());
      else if (point !== null) glanceAt(world, { x: point.x, z: point.z });

      return;
    }

    if (pick.kind === 'radio') radioParts.poke();

    const opens =
      pick.kind === 'book' ||
      pick.kind === 'note' ||
      pick.kind === 'radio' ||
      (!entered && pick === shelfPick);
    const next = opens ? shotOf(pick) : null;
    if (next !== null && !sameShot(shot, next)) look(next);
    else if (pick.kind === 'note') look(home());
    else if (next === null) act(pick, point);
  };

  /** A double click: the camera goes close on what it's on, or back from what it's already close on. */
  const double = (pick: Pick) => {
    const next = shotOf(pick);

    look(sameShot(shot, next) ? home() : next);
  };

  /**
   * Whether a click on a pick waits to see if a second makes it a double click: only once the
   * visitor is in, and not on the floor, a book, the radio or a switch, which a click works at once.
   */
  const waitsForDouble = (pick: Pick | null): pick is Pick =>
    entered &&
    pick !== null &&
    pick.kind !== 'book' &&
    pick.kind !== 'note' &&
    pick.kind !== 'radio' &&
    pick.kind !== 'switch';

  /** The click held back in case a second on the same pick makes it a double click, and its timer. */
  let pending: { readonly pick: Pick; readonly at: number; readonly timer: number } | null = null;

  /**
   * A click, held back a moment on what a double click could take the camera close on, so a second
   * click on the same thing makes it a double click; anything else works at once.
   */
  const click = (pick: Pick | null, point: Vector3 | null) => {
    const now = performance.now();
    const was = pending;
    pending = null;

    if (was !== null) window.clearTimeout(was.timer);

    if (!waitsForDouble(pick)) {
      single(pick, point);

      return;
    }

    if (was !== null && was.pick === pick && now - was.at < doubleClick) {
      double(pick);

      return;
    }

    const timer = window.setTimeout(() => {
      pending = null;
      single(pick, point);
    }, doubleClick);
    pending = { pick, at: now, timer };
  };

  const stationLine = (upgrade: Upgrade | undefined) => {
    if (upgrade === undefined) return 'ci-doctor’s own skill. Click to read it';

    if (working(upgrade)) return 'Its upgrade is on the line. Click to read the skill';

    if (upgrade.broken) return 'New code broke its upgrade. Click to read the skill';

    return world.story.planned
      ? 'On ci-doctor’s plan. Click to read the skill'
      : 'Click to read the skill';
  };

  const benchLine = (index: number) => {
    const station = world.stations[index];
    if (station === undefined) return null;

    const done = world.upgrades.filter(working).length;
    const named = benchWords[station.kind];
    const at = station.busyBy;
    if (station.kind === 'hub')
      return `${named}|${world.story.planned ? `The plan: ${done} of ${world.upgrades.length} upgrades in` : 'The plan isn’t written yet'}. ${world.overlordGone ? 'Drag to move it' : 'Click the Overlord or drag the console'}`;

    return `${named}|${at === null ? 'Where the workers build upgrades. Drag to move it' : `${serial(at)} is ${at.words}`}`;
  };

  const thingTip = (thing: Thing) => {
    switch (thing.kind) {
      case 'tool':
        return `${toolWords[thing.tool]}|${toolLine(thing)}. Pick it up and press F to ${plays[toolUses[thing.tool]].verb}`;
      case 'crate':
        return `Build ${thing.hash}|${crateLine(thing)}`;
      case 'upgrade':
        return `${thing.skill} upgrade|${upgradeLine(thing)}`;
    }
  };

  /** What the tip says of a pick, as its title and line split by a bar, or null for nothing. */
  const tipWords = (pick: Pick | null) => {
    if (pick === null) return null;

    switch (pick.kind) {
      case 'station':
        return benchLine(pick.index);
      case 'book': {
        if (shot?.kind === 'book' && shot.index === pick.index) return null;

        const skill = skills[pick.index];
        const upgrade = world.upgrades.find((each) => each.skill === skill?.name);
        const reader = world.books[pick.index]?.readBy ?? null;
        const line = reader === null ? stationLine(upgrade) : `${serial(reader)} is reading it`;

        return skill === undefined ? null : `${skill.name}|${line}`;
      }

      case 'robot':
        return `${serial(pick.robot)}|${robotLine(pick.robot)}`;
      case 'thing':
        return thingTip(pick.thing);
      case 'switch': {
        const on = world.power.get(pick.circuit)?.on ?? false;

        return `${circuitWords[pick.circuit]}|${on ? 'On. Click to switch them off' : 'Off. Click to switch them on'}`;
      }

      case 'radio': {
        if (shot?.kind === 'radio') return null;

        const name = trackNames[sounds.music.track()] ?? '';

        return sounds.on() && sounds.music.on()
          ? `The radio|Playing ${name}. Click to change the track`
          : 'The radio|Click to tune in';
      }

      case 'drone': {
        const drone = drones[pick.index];
        if (drone?.flight.mode === 'wrecked') return '|Blown up. A new drone flies in soon';

        const kind = drone?.kind ?? 'scanner';
        const { name, id } = liveries[kind];

        return `${id} · ${name}|${droneWords[kind]}. Drag to throw it`;
      }

      case 'fixture':
        return `|${pick.words()}`;
      case 'note':
        return null;
    }
  };

  const showTip = (pick: Pick | null, event: PointerEvent | null) => {
    const words = tipWords(pick);

    if (words === null || event === null || drag !== null) {
      tip.hidden = true;

      return;
    }

    const [title, line] = words.split('|');
    const box = host.getBoundingClientRect();
    tip.hidden = false;
    tipTitle.textContent = title ?? '';
    tipDetail.textContent = line ?? '';
    tip.style.transform = `translate(${event.clientX - box.left + 14}px, ${event.clientY - box.top + 16}px)`;
  };

  /**
   * Ends a press whose release never reached the stage: the button came up outside the window, the
   * page lost the pointer, or the window lost the visitor. What they hold is let go where it is,
   * and nothing is clicked.
   */
  const dropPress = () => {
    if (press === null) return;

    const { id } = press;
    press = null;

    if (host.hasPointerCapture(id)) host.releasePointerCapture(id);

    if (drag !== null) endDrag();
  };

  const down = (event: PointerEvent) => {
    if (press?.id === event.pointerId) dropPress();

    if (event.button !== 0 || press !== null || event.target !== host) return;

    event.preventDefault();

    const hit = inLimbo() ? null : pickAt(event);
    press = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      at: performance.now(),
      pick: hit?.pick ?? null,
      point: hit?.point ?? onPlane(event, inLimbo() ? stop.at.y : 0),
    };
    host.setPointerCapture(event.pointerId);
  };

  const move = (event: PointerEvent) => {
    if (press?.id === event.pointerId && event.buttons === 0) dropPress();

    if (press !== null && press.id === event.pointerId && drag === null) {
      const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y);

      if (moved > clickMoves && inLimbo()) {
        drag = { kind: 'look', x: press.x, y: press.y };
      } else if (moved > clickMoves) {
        const kind = press.pick?.kind;
        const carried =
          kind === 'robot' || kind === 'thing' || kind === 'station' || kind === 'drone';
        const free = entered || kind === 'robot' || kind === 'drone' || extinguishing(press.pick);
        if (free && carried && press.pick !== null && press.point !== null && shot?.kind !== 'book')
          startDrag(press.pick, press.point);
        else if (shot !== null) drag = { kind: 'orbit', from: event.clientX, orbit };
      }
    }

    if (drag?.kind === 'orbit') {
      const most = entered ? (shot?.kind === 'book' ? 1.1 : 1.4) : 0.35;
      orbit = Math.max(-most, Math.min(most, drag.orbit + (event.clientX - drag.from) * 0.006));

      return;
    }

    if (drag?.kind === 'look') {
      limboView?.look(drag.x - event.clientX, drag.y - event.clientY, world.limbo);
      drag.x = event.clientX;
      drag.y = event.clientY;

      return;
    }

    if (inLimbo()) return;

    if (drag?.kind === 'body' || drag?.kind === 'drone') {
      showHint(event);
      const point = heldPoint(event, drag.kind === 'drone' ? drag.height : heldAt.body);

      if (point !== null) {
        clampToBench(point, 0.4, roam.halfWidth);
        hovering(point);
        drag.trail.push({ at: performance.now(), point });

        if (drag.trail.length > 12) drag.trail.shift();
      }

      return;
    }

    if (drag?.kind === 'station') {
      const point = onPlane(event, 0);
      const station = world.stations[drag.index];
      if (point === null || station === undefined) return;

      drag.trail.push({ at: performance.now(), point: point.clone() });

      if (drag.trail.length > 12) drag.trail.shift();

      const block = station.station.block;
      const edge = Math.max(block.halfWidth, block.halfDepth);
      const target = clampToBench(point.add(drag.offset), edge, roam.halfWidth);
      const moved = { ...block, x: target.x, z: target.z };
      station.station = {
        block: moved,
        spot: workSpot(moved, station.index === 0 ? 'beside' : 'behind'),
      };

      return;
    }

    if (press === null) {
      const hit = event.target === host ? pickAt(event) : null;
      const before = hit?.pick === shelfPick && shot?.kind === 'shelf';
      hovered = before ? null : (hit?.pick ?? null);
      host.style.cursor = cursorOf(hovered);
      outlineOf(hovered);
      showTip(focusedOn(hit) ? hovered : null, event);
      const floor = event.target === host ? onPlane(event, robotRadius) : null;
      if (floor !== null) hovering(floor);
    }
  };

  const up = (event: PointerEvent) => {
    if (press === null || press.id !== event.pointerId) return;

    const wasDragging = drag !== null;
    const { pick, point } = press;
    press = null;

    if (host.hasPointerCapture(event.pointerId)) host.releasePointerCapture(event.pointerId);

    if (wasDragging) endDrag();
    else {
      click(pick, point);
      tip.hidden = true;
    }
  };

  const leave = () => {
    pointedAt = -10;

    if (press === null) {
      hovered = null;
      outlineOf(null);
      tip.hidden = true;
      host.style.cursor = '';
    }
  };

  /** Whether a key went to something the visitor types in, which keeps its keys. */
  const typing = (event: KeyboardEvent) =>
    event.target instanceof HTMLElement &&
    (event.target.isContentEditable || event.target.closest('input, textarea, select') !== null);

  /**
   * Escape takes the camera back; F uses what the visitor holds, or, pressed again before a press
   * has played, plays it once more after. Down in the stop below, the keys walk the robot, and
   * Escape gives up on it.
   */
  const key = (event: KeyboardEvent) => {
    if (inLimbo()) {
      if (event.key === 'Escape') giveUp(world.limbo);
      else if (!typing(event) && limboView?.key(event, true) === true) event.preventDefault();

      return;
    }

    if (event.key === 'Escape' && !atHome()) look(home());

    const plain = !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey;
    if (event.key.toLowerCase() !== 'f' || !plain || typing(event)) return;

    const use = heldUse();
    if (use === null) return;

    event.preventDefault();
    pressing = true;

    if (use === 'slow') return;

    if (use === 'tickle' && tickledOver()) return;

    if (using?.use === use && plays[use].lasts > 0) using.again = true;
    else using = { use, for: 0, beats: 0, again: false };
  };

  /** Letting go of F, or the window losing the keyboard, stops the spray and lets time come back. */
  const keyUp = (event: KeyboardEvent) => {
    limboView?.key(event, false);

    if (event.key.toLowerCase() === 'f') pressing = false;
  };

  const letGo = () => {
    pressing = false;
    limboView?.still();
    dropPress();
  };

  /** The page losing its hold of the pointer ends the press, as a release would. */
  const lost = (event: PointerEvent) => {
    if (press?.id === event.pointerId) dropPress();
  };

  host.addEventListener('pointerdown', down);
  host.addEventListener('pointermove', move);
  host.addEventListener('pointerup', up);
  host.addEventListener('pointercancel', up);
  host.addEventListener('pointerleave', leave);
  host.addEventListener('lostpointercapture', lost);
  window.addEventListener('pointerup', up);
  window.addEventListener('pointercancel', up);
  window.addEventListener('keydown', key);
  window.addEventListener('keyup', keyUp);
  window.addEventListener('blur', letGo);

  const spins = new Map<Thing, Vector3>(thingsOf(world).map((thing) => [thing, new Vector3()]));
  const orients = new Map<Thing, Quaternion>(
    thingsOf(world).map((thing) => [thing, new Quaternion()]),
  );

  let merged = -1;
  let queued = -1;
  /**
   * Projects where the story is, the line's numbers, ci-doctor's score and its plan on its
   * console's hologram, the status light blinking while the line needs work.
   */
  const redrawConsole = () => {
    const display = stationModels[0]?.display;
    if (display === undefined || display === null) return;

    const indexOf = (upgrade: Upgrade) => skillIndex.get(upgrade.skill) ?? -1;
    const caption = captionOf(world);
    display.show({
      caption,
      score: world.story.read.size === 0 ? null : scoreOf(world),
      planned: world.story.planned,
      done: new Set(world.upgrades.filter(working).map(indexOf)),
      broken: new Set(world.upgrades.filter((upgrade) => upgrade.broken).map(indexOf)),
      names: skills.map((skill) => skill.name),
      blink: caption.tone !== 'done' && !still && Math.floor(clock * 1.6) % 2 === 1,
    });
  };

  let captionFor = 0;

  /** The overlord's part in the bow now under way, if one is. */
  const audience: Audience = {
    robot: null,
    act: 'idle',
    typed: 0,
    crackle: 0,
    burning: false,
    furies: 0,
    furyIn: 0,
    grooving: false,
    prank: null,
    prankIn: 0,
    glaring: 0,
    heckledAt: -10,
    heckles: 0,
  };

  /** How hard the camera is shaking, from 0 to 1; it dies away in under half a second. */
  let trauma = 0;

  /** How long the workshop still stands frozen on a hit, in seconds. */
  let frozen = 0;

  /** Freezes the workshop for a few frames on a hard hit, so it lands. Never where motion is reduced. */
  const freeze = (seconds: number) => {
    if (!still) frozen = Math.max(frozen, seconds);
  };

  /** Jolts the camera, as something heavy lands or blows: by `amount`, from 0 to 1, on top of what it shakes by already. Never where motion is reduced. */
  const jolt = (amount: number) => {
    if (!still) trauma = Math.min(1, trauma + amount);
  };

  /**
   * Shakes the camera by what jolted it, less each frame: a quick shudder that dies in under half
   * a second, and none at all while the visitor reads something close up.
   */
  const shake = (seconds: number) => {
    trauma = Math.max(0, trauma - seconds * shaking.fades);

    if (trauma === 0 || (shot !== null && read.has(shot.kind))) return;

    const reach = camera.position.distanceTo(eye.target) * shaking.most * trauma * trauma;
    camera.position.x += Math.sin(clock * 113) * reach;
    camera.position.y += Math.sin(clock * 151 + 1.3) * reach;
  };

  /** The visitor flips a circuit's switch; the overlord heckles one switched off. */
  const flick = (circuit: Circuit) => {
    const on = !(world.power.get(circuit)?.on ?? false);
    switchLights(world, circuit, on, true);

    if (!on) heckle('dark', { x: switchSpot.x, y: 1, z: switchSpot.z }, 0.5);
  };

  const visitor = new Vector3();
  const bowerHead = new Vector3();
  const heart = new Vector3();
  const taking: Takeover = {
    robot: null,
    squared: false,
    leapt: false,
    inside: false,
    burst: false,
    crackle: 0,
    tick: 0,
    directed: false,
    shot: null,
    size: takeoverShots.wide,
    hailed: 0,
  };

  /** The robot now inside the overlord, out of sight; null when none is. */
  let swallowed: Robot | null = null;

  /** The robot the drones fly over and light, out of the overlord and up on the hub; null when none is. */
  let hailed: Robot | null = null;
  const heroAt = new Vector3();
  const stageAt = new Vector3();
  const lordAt = new Vector3();
  const pairAt = new Vector3();
  const scanTarget = new Vector3();
  const shone = drones.map(() => false);
  const prankAt = new Vector3();
  const binnedRed = new Set<Crate>();

  /**
   * Tells the overlord of a prank at a point, to heckle in `wait` seconds. It lets one go by while
   * it's at another, or has only just heckled.
   */
  const heckle = (prank: Mischief, at: { x: number; y: number; z: number }, wait = 0) => {
    const busy = audience.prank !== null || audience.glaring > 0;
    if (busy || clock - audience.heckledAt < heckling.rests) return;

    audience.prank = prank;
    audience.prankIn = wait;
    prankAt.set(at.x, at.y, at.z);
  };

  /** Heckles a build that reaches the bin without a pass: thrown in red, or before its check. */
  const watchBin = () => {
    for (const crate of world.crates) {
      const sneaked = crate.place === 'bin' && crate.check !== 'passed';
      if (sneaked && !binnedRed.has(crate))
        heckle(crate.check === 'failed' ? 'red' : 'unchecked', crate.body.position);

      if (sneaked) binnedRed.add(crate);
      else binnedRed.delete(crate);
    }
  };

  /**
   * Plays the overlord's heckle a frame and says whether it's at one: it turns on the prank,
   * yells its line, in a towering rage at the worst, and throws a warning bolt at the spot, robots
   * near turning to look; then it glares a while.
   */
  const stepHeckle = (lord: Overlord, x: number, seconds: number) => {
    if (audience.prank !== null) {
      audience.prankIn -= seconds;

      if (audience.prankIn > 0) return false;

      const { lines, furious } = heckles[audience.prank];
      audience.prank = null;
      audience.glaring = heckling.glares;
      audience.heckledAt = clock;
      audience.robot = null;
      audience.act = 'idle';
      lord.zap(null);
      lord.look(prankAt);
      lord.act(furious ? 'roar' : 'zap');
      lord.say(lines[audience.heckles % lines.length] ?? '');
      audience.heckles += 1;
      sounds.extra('zap', prankAt.x);
      glanceAt(world, { x: prankAt.x, z: prankAt.z });

      if (furious) roar(x);
    }

    if (audience.glaring <= 0) return false;

    audience.glaring -= seconds;
    const striking = audience.glaring > heckling.glares - heckling.bolt;
    lord.look(audience.glaring > 0 ? prankAt : null);
    lord.zap(striking ? prankAt : null);

    if (striking && Math.random() < 0.5) zaps.emit(prankAt, 3, 2, 1.2);

    return true;
  };

  /** The overlord roars as it swells: a growl that shakes the camera. */
  const roar = (x: number) => {
    sounds.extra('roar', x);
    jolt(0.55);
  };

  const pileTop = new Vector3(pile.x, pile.top * 0.6, pile.z);

  /**
   * Points the camera at a place of a size for a robot's taking of the overlord, easing from where
   * it last pointed. Lower the eye to the crown as the Overlord towers above the hub.
   * Leave the camera alone once the visitor has taken it somewhere else.
   */
  const shootAt = (
    at: Vector3,
    size: number,
    seconds: number,
    pitch: number = takeoverShots.pitch,
  ) => {
    if (!taking.directed) return;

    if (taking.shot !== null && shot !== taking.shot) {
      taking.directed = false;

      return;
    }

    const first = taking.shot === null;
    const eased = first ? 1 : 1 - Math.exp(-takeoverShots.eases * seconds);
    stageAt.lerp(at, eased);
    taking.size += (size - taking.size) * eased;
    const previous = taking.shot?.kind === 'place' ? (taking.shot.pitch ?? pitch) : pitch;
    taking.shot = {
      kind: 'place',
      at: stageAt,
      size: taking.size,
      pitch: previous + (pitch - previous) * eased,
      words: 'The overlord',
    };
    shot = taking.shot;

    if (!first) return;

    orbit = 0;
    travelTo();
    hideAbove();
  };

  /** How high a point shows on the screen in a close shot, along the camera's up, at its pitch. */
  const upOnScreen = (y: number, z: number) =>
    y * Math.cos(takeoverShots.pitch) - z * Math.sin(takeoverShots.pitch);

  /**
   * The takeover's wide shot: the coated robot where it is and the overlord, both in frame from
   * the robot's return through its leap, the camera pushing in as the robot runs closer. As the
   * robot squares up, `towering` going from 0 to 1, it makes room over the overlord for its
   * swelling as the robot leaps. It frames the robot, from where it steps onto the bench, to the
   * overlord's far arm, and the lower of the robot's feet and the hub's front to the higher of
   * their tops, as the camera sees them, sized to the wider of the two on this view, within the
   * shot's least and most.
   */
  const shootWide = (towering: number, seconds: number) => {
    const runner = Math.min(Math.max(heroAt.x, -bench.halfWidth), bench.halfWidth);
    const left = Math.min(runner, lordAt.x - takeoverShots.reach);
    const right = Math.max(runner, lordAt.x + takeoverShots.reach);
    const lordTop =
      lordAt.y + takeoverShots.stands + (takeoverShots.tall - takeoverShots.stands) * towering;
    const low = Math.min(
      upOnScreen(heroAt.y - robotRadius, heroAt.z),
      upOnScreen(0, lordAt.z + takeoverShots.front),
    );
    const high = Math.max(
      upOnScreen(heroAt.y + takeoverShots.robot, heroAt.z),
      upOnScreen(lordTop, lordAt.z),
    );
    const size = Math.max(takeoverShots.wide, (right - left) / camera.aspect, high - low);
    const z = (heroAt.z + lordAt.z) / 2;
    const y =
      ((low + high) / 2 + z * Math.sin(takeoverShots.pitch)) / Math.cos(takeoverShots.pitch);
    pairAt.set((left + right) / 2, y, z);
    shootAt(pairAt, Math.min(size, takeoverShots.widest), seconds);
  };

  /** Gives the camera back to the whole floor, if it still follows a robot's taking of the overlord. */
  const unshoot = () => {
    const ours = taking.directed && taking.shot !== null && shot === taking.shot;
    taking.directed = false;
    taking.shot = null;

    if (!ours) return;

    shot = null;
    orbit = 0;
    travelTo();
    hideAbove();
  };

  /** Blows the overlord apart: letters of code and sparks fly every way from its chest, with a boom that shakes the camera. */
  const burstOut = (x: number) => {
    taking.burst = true;
    code.emit(heart, 400, 9);
    zaps.emit(heart, 60, 6, 3);
    sounds.extra('boom', x);
    sounds.extra('crack', x);
    jolt(0.9);
  };

  /**
   * Plays the overlord's part a frame while a robot is in it: it turns to the robot squaring up to
   * it and speaks; as the robot leaps it swells; with the robot inside it, out of sight, it
   * struggles, sparks flying off it, turns to code that's rewritten ever faster, ticking, and
   * blows apart. The camera holds its wide shot of the robot and the overlord through the robot's
   * squaring up and leap, and comes in on the towering overlord once the robot is inside.
   */
  const playPossess = (lord: Overlord, robot: Robot, x: number, seconds: number) => {
    const at = takingAt(robot.stepFor);

    if (!taking.squared) {
      taking.squared = true;
      audience.prank = null;
      audience.glaring = 0;
      lord.zap(null);
      lord.dance(null);
      lord.act('speak');
      lord.say(affronted);
    }

    bowerHead.copy(robot.body.position);
    lord.look(bowerHead);
    swallowed = at.leg === 'inside' && at.burst < 0.4 ? robot : null;

    if (at.leg === 'squaring')
      shootWide(0.14 + 0.86 * eased(between(at.share, 0.33, 0.87)), seconds);
    else if (at.leg === 'leaping') shootWide(1, seconds);
    else
      shootAt(
        pairAt.copy(heart).setY(heart.y + takeoverShots.head),
        Math.max(
          at.burst > 0 ? takeoverShots.burst : takeoverShots.held,
          takeoverShots.arms / camera.aspect,
        ),
        seconds,
        takeoverShots.face,
      );

    if (at.leg === 'squaring') return;

    lord.possess(at);

    if (!taking.leapt) {
      taking.leapt = true;
      sounds.extra('whee', x);
      sounds.extra('roar', x, 0.6);
    }

    if (at.leg === 'leaping') return;

    if (!taking.inside) {
      taking.inside = true;
      sounds.extra('zap', x);
      zaps.emit(heart, 30, 4, 2);
      jolt(0.35);
    }

    if (at.burst > 0 && !taking.burst) burstOut(x);

    taking.crackle -= seconds;
    taking.tick -= seconds;

    if (taking.crackle <= 0 && at.burst <= 0) {
      taking.crackle = 0.07 + Math.random() * 0.16 * (1 - at.code * 0.6);
      zaps.emit(heart, 3 + Math.floor(Math.random() * 4), 3, 1.4);

      if (Math.random() < 0.4) sounds.extra('zap', x, 0.6);
    }

    if (at.code > 0 && at.burst <= 0 && taking.tick <= 0) {
      taking.tick = 0.13 - at.change * 0.09;
      sounds.extra('chatter', x, 0.3 + at.change * 0.4);
      code.emit(heart, 1 + Math.floor(at.change * 3), 1.6);
    }
  };

  /**
   * Plays a frame of a robot's coming out of the overlord: the overlord is gone for good, the
   * robot shows where its chest was and stands on the hub, the drones fly over it and light it,
   * and the camera stands back to take in the others round the hub, then goes back to the whole
   * floor as the robot hops down.
   */
  const playEmerge = (lord: Overlord, robot: Robot, x: number, seconds: number) => {
    if (!lord.away()) {
      lord.possess(blown);
      lord.possess(null);
      lord.look(null);
    }

    if (!taking.burst) burstOut(x);

    swallowed = null;
    const { leg } = emergingAt(robot.stepFor);
    const up = leg === 'hanging' || leg === 'dropping' || leg === 'standing';
    hailed = up ? robot : null;
    taking.hailed += up ? seconds : 0;

    if (leg === 'hanging' || leg === 'dropping') shootAt(heart, takeoverShots.burst, seconds);
    else if (leg === 'standing')
      shootAt(pairAt.copy(heroAt).setY(heroAt.y + takeoverShots.over), takeoverShots.end, seconds);
    else unshoot();
  };

  /**
   * Plays the overlord's part a frame as a robot back from main takes it over, and tells the
   * robots' rules where its chest is. Once the coated robot is back, the camera stands back to
   * watch it run up to the overlord, which carries on as it was; then the robot is in it, then out
   * of it. It lets go of
   * the overlord and the camera if the robot is taken off its job. Says whether the overlord is
   * busy with that, or gone after it.
   */
  const stepTakeover = (lord: Overlord, hologram: Object3D, x: number, seconds: number) => {
    world.overlordAt = lord.heart(heart);
    const robot =
      world.robots.find((each) => each.mode === 'active' && takingStep(each) !== null) ?? null;
    const beat = robot === null ? null : takingStep(robot);

    if (robot === null || beat === null) {
      if (world.overlordGone && !lord.away()) {
        lord.possess(blown);
        lord.possess(null);
      }

      if (taking.robot !== null && !lord.away()) {
        lord.possess(null);
        lord.look(null);
      }

      if (taking.robot !== null) unshoot();

      taking.robot = null;
      swallowed = null;
      hailed = null;

      return lord.away();
    }

    if (taking.robot !== robot)
      Object.assign(taking, {
        robot,
        squared: false,
        leapt: false,
        inside: false,
        burst: false,
        crackle: 0,
        tick: 0,
        directed: shot === null && !still,
        shot: null,
        size: takeoverShots.wide,
        hailed: 0,
      });

    heroAt.copy(robot.body.position);
    hologram.getWorldPosition(lordAt);

    if (beat === 'coming') {
      const leap = robot.job[1];
      const away =
        leap?.do === 'possess' ? Math.hypot(heroAt.x - leap.from.x, heroAt.z - leap.from.z) : 0;
      if (whiteOut <= 0.05) shootWide(0.14 * Math.max(0, 1 - away / takeoverShots.opens), seconds);

      return lord.away();
    }

    if (beat === 'possess') playPossess(lord, robot, x, seconds);
    else playEmerge(lord, robot, x, seconds);

    return true;
  };

  /**
   * Has the drones shine on the robot they fly over: each one flying turns its cone of light on
   * the robot, its lamp lit, and lets it go again, pointing down and dark, once there's none.
   */
  const shineOn = (seconds: number) => {
    drones.forEach(({ model, flight }, index) => {
      const on = hailed !== null && flight.mode === 'flying';

      if (!on) {
        if (shone[index] !== true) return;

        shone[index] = false;
        model.light.opacity = 0;

        return;
      }

      shone[index] = true;
      model.light.color.set(tributeLight.ink);
      model.light.opacity += (tributeLight.beam - model.light.opacity) * Math.min(1, seconds * 6);
      light(model.lamp, tributeLight.ink, 1);
    });
  };

  /**
   * Plays the overlord's part a frame as a worker bows to it: it turns to the robot and decrees,
   * raises its zapping hand, then zaps the robot's head with its bolt, sparks flying, and laughs as
   * the robot staggers off. Every other letter it types, of its own lines too, buzzes. While the
   * radio plays its dance track and the money doesn't burn, it dances to the beat between acts.
   */
  const stepOverlord = (seconds: number) => {
    const hub = stationModels[0];
    const lord = hub?.display?.overlord;
    if (hub === undefined || lord === undefined) return;

    const pointedAt = hovered?.kind === 'station' && hovered.index === 0;
    const framed =
      shot?.kind === 'equipment' && shot.pick.kind === 'station' && shot.pick.index === 0;

    if ((pointedAt || framed) && drag === null && !lord.away()) {
      const reach = pointedAt && !still ? camera.position.distanceTo(hub.group.position) : 0;
      visitor
        .set(pointer.x * reach * 0.53, pointer.y * reach * 0.37, 0)
        .applyQuaternion(camera.quaternion)
        .add(camera.position);
      lord.watch(visitor);
    } else lord.watch(null);

    const typed = lord.typed();
    if (typed < audience.typed) audience.typed = 0;

    if (typed > audience.typed) {
      if (typed % 2 === 1) sounds.extra('decree', hub.group.position.x);
      audience.typed = typed;
    }

    const hologram = hub.display?.hologram ?? hub.group;
    if (stepTakeover(lord, hologram, hub.group.position.x, seconds)) return;

    const burning = world.fire.level > 0;
    const grooving = world.dancing && !burning;
    lord.dance(grooving ? sounds.music.beats() : null);

    if (grooving !== audience.grooving) {
      audience.grooving = grooving;

      if (grooving) lord.say(boogieCall);
    }

    if (burning !== audience.burning) {
      audience.burning = burning;
      audience.furyIn = 0;
      audience.prank = null;
      audience.glaring = 0;
      lord.zap(null);

      if (!burning) {
        lord.look(null);
        lord.act('speak');
        lord.say(relieved);
      }
    }

    if (burning) {
      lord.look(pileTop);
      audience.furyIn -= seconds;

      if (audience.furyIn > 0) return;

      audience.furyIn = furyEvery;
      lord.act('rage');
      lord.say(furies[audience.furies % furies.length] ?? '');
      audience.furies += 1;

      return;
    }

    watchBin();

    if (stepHeckle(lord, hub.group.position.x, seconds)) return;

    const bower =
      world.robots.find((robot) => robot.mode === 'active' && robot.job[0]?.do === 'bow') ?? null;

    if (bower !== audience.robot) {
      if (audience.act === 'zap') lord.act('laugh');
      lord.zap(null);

      if (bower === null) lord.look(null);
      audience.robot = bower;
      audience.act = 'idle';
    }

    if (bower === null) return;

    const { x, y, z } = bower.body.position;
    bowerHead.set(x, y + robotRadius, z);
    lord.look(bowerHead);
    const act = actOf(bower.stepFor);

    if (act !== audience.act) {
      lord.act(act);

      if (act === 'speak') lord.say(decrees[Math.floor(Math.random() * decrees.length)] ?? '');

      if (act === 'zap') sounds.extra('zap', x);
      audience.act = act;
    }

    if (act !== 'zap') return;

    lord.zap(bowerHead);
    audience.crackle -= seconds;

    if (audience.crackle > 0) return;

    audience.crackle = 0.08 + Math.random() * 0.1;
    zaps.emit(bowerHead, 4 + Math.floor(Math.random() * 4), 2, 1.2);

    if (Math.random() < 0.5) sounds.extra('zap', x);
  };

  const upgradeWas = new Map<Upgrade, string>();
  const popAt = new Map<Upgrade, number>();

  const anchor = new Vector3();
  const hip = new Vector3();
  const tucked = new Quaternion();
  const torchAt = new Vector3();
  const lyingTool = new Quaternion();
  const plug = { out: 0, port: new Vector3(), facing: new Vector3(0, 0, 1) };
  let loopShift = 0;
  let strikeWas = 0;
  let clock = 0;

  const modelOf = (thing: Thing) => {
    switch (thing.kind) {
      case 'tool':
        return toolModels.get(thing);
      case 'crate':
        return crateModels.get(thing)?.group;
      case 'upgrade':
        return upgradeModels.get(thing)?.group;
    }
  };

  const upgradeLamp = (upgrade: Upgrade): readonly [string, number] => {
    if (upgrade.broken) return [inks.conflict, Math.sin(clock * 8) > 0 ? 1 : 0.25];

    switch (upgrade.state) {
      case 'fitted':
        return [inks.done, upgrade.checked ? 0.75 : 0.5 + 0.4 * Math.sin(clock * 6)];
      case 'loose':
        return [inks.attention, Math.sin(clock * 5) > 0 ? 0.8 : 0.2];
      default:
        return [inks.primary, 0.55 + 0.35 * Math.sin(clock * 5)];
    }
  };

  const socketGlow = (upgrade: Upgrade): readonly [string, number] => {
    if (upgrade.state === 'fitted') return upgrade.broken ? [inks.conflict, 0.6] : [inks.done, 0.3];

    return world.story.planned
      ? [inks.attention, 0.35 + 0.25 * Math.sin(clock * 3 + upgrade.slot)]
      : ['#5d6163', 0.15];
  };

  const socketAt = (upgrade: Upgrade) =>
    new Vector3(slotAt(upgrade.slot), socket.y + 0.05, socket.z + 0.12);

  const changed = (upgrade: Upgrade, was: string, now: string) => {
    if (was.startsWith('unmade') && now.startsWith('carried')) {
      popAt.set(upgrade, clock);
      const at = new Vector3();
      upgradeModels.get(upgrade)?.group.getWorldPosition(at);
      sparks.emit(at, 12, 1.6, 2.2);
    }

    if (now === 'fitted:false' && was !== now) sparks.emit(socketAt(upgrade), 16, 2, 2.4);

    if (now === 'fitted:true') {
      embers.emit(socketAt(upgrade), 18, 1.4, 2);
      dust.emit(socketAt(upgrade), 8, 0.8, 1.2);
    }
  };

  const stationLamp = (
    done: number,
    worked: boolean,
    shown: boolean,
    upgrade: Upgrade | undefined,
  ): readonly [string, number] => {
    if (done > 0.02) return [inks.done, done];

    if (worked) return [inks.primary, 0.55 + 0.35 * Math.sin(clock * 5)];

    if (upgrade?.broken === true) return [inks.conflict, Math.sin(clock * 6) > 0 ? 0.9 : 0.2];

    if (shown) return [inks.primary, 0.8];

    return upgrade !== undefined && working(upgrade) ? [inks.done, 0.35] : ['#5d6163', 0.12];
  };

  const useTurn = new Quaternion();
  const useAngles = new Euler(0, 0, 0, 'YXZ');
  const sprayAim = new Vector3();
  const toward = new Vector3();

  /**
   * The turn a held thing takes while the visitor uses it, or null while they don't: a tool's in
   * the world, as its pose says; the extinguisher's, its horn toward where it sprays; or, for a
   * shake, a jiggle on top of how it's held.
   */
  const useTurnOf = (thing: Thing) => {
    if (using === null || drag?.kind !== 'body' || drag.thing !== thing) return null;

    if (using.use === 'spray') {
      toward.subVectors(sprayAim, thing.body.position);
      const down = Math.atan2(-toward.y, Math.hypot(toward.x, toward.z));

      return useTurn.setFromEuler(
        useAngles.set(Math.min(0.9, down) * 0.6, Math.atan2(toward.x, toward.z), 0, 'YXZ'),
      );
    }

    const pose = poseOf(using.use, shareOf(using));

    return useTurn.setFromEuler(useAngles.set(pose.x, pose.y, pose.z, 'YXZ'));
  };

  const placeThing = (thing: Thing, seconds: number) => {
    const model = modelOf(thing);
    const orient = orients.get(thing);
    const spin = spins.get(thing);
    if (model === undefined || orient === undefined || spin === undefined) return;

    const { position } = thing.body;

    model.visible =
      !(thing.kind === 'crate' && thing.place === 'waiting') &&
      !(thing.kind === 'upgrade' && thing.state === 'unmade');

    if (!model.visible) return;

    const delivery = deliveries.active;

    if (thing === delivery?.crate) {
      model.position.copy(position);
      model.rotation.set(0, delivery.yaw, 0);
      orient.copy(model.quaternion);

      return;
    }

    if (thing.holder !== null) {
      const robotModelOf = robotModels[thing.holder.id];

      if (robotModelOf !== undefined) {
        if (thing.kind === 'tool') {
          robotModelOf.handle.getWorldPosition(anchor);
          robotModelOf.handle.getWorldQuaternion(model.quaternion);
          model.position.copy(anchor);

          if (thing.tool === 'oilcan') model.translateX(0.1);

          if (thing.tool === 'screwdriver') model.translateY(0.06);

          if (thing.tool === 'magnifier') model.translateY(0.028);

          // A tool collected en route clips to the belt so the reader has both hands free.
          const reading = bookHeldOf(thing.holder);

          if (reading > 0) {
            const share = eased(reading / slideShare);
            robotModelOf.clip.localToWorld(hip.set(0, 0, thing.tool === 'oilcan' ? 0.065 : 0));
            robotModelOf.clip.getWorldQuaternion(tucked);
            model.position.lerp(hip, share);
            model.quaternion.slerp(tucked, share);
            anchor.copy(model.position);
          }
        } else {
          if (thing.kind === 'crate')
            robotModelOf.bob.localToWorld(anchor.set(0, cradle.high, cradle.out));
          else robotModelOf.front.getWorldPosition(anchor);
          robotModelOf.root.getWorldQuaternion(model.quaternion);

          // The build label is on both sides. Keep the same side forward when the grip changes.
          if (thing.kind === 'crate' && Math.abs(model.quaternion.dot(orient)) < Math.SQRT1_2)
            model.rotateY(Math.PI);
          model.position.copy(anchor);

          if (thing.kind === 'upgrade') model.position.y += 0.06;
        }

        orient.copy(model.quaternion);
        Object.assign(position, { x: anchor.x, y: anchor.y, z: anchor.z });
      }

      return;
    }

    if (thing.kind === 'tool' && thing.stowed) {
      const { turn, lies } = homeOf(world, thing);
      orient.setFromEuler(new Euler(lies ? Math.PI / 2 : 0, turn, 0, 'YXZ'));
      model.position.set(position.x, position.y + benchUnder(thing), position.z);
      model.quaternion.copy(orient);

      return;
    }

    if (
      thing.kind === 'crate' &&
      (thing.place === 'belt' || thing.place === 'lifted' || thing.place === 'looped')
    ) {
      orient.slerp(new Quaternion(), 1 - Math.exp(-12 * seconds));
      model.position.set(position.x, position.y, position.z);
      model.quaternion.copy(orient);

      return;
    }

    if (thing.kind === 'upgrade' && thing.state === 'fitted') {
      orient.slerp(new Quaternion(), 1 - Math.exp(-16 * seconds));
      model.position.set(position.x, position.y, position.z);
      model.quaternion.copy(orient);

      return;
    }

    if (thing.kind === 'crate' && thing.place === 'queued') {
      orient.slerp(new Quaternion(), 1 - Math.exp(-12 * seconds));
      model.position.set(position.x, position.y, position.z);
      model.quaternion.copy(orient);

      return;
    }

    const turn = thing.grabbed ? useTurnOf(thing) : null;
    const jiggles = turn !== null && using?.use === 'shake';
    if (turn !== null && !jiggles) orient.slerp(turn, 1 - Math.exp(-40 * seconds));
    else if (thing.grabbed) {
      orient.premultiply(
        new Quaternion().setFromEuler(new Euler(Math.sin(clock * 3) * 0.02, seconds * 1.5, 0)),
      );
    } else if (!thing.body.grounded) {
      const turn = spin.length() * seconds;
      if (turn > 0)
        orient.premultiply(new Quaternion().setFromAxisAngle(spin.clone().normalize(), turn));
    } else {
      spin.multiplyScalar(Math.exp(-8 * seconds));

      if (thing.kind === 'tool') {
        const along = new Vector3(0, 1, 0).applyQuaternion(orient);
        const yaw = Math.atan2(along.x, along.z);
        lyingTool.setFromEuler(new Euler(Math.PI / 2, yaw, 0, 'YXZ'));
        orient.slerp(lyingTool, 1 - Math.exp(-9 * seconds));
      } else {
        const euler = new Euler().setFromQuaternion(orient, 'YXZ');
        const snap = (angle: number) => Math.round(angle / (Math.PI / 2)) * (Math.PI / 2);
        orient.slerp(
          new Quaternion().setFromEuler(new Euler(snap(euler.x), euler.y, snap(euler.z), 'YXZ')),
          1 - Math.exp(-9 * seconds),
        );
      }
    }

    const sink =
      thing.body.grounded && thing.body.free ? thing.body.radius - lyingHeight(thing) : 0;
    model.position.set(position.x, position.y - sink, position.z);
    model.quaternion.copy(orient);

    if (jiggles) model.quaternion.multiply(turn);
  };

  const project = (point: Vector3) => {
    const seen = point.clone().project(camera);

    return {
      x: (seen.x * 0.5 + 0.5) * stageWidth,
      y: (-seen.y * 0.5 + 0.5) * (stageHeight + above + beneath) - above,
      behind: seen.z > 1,
    };
  };

  /** Blows a drone up where it is: a blast, sparks and embers, a boom, and every robot looks; the wreck falls, tumbling. */
  const blowUp = ({ flight }: (typeof drones)[number]) => {
    const { position, velocity, spin } = flight;
    flight.mode = 'wrecked';
    flight.modeFor = 0;
    velocity
      .multiplyScalar(0.3)
      .add(new Vector3((Math.random() - 0.5) * 2, 2.4, (Math.random() - 0.5) * 2));
    spin.set((Math.random() - 0.5) * 16, (Math.random() - 0.5) * 12, (Math.random() - 0.5) * 16);
    blast.blow(position);
    sparks.emit(position, 45, 5, 3);
    embers.emit(position, 25, 3.5, 2.2);
    sounds.extra('boom', position.x);

    if (position.y < blastScorches)
      stain(world, 'scorch', { x: position.x, z: position.z }, { size: 0.9, strength: 0.9 });
    glanceAt(world, { x: position.x, z: position.z });
    heckle('drone', position, 0.5);
    jolt(0.45);
  };

  /**
   * Whether a thrown drone has flown into another hard enough: then one of the two, either,
   * blows up, and the other is knocked away tumbling.
   */
  const knock = (index: number) => {
    const thrown = drones[index];
    if (thrown === undefined || thrown.flight.velocity.length() < knocks.blows) return;

    const struck = drones.find(
      (other, at) =>
        at !== index &&
        other.flight.mode !== 'wrecked' &&
        other.flight.mode !== 'held' &&
        other.flight.position.distanceTo(thrown.flight.position) < knocks.near,
    );
    if (struck === undefined) return;

    const [lost, kept] = Math.random() < 0.5 ? [thrown, struck] : [struck, thrown];
    blowUp(lost);
    const away = kept.flight.position.clone().sub(lost.flight.position).setY(0.4).normalize();
    kept.flight.mode = 'thrown';
    kept.flight.modeFor = 0;
    kept.flight.velocity.addScaledVector(away, 3.5);
    kept.flight.spin.set(
      (Math.random() - 0.5) * 12,
      (Math.random() - 0.5) * 10,
      (Math.random() - 0.5) * 12,
    );
  };

  const lifted = new Vector3();

  /**
   * Moves the drones' outings on a frame: ends the outing once its drone is caught, thrown or
   * wanted back at its work, or it has been out too long; and, while the camera stands back at the
   * wide shot, sends the next drone out once it's time, up over the page or round behind it.
   */
  const stepOuting = (goings: Goings, seconds: number) => {
    if (hailed !== null) {
      outing = null;

      return;
    }

    const busy = (index: number, reading = goings.reading) => {
      const drone = drones[index];

      return (
        drone === undefined ||
        drone.flight.mode !== 'flying' ||
        (drone.kind === 'courier' && deliveries.course !== null) ||
        (drone.kind === 'scanner' && reading) ||
        (drone.kind === 'camera' && goings.burning)
      );
    };

    if (outing !== null) {
      outing.for += seconds;

      if (busy(outing.index, outing.kind !== 'scan' && goings.reading)) outing = null;
      else if (outing.for > outings.longest) outing = null;

      return;
    }

    nextOuting -= seconds;

    if (nextOuting > 0 || shot !== null) return;

    nextOuting = outings.wait + Math.random() * outings.more;
    const { headline, buttons } = page.boxes();
    const wide = stageWidth >= peekAt.wide;
    const scanner = droneKinds.indexOf('scanner');

    if (wide && headline !== null && !busy(scanner, false) && Math.random() < 0.35) {
      outing = { index: scanner, kind: 'scan', side: 1, for: 0, round: false, ...setOff };

      return;
    }

    const free = drones.flatMap((_, index) => (busy(index) ? [] : [index]));
    const index = free[Math.floor(Math.random() * free.length)];
    if (index === undefined) return;

    const x = drones[index]?.flight.position.x ?? 0;
    const roll = wide ? Math.random() : 1;
    const perch = buttons.length >= 2 && roll < 0.4;
    const peek = !perch && roll < 0.7;
    const kind = peek ? 'peek' : 'round';
    outing = {
      index,
      kind: perch ? 'perch' : kind,
      side: (peek || perch ? Math.random() - 0.5 : x) < 0 ? -1 : 1,
      for: 0,
      round: false,
      ...setOff,
    };
  };

  /**
   * Moves a drone a frame by how it's getting on: flying its course; carried toward the pointer,
   * dipping or bobbing as the visitor uses it;
   * thrown, tumbling until it slows enough to right itself and fly back, and blowing up whatever it
   * flies into hard; or wrecked, falling and smoking on the floor until a new drone flies in from
   * above.
   */
  const flyDrone = (
    drone: (typeof drones)[number],
    index: number,
    goings: Goings,
    seconds: number,
  ) => {
    const { kind, model, flight } = drone;
    flight.modeFor += seconds;

    switch (flight.mode) {
      case 'flying': {
        const course = courseOf(kind, clock, goings);
        const out =
          outing?.index === index ? outingCourse(outing, flight, outingReach, course, clock) : null;
        if (outing?.index === index && out === null) outing = null;

        const over =
          hailed === null ? null : tributeCourse(index, drones.length, taking.hailed, heroAt);
        const delivery = kind === 'courier' ? deliveries.course : null;
        const path =
          over ??
          out ??
          (delivery === null ? course : { at: delivery, face: deliveries.active?.yaw ?? 0 });
        const watched = shot?.kind === 'drone' && shot.index === index;
        if (watched && still) flight.heading = 0;
        fly(
          model,
          flight,
          watched && delivery === null ? { ...path, face: 0 } : path,
          clock,
          seconds,
        );
        break;
      }

      case 'held': {
        const to = drag?.kind === 'drone' && drag.index === index ? drag.trail.at(-1)?.point : null;
        const rise = using === null ? 0 : poseOf(using.use, shareOf(using)).rise;
        lifted.copy(to ?? flight.position);
        lifted.y += rise;
        carry(model, flight, lifted, clock, seconds, camera.position, rise !== 0 ? 3.2 : 1.6);
        break;
      }

      case 'thrown': {
        if (tumble(model, flight, seconds, world.ledges)) sounds.extra('clank', flight.position.x);

        knock(index);
        const slow = flight.modeFor > knocks.rights && flight.velocity.length() < knocks.slow;
        if (flight.mode !== 'thrown' || !(slow || flight.modeFor > knocks.latest)) break;

        flight.mode = 'flying';
        flight.modeFor = 0;
        flight.steady = 0;
        flight.velocity.multiplyScalar(0.5);
        break;
      }

      case 'wrecked': {
        if (tumble(model, flight, seconds, world.ledges))
          sounds.extra('thud', flight.position.x, 0.8);

        if (Math.random() < seconds * 10 && flight.modeFor < knocks.wreck - 1)
          dust.emit(flight.position, 1, 0.15, 0.9);

        if (flight.modeFor < knocks.wreck) break;

        flight.position.copy(courseOf(kind, clock, goings).at).add(new Vector3(0, 3, 0));
        flight.velocity.set(0, 0, 0);
        flight.spin.set(0, 0, 0);
        flight.mode = 'flying';
        flight.modeFor = 0;
        flight.steady = 0;
        model.group.rotation.set(0, flight.heading, 0);
        break;
      }
    }
  };

  const [labelFront, labelNudge] = [new Vector3(), new Vector3()];
  const placed = labels.map(() => ({ visibility: '', transform: '' }));

  /** Places each book's label under its book, hidden in a close-up on anything but the shelf, writing to the page only what changed. */
  const placeLabels = () => {
    const travel = eye.travel;
    labels.forEach((label, index) => {
      const book = shelfParts.books[index];
      const was = placed[index];
      if (book === undefined || was === undefined) return;

      book.group
        .getWorldPosition(labelFront)
        .add(labelNudge.set(shelfFacing.x * 0.1, -0.3, shelfFacing.z * 0.1));
      const { x, y, behind } = project(labelFront);
      const away = shot !== null && shot.kind !== 'shelf';
      const visibility = away || travel < 1 || behind ? 'hidden' : '';
      const transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, 6px)`;
      if (visibility !== was.visibility) label.style.visibility = visibility;

      if (transform !== was.transform) label.style.transform = transform;
      was.visibility = visibility;
      was.transform = transform;
    });
  };

  const heldAim = new Vector3();

  /**
   * Where the held body goes this step: where the visitor holds it, or, while they use it, raised
   * or nudged as its pose says and lowered toward the top of what's straight under its working
   * end, never more than a little above where they hold it.
   */
  const aimOf = (target: Vector3) => {
    heldAim.copy(target);

    if (using === null || plays[using.use].lasts === 0) return heldAim;

    const play = plays[using.use];
    const pose = poseOf(using.use, shareOf(using));
    heldAim.x += pose.nudge;
    heldAim.y += pose.rise;

    if (pose.lower <= 0) return heldAim;

    const top = under(reachAt.set(target.x + play.reach, target.y + 0.5, target.z)).point.y;
    heldAim.y += (Math.min(top + play.above, target.y + 0.4) - target.y) * pose.lower;

    return heldAim;
  };

  /**
   * The hammer strikes what's under it: a robot on its feet is knocked dizzy, bonked and squashed;
   * a book thuds; anything else rings, throwing sparks, a loose thing jumps, a switch flips, a
   * machine does its trick, and ci-doctor's console cracks its glass deck and its hologram
   * glitches; the floor thuds in a puff of dust. Robots near look at where it struck.
   */
  const knockOn = (pick: Pick | null, point: Vector3) => {
    glanceAt(world, { x: point.x, z: point.z });

    if (pick === null) {
      sounds.extra('thud', point.x, 0.7);
      dust.emit(point, 10, 1.8, 1.2);

      return;
    }

    if (pick.kind === 'robot') {
      treat(pick.robot, 'knock', point);
      sounds.extra('bonk', point.x);
      const poise = poises[pick.robot.id];
      if (poise !== undefined) poise.squash = 0.6;
      heckle('hit', point, 0.4);
      freeze(0.05);
      jolt(0.3);

      const struck = surfaceOf(pick, point);
      const cracked =
        struck !== null &&
        cracks.add(
          partsOf(pick),
          struck.point.clone().addScaledVector(struck.normal, -0.04),
          struck.normal.clone().lerp(upward, 0.5).normalize(),
          0.26,
          0.4,
          false,
        );

      if (struck !== null && cracked) {
        sounds.extra('crack', point.x);
        zaps.emit(struck.point, 14, 2.2, 1.4);
        shorting.set(pick.robot, {
          mesh: struck.mesh,
          local: struck.mesh.worldToLocal(struck.point.clone()),
          left: 7,
          next: 0.25,
        });
      }

      return;
    }

    if (pick.kind === 'book') {
      sounds.extra('thud', point.x, 0.5);

      return;
    }

    sounds.extra('strike', point.x);
    sparks.emit(point, 16, 2.6, 2.2);
    jolt(0.22);

    const display = displayOf(pick);

    if (display !== undefined) {
      display.knock();
      crackScreen(display.glass, point);
      heckle('console', point, 2);
    }

    if (pick.kind === 'thing') {
      toss(pick.thing, 2.4);
      fixByHand(pick.thing, point);
    }

    if (pick.kind === 'switch') flick(pick.circuit);

    if (pick.kind === 'fixture') pick.poke?.(point);
  };

  const upward = new Vector3(0, 1, 0);

  /**
   * A knock or a turn of the visitor's tool puts right what's wrong with a thing: a failed build
   * passes, a broken upgrade in its socket works again, in a burst of sparks. Says whether it did.
   */
  const fixByHand = (thing: Thing, at: Vector3) => {
    const fixed =
      (thing.kind === 'crate' && passByHand(world, thing)) ||
      (thing.kind === 'upgrade' && mendByHand(world, thing));
    if (!fixed) return false;

    sparks.emit(at, 22, 2.8, 2.4);
    zaps.emit(at, 8, 1.6, 1.2);
    glanceAt(world, { x: at.x, z: at.z });

    return true;
  };

  /** Cracks a screen where the hammer struck nearest it, kept in from its edges, the glass tinkling and sparking. */
  const crackScreen = (screen: Mesh, near: Vector3) => {
    screen.updateMatrixWorld(true);
    const normal = new Vector3(0, 0, 1).transformDirection(screen.matrixWorld);
    const middle = new Box3().setFromObject(screen).getCenter(new Vector3());
    const size = new Box3().setFromObject(screen).getSize(new Vector3());
    const across = Math.max(size.x, size.y, size.z);
    const at = near.clone().sub(middle);
    at.addScaledVector(normal, -at.dot(normal))
      .clampLength(0, across * 0.28)
      .add(middle);

    if (!cracks.add([screen], at, normal, across * 0.6, 0.3, true)) return;

    sounds.extra('crack', at.x);
    sparks.emit(at, 10, 1.6, 1);
  };

  /** Every solid part that shows a pick: its meshes, not its sprites, and none hidden. */
  const partsOf = (pick: Pick) => {
    const parts: Array<Mesh> = [];
    pickOf.forEach((each, object) => {
      const mesh = meshOf(object);
      if (each !== pick || mesh === null || !mesh.visible) return;

      const solid = [mesh.material].flat().every((material) => !material.transparent);
      if (solid) parts.push(mesh);
    });

    return parts;
  };

  /**
   * The part of a pick straight under a point that the hammer struck: the mesh, where on it, and
   * which way its surface faces there, in the world; or null when it's out of reach below.
   */
  const surfaceOf = (pick: Pick, point: Vector3) => {
    below.set(reachAt.set(point.x, point.y + 0.3, point.z), straightDown);
    const hit = below
      .intersectObjects(picks, false)
      .find(
        (each) => pickOf.get(each.object) === pick && each.face !== null && each.face !== undefined,
      );
    const mesh = hit === undefined ? null : meshOf(hit.object);
    if (hit === undefined || hit.face === null || hit.face === undefined || mesh === null)
      return null;

    return {
      mesh,
      point: hit.point.clone(),
      normal: hit.face.normal.clone().transformDirection(mesh.matrixWorld),
    };
  };

  /** Where a magnifier's lens and an oil can's spout are, in their own space. */
  const lensMiddle = new Vector3(0, 0.174, 0);
  const spoutTip = new Vector3(0.152, 0.259, 0);
  const endAt = new Vector3();

  /**
   * What the visitor's use does at one of its beats, at the working end of what they hold: the
   * first beat touches whatever is straight under it, a robot taking it as `treat` says, and each
   * makes its sound and its sparks, dust or drops. The wrench and the screwdriver tune a robot and
   * spark on metal; the magnifier glints, and robots near look up at it; the oil can squirts
   * drops; a build rattles; and a held robot giggles. A held drone's uses are `droneBeat`'s.
   */
  const beat = (use: Use, index: number) => {
    if (use === 'scan' || use === 'snap' || use === 'deliver') {
      droneBeat(use);

      return;
    }

    const held = drag?.kind === 'body' ? drag : null;
    const body = held?.robot?.body ?? held?.thing?.body;
    if (held === null || body === undefined) return;

    const { x, y, z } = body.position;
    const play = plays[use];
    const { pick, point } = under(reachAt.set(x + play.reach, y + 0.5, z));
    const robot = pick?.kind === 'robot' ? pick.robot : null;
    const touches = index === 0;
    const model = held.thing === null ? undefined : modelOf(held.thing);

    switch (use) {
      case 'knock':
        knockOn(pick, point);
        break;
      case 'tighten':
      case 'turn':
        sounds.extra(use === 'turn' ? 'whirr' : 'ratchet', x);

        if (robot !== null && touches) treat(robot, 'tune', point);
        else if (robot === null && pick !== null) sparks.emit(point, 4, 1, 0.8);

        if (pick?.kind === 'thing' && pick.thing.kind === 'upgrade') fixByHand(pick.thing, point);
        break;
      case 'inspect':
        sounds.extra('glint', x);

        if (model !== undefined)
          sparks.emit(model.localToWorld(endAt.copy(lensMiddle)), 5, 0.3, 0.3);

        if (robot !== null) treat(robot, 'inspect', { x, z });
        glanceAt(world, { x, z });
        break;
      case 'oil':
        sounds.extra('squirt', x);

        if (model !== undefined) {
          oil.emit(model.localToWorld(endAt.copy(spoutTip)), 8, 0.35, 0.2);
          const drip = under(endAt);
          if (drip.pick === null)
            stain(
              world,
              'oil',
              { x: drip.point.x, z: drip.point.z },
              { size: 0.26, strength: 0.4 },
            );
        }

        if (robot !== null && touches) treat(robot, 'oil', point);
        break;
      case 'shake':
        sounds.extra('rattle', x);

        if (held.thing?.kind === 'crate' && held.thing.flaky && Math.random() < shakesOut)
          fixByHand(held.thing, reachAt.set(x, y, z));
        break;
      case 'tickle':
        if (held.robot !== null) tickle(world, held.robot);
        sounds.extra('giggle', x);
        break;
      case 'spray':
        break;
    }
  };

  /**
   * What a held drone's use does at its beat: the scanner flares its beam down and scans whatever
   * is under it, a robot doing the robot, proud of its pass; the camera flashes, robots near
   * turning to pose for it and the nearest dazzled; and the courier drops a build from its hold,
   * every robot looking, or clicks, empty, when no build waits.
   */
  const droneBeat = (use: 'scan' | 'snap' | 'deliver') => {
    const flight = drag?.kind === 'drone' ? drones[drag.index]?.flight : undefined;
    if (flight === undefined) return;

    const { x, y, z } = flight.position;

    if (use === 'scan') {
      tricks.flare = droneTricks.flare;
      sounds.extra('scan', x);
      const { pick, point } = under(reachAt.set(x, y - 0.2, z));
      if (pick?.kind === 'robot') treat(pick.robot, 'scan', point);

      if (pick?.kind === 'thing' && pick.thing.kind === 'crate' && checkByHand(world, pick.thing))
        zaps.emit(point, 10, 1.4, 1);

      return;
    }

    if (use === 'snap') {
      tricks.flash = droneTricks.flash;
      flash.position.set(
        x + Math.sin(flight.heading) * 0.23,
        y,
        z + Math.cos(flight.heading) * 0.23,
      );
      sounds.extra('shutter', x);
      world.robots.forEach((robot) => {
        const far = Math.hypot(robot.body.position.x - x, robot.body.position.z - z);
        if (far < droneTricks.dazzles) treat(robot, 'knock', flight.position);
        else if (far < droneTricks.poses) treat(robot, 'pose', flight.position);
      });

      return;
    }

    const build = deliveries.drop(flight.position);
    sounds.extra(build === null ? 'button' : 'whine', x);

    if (build !== null) glanceAt(world, { x, z });
  };

  /**
   * Counts the visitor's tickle of the robot they hold, a run going on while each comes within
   * `ticklish.within` seconds of the last: from the `fizz`th the robot heats up, fizzing, and at the
   * `blows`th it blows up. Says whether it blew.
   */
  const tickledOver = () => {
    const robot = drag?.kind === 'body' ? drag.robot : null;
    if (robot === null || still) return false;

    const going = tickles.robot === robot && world.time - tickles.at < ticklish.within;
    tickles.robot = robot;
    tickles.count = going ? tickles.count + 1 : 1;
    tickles.at = world.time;

    const paint = paints[robot.id];
    const heat = (tickles.count - ticklish.fizz + 1) / (ticklish.blows - ticklish.fizz + 1);

    if (paint !== undefined && heat > 0) {
      paint.heat = heat;
      sounds.extra('fizz', robot.body.position.x, heat);
    }

    if (tickles.count < ticklish.blows) return false;

    tickles.robot = null;
    blowRobot(robot);

    return true;
  };

  /**
   * Blows up a robot tickled too hard: the visitor loses their hold, and it's thrown high,
   * spinning, in a blast of sparks, embers and smoke with a boom, every robot looking; it lands
   * sooty, smoking for a while.
   */
  const blowRobot = (robot: Robot) => {
    endDrag();
    press = null;

    const { x, y, z } = robot.body.position;
    fling(world, robot, {
      x: (Math.random() - 0.5) * 3,
      y: 7.5 + Math.random() * 1.5,
      z: (Math.random() - 0.5) * 2,
    });
    poises[robot.id]?.spin.set(
      (Math.random() - 0.5) * 18,
      (Math.random() - 0.5) * 12,
      (Math.random() - 0.5) * 18,
    );
    const paint = paints[robot.id];
    if (paint !== undefined) Object.assign(paint, { heat: 0, soot: ticklish.soot });

    smokeAt.set(x, y + 0.4, z);
    blast.blow(smokeAt);
    stain(world, 'scorch', { x, z }, { size: 1, strength: 1 });
    sparks.emit(smokeAt, 45, 5, 3);
    embers.emit(smokeAt, 25, 3.5, 2.2);
    dust.emit(smokeAt, 30, 2.5, 1.6);
    sounds.extra('boom', x);
    glanceAt(world, { x, z });
    heckle('blown', smokeAt, 0.5);
    jolt(0.6);
  };

  /**
   * Paints each robot's shell by how hot tickling has made it, flushing red and fizzing, and how
   * sooty blowing up left it, black and smoking. Both wear off, and its own paint comes back.
   */
  const paintRobots = (seconds: number) => {
    const tickling = world.time - tickles.at < ticklish.within;

    world.robots.forEach((robot) => {
      const paint = paints[robot.id];
      const model = robotModels[robot.id];
      if (paint === undefined || model === undefined || (paint.heat <= 0 && paint.soot <= 0))
        return;

      if (!tickling || tickles.robot !== robot)
        paint.heat = Math.max(0, paint.heat - seconds / ticklish.cools);
      paint.soot = Math.max(0, paint.soot - seconds);
      model.enamel.color
        .copy(paint.base)
        .lerp(shellHeat.hot, paint.heat)
        .lerp(shellHeat.sooty, Math.min(1, paint.soot / 2));

      const { x, y, z } = robot.body.position;
      if (paint.soot > 0 && Math.random() < seconds * 8)
        dust.emit(smokeAt.set(x, y + 0.6, z), 1, 0.2, 0.8);

      if (paint.heat > 0 && Math.random() < seconds * 24 * paint.heat)
        sparks.emit(smokeAt.set(x, y + 0.5, z), 1, 1.4, 1.4);
    });
  };

  /** When each robot last slipped on oil that the scene has shown. */
  const slips = new Map<Robot, number>();

  /** A robot that just slipped on oil spins off its feet, its feet skidding and oil flying. */
  const slip = (robot: Robot) => {
    if ((slips.get(robot) ?? -10) === robot.slippedAt) return;

    slips.set(robot, robot.slippedAt);
    const { x, z } = robot.body.position;
    poises[robot.id]?.spin.set((Math.random() - 0.5) * 3, Math.random() < 0.5 ? 15 : -15, 0);
    sounds.extra('skid', x);
    oil.emit(reachAt.set(x, 0.08, z), 14, 1.6, 1.1);
  };

  /** Whether a robot floats in the paddling pool, as of the last frame, and where it last floated. */
  let afloat = false;
  const floatedAt = new Vector3(pool.x, pool.water, pool.z);

  /** Which way the pool throws back a thing dropped in it: out over the floor, away from the walls. */
  const spatOut = new Vector3(0.9, 0, -0.45).normalize();

  /**
   * The paddling pool spits out a tool, a build or an upgrade thrown into it: it lands in the
   * water with a splash and bobs straight back out over the wall onto the floor.
   */
  const spitOut = (now: number) => {
    for (const thing of thingsOf(world)) {
      const { position, velocity, radius } = thing.body;
      const loose = thing.body.free && thing.holder === null && !thing.grabbed;
      const over = Math.hypot(position.x - pool.x, position.z - pool.z) < pool.radius - 0.05;
      if (!loose || !over || position.y > pool.wall + radius + 0.1 || velocity.y > 0.5) continue;

      Object.assign(velocity, { x: spatOut.x * 2.1, y: 3.6, z: spatOut.z * 2.1 });
      floatedAt.set(position.x, pool.water + 0.04, position.z);
      drops.emit(floatedAt, 26, 1.9, 2.2);
      poolParts.splash(floatedAt, now);
      sounds.extra('splash', pool.x, 0.7);
    }
  };

  /**
   * Moves the paddling pool's water: ripples run out from the robot in it, floating or thrown in
   * and spluttering, which the water washes clean of soot; and the moment one lands in the water
   * or leaves it, the water splashes, drops flying.
   */
  const ripple = (now: number) => {
    spitOut(now);
    const swimmer = world.robots.find((robot) => robot.swamFor > 0);
    const floater =
      swimmer?.motion === 'float' || swimmer?.motion === 'flail' ? swimmer : undefined;
    const paint = floater === undefined ? undefined : paints[floater.id];
    if (paint !== undefined) paint.soot = Math.min(paint.soot, 0.4);

    if (floater !== undefined)
      floatedAt.set(floater.body.position.x, pool.water + 0.04, floater.body.position.z);

    if ((floater !== undefined) !== afloat) {
      afloat = floater !== undefined;
      drops.emit(floatedAt, afloat ? 40 : 18, afloat ? 2.2 : 1.5, afloat ? 2.6 : 1.9);
      poolParts.splash(floatedAt, now);
      sounds.extra('splash', pool.x, afloat ? 1 : 0.55);
    }

    // The toy has the length of the hop to clear the landing, even if the visitor
    // just wound it up and sent it to that exact spot.
    const job = swimmer?.job[0];

    if (swimmer && swimmer.swamFor < swimming.hop && job?.do === 'swim') {
      const arc = Math.atan2(job.from.x - pool.x, job.from.z - pool.z);
      floatedAt.set(
        pool.x + Math.sin(arc) * swimming.out,
        pool.water,
        pool.z + Math.cos(arc) * swimming.out,
      );
    }

    poolParts.step(now, swimmer === undefined ? null : floatedAt, afloat, still);
  };

  /** How near the money the extinguisher's horn must be for the visitor's spray to reach it. */
  const sprayReach = 3;

  /** Whether the visitor's spray is on the money while it burns. */
  const onFire = () =>
    world.fire.level > 0 && Math.hypot(nozzle.x - pile.x, nozzle.z - pile.z) < sprayReach;

  /** Whether the visitor is spraying the extinguisher in their hand. */
  const sprayingByHand = () => using?.use === 'spray' && pressing;

  /** The robots the visitor's spray would fall on, going down and out ahead of the horn, the nearest to it first. */
  const sprayed = () =>
    inSpray(world, { x: nozzle.x, z: nozzle.z }, { x: nozzle.x, z: nozzle.z + 1.2 });

  /**
   * Where the visitor's spray goes: onto the money while it burns near enough, else onto the
   * nearest robot it would fall on, else down and out ahead of the horn.
   */
  const aimSpray = () => {
    if (onFire()) return sprayAim.copy(pileTop);

    const [robot] = sprayed();

    return robot === undefined
      ? sprayAim.set(nozzle.x, groundAt(nozzle.x), nozzle.z + 1.2)
      : sprayAim.copy(robot.body.position);
  };

  /**
   * Plays a step of the visitor's use of what they hold: each beat as the press reaches it, then its
   * end, when it plays once more if F was pressed again. The spray plays while F is down, putting
   * the money's fire out when it's aimed there, foaming up the robots it falls on, and else
   * leaving foam on the floor. Letting go of what they hold ends it.
   */
  const playUse = (seconds: number) => {
    if (using === null) return;

    const use = heldUse();

    if (use !== using.use) {
      using = null;

      return;
    }

    using.for += seconds;

    if (use === 'spray') {
      if (!pressing) using = null;
      else if (onFire()) douse(world, seconds);
      else {
        const aim = aimSpray();
        const wet = sprayed();
        wet.forEach((robot) => {
          foamUp(world, robot, seconds);
        });

        if (wet.length === 0) spill(world, { x: aim.x, z: aim.z }, seconds * 0.55);
      }

      return;
    }

    const { beats } = plays[use];

    while (using.beats < beats.length && shareOf(using) >= (beats[using.beats] ?? 1)) {
      beat(use, using.beats);
      using.beats += 1;
    }

    if (shareOf(using) < 1) return;

    using = using.again ? { use, for: 0, beats: 0, again: false } : null;
  };

  /** Rings what's under what the visitor holds, a robot, a drone or a thing, wider the higher it is, and hides the ring when they hold nothing. */
  const markLanding = () => {
    const flight = drag?.kind === 'drone' ? drones[drag.index]?.flight : undefined;
    const held = drag?.kind === 'body' ? (drag.robot?.body ?? drag.thing?.body) : undefined;
    const at = flight?.position ?? held?.position;
    landing.visible = at !== undefined;

    if (at === undefined) return;

    const below = under(reachAt.set(at.x, at.y - 0.05, at.z)).point;
    landing.position.set(below.x, below.y + 0.012, below.z);
    landing.scale.setScalar(1 + Math.min(2, Math.max(0, at.y - below.y) * 0.35));
    const handing =
      drag?.kind === 'body' && drag.thing?.kind === 'tool' && takerOf(drag.thing) !== null;
    landing.material.color.set(handing ? inks.done : inks.primary);
  };

  /** Where the playful drone aims from, the robot's head it aims at, and the beam's way, kept so the prank makes nothing per frame. */
  const aimFrom = new Vector3();
  const headAt = new Vector3();
  const beamWay = new Vector3();
  const upright = new Vector3(0, 1, 0);

  /** The playful drone zaps the robot it picked on: sparks fly off its head, and it shakes its head, dizzy. */
  const zap = (robot: Robot, from: Vector3) => {
    zaps.emit(headAt, 10 + Math.floor(Math.random() * 6), 2, 1.1);
    sounds.extra('zap', headAt.x);
    treat(robot, 'knock', { x: from.x, z: from.z });
    const poise = poises[robot.id];
    if (poise !== undefined) poise.squash = Math.max(poise.squash, 0.2);
  };

  /** Points the laser from the playful drone to the head it picks on: a faint thread while it aims, a bright beam as it fires. */
  const beam = (from: Vector3, firing: boolean) => {
    beamWay.subVectors(headAt, from);
    const length = beamWay.length();
    laser.position.copy(from).addScaledVector(beamWay, 0.5);
    laser.quaternion.setFromUnitVectors(upright, beamWay.normalize());
    const width = firing ? 0.014 : 0.004;
    laser.scale.set(width, length, width);
    laser.material.opacity = firing ? 1 : 0.55 + 0.3 * Math.sin(clock * 40);
  };

  /**
   * Shows a robot's line in the bubble over its head, `typed` of its letters out and the rest kept
   * invisible so the bubble holds its size, hidden while none are out, kept inside the stage with
   * its tail on the robot. `held` keeps how many letters it last showed and the bubble's width for
   * the line, measured once it shows, so it writes and measures only when they change.
   */
  const bubbleOver = (
    robot: Robot,
    line: string,
    typed: number,
    held: { typed: number; width: number },
  ) => {
    if (typed !== held.typed) {
      held.typed = typed;
      spoken.textContent = line.slice(0, typed);
      unspoken.textContent = line.slice(typed);
      bubble.toggleAttribute('data-done', typed === line.length);
      bubble.hidden = typed === 0;
    }

    if (typed > 0 && held.width === 0) held.width = bubble.offsetWidth;

    robotModels[robot.id]?.head.getWorldPosition(overHead);
    overHead.y += 0.5;
    const { x, y } = project(overHead);
    const half = held.width / 2 + 16;
    const kept = Math.max(half, Math.min(stageWidth - half, x));
    const tail = Math.max(-half + 28, Math.min(half - 28, x - kept));
    bubble.style.setProperty('--tail', `${tail.toFixed(1)}px`);
    bubble.style.transform = `translate(${kept.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -100%)`;
  };

  /**
   * Has the coated robot shout as it flies, on each pass of its flight while it's in view, in the
   * bubble over its head: a letter at a time on the first pass, quick as a yell, all at once where
   * motion is reduced, kept inside the stage with its tail on the robot. Whatever the robot up front
   * was saying breaks off for it; it stops between passes, when the robot pulls up or is caught, or
   * when the visitor is below. `shouter` is the coated robot shouting, if one is, and `since` how
   * long ago its shout began, in seconds.
   */
  const shout = (shouter: Robot | null, since: number) => {
    if (shouter === null || inLimbo()) {
      if (yell.robot === null) return;

      Object.assign(yell, { robot: null, typed: -1 });
      bubble.hidden = true;

      return;
    }

    if (yell.robot !== shouter) {
      Object.assign(yell, { robot: shouter, typed: -1 });
      Object.assign(speech, { robot: null, next: speaking.again });
    }

    const { line } = shouting;
    const typed = still
      ? line.length
      : Math.min(line.length, Math.floor(since / shouting.letter) + 1);
    bubbleOver(shouter, line, typed, yell);
  };

  /** Where each coated robot aloft was in its flight last frame, its leg and pass, to sound each as it starts. */
  const heardAloft = new Map<Robot, string>();

  /**
   * Sounds the coated robot's flight as each leg starts: a rush of air as it takes off and as each
   * pass comes in from the left, louder as they get faster, and a soft step as it touches down.
   */
  const hearAloft = (robot: Robot, aloft: Aloft | null) => {
    const was = heardAloft.get(robot);

    if (aloft === null) {
      if (was !== undefined) heardAloft.delete(robot);

      return;
    }

    const now = `${aloft.phase}:${aloft.pass}`;
    if (now === was) return;

    heardAloft.set(robot, now);
    const { x } = aloft.position;
    if (aloft.phase === 'leaving') sounds.extra('steam', x, 0.22);
    else if (aloft.phase === 'passing') sounds.extra('steam', -6, 0.18 + aloft.pass * 0.08);
    else if (aloft.phase === 'touching') sounds.extra('thud', x, 0.3);
  };

  /**
   * Has the robot up front speak to the visitor now and then while the workshop waits: it turns to
   * them and waves, then a bubble over its head types out its line a letter at a time, ticking as
   * it goes, all at once where motion is reduced, and stays a moment once it's out, kept inside the
   * stage with its tail still on the robot. It stops for
   * good once the visitor opens a book, and breaks off when the camera leaves the shelf or the
   * robot is picked up.
   */
  const speak = (seconds: number) => {
    if (shot?.kind === 'book') speech.done = true;

    const away =
      entered || speech.done || shot?.kind !== 'shelf' || eye.travel < 1 || yell.robot !== null;
    const speaker = speech.robot;
    const line = speaking.lines[speech.said % speaking.lines.length] ?? '';
    const lasts = speaking.wave + line.length * speaking.letter + speaking.hold;

    if (speaker === null) {
      if (away) return;

      speech.next -= seconds;

      if (speech.next > 0) return;

      const cast = world.robots.filter(
        (robot) =>
          robot.mode === 'active' &&
          byShelf(robot.body.position) &&
          !world.books.some((book) => book.readBy === robot),
      );
      const chosen =
        cast.find((robot) => upFront(robot.body.position) && robot.job[0]?.do !== 'go') ?? cast[0];

      if (chosen === undefined || !greet(world, chosen, lasts)) {
        speech.next = 1;

        return;
      }

      Object.assign(speech, { robot: chosen, for: 0, typed: -1, width: 0 });

      return;
    }

    speech.for += seconds;

    if (away || speaker.mode !== 'active' || speech.for > lasts) {
      bubble.hidden = true;
      Object.assign(speech, { robot: null, said: speech.said + 1, next: speaking.again });

      return;
    }

    const out = Math.floor((speech.for - speaking.wave) / speaking.letter);
    const typed = still ? line.length : Math.max(0, Math.min(line.length, out));
    if (typed !== speech.typed && typed % 2 === 1 && line[typed - 1] !== ' ')
      sounds.extra('chatter', speaker.body.position.x);

    bubbleOver(speaker, line, typed, speech);
  };

  /**
   * Plays the prelude a frame: the playful drone drifts over the shelf, and now and then picks on a
   * robot by it, flying over to it, taking aim with its laser and zapping it, then twirls, pleased
   * with itself. A robot that's carried off, gone from the shelf or speaking is let be. While the
   * visitor holds the drone, or it tumbles from their throw, it flies as anywhere else, its prank
   * put off, and a wreck comes back over the shelf.
   */
  const playPrelude = (seconds: number, goings: Goings) => {
    const drone = drones[playful];
    if (drone === undefined) return;

    const { model, flight } = drone;

    if (flight.mode !== 'flying') {
      const wrecked = flight.mode === 'wrecked';
      laser.visible = false;
      Object.assign(prank, { phase: 'waiting', for: 0, robot: null });
      prank.next = Math.max(prank.next, pranking.wait);
      flyDrone(drone, playful, goings, seconds);

      if (wrecked && drones[playful]?.flight.mode === 'flying')
        flight.position.copy(preludeCourse(clock).at).add(new Vector3(0, 3, 0));

      return;
    }

    const robot = prank.robot;
    const head = robot === null ? undefined : robotModels[robot.id]?.head;
    head?.getWorldPosition(headAt);
    const side = headAt.z < shelf.z ? -1 : 1;
    aimFrom.copy(headAt).add(new Vector3(-0.45, 0.6, side * 0.8));
    const near = flight.position.distanceTo(aimFrom) < 0.6;
    if (
      prank.phase !== 'waiting' &&
      (robot === null || head === undefined || robot.mode !== 'active')
    )
      Object.assign(prank, { phase: 'waiting', for: 0, next: pranking.wait, robot: null });

    switch (prank.phase) {
      case 'waiting': {
        prank.next -= seconds;

        if (prank.next > 0) break;

        const by = world.robots.filter(
          (each) =>
            each.mode === 'active' &&
            each !== speech.robot &&
            byShelf({ x: each.body.position.x, z: each.body.position.z }),
        );
        const picked = by[Math.floor(Math.random() * by.length)];
        if (picked === undefined) prank.next = 2;
        else Object.assign(prank, { phase: 'aiming', for: 0, robot: picked });
        break;
      }

      case 'aiming':
        if (near) prank.for += seconds;

        if (prank.for < pranking.aiming || robot === null) break;

        Object.assign(prank, { phase: 'firing', for: 0 });
        zap(robot, flight.position);
        break;
      case 'firing':
        prank.for += seconds;

        if (prank.for < pranking.firing) break;

        Object.assign(prank, { phase: 'twirling', for: 0 });
        break;
      case 'twirling':
        prank.for += seconds;

        if (prank.for < pranking.twirling) break;

        Object.assign(prank, {
          phase: 'waiting',
          for: 0,
          next: pranking.wait + Math.random() * pranking.more,
          robot: null,
        });
        break;
    }

    const course: Course =
      prank.phase === 'waiting'
        ? preludeCourse(clock)
        : {
            at: prank.phase === 'twirling' ? aimFrom.clone().add(new Vector3(0, 0.35, 0)) : aimFrom,
            face:
              prank.phase === 'twirling'
                ? flight.heading + 1.5
                : Math.atan2(headAt.x - flight.position.x, headAt.z - flight.position.z),
          };
    fly(model, flight, course, clock, seconds);

    laser.visible = prank.phase === 'firing' || (prank.phase === 'aiming' && near);

    if (laser.visible) beam(flight.position, prank.phase === 'firing');
  };

  /**
   * Moves the workshop on by `seconds`, and what the visitor holds toward the pointer by `real`, the
   * visitor's own seconds, which differ while time is slowed. A frame that took no time moves
   * nothing, as a held body's speed is how far it moved over the time, and there was none.
   */
  const stepWorld = (seconds: number, real: number) => {
    if (seconds <= 0) return;

    playUse(seconds);
    paintRobots(seconds);
    slideStations(seconds);

    markLanding();

    if (drag?.kind === 'body') {
      const target = drag.trail.at(-1)?.point;
      const body = drag.robot?.body ?? drag.thing?.body;

      if (target !== undefined && body !== undefined) {
        const aim = aimOf(target);
        const before = { ...body.position };
        const follow = 1 - Math.exp(-(using === null ? 18 : 40) * real);
        body.position.x += (aim.x - body.position.x) * follow;
        body.position.y += (aim.y - body.position.y) * follow;
        body.position.z += (aim.z - body.position.z) * follow;
        body.velocity.x = (body.position.x - before.x) / real;
        body.velocity.y = (body.position.y - before.y) / real;
        body.velocity.z = (body.position.z - before.z) / real;
      }
    }

    const tuned = sounds.on() && sounds.music.on();
    world.dancing = tuned && (tracks[sounds.music.track()]?.dance ?? false);
    const hits = stepWorkshop(world, seconds);
    if (entered && courier !== undefined)
      deliveries.step(
        courier.flight,
        seconds,
        hailed === null && !eyesOnly && (outing === null || drones[outing.index] !== courier),
      );

    for (const hit of hits) {
      const robot = world.robots.find((each) => each.body === hit.body && each.mode === 'flying');
      if (hit.other === null && hit.speed > 2.4)
        sounds.extra('thud', hit.body.position.x, Math.min(1, hit.speed / 8));

      if (hit.other === null && hit.speed > thudding.jolts)
        jolt(Math.min(thudding.most, hit.speed * thudding.each));

      const { position, radius } = hit.body;
      if (hit.other === null && hit.speed > scuffs.speed && position.y < radius + 0.15)
        stain(
          world,
          'scuff',
          { x: position.x, z: position.z },
          {
            size: 0.4 + hit.speed * 0.03,
            strength: Math.min(1, (hit.speed - scuffs.speed) / scuffs.full),
          },
        );

      if (robot !== undefined && hit.other === null && hit.speed > 2.2) {
        const poise = poises[robot.id];
        if (poise !== undefined) poise.squash = Math.min(1, hit.speed / 7);
        dust.emit(
          new Vector3(robot.body.position.x, 0.05, robot.body.position.z),
          Math.min(14, Math.round(hit.speed * 1.5)),
          2.2,
          1.6,
        );
      }
    }

    world.robots.forEach(slip);

    for (const robot of world.robots)
      if (robot.mode === 'sinking' && robot.modeFor === 0) {
        sounds.extra('whee', robot.body.position.x);
        heckle('dropped', robot.body.position, 0.6);
      }

    world.robots.forEach((robot) => {
      if (drag?.kind === 'body' && drag.robot === robot) robot.mode = 'held';
    });
  };

  let frame = 0;
  let last = performance.now();
  let visible = true;
  let running = false;
  let resting = false;

  let day = world.night ? 0 : 1;
  const onAtStart = (circuit: Circuit) => world.power.get(circuit)?.on === true;
  const levels = new Map<Circuit, number>(
    circuits.map((circuit) => [circuit, onAtStart(circuit) ? 1 : 0]),
  );
  const floodStates = floodlights.map((): FloodState => ({
    up: world.night,
    wait: 0,
    raised: world.night ? 1 : 0,
    lit: onAtStart('floor') ? 1 : 0,
  }));
  let [floodsOn, floodsDark] = [onAtStart('floor'), world.night];
  const switched = new Map<Circuit, { on: boolean; at: number }>(
    circuits.map((circuit) => [circuit, { on: onAtStart(circuit), at: -10 }]),
  );
  const levers = new Map<Circuit, { angle: number; speed: number }>(
    circuits.map((circuit) => [circuit, { angle: throwOf(onAtStart(circuit)), speed: 0 }]),
  );

  /** Sends every floodlight up out of its hatch or down into it, one after another. */
  const sendFloods = (up: boolean) => {
    floodStates.forEach((state, index) => {
      if (state.up === up) return;

      state.up = up;
      state.wait = index * floodStagger;
    });
  };

  /**
   * Raises each floodlight out of the floor while it should stand, and sinks it once it shouldn't
   * and its light has gone out, whirring as it starts and clanking as its hatch shuts; and lights
   * each one standing while its switch is on. Night falling with the page's dark theme raises them
   * all, and the day coming back sinks them; flipping their switch does the same. The visitor's
   * click sends one down or brings it back up on its own.
   */
  const raiseFloods = (seconds: number) => {
    const on = world.power.get('floor')?.on === true;
    if (on !== floodsOn) sendFloods(on);

    if (world.night !== floodsDark) sendFloods(world.night);
    [floodsOn, floodsDark] = [on, world.night];

    floodStates.forEach((state, index) => {
      const flood = lamps.floods[index];
      const stand = floodlights[index]?.stand;
      if (flood === undefined || stand === undefined) return;

      const was = state.raised;
      const step = still ? 1 : seconds / floodTravel;
      state.wait = still ? 0 : Math.max(0, state.wait - seconds);
      const free = state.wait <= 0 && (state.up || state.lit < 0.04);
      if (free) state.raised = approach(was, state.up ? 1 : 0, step);
      const shining = on && state.up && state.raised >= 1;
      const rate = still ? 60 : shining ? rateOf('floor') : 9;
      state.lit += ((shining ? 1 : 0) - state.lit) * (1 - Math.exp(-rate * seconds));
      flood.raise(state.raised, clock);
      flood.light(state.lit, day);

      if (still || state.raised === was) return;

      if (was === 0 || was === 1) sounds.extra('whirr', stand.x);

      if (!floodShut(was) && floodShut(state.raised)) sounds.extra('clank', stand.x, 0.6);
    });
  };

  /** What a floodlight's tip says: that a click sends it down into its hatch, or, sunk, brings it back up. */
  const floodWords = (index: number) => {
    const state = floodStates[index];
    if (state === undefined || !state.up)
      return 'A floodlight’s hatch: click to raise the floodlight';

    return state.lit > 0.5
      ? 'A floodlight: click to send it down into its hatch'
      : 'A floodlight, off at the switch box: click to send it down into its hatch';
  };

  /** How lit a circuit shows this frame: its level, the lamps over the line flickering as they strike up. */
  const shownLevel = (circuit: Circuit, now: number) => {
    const level = levels.get(circuit) ?? 0;
    const turned = switched.get(circuit);
    if (circuit !== 'ceiling' || turned === undefined || !turned.on || still) return level;

    const since = now - turned.at;
    if (since > 0.7) return level;

    return Math.sin(since * 61) + Math.sin(since * 37) > 0.4 ? level : level * 0.12;
  };

  /**
   * How far the miniature's blur is lifted, 0 to 1. It eases up while the camera is on something
   * to read, the shelf, a book, a note or the radio, so every line of it is sharp.
   */
  let sharpness = 1;

  // The edge of the overhead light catches the bookcase and Iris when the visitor reads at night.
  const towardShelf = shelf.x * 0.55;
  let readingLight = towardShelf;
  let detailLight = 0;

  /**
   * Lights the workshop for this frame: the time of day easing toward the page's, each circuit
   * easing toward its switch, its lever springing over, and the light on everything, robots'
   * lamps included, which shine brightest in the dark.
   */
  const lightUp = (seconds: number, now: number) => {
    day += ((world.night ? 0 : 1) - day) * (1 - Math.exp(-(still ? 60 : 1.4) * seconds));
    raiseFloods(seconds);
    circuits.forEach((circuit) => {
      const on = world.power.get(circuit)?.on === true;
      const turned = switched.get(circuit);

      if (turned !== undefined && turned.on !== on) {
        turned.on = on;
        turned.at = now;
      }

      const level = levels.get(circuit) ?? 0;
      const rate = still ? 60 : on ? rateOf(circuit) : 9;
      levels.set(circuit, level + ((on ? 1 : 0) - level) * (1 - Math.exp(-rate * seconds)));

      const lever = levers.get(circuit);
      const parts = lamps.levers.get(circuit);
      if (lever === undefined || parts === undefined) return;

      lever.speed += ((throwOf(on) - lever.angle) * 260 - lever.speed * 16) * seconds;
      lever.angle += lever.speed * seconds;
      parts.pivot.rotation.x = still ? throwOf(on) : lever.angle;
      light(parts.lamp, on ? inks.done : inks.conflict, on ? 0.9 : 0.3);
    });

    const ceiling = shownLevel('ceiling', now);
    const wall = levels.get('wall') ?? 0;
    const toward = shot?.kind === 'shelf' || shot?.kind === 'book' ? towardShelf : 0;
    readingLight = still ? toward : approach(readingLight, toward, seconds * 6);
    const detail = shot?.kind === 'equipment' ? 1 : 0;
    detailLight = still ? detail : approach(detailLight, detail, seconds * 2.3);
    lights.light({
      day,
      ceiling,
      detail: detailLight,
      toward: readingLight,
      wall,
      overcast: room.overcast(),
      below: underground ? 1 : 0,
    });
    lightLamps(lamps, (circuit) => shownLevel(circuit, now), day);
    lightRoom(room, { day, wall });
    composer.glow(underground ? 0.2 : 0.3 + (1 - day) * 0.32);
    const sharp = underground || (shot !== null && read.has(shot.kind));
    sharpness = approach(sharpness, sharp ? 1 : 0, seconds * 2.5);
    composer.sharpen(sharpness);
    fixtures.shade.opacity = 0.18 + (1 - day) * 0.37;

    const floods = floodStates.map((state) => state.lit);
    robotModels.forEach((model, index) => {
      const lamp = model.headlamp;
      const robot = world.robots[index];
      if (lamp === null || robot === undefined) return;

      const { x, z } = robot.body.position;
      const dark = Math.max(
        (1 - day) * (1 - litAt(x, z, ceiling, floods, wall)),
        robot.torch ? 0.85 : 0,
      );
      const was = lampLevels[index] ?? 0;
      const level =
        was + (dark - was) * (1 - Math.exp(-(still ? 60 : robot.torch ? 9 : 3) * seconds));
      lampLevels[index] = level;
      const bare = lamp.onHead && coated.has(model);
      lamp.housing.visible = !bare && (!lamp.carried || day < 0.6 || robot.torch);
      lamp.from.getWorldPosition(lampFrom);
      lamp.toward.getWorldPosition(lampWay).sub(lampFrom).normalize();
      const glare = Math.max(
        0,
        lampWay.dot(lampEye.copy(camera.position).sub(lampFrom).normalize()),
      );
      lamp.lens.emissiveIntensity = 0.12 + level * 0.75 * (1 - 0.6 * glare);
      shine(lamp.beams, level * 0.16 * (1 - 0.85 * glare * glare));
    });
  };

  /** How bright each robot's lamp is, eased toward how dark it is where the robot stands. */
  const lampLevels = world.robots.map(() => 0);

  const [lampFrom, lampWay, lampEye] = [new Vector3(), new Vector3(), new Vector3()];
  const lampWarm = new Color('#ffc78a');

  const overhead = new Vector3();

  /** Whether a point is over the stage's top edge in the picture, or within `canvasReach.near` of it. */
  const upThere = (x: number, y: number, z: number) => {
    overhead.set(x, y, z).project(camera);

    return (-overhead.y * 0.5 + 0.5) * (stageHeight + above + beneath) - above < canvasReach.near;
  };

  /**
   * Reaches the canvas all the way up while the visitor holds something, the fire sends its smoke
   * up past the headline, or a robot, a tool, a crate, an upgrade, a drone or a station is up near
   * the stage's top edge, for good.
   */
  const reachUp = () => {
    const holding = drag !== null && drag.kind !== 'orbit' && drag.kind !== 'look';
    const up =
      holding ||
      (entered && !still && world.fire.level > 0) ||
      world.robots.some(({ body }) =>
        upThere(body.position.x, body.position.y + robotRadius, body.position.z),
      ) ||
      (entered &&
        [...world.tools, ...world.crates, ...world.upgrades].some(({ body }) =>
          upThere(body.position.x, body.position.y + body.radius, body.position.z),
        )) ||
      drones.some(
        ({ model, flight }) =>
          (entered || flight.mode !== 'flying') &&
          upThere(model.group.position.x, model.group.position.y + 0.2, model.group.position.z),
      ) ||
      (entered &&
        stationModels.some(({ group }) =>
          upThere(group.position.x, group.position.y + 1.2, group.position.z),
        ));
    if (!up || reaching.up) return;

    reaching.up = true;
    resize();
  };

  /**
   * How the canvas framed the camera's picture, as last sized, for reading the page against it;
   * whether the stage and the card below are on the screen, as the visibility observer last saw;
   * and what the page's scroll does to the workshop: how far the camera tilts, how long the robots
   * keep glancing up at the visitor, how bright the scanner's beam reading the headline is, and
   * how far down it reaches.
   */
  const framing = { width: 1, height: 1, above: 0, below: 0 };
  const seen = { stage: true, card: false };
  const ties = { tilt: 0, rushed: 0, beam: 0, floor: 0.74 };
  const [sillPoint, scanAt] = [{ x: 0, y: 0, z: 0 }, new Vector3()];

  /** How far over the headline’s capitals the scanner reads it, in pixels. */
  const scanOver = 34;

  /**
   * Ties the workshop to the page round it, a frame: gives the world the hero's ledges, while the
   * camera stands back at its wide shot; sets where drones land on the buttons and read the
   * headline, and lights the headline's letters under the scanner's beam as it reads; sets where
   * on the card below a robot sits, whether one may go, and calls it back when the visitor scrolls
   * back up or the card leaves the screen, reaching the canvas down over the card from the first
   * time one is there; tilts the camera a little with scroll; and has the robots glance up at the visitor while
   * the page scrolls fast. None of it moves on its own while the workshop is `still`.
   */
  const tieToPage = (seconds: number) => {
    Object.assign(framing, { width: stageWidth, height: stageHeight, above, below: beneath });
    page.frame(camera, framing, seconds);
    const { view } = page;
    const wide = entered && shot === null;
    world.ledges = wide ? page.ledges : null;
    const { headline, buttons } = page.boxes();

    outingReach.perches.forEach((perch, index) => {
      const box = buttons[index === 0 ? 0 : buttons.length - 1];
      if (box === undefined) return;

      pointAt(view, framing, (box.left + box.right) / 2, box.top, 'z', peekAt.depth, perch);
      perch.y += droneHull;
    });

    if (headline !== null) {
      const inset = (headline.right - headline.left) * 0.04;
      outingReach.scan.forEach((end, index) => {
        const x = index === 0 ? headline.left + inset : headline.right - inset;
        pointAt(view, framing, x, headline.top - scanOver, 'z', peekAt.depth, end);
      });
    }

    const reading = readingOf(outing);
    const reader = drones[droneKinds.indexOf('scanner')];

    if (reading !== null && headline !== null && reader !== undefined) {
      scanAt.copy(reader.model.group.position).project(camera);
      const x = (scanAt.x * 0.5 + 0.5) * stageWidth;
      const middle = (headline.top + headline.bottom) / 2;
      page.scan(x);
      pointAt(view, framing, x, middle, 'z', reader.model.group.position.z, sillPoint);
      [ties.beam, ties.floor] = [1, sillPoint.y];
    } else {
      page.scan(null);
      ties.beam = 0;
    }

    const { sill } = world;
    const { stage, card } = page.inView();
    const seat = page.seat();
    const placed =
      seat !== null &&
      pointAt(view, framing, seat.x, seat.y, 'y', groundAt(roam.halfWidth), sillPoint) &&
      sillPoint.z > bench.halfDepth &&
      sillPoint.z < camera.position.z - 3;
    if (placed)
      Object.assign(sill.at, { x: sillPoint.x, y: sillPoint.y + robotRadius, z: sillPoint.z });
    sill.open = placed && wide && stage && card && !still;
    sill.recall = !placed || !card || shot !== null || page.speed() < -rush.speed / 2;

    const down = sill.by === null ? undefined : world.robots[sill.by];
    if (down !== undefined && !down.job.some((step) => step.do === 'sill')) sill.by = null;

    const there = sill.by !== null && down?.job[0]?.do === 'sill';
    visible = seen.stage || (there && seen.card);

    reaching.sitting = there;

    if (there && !reaching.down) {
      reaching.down = true;
      resize();
    }

    const fast = !still && Math.abs(page.speed()) > rush.speed;
    ties.rushed = fast ? rush.look : Math.max(0, ties.rushed - seconds);
    const lean = Math.max(-1, Math.min(1, page.offset()));
    const aim = !still && wide && stage ? -lean * tilting.most : 0;
    ties.tilt += (aim - ties.tilt) * Math.min(1, seconds * tilting.ease);
  };

  /**
   * Gives the lights the lamps share to the lamps shining brightest, each placed, aimed and coloured
   * as its lamp is, once the robots stand where they will be drawn, and puts out the rest.
   */
  const aimLamps = () => {
    const brightest = robotModels
      .flatMap((model, index) => {
        const level = lampLevels[index] ?? 0;

        return model.headlamp === null || shedding || level <= 0.02
          ? []
          : [{ lamp: model.headlamp, level }];
      })
      .sort((a, b) => b.level - a.level);

    const spots =
      hailed === null || shedding
        ? []
        : drones.flatMap(({ flight }) => (flight.mode === 'flying' ? [flight.position] : []));

    lampLights.forEach((light, index) => {
      const from = spots[index];

      if (from !== undefined) {
        light.intensity = tributeLight.bright;
        light.position.copy(from);
        light.target.position.copy(heroAt);
        light.color.set(tributeLight.ink);

        return;
      }

      const shining = brightest[index - spots.length];
      light.intensity = shining === undefined ? 0 : shining.level * 1.1;

      if (shining === undefined) return;

      shining.lamp.from.getWorldPosition(light.position);
      shining.lamp.toward.getWorldPosition(light.target.position);
      light.color.copy(shining.lamp.color).lerp(lampWarm, 0.35);
    });
  };

  /**
   * How lit a spot on the floor is by the room's own lights, from 0 to 1: anywhere on the bench by
   * the lamps over the line or the wall lamps, and along each floodlight's throw by the floodlights;
   * by the skills' shelf, by its sign and the light on it, whether the room's lights are on or not;
   * off the bench, where none of them reach, not at all.
   */
  const litAt = (
    x: number,
    z: number,
    ceiling: number,
    floods: ReadonlyArray<number>,
    wall: number,
  ) => {
    const off = Math.abs(x) > bench.halfWidth + 0.4 || Math.abs(z) > bench.halfDepth + 0.4;
    if (off) return 0;

    if (byShelf({ x, z }) && x < shelf.x) return 0.85;

    const flooded = floodlights.reduce((most, { stand, aim }, index) => {
      const [dx, dz] = [aim.x - stand.x, aim.z - stand.z];
      const along = Math.max(
        0,
        Math.min(1, ((x - stand.x) * dx + (z - stand.z) * dz) / (dx * dx + dz * dz)),
      );
      const near = Math.hypot(x - stand.x - dx * along, z - stand.z - dz * along) < 1.4;

      return near ? Math.max(most, floods[index] ?? 0) : most;
    }, 0);

    return Math.min(1, Math.max(ceiling, wall * 0.7, flooded));
  };

  /** Where an arm waits when it holds nothing: the loader over the hopper's stack, the retry arm over its pick on the belt, the unloader over the belt's end. */
  const armRest = (arm: Arm, stacked: number) => {
    if (arm === world.arms.loader)
      return new Vector3(
        hopper.x,
        stackAt(Math.max(0, stacked - 1)) + (stacked > 0 ? 0.06 : 0.3),
        hopper.z,
      );

    if (arm === world.arms.retry) return new Vector3(loop.pick, stackAt(0) + 0.16, belt.z);

    return new Vector3(belt.to - crateSize / 2, stackAt(0) + 0.12, belt.z);
  };

  /**
   * Shows the cache press this frame: its head down on the build under it, resting there as it
   * stamps and rising again; its stamp's ink lit as it lands; its eye catching each build that
   * passes under; and its lamp, green when cache-ci has warmed it, red while it's cold.
   */
  const showPress = (seconds: number) => {
    const { press: pressing } = world;
    const into = pressing.crate === null ? -1 : pressing.for;
    const down = (() => {
      if (into < 0) return 0;

      if (into < stamp.down) return (into / stamp.down) ** 2;

      if (into < stamp.down + stamp.hold) return 1;

      const rising = (into - stamp.down - stamp.hold) / stamp.up;

      return Math.max(0, 1 - rising * rising * (3 - 2 * rising));
    })();
    pressParts.head.position.y = cachePress.rest - down * cachePress.stroke;
    const sinceStamp = world.time - pressing.stampedAt;
    light(pressParts.ink, inks.done, sinceStamp < 0.5 ? 1 - sinceStamp / 0.5 : 0.08);
    const warm = world.line.cacheShare > 0;
    const passing = world.crates.some(
      (crate) =>
        crate.place === 'belt' &&
        crate.check === 'new' &&
        Math.abs(crate.body.position.x - cachePress.x) < 0.25,
    );
    light(pressParts.eye, warm ? inks.primary : inks.conflict, warm && passing ? 1 : 0.25);
    light(pressParts.lamp, warm ? inks.done : inks.conflict, warm ? 0.8 : 0.35);
    pressParts.plate.emissiveIntensity +=
      ((warm ? 0.75 : 0.2) - pressParts.plate.emissiveIntensity) * Math.min(1, seconds * 3);
  };

  /**
   * Shows the skills' shelf: a book slides out and lights up while the pointer is on it, its tag
   * has the keyboard or it's open to read; a robot reading one slides it out, takes it into its
   * hands and opens it, then shuts it and puts it back. The covers glow a little at night, and the
   * sign's bulbs pulse.
   */
  const bookOut = (index: number) => {
    const picked = hovered?.kind === 'book' && hovered.index === index;
    const reading = shot?.kind === 'book' && shot.index === index;

    return reading || pointed === index || picked ? 1 : 0;
  };

  const leftCorner = new Vector3();
  const rightCorner = new Vector3();
  const showBooks = (seconds: number) => {
    const ink = 0.12 + (1 - day) * 0.25;
    shelfParts.books.forEach((book, index) => {
      const hold = holds[index];
      const reader = world.books[index]?.readBy ?? null;
      const goal = reader === null ? 0 : bookHeldOf(reader);
      if (hold === undefined) return;

      if (reader !== null && goal > 0) hold.by = reader.id;
      hold.share += Math.max(-seconds * 2.5, Math.min(seconds * 2.5, goal - hold.share));
      const hands = readAts[hold.by];

      if (hold.share > slideShare && hands !== undefined) {
        const share = (hold.share - slideShare) / (1 - slideShare);
        // Let the cover swing clear of the torso, then centre the spine between both hands.
        const open = eased((share - 0.47) / 0.5);
        hands.position.x = -0.11 * open;
        hands.position.z = -0.02 + 0.155 * Math.sin(Math.PI * open);
        hands.updateWorldMatrix(true, false);
        book.hold(hands.matrixWorld, eased(share), open);
        bookPulls[index] = 1;
        book.cover.emissiveIntensity = ink + 0.45;
      } else {
        const was = bookPulls[index] ?? 0;
        const goalPull = Math.max(bookOut(index), hold.share / slideShare);
        const pull = Math.max(
          hold.share / slideShare,
          was + (goalPull - was) * (1 - Math.exp(-10 * seconds)),
        );
        bookPulls[index] = pull;
        book.pull(pull);
        book.cover.emissiveIntensity = ink + pull * 0.45;
      }

      const worker = reader === null ? undefined : robotModels[reader.id];

      if (worker !== undefined && goal > 0) {
        book.edges(leftCorner, rightCorner);
        holdBook(worker, leftCorner, rightCorner, eased(hold.share / slideShare));
      }
    });

    const pulse = still ? 1 : 0.85 + 0.15 * Math.sin(clock * 3.2);
    shelfParts.bulbs.emissiveIntensity = (1.1 + (1 - day) * 1.6) * pulse;
    shelfParts.sign.emissiveIntensity = 0.55 + (1 - day) * 0.55;
  };

  let beaconOn = 0;
  let [lowering, puffIn] = [false, puffEvery.least];

  /** Lets the steam vent go harder, hissing: a soft puff, or a merge's loud blast. */
  const vent = (flow: 'puff' | 'blast') => {
    wallLife.vent(flow);
    sounds.extra('steam', steamVent.x, flow === 'blast' ? 1 : 0.18);
  };

  const nozzle = new Vector3();
  const extinguisherTool = world.tools.find((tool) => tool.tool === 'extinguisher');

  /** Whether a robot is spraying the fire this frame. */
  const spraying = () =>
    world.robots.some(
      (robot) =>
        robot.mode === 'active' && robot.job[0]?.do === 'work' && robot.job[0].at.on === 'fire',
    );

  /** Where a robot sweeping up a stain raises its dust, reused. */
  const sweptAt = new Vector3();

  /**
   * Shows the stains on the floor and wears its paths a frame: soot spreading round the money
   * while it burns, and a little dust raised off each stain a robot sweeps. The loose papers
   * skitter under low drones and walking robots, and the back wall's clock, fan and steam vent go on.
   */
  const showStains = (seconds: number) => {
    const moving = still ? 0 : seconds;
    if (world.fire.level > 0 && moving > 0)
      stain(world, 'scorch', { x: pile.x, z: pile.z }, { size: 2.6, strength: moving * 0.1 });

    world.robots.forEach((robot) => {
      const step = robot.job[0];
      const sweeping = robot.mode === 'active' && step?.do === 'work' && step.at.on === 'stain';
      if (!sweeping || Math.random() > moving * 5) return;

      dust.emit(sweptAt.set(step.at.stain.x, 0.05, step.at.stain.z), 2, 0.5, 0.6);
    });

    floorStains.show(world.stains, world.robots, moving);
    papers.read(shot?.kind === 'note' ? shot.index : null, orbit, 0.22 + (1 - day) * 0.6);
    papers.step(moving, clock, { flights, robots: world.robots, blocks: blocksOf(world.stations) });
    wallLife.show(seconds, day, still);
    showHaul(moving);
  };

  /**
   * Shows the hauler and the heavy box a frame, and sounds what happened since the last: a box
   * whistling down, slamming onto the floor in a ring of dust, the hauler setting off with its
   * repulsors spooling up, its beam humming up as it lifts, and its honk.
   */
  const showHaul = (seconds: number) => {
    const { hauler, heavy } = world;
    haul.show(hauler, heavy, { seconds, clock, time: world.time, day });

    if (!eyesOnly && hauler.driver !== null && hauler.driver.motion === 'reach') {
      const driver = robotModels[hauler.driver.id];
      if (driver !== undefined) steer(driver, haul.deck, haul.handles, robotRadius);
    }

    if (heavy.state === 'falling' && heard.state === 'none') sounds.extra('whee', heavy.x);

    if (heavy.landings !== heard.landings) {
      haul.land(heavy);
      sounds.extra('slam', heavy.x);
      jolt(0.75);
    }

    const setsOff =
      hauler.phase === 'fetching' || hauler.phase === 'away' || hauler.phase === 'back';
    if (hauler.phase !== heard.phase && setsOff && heard.phase === 'boarding')
      sounds.extra('lift', hauler.x);

    if (hauler.phase === 'lifting' && heard.phase !== 'lifting') sounds.extra('beam', hauler.x);

    if (hauler.honkedAt !== heard.honkedAt && world.time - hauler.honkedAt < 0.2)
      sounds.extra('honk', hauler.x);

    Object.assign(heard, {
      phase: hauler.phase,
      landings: heavy.landings,
      honkedAt: hauler.honkedAt,
      state: heavy.state,
    });
  };

  /**
   * Shows the hazards: the money burning, blackening and smothered in powder, and its smoke
   * climbing behind the headline, shown only at the wide shot; the extinguisher's
   * spray while a robot puts the fire out, or the visitor sprays it; the bin's elevator deck going down and up; the
   * beacon turning while the money burns or the elevator works; and the steam vent blasting as a
   * merge goes down to main, and puffing harder now and then.
   */
  const showHazards = (seconds: number) => {
    fire.burn(world.fire.level, clock, still ? 0 : seconds);
    plumeParts.step(
      world.fire.level,
      day,
      entered && shot === null,
      page,
      framing,
      still ? 0 : seconds,
    );
    fire.char(world.fire.char);
    foam.set(world.fire.powder);

    const held = extinguisherTool === undefined ? undefined : toolModels.get(extinguisherTool);
    if (held !== undefined) held.localToWorld(nozzle.copy(nozzleTip));
    const byHand = sprayingByHand();
    spray.spray(nozzle, byHand ? aimSpray() : pileTop, spraying() || byHand, still ? 0 : seconds);

    loaded = 0;
    lastBuild = undefined;

    for (const crate of world.crates) {
      if (crate.place !== 'bin') continue;
      loaded++;

      if (lastBuild === undefined || crate.binnedAt > lastBuild.binnedAt) lastBuild = crate;
    }

    fixtures.bin.show(
      world.elevator,
      world.elevator.depth / hoist.depth,
      loaded,
      binHolds,
      lastBuild?.hash,
      seconds,
      still,
    );
    const merge = merging.includes(world.elevator.phase);
    beaconOn += ((merge ? 1 : 0) - beaconOn) * (1 - Math.exp(-8 * seconds));
    beacon.spin(beaconOn, clock);
    buttonTime = Math.min(1, buttonTime + seconds);
    const pushed = buttonTime < 0.18 ? 1 : Math.max(0, 1 - (buttonTime - 0.18) / 0.3);
    mergeParts.press(Math.max(pushed, merge ? 0.3 : 0));
    const down = world.elevator.phase === 'lowering';
    if (down && !lowering && !still) vent('blast');
    lowering = down;
    puffIn -= still ? 0 : seconds;

    if (puffIn <= 0) {
      vent('puff');
      puffIn = puffEvery.least + Math.random() * puffEvery.more;
    }

    foamPatches.set(world.foam);
    ripple(clock);
    showStains(seconds);

    blast.step(still ? 0 : seconds);
  };

  /**
   * Plays what the workshop did this frame, if its sound is on, and keeps the steady sounds and
   * the radio's music going: the belt and the loop while they run, the crackle of each robot
   * welding, the lamps' buzz at night, the fire and the spray, and outside, birds
   * by day and crickets by night. The radio's speakers thump on the music's kick and its dial
   * lights while it plays.
   */
  const hear = (seconds: number, belt: boolean, loop: boolean) => {
    const heard = listen();
    const playing = sounds.on() && sounds.music.on();
    if (sounds.on()) heard.forEach((each) => sounds.play(each));
    const welding = robotModels.filter((model) => model.torch?.flame.visible === true).length;
    sounds.hum(
      {
        belt: belt ? 0.45 + Math.min(1, world.line.beltSpeed / 0.9) * 0.55 : 0,
        loop: loop ? 1 : 0,
        weld: Math.min(1, welding / 2),
        buzz: (levels.get('ceiling') ?? 0) * (1 - day),
        fire: world.fire.level,
        spray: spraying() || sprayingByHand() ? 1 : 0,
        siren: world.elevator.phase === 'alarm' ? 1 : 0,
        day,
      },
      seconds,
    );

    const beat = sounds.beat();
    radioParts.cones.forEach((cone) => {
      cone.scale.z = 1 + beat * 0.9;
    });
    light(radioParts.dial, inks.attention, playing ? 0.7 : 0.05);
    light(radioParts.lamp, playing ? inks.done : inks.conflict, playing ? 0.8 : 0.3);
    tellRadio();
  };

  /**
   * Loads the stop below, once: the chute at once, for the ride down, then the room and its view,
   * which come in their own files, are built a piece a frame, and have their shaders compiled,
   * while the robot falls; the stop is ready once they are. If they can't be had, the robot comes
   * straight back.
   */
  const loadLimbo = async () => {
    const { signal } = loading;
    if (limboLoad.started || signal.aborted) return;

    limboLoad.started = true;

    try {
      shaft = shaftModel(materials, inks, anisotropy, stop, robotRadius);
      scene.add(shaft.group);
      const [model, seen] = await Promise.all([
        import('./models/limbo-model'),
        import('./kit/limbo-view'),
        composer.join(shaft.group, signal),
      ]);
      signal.throwIfAborted();
      limboLoad.share = 0.4;
      const pause = () => nextFrame(signal);
      await pause();
      const built = await model.limboModel(renderer, materials, inks, stampInk, pause, {
        stop,
        rail,
        shove,
        boardOf,
      });
      signal.throwIfAborted();
      built.group.visible = false;
      built.yard.visible = false;
      scene.add(built.group, built.yard);
      limboLoad.share = 0.75;
      await Promise.all([composer.join(built.group, signal), composer.join(built.yard, signal)]);
      signal.throwIfAborted();
      limboParts = built;
      limboView = seen.limboViewOf(host, stop.at);
      limboLoad.share = 1;
      world.limbo.ready = true;
    } catch {
      if (signal.aborted) return;
      loading.abort();
      limboLoad.failed = true;
      giveUp(world.limbo);
    }
  };

  /** What of the keeper's line the bubble shows: the line, for how long it's been saying it, in seconds, how many letters are out, and the bubble's width and height for it, in pixels, measured once for the line. */
  const telling = { line: '', for: 0, typed: -1, width: 0, height: 0 };

  /**
   * Shows what the keeper says in the bubble over its head, as the robot up front speaks while
   * the workshop waits: a letter at a time, ticking as it goes, all at once where motion is
   * reduced, kept inside the stage with its tail on the keeper. It's hidden while the keeper says
   * nothing or stands behind the visitor, and once the rider is on its way up.
   */
  const tellBelow = (seconds: number) => {
    const { keeper, rider } = world.limbo;
    const gone = rider === null || (rider.act === 'rising' && rider.for > 0.45);
    const line = inLimbo() && !gone ? keeper.line : null;

    if (line === null) {
      if (telling.line === '') return;

      Object.assign(telling, { line: '', typed: -1 });
      bubble.hidden = true;

      return;
    }

    if (line !== telling.line) Object.assign(telling, { line, for: 0, typed: -1, width: 0 });

    telling.for += seconds;
    const out = Math.floor(telling.for / keeperSpeech.letter);
    const typed = still ? line.length : Math.min(line.length, out);

    if (typed !== telling.typed) {
      if (typed % 2 === 1 && line[typed - 1] !== ' ') sounds.deep('chatter', 0, 0.7);
      telling.typed = typed;
      spoken.textContent = line.slice(0, typed);
      unspoken.textContent = line.slice(typed);
      bubble.toggleAttribute('data-done', typed === line.length);
    }

    camera.updateMatrixWorld();
    overHead.set(stop.at.x + keeper.position.x, stop.at.y + 0.98, stop.at.z + keeper.position.z);
    const { x, y, behind } = project(overHead);
    bubble.hidden = typed === 0 || behind;

    if (bubble.hidden) return;

    if (telling.width === 0)
      Object.assign(telling, { width: bubble.offsetWidth, height: bubble.offsetHeight });

    const half = telling.width / 2 + 16;
    const kept = Math.max(half, Math.min(stageWidth - half, x));
    const tail = Math.max(-half + 28, Math.min(half - 28, x - kept));
    const low = Math.max(telling.height + 12, y);
    bubble.style.setProperty('--tail', `${tail.toFixed(1)}px`);
    bubble.style.transform = `translate(${kept.toFixed(1)}px, ${low.toFixed(1)}px) translate(-50%, -100%)`;
  };

  /** Sounds what the stop below did, clear of the muffle on the workshop's sounds, jolts the camera at the hard ones, and shows the keeper's stamp. */
  const hearBelow = (heard: Heard) => {
    switch (heard) {
      case 'release':
        sounds.deep('clank', 0, 0.85);
        break;
      case 'swoop':
        sounds.deep('swoop', 0);
        break;
      case 'joint':
        sounds.deep('joint', world.limbo.train.x);
        break;
      case 'brake':
        sounds.deep('brake', -1.9);
        break;
      case 'land':
        sounds.deep('thud', 0, 1.4);
        jolt(0.35);
        break;
      case 'rumble':
        sounds.deep('roll', -5);
        break;
      case 'doors':
        sounds.deep('doors', 0, world.limbo.train.phase === 'shut' ? 0.75 : 1);
        break;
      case 'slam':
        sounds.deep('slam', 0);
        jolt(0.3);
        break;
      case 'shove':
        sounds.deep('bonk', 0, 1.3);
        sounds.deep('whee', 0, 0.8);
        jolt(0.4);
        break;
      case 'depart':
        sounds.deep('roll', 2.1);
        break;
      case 'board':
        sounds.deep('plug', 0, 0.5);
        break;
      case 'wrap':
        sounds.deep('steam', 0, 0.5);
        break;
      case 'bump':
        sounds.deep('bonk', 0);
        jolt(0.4);
        break;
      case 'stamp':
        sounds.deep('strike', 0, 1.3);
        jolt(0.5);
        stampShown = 2.2;
        break;
      case 'whoosh':
        sounds.deep('whee', 0);
        break;
    }
  };

  /** The camera's field through a robot's eyes: wide enough to see a quarter turn either side, whatever the stage's size, in degrees. */
  const eyesFov = () =>
    Math.max(
      40,
      Math.min(64, (Math.atan(Math.tan((46 * Math.PI) / 180) / camera.aspect) * 360) / Math.PI),
    );

  /**
   * Takes the visitor down to the stop below with a robot they follow down the shaft, and back:
   * following a sinking robot loads the stop; the camera rides down the chute with it and, once
   * it's on its feet, goes into its eyes, where the keys walk it; the workshop's sounds muffle and
   * its lights give way on the way down; and when the robot has gone back up, the stage flashes
   * white and the camera is back over the workshop, where the robot walks in, in a long coat and
   * dark glasses if the keeper stamped it. While the camera is all the way in the robot's eyes,
   * only the stop is drawn, and the workshop's robots aren't posed.
   */
  const goBelow = (seconds: number) => {
    const { limbo } = world;
    const following = shot?.kind === 'robot' && shot.robot.mode === 'sinking' ? shot.robot : null;
    world.followed = limboLoad.failed ? null : following;

    if (world.followed !== null) void loadLimbo();

    const [robot, rider] = [world.below, limbo.rider];
    const walking = rider !== null && rider.act !== 'falling' && rider.act !== 'down';
    const riding = shot?.kind === 'robot' && shot.robot === robot;
    if (robot !== null && walking && limboView !== null && !inLimbo()) look({ kind: 'limbo' });
    else if (robot !== null && !walking && !riding) look({ kind: 'robot', robot });

    if (wasBelow !== null && robot === null) {
      whiteOut = 1;
      limboView?.still();
      shot = null;
      look(null);
      eye.travel = 1;
      eye.position.copy(rest.position);
      eye.target.copy(rest.target);

      if (wasBelow.coat) heckle('reverted', wasBelow.body.position, 2.4);
    }

    wasBelow = robot;
    limbo.heard.splice(0).forEach(hearBelow);

    if (inLimbo()) limboView?.steer(limbo);
    else Object.assign(limbo.steer, { ahead: 0, aside: 0, turn: 0 });

    inEyes = approach(inEyes, inLimbo() ? 1 : 0, seconds / 0.8);
    const eyes = inLimbo() && inEyes >= 1 && eye.travel >= 1;

    if (eyes !== eyesOnly) {
      eyesOnly = eyes;
      hovered = null;
      outlineOf(null);
      tip.hidden = true;
      resize();
    }

    const fov = view.fov + (eyesFov() - view.fov) * inEyes;

    if (Math.abs(fov - fovNow) > 0.01) {
      fovNow = fov;
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    // Cut inside the car as the robot sinks out of sight. Following the camera continuously
    // through the deck would show the underside of the workshop in front of the rider.
    const entry = world.followed?.body.position.y;
    const passenger =
      robot ?? (entry !== undefined && entry <= stop.chute.entry ? world.followed : null);
    const shown = passenger !== null && shaft !== null;

    if (shown !== underground) {
      underground = shown;
      sounds.below(shown ? 1 : 0);
      eye.travel = 1;
      const goal = aim();
      eye.position.copy(goal.position);
      eye.target.copy(goal.target);
    }

    whiteOut = Math.max(0, whiteOut - seconds / 1.3);
    stampShown = Math.max(0, stampShown - seconds);
    const rising = rider !== null && rider.act === 'rising' ? Math.min(1, rider.for * 1.4) : 0;
    freeFor = rider?.act === 'free' ? freeFor + seconds : 0;
    limboView?.veil({
      dark: rider !== null && inLimbo() ? darkAt(rider) : 0,
      white: Math.max(whiteOut, rising),
      stamped: stampShown > 0,
      hint: inLimbo() && inEyes >= 1 && freeFor < 9 && rider?.act === 'free',
    });

    if (shaft !== null) {
      shaft.group.visible = shown;

      if (shown) shaft.show(limbo, limboLoad.share, still, entry);
    }

    if (limboParts !== null) {
      limboParts.group.visible = shown;
      limboParts.yard.visible = shown;

      if (shown && limboParts.show(limbo, clock, camera.position) && clock - flapped > 0.085) {
        flapped = clock;
        sounds.deep('chatter', 0.4, 0.3);
      }
    }

    if (passenger !== null && shaft !== null) {
      const below: Array<Object3D> = [shaft.group];
      const ridingModel = robotModels[passenger.id];
      if (!eyesOnly && ridingModel !== undefined) below.push(ridingModel.root);

      if (limboParts !== null) below.push(limboParts.group, limboParts.yard);
      composer.alone(below);
    } else composer.alone(null);

    world.robots.forEach((each, index) => {
      const model = robotModels[index];
      if (model === undefined) return;

      const hidden = (each === robot && inEyes > 0.5) || each === swallowed;
      model.root.scale.setScalar(hidden ? unseen : 1);

      if (!each.coat || coated.has(model)) return;

      coated.add(model);
      wearCoat(model, materials);
    });
  };

  /**
   * Draws a frame. `real` is the visitor's time since the last, at most a thirtieth of a second, and
   * `seconds` the workshop's, the same but while the visitor slows time: everything that moves on
   * its own takes `seconds`, and the camera and what the visitor holds take `real`, as does the
   * stop's train making up what a slow frame lost.
   */
  const draw = (now: number) => {
    frame = 0;
    const spent = now - last;
    const real = Math.max(0, Math.min(1 / 30, spent / 1000));
    last = now;
    slowTime(real);
    const seconds = real * rateAt(slowed);
    if (!still) clock += seconds;

    const steps = frozen > 0 ? 0 : 2;
    frozen = Math.max(0, frozen - seconds);

    for (let step = 0; step < steps; step++) stepWorld(seconds / steps, real / steps);

    if (steps > 0) catchUp(world.limbo, spent / 1000 - real);

    goBelow(seconds);
    sparks.step(seconds);
    embers.step(seconds);
    zaps.step(seconds);
    code.step(seconds, clock, renderer.domElement.height);
    cracks.step(seconds);
    crackle(seconds);
    dust.step(seconds);
    oil.step(seconds);
    drops.step(seconds);

    if (!still) room.drift(seconds);

    const wallNow = performance.now() / 1000;
    lightUp(seconds, wallNow);
    notice(still ? 0 : seconds);

    if (!hint.hidden && courier?.flight.mode === 'held') {
      const receiver = deliveries.receiver(courier.flight.position);
      const words = receiver === null ? plays.deliver.words : `Deliver to ${serial(receiver)}`;
      if (hintWords.textContent !== words) hintWords.textContent = words;
    }

    if (entered && !eyesOnly && !still) coworkers.step();

    let shouter: Robot | null = null;
    let shoutedFor = 0;

    world.robots.forEach((robot, index) => {
      const model = robotModels[index];
      const poise = poises[index];
      if (model === undefined || poise === undefined || eyesOnly) return;

      let gaze = gazeOf(robot);
      const response = gaze === null && robot !== slowedBy ? coworkers.reaction(robot) : null;

      if (response?.watch) {
        const { x, y, z } = response.toward;
        gaze = gazeAt.set(x, y + 0.33, z);
      }

      const aloft = robot.aloft === null ? null : aloftAt(robot.aloft, robot.modeFor);

      if (shouter === null && aloft !== null && aloft.shout !== null) {
        shouter = robot;
        shoutedFor = aloft.shout;
      }

      const step = robot.job[0];
      poseRobot(model, robot, poise, {
        now: clock,
        seconds,
        still,
        glanceAt: aloft === null ? gaze : null,
        capture: deliveries.pose(robot),
        partner: step?.do === 'highFive' ? step.partner.body.position : null,
        aside: response?.aside ?? null,
        beats: sounds.music.beats(),
        halt: robot === slowedBy && aloft === null ? haltOf(robot) : null,
        aloft,
      });

      // The route ends within a step of the socket. Centre the worker's stance on
      // the rubber insert while the cable extends, and step back as it retracts.
      if (step?.do === 'charge' && robot.mode === 'active') {
        const settle = eased(between(plugOf(robot), 0, 0.73));
        const feet = model.root.position;
        feet.x += (pad.x - feet.x) * settle;
        feet.z += (pad.z - feet.z) * settle;
        feet.y += 0.032 * settle + 0.034 * Math.sin(Math.PI * settle);
      }

      spreadFingers(model, robot === slowedBy ? armAt(slowed) : 0);

      if (coated.has(model)) blowCoat(model, aloft?.flare ?? 0, aloft?.stream ?? 0, clock);
      else if (!still) moveCostume(model, robot.motion, clock, seconds);

      hearAloft(robot, aloft);

      if (model.torch?.flame.visible === true && Math.random() < 0.5) {
        model.torch.tip.getWorldPosition(torchAt);
        sparks.emit(torchAt, 1 + Math.floor(Math.random() * 2), 2.2, 1.4);
      }

      const battery = robot.face === 'lowBattery' || robot.face === 'charging';
      const blink = battery ? 0 : blinkOf(poise, seconds, still);
      const face =
        response === null ? robot.face : response.aside.kind === 'startle' ? 'surprised' : 'happy';
      showFace(model, face, blink, poise.look, beatOf(robot));
      showFoam(model, robot.foam, clock);
      light(model.tip, inks.primary, tipOf(robot, clock));
      light(
        model.chest,
        robot.mode === 'held' || robot.face === 'annoyed'
          ? inks.attention
          : robot.say === '✓'
            ? inks.done
            : inks.primary,
        robot.mode === 'down' ? 0.1 : 0.5,
      );

      const say = robot.say;
      model.say.visible = say !== null && robot.sayFor > 0;

      if (say !== null) {
        const texture = glyphOf(say);

        if (model.say.material.map !== texture) {
          model.say.material.map = texture;
          model.say.material.needsUpdate = true;
        }

        const pop = Math.min(1, (1.4 - robot.sayFor) / 0.12);
        model.say.scale.setScalar(0.3 * (0.6 + 0.4 * pop));
        model.say.position.y = 0.78 + Math.sin(clock * 4) * 0.01;
      }
    });

    if (!eyesOnly) {
      world.tools.forEach((tool) => placeThing(tool, seconds));
      world.upgrades.forEach((upgrade) => {
        placeThing(upgrade, seconds);
        const model = upgradeModels.get(upgrade);
        if (model === undefined) return;

        const was = upgradeWas.get(upgrade);
        const now = `${upgrade.state}:${upgrade.broken}`;
        if (was !== undefined && was !== now) changed(upgrade, was, now);
        upgradeWas.set(upgrade, now);

        const pop = Math.min(1, (clock - (popAt.get(upgrade) ?? -10)) / 0.35);
        const grow = pop < 1 ? 1 + Math.sin(pop * Math.PI) * 0.35 - (1 - pop) * 0.6 : 1;
        model.group.scale.setScalar(Math.max(0.05, grow));
        const [color, strength] = upgradeLamp(upgrade);
        light(model.lamp, color, strength);
        const socketLamp = fixtures.belt.sockets[upgrade.slot]?.lamp;
        if (socketLamp === undefined) return;

        const [ink, glow] = socketGlow(upgrade);
        light(socketLamp, ink, glow);
      });
      world.crates.forEach((crate) => {
        placeThing(crate, seconds);
        const model = crateModels.get(crate);
        if (model === undefined) return;

        if (crateHashes.get(crate) !== crate.hash) {
          crateHashes.set(crate, crate.hash);
          model.redraw(crate.hash);
        }

        const [color, strength] = crateLamp(crate, inks, clock);
        model.light(color, strength);
        model.stamp.visible = crate.cached && crate.place !== 'waiting';
      });
    }

    world.stations.forEach((station, index) => {
      const model = stationModels[index];
      if (model === undefined) return;

      const worked = world.robots.some(
        (robot) =>
          robot.mode === 'active' &&
          robot.job[0]?.do === 'work' &&
          robot.job[0].at.on === 'station' &&
          robot.job[0].at.station === index,
      );
      const humming = station.kind === 'hub' ? 0.3 : 0;
      station.working += ((worked ? 1 : humming) - station.working) * (1 - Math.exp(-4 * seconds));

      if (station.done > 0) station.done = Math.max(0, station.done - seconds / 1.6);

      if (eyesOnly) return;

      model.animate(clock, still ? 0 : station.working, still ? 0 : seconds);

      const { block } = station.station;
      const carried = station.lifted && !slides.has(index);
      const lifted = (carried ? heldAt.station : 0) + restsAt(index, block);
      const rising = liftBench(index, seconds, clock);
      model.group.position.x = block.x;
      model.group.position.z = block.z;
      model.group.position.y =
        rising === null
          ? model.group.position.y +
            (lifted - model.group.position.y) * (1 - Math.exp(-14 * seconds))
          : restsAt(index, block) + rising;
      model.group.visible = (benchLifts[index]?.share ?? 1) > 0;
      model.group.rotation.y = block.turn;
      model.group.rotation.z = carried ? Math.sin(clock * 9) * 0.015 : 0;

      const [lampColor, lampStrength] = stationLamp(station.done, worked, false, undefined);
      light(model.lamp, lampColor, lampStrength);

      if (station.kind === 'welding' && worked) {
        const strike = Math.max(0, Math.sin(clock * 9));

        if (strike > 0.97 && strikeWas <= 0.97) {
          const at = new Vector3(block.x, block.top + 0.12, block.z);
          sparks.emit(at, 10, 2.6, 2.4);
          sounds.extra('strike', block.x);
        }

        strikeWas = strike;
      }
    });

    showBooks(seconds);
    showHazards(seconds);

    if (entered && !eyesOnly) stepOverlord(still ? 0 : seconds);

    captionFor -= seconds;

    if (captionFor <= 0 && !eyesOnly) {
      captionFor = 0.2;
      redrawConsole();
      const waiting = backlogOf(world);

      if (waiting !== queued) {
        queued = waiting;
        drawQueue(fixtures.queue.context, inks, waiting);
        fixtures.queue.texture.needsUpdate = true;
      }
    }

    if (merged !== world.merged && !eyesOnly) {
      merged = world.merged;
      drawCounter(fixtures.counter.context, inks, merged);
      fixtures.counter.texture.needsUpdate = true;
    }

    const moving = world.crates.some(
      (crate) => crate.place === 'belt' && crate.body.velocity.x > 0,
    );
    if (moving) fixtures.belt.advance(seconds * world.line.beltSpeed);

    const looping = world.crates.filter((crate) => crate.place === 'looped');
    const rolling = looping.some((crate) => crate.body.velocity.x < 0);

    if (rolling || (!still && looping.length === 0)) {
      loopShift += seconds * 0.75 * chevronsEach;
      fixtures.loopSurface.offset.x = loopShift;
    }

    const busy = looping.length > 0;
    fixtures.retrySign.emissiveIntensity = busy ? 0.9 + 0.4 * Math.sin(clock * 5) : 0.35;
    fixtures.loopBelt.emissiveIntensity +=
      ((busy ? 1.6 : 0.25) - fixtures.loopBelt.emissiveIntensity) * Math.min(1, seconds * 4);
    showPress(seconds);
    hear(seconds, moving, rolling);

    const current = atGate(world);
    const checking = current?.check === 'new' ? undefined : current;
    const waitingAtGate = current?.check === 'new' && world.gateBy === null;
    const scanning = checking?.check === 'checking';
    fixtures.gate.show(
      current?.check ?? 'idle',
      (checking?.checking ?? 0) / world.line.checkSeconds,
      clock,
      seconds,
      still,
    );
    const stack = stackOf(world);
    fixtures.hopper.show(stack, seconds, still);

    const followOf = (arm: Arm) => {
      if (arm.crate === null) return 7;

      return arm.swung > swing.grip ? null : 30;
    };

    armModels.forEach(([arm, model]) => {
      if (eyesOnly) return;

      const held = arm.crate?.body.position;
      const hover = armRest(arm, stack.length);
      poseArm(model, arm.base, {
        target: held === undefined ? hover : new Vector3(held.x, held.y, held.z),
        follow: followOf(arm),
        holding: held !== undefined,
        size: crateSize,
        seconds,
      });
      light(model.lamp, inks.primary, held === undefined ? 0.2 : 0.9);
    });

    if (checking !== undefined || waitingAtGate) readAt = clock;
    const goings = { reading: clock - readAt < 3, burning: world.fire.level > 0 };

    if (entered) {
      stepOuting(goings, still ? 0 : seconds);
      drones.forEach((drone, index) => flyDrone(drone, index, goings, still ? 0 : seconds));
    } else playPrelude(still ? 0 : seconds, goings);
    speak(seconds);
    shout(shouter, shoutedFor);
    const beamOf = (): readonly [string, number] => {
      if (checking === undefined) return [inks.primary, 0];

      if (scanning) return [inks.primary, 0.2 + 0.1 * Math.sin(clock * 18)];

      const [color, strength] = crateLamp(checking, inks, clock);

      return [color, strength * 0.22];
    };

    const [beamColor, beamStrength] = beamOf();

    tricks.flare = Math.max(0, tricks.flare - seconds);
    tricks.flash = Math.max(0, tricks.flash - seconds);
    const flashed = tricks.flash / droneTricks.flash;
    flash.visible = flashed > 0;
    flash.material.opacity = flashed;
    flash.scale.setScalar(droneTricks.flashSize * (1 - flashed * 0.5));

    if (scanner !== undefined) {
      const { position } = scanner.group;
      const over = Math.hypot(position.x - belt.gate, position.z - belt.z);
      const near = Math.max(0, 1 - over / 0.4);
      const flare = tricks.flare > 0 ? 0.45 + 0.15 * Math.sin(clock * 30) : 0;
      scanner.light.color.set(flare > 0 ? inks.primary : beamColor);
      const steady = drones[0]?.flight.mode === 'flying' ? 1 : 0;
      const lit = Math.max(beamStrength * near, ties.beam * 0.28);
      scanner.light.opacity +=
        (Math.max(lit * steady, flare) - scanner.light.opacity) * Math.min(1, seconds * 10);
      const floor = ties.beam > 0 ? ties.floor : 0.74;
      scanTarget.set(position.x, flare > 0 ? groundAt(position.x) : floor, position.z);
      light(scanner.lamp, scanning ? inks.primary : inks.done, scanning ? 0.9 : 0.35);
    }

    drones.forEach(({ model, flight }) => {
      if (flight.mode === 'wrecked') light(model.lamp, inks.conflict, 0.05);
      else if (flight.mode !== 'flying') light(model.lamp, inks.attention, 0.9);
      else if (model !== scanner) light(model.lamp, inks.done, 0.5 + 0.4 * Math.sin(clock * 3));
    });
    shineOn(seconds);
    drones.forEach(({ model, kind, flight }, index) => {
      if (!model.group.visible) return;

      const filming = !entered && index === playful && prank.phase !== 'waiting';
      const noticed =
        (hovered?.kind === 'drone' && hovered.index === index) ||
        (shot?.kind === 'drone' && shot.index === index);
      const job = kind === 'courier' ? deliveries.active : null;
      const load = job?.phase === 'approach' || job?.phase === 'ready' ? job.crate : null;
      model.pose({
        clock,
        seconds: still ? 0 : seconds,
        flight,
        noticed: noticed || filming,
        working: using?.use === droneUses[kind] || load !== null || job?.phase === 'fall',
        loaded: load !== null,
        shutter: kind === 'camera' ? Math.min(1, flashed * 1.6) : 0,
      });

      // Zip banks as it flies. Pin the lamp rail to the moving jaws until release.
      if (load !== null) {
        const parcel = crateModels.get(load)?.group;

        if (parcel !== undefined) {
          model.bay.tool.localToWorld(parcel.position.set(0, -0.072 - crateSize / 2, 0));
          parcel.quaternion.copy(model.group.quaternion);
          Object.assign(load.body.position, parcel.position);
        }
      }

      if (model.beam.visible) {
        if (shone[index]) model.shineAt(heroAt, 0.6);
        else model.shineAt(scanTarget, 1);
      }
    });

    const sinceKick = world.time - world.kickedAt;
    const push = sinceKick < 0.1 ? sinceKick / 0.1 : Math.max(0, 1 - (sinceKick - 0.1) / 0.45);
    kickerParts.ram.position.z = push * (belt.halfDepth * 2 + 0.12);
    light(
      kickerParts.lamp,
      sinceKick < 0.8 ? inks.attention : world.line.ejects ? inks.done : inks.conflict,
      world.line.ejects || sinceKick < 0.8 ? 0.8 : 0.3,
    );

    const plugged = chargerUser(world);
    const plugTo = plugged === undefined ? undefined : robotModels[plugged.id];
    const plugGoal = plugged === undefined ? 0 : plugOf(plugged);

    if (plugTo !== undefined) {
      plugTo.port.getWorldPosition(plug.port);
      plugTo.port.getWorldDirection(plug.facing);
    }

    const plugWas = plug.out;
    plug.out += Math.max(-seconds * 2.5, Math.min(seconds * 2.5, plugGoal - plug.out));
    chargerParts.lay(plug.out, plug.port, plug.facing, clock);

    if (plug.out >= 1 && plugWas < 1) sounds.extra('plug', charger.x);

    chargerParts.show(
      plugged === undefined ? null : chargeLevel(plugged),
      plugged !== undefined || (world.lively && world.nextCharge <= world.time),
      seconds,
      still,
    );

    if (still) {
      const goal = aim();
      eye.travel = 1;
      eye.position.copy(goal.position);
      eye.target.copy(goal.target);
    } else if (eye.travel < 1) {
      eye.travel = Math.min(1, eye.travel + real / 0.9);
      const share = eye.travel < 0.5 ? 4 * eye.travel ** 3 : 1 - (-2 * eye.travel + 2) ** 3 / 2;
      const goal = aim();
      eye.position.lerpVectors(eye.from.position, goal.position, share);
      eye.target.lerpVectors(eye.from.target, goal.target, share);
    } else if (inLimbo()) {
      const goal = aim();
      eye.position.copy(goal.position);
      eye.target.copy(goal.target);
    } else {
      const goal = aim();
      const keeps =
        1 - Math.exp(-(falling() || world.followed !== null ? chuteShot.keeps : 6) * real);
      eye.position.lerp(goal.position, keeps);
      eye.target.lerp(goal.target, keeps);
    }

    tieToPage(real);
    reachUp();
    aimLamps();
    pageShadows.begin();
    world.robots.forEach((robot) => {
      if (robot.mode !== 'below') pageShadows.cast(robot.body.position, robotRadius);
    });
    [...world.tools, ...world.crates, ...world.upgrades].forEach((thing) => {
      const model = modelOf(thing);
      if (model?.visible === true && thing.holder === null)
        pageShadows.cast(model.position, thing.body.radius);
    });
    drones.forEach(({ model }) => {
      if (model.group.visible) pageShadows.cast(model.group.position, 0.22);
    });
    pageShadows.end();

    camera.position.copy(eye.position);
    tiltEye(camera.position, eye.target, ties.tilt);
    shake(real);
    camera.lookAt(eye.target);

    if (!entered && eye.travel >= 1) rotateHarnesses();

    placeLabels();
    tellBelow(seconds);
    composer.render(spent);

    if (visible && !document.hidden && !resting) frame = requestAnimationFrame(draw);
    else {
      running = false;
      sounds.rest(true);
    }
  };

  const start = () => {
    if (running || resting) return;

    sounds.rest(false);
    running = true;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  };

  const watched = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.target === host) seen.stage = entry.intersectionRatio >= showing;
        else seen.card = entry.isIntersecting;
      });
      visible = seen.stage || (reaching.sitting && seen.card);

      if (visible) start();
    },
    { threshold: [0, showing] },
  );
  watched.observe(host);

  if (page.card !== null) watched.observe(page.card);
  /** Rests the audio, sets any coated robot in the air down and stops drawing at once when the tab is hidden, where frames may never come to stop them; draws again when it shows. */
  const shown = () => {
    if (!document.hidden) {
      if (visible) start();

      return;
    }

    cancelAnimationFrame(frame);
    running = false;
    timeBack();
    bringDown(world);
    sounds.rest(true);
  };

  document.addEventListener('visibilitychange', shown);

  const resized = new ResizeObserver(() => {
    resize();

    if (!running) composer.render(0);
  });
  resized.observe(host);

  const turned = () => nightfall(world, nightOf());
  const themed = new MutationObserver(turned);
  themed.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  scheme.addEventListener('change', turned);

  camera.position.copy(eye.position);
  camera.lookAt(eye.target);
  composer.render(0);
  onProgress(1, 'Open');
  start();

  const play = (on: boolean) => {
    if (on && !sounds.on()) sound(true);
    sounds.music.set(on);
    tellRadio();
  };

  const choose = (index: number) => {
    const count = trackNames.length;
    sounds.music.choose(((index % count) + count) % count);
    play(true);
  };

  return {
    focus,
    browse: () => {
      if (shot?.kind !== 'shelf') look({ kind: 'shelf' });
    },
    enter: () => {
      if (entered) return;

      entered = true;
      dealRest(
        robotModels,
        robotModels.filter((_, index) => sighted.ever[index] === true),
      );
      begin(world);
      drones.forEach(({ model, flight, kind }) => {
        model.group.visible = true;

        if (still && kind === 'camera') {
          flight.position.copy(courseOf(kind, 0, { reading: false, burning: false }).at);
          flight.heading = 0;
        }
      });
      laser.visible = false;
      prank.phase = 'waiting';
      sounds.extra('button', 0);
      look(null);
    },
    sound,
    rest: (on) => {
      resting = on;

      if (on) {
        timeBack();
        bringDown(world);
      }

      if (!on && visible && !document.hidden) start();
    },
    radio: {
      play,
      step: (by) => choose(sounds.music.track() + by),
      choose,
    },
    point: (index) => {
      pointed = index;
    },
    dispose: () => {
      loading.abort();
      limboView?.dispose();
      cancelAnimationFrame(frame);

      cracks.dispose();
      page.dispose();
      sounds.dispose();
      watched.disconnect();
      resized.disconnect();
      themed.disconnect();
      scheme.removeEventListener('change', turned);
      document.removeEventListener('visibilitychange', shown);
      window.removeEventListener('keydown', key);
      window.removeEventListener('keyup', keyUp);
      window.removeEventListener('blur', letGo);
      host.removeEventListener('pointerdown', down);
      host.removeEventListener('pointermove', move);
      host.removeEventListener('pointerup', up);
      host.removeEventListener('pointercancel', up);
      host.removeEventListener('pointerleave', leave);
      host.removeEventListener('lostpointercapture', lost);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);

      if (pending !== null) window.clearTimeout(pending.timer);
      code.points.removeFromParent();
      code.dispose();
      composer.dispose();
      disposeModels(scene, glyphs.values());
      scene.environment?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
};
