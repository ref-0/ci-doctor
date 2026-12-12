import type { Steer } from './kit/limbo-view';
import type { Spot, Vec } from './kit/physics';
import { bin, robotRadius } from './layout';
import type {
  BoardLine,
  FreightState,
  KeeperAct,
  RiderAct,
  TrainPhase,
} from './models/limbo-model';

/**
 * The stop under the workshop, between it and main, where a robot the visitor merged without a
 * review is held: where its platform's top middle is in the workshop, half the platform's length,
 * how far toward the viewer the platform reaches and where its edge drops to the track behind it,
 * where the wall behind the track stands, how far down the track's bed lies, where the rails run,
 * how tall the tunnels' mouths are over the bed, how far into a tunnel a rider goes before it
 * comes out of the other, how tall the room is, and the chute from the bin's shaft: where its
 * mouth is over the platform, how high, and how high up it a rider is held, the chute going by,
 * until the stop is ready to be seen. Everything in the stop is told from the platform's top
 * middle: across to the right, up, and toward the viewer.
 */
export const stop = {
  at: { x: bin.x - 1.5, y: -13, z: bin.z + 0.4 },
  halfLength: 5,
  front: 1.5,
  edge: -1.3,
  wall: -3.1,
  bed: -0.42,
  rails: -2.2,
  arch: 2.05,
  tunnel: 3.2,
  ceiling: 2.5,
  chute: { x: 1.5, z: -0.4, mouth: 2.5, holds: 6.5, floor: 2.2, entry: bin.top - 0.198 },
} as const;

/**
 * The train to main: where its middle stops, how far off it starts and ends, how long it takes to
 * pull in and to pull out, how long its doors take to open or shut, how long it stands with them
 * open, how long it stands shut before it leaves, half its length, its doors' places along it,
 * how long after a rider lands the first one comes, and how long after one leaves the next does,
 * which is a minute after the rider it left behind was back on its feet, in seconds; and how many
 * times round the tunnel a rider goes to bring the next one sooner, and how soon after it's out
 * of the tunnel again, in seconds.
 */
export const rail = {
  rest: -0.9,
  far: 16,
  arrives: 3,
  leaves: 2.8,
  slides: 0.45,
  stands: 5,
  shut: 1.6,
  halfCar: 2.4,
  cab: { x: 1.893, z: 0.249 },
  doors: [-1.2, 1.2],
  first: 2.4,
  next: 53,
  laps: 2,
  soon: 1.5,
} as const;

/** How a rider moves in the stop: how fast it walks, how fast it turns, how wide it is, how hard the chute pulls and how fast it goes in it, and how long it lies where it landed and takes to get up. */
export const stride = {
  pace: 2.5,
  turns: 2.6,
  reach: 0.3,
  pull: 18,
  chute: 6.4,
  lies: 0.7,
  rises: 0.5,
} as const;

/** How close the keeper gets to a rider to stamp it, and how long it tries to before it stamps it from where it stands, in seconds. */
export const patience = { near: 0.9, longest: 6 } as const;

/** What the keeper tells a rider: off its first train, why the rider is held, and, once it has thrown the rider back from the door, whose stop this is; and off its next, with its stamp, that it may go. */
export const told = {
  held: 'Nobody reviewed you. Main takes reviewed builds only. Wait here.',
  rules:
    'You don’t get it. I built this place. Down here I make the rules. Down here I make the threats. Down here... I’m God.',
  reverted: 'Reverted. Up you go.',
} as const;

/** How the keeper speaks: each letter's time and how long a line stays up once it's out, in seconds. */
export const speech = { letter: 0.034, holds: 2.2 } as const;

/**
 * The keeper's shove, at its first train, which the rider plays out by itself: where the rider
 * goes to wait for that train; how long it squares up before it runs at the door, and how fast it
 * runs; how close it gets before the keeper shoves it; how fast it's thrown back and up, and how
 * hard it's pulled down again; how fast it slides to a stop; how long the keeper's arms stay out;
 * how long after the shove the keeper speaks, in seconds; and how close it comes to stand over
 * the rider as it does.
 */
export const shove = {
  mark: { x: 2.4, z: 0.35 },
  squares: 0.4,
  pace: 4.2,
  near: 0.8,
  back: 5,
  up: 3,
  pull: 10,
  grips: 6,
  arms: 0.5,
  speaks: 1.2,
  looms: 1.5,
} as const;

/** How long a line takes the keeper to say, in seconds. */
export const sayingOf = (line: string) => line.length * speech.letter + speech.holds;

/** What the scene hears from the stop, to sound and show: a landing, a train's rumble in, its doors, their slam on the rider, its leaving, a build boarding, a trip round the tunnel, the keeper's shove and its stamp, and the chute's pull. */
export type Heard =
  | 'release'
  | 'swoop'
  | 'joint'
  | 'brake'
  | 'land'
  | 'rumble'
  | 'doors'
  | 'slam'
  | 'depart'
  | 'board'
  | 'wrap'
  | 'bump'
  | 'shove'
  | 'stamp'
  | 'whoosh';

/**
 * The robot down in the stop: where it is and how fast it moves, which way it faces, 0 toward the
 * viewer and turning left as it grows, what it's doing, for how long, how flat it lies, from 0 on
 * its feet to 1 on its back, and the place the visitor pointed it to, if any. It falls down the
 * chute and lies where it landed. Until the keeper has held it back it isn't the visitor's to
 * steer: it's led to wait for the first train, charges the train's door, is flung back by the
 * keeper and lies floored until the keeper has gone. Then it's free to walk, until it's held still
 * for the keeper's stamp and rises back up the chute.
 */
export interface Rider {
  readonly position: Vec;
  readonly velocity: Vec;
  heading: number;
  act: RiderAct;
  for: number;
  prone: number;
  goal: Spot | null;
}

/**
 * The train to main: away, pulling in, standing with its doors open, standing with them shut, or
 * pulling out; for how long; where its middle is along the track; how open its doors are, 0 shut
 * to 1 open; how long until the next one comes; how many have called; and how many times the
 * rider has gone round the tunnel since the last one left, one way less the other.
 */
export interface Train {
  phase: TrainPhase;
  for: number;
  x: number;
  doors: number;
  due: number;
  calls: number;
  laps: number;
}

/**
 * The stop's keeper, who rides the train: where it stands and which way it faces; whether it's
 * aboard, steps off, tells the rider why it's held, braces for the rider's run at the door,
 * shoves it back and warns it, comes over to it, stamps it, or steps back on, and for how long;
 * which of the train's doors it uses, along the train; the last of the train's calls it stepped
 * off at; and the line it's saying, if any.
 */
export interface Keeper {
  readonly position: Vec;
  heading: number;
  act: KeeperAct;
  for: number;
  door: number;
  met: number;
  line: string | null;
}

/** A merge the visitor's session made: a build by its hash, or a robot by its name; whether its checks had failed; which press of the button took it; and whether main sent it back. */
export interface Merge {
  readonly what: 'build' | 'robot';
  readonly name: string;
  readonly red: boolean;
  readonly batch: number;
  reverted: boolean;
}

/** A build waiting on the platform: its merge, where it stands, and whether it waits, slides aboard, or is aboard. A red one waits for good. */
export interface Freight {
  readonly merge: Merge;
  readonly at: Vec;
  readonly from: Vec;
  state: FreightState;
  for: number;
}

/**
 * The stop: the robot the visitor is following down the shaft, if any; the one down there; how
 * the visitor steers it; how long it's been there; the train, the keeper and the builds on the
 * platform; whether the keeper has told the rider why it's held, and stamped it, and whether the
 * rider has gone back up or the visitor gave up; whether the stop is ready to be
 * seen, which the scene says once it has loaded and built it, how far the rider has fallen down
 * the chute, and how much of that the chute went by while it was held; every merge of the session and
 * how many presses of the button there have been; and what the scene has yet to hear.
 */
export interface Limbo {
  rider: Rider | null;
  readonly steer: Steer;
  for: number;
  readonly train: Train;
  readonly keeper: Keeper;
  freight: Array<Freight>;
  heldBack: boolean;
  stamped: boolean;
  sent: boolean;
  ready: boolean;
  fallen: number;
  slipped: number;
  readonly log: Array<Merge>;
  batch: number;
  readonly heard: Array<Heard>;
}

/** Where the keeper stands across the platform: inside the train's door, and out on the platform in front of it. */
const steps = { aboard: stop.rails + 0.5, out: stop.edge + 0.75 } as const;

/** The keeper starts its shift at the controls, looking down the line. */
const aboard = () => ({
  heading: Math.PI / 2,
  act: 'aboard' as const,
  for: 0,
  door: rail.doors[0] ?? 0,
  met: 0,
  line: null,
});

/** A crate's size, as the workshop's. */
const crate = 0.4;

/** The stop with nobody in it: no train, the keeper aboard it, and nothing merged. */
export const limboOf = (): Limbo => ({
  rider: null,
  steer: { ahead: 0, aside: 0, turn: 0 },
  for: 0,
  train: { phase: 'away', for: 0, x: -rail.far, doors: 0, due: rail.first, calls: 0, laps: 0 },
  keeper: { position: { x: -rail.far, y: 0, z: steps.aboard }, ...aboard() },
  freight: [],
  heldBack: false,
  stamped: false,
  sent: false,
  ready: false,
  fallen: 0,
  slipped: 0,
  log: [],
  batch: 0,
  heard: [],
});

/** How many merges the stop remembers. */
const remembers = 24;

/** Whether a merge is a robot still held in the stop, not sent back yet. */
const heldBelow = (merge: Merge) => merge.what === 'robot' && !merge.reverted;

/** Notes a merge of the session, forgetting the oldest past a couple of dozen, but never a robot still held in the stop. */
export const note = (limbo: Limbo, what: Merge['what'], name: string, red: boolean) => {
  limbo.log.push({ what, name, red, batch: limbo.batch, reverted: false });

  while (limbo.log.length > remembers) {
    const oldest = limbo.log.findIndex((merge) => !heldBelow(merge));
    if (oldest < 0) return;

    limbo.log.splice(oldest, 1);
  }
};

/** How many builds wait on the platform at most: the ones that ride, and the red ones held back. */
const holds = { riding: 12, red: 4 } as const;

/**
 * The builds on the platform when a rider lands: the latest merge's, stacked two high by the
 * train's doors, and the session's red ones, held back at the platform's right, apart.
 */
const freightOf = (limbo: Limbo): Array<Freight> => {
  const builds = limbo.log.filter((merge) => merge.what === 'build');
  const riding = builds
    .filter((merge) => !merge.red && merge.batch === limbo.batch)
    .slice(-holds.riding);
  const red = builds.filter((merge) => merge.red).slice(-holds.red);
  const columns = Math.ceil(riding.length / 2);
  const placed = (merge: Merge, x: number, y: number, z: number): Freight => ({
    merge,
    at: { x, y, z },
    from: { x, y, z },
    state: 'waiting',
    for: 0,
  });

  return [
    ...riding.map((merge, index) =>
      placed(
        merge,
        rail.rest + (Math.floor(index / 2) - (columns - 1) / 2) * (crate + 0.06),
        crate / 2 + (index % 2) * crate,
        stop.edge + 0.5,
      ),
    ),
    ...red.map((merge, index) =>
      placed(merge, 3.1 + index * (crate + 0.08), crate / 2, stop.edge + 0.55 + (index % 2) * 0.1),
    ),
  ];
};

/**
 * Drops a robot into the stop from the bin's shaft, `high` above the platform: nobody has told it
 * anything or stamped it, the first train is on its way with the keeper aboard, and the builds
 * the visitor just merged wait on the platform.
 */
export const descend = (limbo: Limbo, high: number) => {
  limbo.rider = {
    position: { x: stop.chute.x, y: high, z: stop.chute.z },
    velocity: { x: 0, y: -stride.chute * 0.4, z: 0 },
    heading: Math.PI,
    act: 'falling',
    for: 0,
    prone: 0,
    goal: null,
  };
  Object.assign(limbo.steer, { ahead: 0, aside: 0, turn: 0 });
  Object.assign(limbo.train, { phase: 'away', for: 0, x: -rail.far, doors: 0, due: rail.first });
  Object.assign(limbo.keeper.position, { x: -rail.far, z: steps.aboard });
  Object.assign(limbo.keeper, aboard());
  limbo.train.calls = 0;
  limbo.train.laps = 0;
  limbo.for = 0;
  limbo.heldBack = false;
  limbo.stamped = false;
  limbo.sent = false;
  limbo.fallen = 0;
  limbo.slipped = 0;
  limbo.freight = freightOf(limbo);
  limbo.heard.push('release');
};

/** Gives up on the stop, as the visitor's Escape does: the rider goes back up at once, unstamped. */
export const giveUp = (limbo: Limbo) => {
  if (limbo.rider !== null) limbo.sent = true;
};

/** Takes the rider out of the stop once it has gone back up, and marks its merge reverted. */
export const leave = (limbo: Limbo) => {
  limbo.rider = null;
  limbo.sent = false;
  limbo.log.forEach((merge) => {
    if (merge.what === 'robot') merge.reverted = true;
  });
};

/** How high the floor is at a place: the platform's top, or the track's bed behind its edge and in the tunnels. */
export const floorAt = (z: number) => (z < stop.edge ? stop.bed : 0);

/**
 * Whether the keeper has yet to step off the train at this call: a rider on its feet is down
 * there, unstamped, and the keeper hasn't stepped off since the train pulled in.
 */
export const keeperDue = (limbo: Limbo) => {
  const { rider, keeper, train } = limbo;
  if (limbo.stamped || rider === null || keeper.act !== 'aboard') return false;

  const afoot = rider.act === 'led' || rider.act === 'free' || rider.act === 'still';

  return afoot && keeper.met < train.calls;
};

/** How dark it is where the rider stands, from 0 in the stop to 1 deep in a tunnel, where it can't see itself come out of the other. */
export const darkAt = (rider: Rider) =>
  Math.min(
    1,
    Math.max(0, (Math.abs(rider.position.x) - stop.halfLength - 0.2) / (stop.tunnel - 0.9)),
  );

/** A step toward a place across the floor at a pace: whether it got there. */
const walkTo = (position: Vec, to: Spot, step: number) => {
  const [x, z] = [to.x - position.x, to.z - position.z];
  const far = Math.hypot(x, z);

  if (far <= step) {
    Object.assign(position, { x: to.x, z: to.z });

    return true;
  }

  position.x += (x / far) * step;
  position.z += (z / far) * step;

  return false;
};

/** The turn from one heading to another, the short way round. */
const turnBetween = (from: number, to: number) => {
  const turn = (to - from) % (Math.PI * 2);

  return turn - Math.PI * 2 * Math.round(turn / (Math.PI * 2));
};

/** Turns toward a place, at most `rate` radians a second. */
const turnToward = (rider: Rider | Keeper, to: Spot, rate: number, seconds: number) => {
  const toward = Math.atan2(to.x - rider.position.x, to.z - rider.position.z);
  const turn = turnBetween(rider.heading, toward);
  rider.heading += Math.sign(turn) * Math.min(Math.abs(turn), rate * seconds);
};

/** What a rider waiting for the first train watches: the tunnel it comes from, the train as it pulls in, and the keeper once it's off the train. */
const watchedBy = (limbo: Limbo): Spot => {
  const { keeper, train } = limbo;
  if (keeper.act !== 'aboard') return keeper.position;

  const along = train.phase === 'away' ? -stop.halfLength : train.x + rail.cab.x;

  return { x: Math.max(-stop.halfLength, along), z: stop.rails };
};

/** Keeps a place on the platform: between its end walls, in front of its edge and behind its front wall. */
const keepOn = (position: Vec) => {
  const inside = stop.halfLength - stride.reach;
  position.x = Math.min(inside, Math.max(-inside, position.x));
  position.z = Math.min(stop.front - stride.reach, Math.max(stop.edge + stride.reach, position.z));
};

/** Whether the train stands at the platform or moves along it, so nothing can be on the track beside it. */
const trainBy = (train: Train, x: number, reach: number) =>
  train.phase !== 'away' && Math.abs(x - train.x) < rail.halfCar + reach;

/**
 * Keeps the rider inside the stop after a step from `was`: on the platform between its walls, on
 * the track's bed behind its edge, or in a tunnel, which only the track leads into; off the
 * train, which shoves it back onto the platform; clear of the builds and the keeper; and out of
 * the far end of one tunnel into the far end of the other.
 */
const hem = (limbo: Limbo, rider: Rider, was: Vec) => {
  const { position } = rider;
  const reach = stride.reach;
  const inside = stop.halfLength - reach;
  const behind = stop.edge - reach;

  if (Math.abs(position.x) > inside && position.z > behind) {
    if (Math.abs(was.x) > stop.halfLength) position.z = behind;
    else position.x = Math.sign(position.x) * inside;
  }

  position.z = Math.min(stop.front - reach, Math.max(stop.wall + reach, position.z));

  if (trainBy(limbo.train, position.x, reach) && position.z < stop.edge + reach * 0.4) {
    if (was.z < stop.edge) limbo.heard.push('bump');

    position.z = stop.edge + reach * 0.4;
  }

  const blocks = [
    ...limbo.freight.filter((each) => each.state === 'waiting').map((each) => each.at),
    limbo.keeper.position,
  ];
  blocks.forEach((block) => {
    const [x, z] = [position.x - block.x, position.z - block.z];
    const far = Math.hypot(x, z);
    const keep = reach + crate * 0.55;
    if (far >= keep || far === 0 || position.z < stop.edge) return;

    position.x = block.x + (x / far) * keep;
    position.z = block.z + (z / far) * keep;
  });

  const end = stop.halfLength + stop.tunnel;
  if (Math.abs(position.x) <= end) return;

  limbo.train.laps += Math.sign(position.x);
  position.x -= Math.sign(position.x) * 2 * end;
  limbo.heard.push('wrap');
};

/** Walks the rider as the visitor steers it, or toward where they pointed, and keeps it in the stop. */
const walk = (limbo: Limbo, rider: Rider, seconds: number) => {
  const { position, velocity } = rider;
  const { steer } = limbo;
  const was = { ...position };
  const steered = steer.ahead !== 0 || steer.aside !== 0 || steer.turn !== 0;
  if (steered) rider.goal = null;

  rider.heading += steer.turn * stride.turns * seconds;
  const [ahead, aside] = [
    { x: Math.sin(rider.heading), z: Math.cos(rider.heading) },
    { x: -Math.cos(rider.heading), z: Math.sin(rider.heading) },
  ];
  const push = Math.max(1, Math.hypot(steer.ahead, steer.aside));
  position.x += ((ahead.x * steer.ahead + aside.x * steer.aside) / push) * stride.pace * seconds;
  position.z += ((ahead.z * steer.ahead + aside.z * steer.aside) / push) * stride.pace * seconds;

  if (rider.goal !== null) {
    const toward = Math.atan2(rider.goal.x - position.x, rider.goal.z - position.z);
    const turn = turnBetween(rider.heading, toward);
    rider.heading += Math.sign(turn) * Math.min(Math.abs(turn), stride.turns * 1.6 * seconds);

    if (Math.abs(turn) < 0.6 && walkTo(position, rider.goal, stride.pace * seconds))
      rider.goal = null;
  }

  hem(limbo, rider, was);
  const floor = floorAt(position.z) + robotRadius;
  position.y += (floor - position.y) * (1 - Math.exp(-14 * seconds));
  velocity.x = (position.x - was.x) / seconds;
  velocity.z = (position.z - was.z) / seconds;
};

/**
 * Moves the rider on: down the chute to the platform, held part way while the stop isn't ready,
 * the chute going by, and up off it; then, by itself, to its mark to watch for the first train,
 * at the train's door once the keeper has spoken, back through the air from the keeper's shove,
 * and along the floor to a stop, where it lies, watching the keeper, until the keeper is done and
 * it gets up; then about as it's steered; or, from wherever it stands, back up to the chute and out.
 */
const stepRider = (limbo: Limbo, rider: Rider, seconds: number) => {
  const { position, velocity } = rider;
  rider.for += seconds;

  switch (rider.act) {
    case 'falling': {
      velocity.y = Math.max(-stride.chute, velocity.y - stride.pull * seconds);
      const before = Math.floor(limbo.fallen / stop.chute.floor);
      limbo.fallen -= velocity.y * seconds;

      if (position.y > stop.ceiling && Math.floor(limbo.fallen / stop.chute.floor) !== before)
        limbo.heard.push('swoop');

      if (!limbo.ready && position.y <= stop.chute.holds) {
        limbo.slipped -= velocity.y * seconds;

        return;
      }

      position.y += velocity.y * seconds;

      if (position.y > robotRadius) return;

      position.y = robotRadius;
      velocity.y = 0;
      rider.act = 'down';
      rider.for = 0;
      limbo.heard.push('land');

      return;
    }

    case 'down':
      if (rider.for < stride.lies + stride.rises) return;

      rider.act = limbo.heldBack ? 'free' : 'led';
      rider.for = 0;

      return;
    case 'led': {
      const was = { ...position };
      // Sidestep to the mark while watching the tunnel. Looking along the walk would turn
      // the visitor into the near wall and then spin them back round as the train arrives.
      walkTo(position, shove.mark, stride.pace * 0.6 * seconds);
      turnToward(rider, watchedBy(limbo), stride.turns, seconds);
      velocity.x = (position.x - was.x) / seconds;
      velocity.z = (position.z - was.z) / seconds;

      return;
    }

    case 'charging': {
      const was = { ...position };
      turnToward(rider, limbo.keeper.position, stride.turns * 3, seconds);

      if (rider.for >= shove.squares) walkTo(position, limbo.keeper.position, shove.pace * seconds);

      velocity.x = (position.x - was.x) / seconds;
      velocity.z = (position.z - was.z) / seconds;

      return;
    }

    case 'flung': {
      velocity.y -= shove.pull * seconds;
      position.x += velocity.x * seconds;
      position.y += velocity.y * seconds;
      position.z += velocity.z * seconds;
      keepOn(position);
      rider.prone = Math.min(1, rider.for / 0.4);
      turnToward(rider, limbo.keeper.position, stride.turns, seconds);

      if (position.y > robotRadius) return;

      position.y = robotRadius;
      velocity.y = 0;
      rider.act = 'floored';
      rider.for = 0;
      limbo.heard.push('land');

      return;
    }

    case 'floored': {
      const grip = Math.exp(-shove.grips * seconds);
      velocity.x *= grip;
      velocity.z *= grip;
      position.x += velocity.x * seconds;
      position.z += velocity.z * seconds;
      keepOn(position);
      turnToward(rider, limbo.keeper.position, stride.turns, seconds);
      rider.prone = limbo.heldBack ? Math.max(0, rider.prone - seconds / stride.rises) : 1;

      if (rider.prone > 0) return;

      Object.assign(velocity, { x: 0, z: 0 });
      rider.act = 'free';
      rider.for = 0;

      return;
    }

    case 'free':
      walk(limbo, rider, seconds);

      return;
    case 'still':
      Object.assign(velocity, { x: 0, z: 0 });

      return;
    case 'rising': {
      const follow = 1 - Math.exp(-8 * seconds);
      velocity.y = Math.min(stride.chute, velocity.y + stride.pull * seconds);
      position.y += velocity.y * seconds;
      position.x += (stop.chute.x - position.x) * follow;
      position.z += (stop.chute.z - position.z) * follow;

      if (position.y > stop.chute.mouth + 1.2) limbo.sent = true;
    }
  }
};

/** Where a door of the train is along the platform now. */
const doorsAt = (train: Train) => rail.doors.map((door) => train.x + door);

/** Slides the builds that ride aboard, one after another, top of each stack first, once the doors are open. */
const board = (limbo: Limbo, seconds: number) => {
  const { train } = limbo;
  const waiting = limbo.freight
    .filter((each) => !each.merge.red && each.state === 'waiting')
    .sort((a, b) => b.from.y - a.from.y);
  const sliding = limbo.freight.filter((each) => each.state === 'boarding');
  const next = waiting[0];

  if (next !== undefined && sliding.every((each) => each.for > 0.28)) {
    next.state = 'boarding';
    next.for = 0;
    limbo.heard.push('board');
  }

  sliding.forEach((each) => {
    each.for += seconds;
    const share = Math.min(1, each.for / 0.7);
    const along = Math.min(1, share / 0.54);
    const across = Math.max(0, (share - 0.42) / 0.58);
    const eased = along * along * (3 - 2 * along);
    const doors = doorsAt(train);
    const door = doors.reduce((near, x) =>
      Math.abs(x - each.from.x) < Math.abs(near - each.from.x) ? x : near,
    );
    each.at.x = each.from.x + (door - each.from.x) * eased;
    each.at.y = each.from.y + (crate * 0.75 - each.from.y) * eased;
    each.at.z = each.from.z + (stop.rails + 0.2 - each.from.z) * across * across * (3 - 2 * across);

    // The first six settle on the rack behind the middle window, the rest in the hold.
    const slot = limbo.freight.indexOf(each);

    if (slot < 6) {
      const stowing = Math.max(0, Math.min(1, (each.for - 0.7) / 0.36));
      const moved = stowing * stowing * (3 - 2 * stowing);
      const bay = Math.floor(slot / 2);
      const offset = bay === 2 ? 0 : (bay * 2 - 1) * 0.439;
      each.at.x += (train.x + offset - each.at.x) * moved;
      each.at.y += (0.396 + (slot % 2) * crate - each.at.y) * moved;
      each.at.z += (stop.rails - 0.406 - each.at.z) * moved;

      if (stowing < 1) return;
    }

    if (share >= 1) each.state = 'aboard';
  });
};

/** Whether the rider stands at one of the train's open doors, trying to board. */
const atDoor = (limbo: Limbo) => {
  const { rider, train } = limbo;
  if (rider === null || rider.act !== 'free') return false;

  const near = doorsAt(train).some((x) => Math.abs(x - rider.position.x) < 0.5);

  return near && rider.position.z < stop.edge + stride.reach + 0.25;
};

/**
 * Runs the train: it comes a while after the rider lands, and again a while after it leaves, or
 * sooner for a rider that has gone round the tunnel enough and is out of it again; it pulls in,
 * opens its doors and takes the builds that ride; it waits for the keeper to step off and back
 * on; and it shuts its doors on the rider when it comes to board, or when it has stood long
 * enough, and pulls out to main.
 */
const stepTrain = (limbo: Limbo, seconds: number) => {
  const { train } = limbo;
  train.for += seconds;

  switch (train.phase) {
    case 'away': {
      if (limbo.rider === null || limbo.rider.act === 'falling') return;

      train.due -= seconds;

      const out = Math.abs(limbo.rider.position.x) <= stop.halfLength;
      if (out && Math.abs(train.laps) >= rail.laps) train.due = Math.min(train.due, rail.soon);

      if (train.due > 0 || limbo.stamped) return;

      Object.assign(train, { phase: 'arriving', for: 0, x: -rail.far, doors: 0 });
      limbo.heard.push('rumble');

      return;
    }

    case 'arriving': {
      const share = Math.min(1, train.for / rail.arrives);
      train.x = rail.rest - rail.far * (1 - share) ** 3;

      if (share < 1) return;

      Object.assign(train, { phase: 'boarding', for: 0, calls: train.calls + 1 });
      limbo.heard.push('doors');

      return;
    }

    case 'boarding': {
      train.doors = Math.min(1, train.doors + seconds / rail.slides);

      if (train.doors >= 1) board(limbo, seconds);

      const loading = limbo.freight.some((each) => each.state === 'boarding');
      const waits = limbo.keeper.act !== 'aboard' || keeperDue(limbo);
      if (waits) return;

      const slammed = train.doors >= 1 && atDoor(limbo);
      if (!slammed && (loading || train.for < rail.stands)) return;

      Object.assign(train, { phase: 'shut', for: 0 });
      limbo.heard.push(slammed ? 'slam' : 'doors');

      return;
    }

    case 'shut':
      train.doors = Math.max(0, train.doors - seconds / (rail.slides * 0.5));

      if (train.for < rail.shut) return;

      Object.assign(train, { phase: 'leaving', for: 0 });
      limbo.heard.push('depart');

      return;
    case 'leaving': {
      const share = Math.min(1, train.for / rail.leaves);
      train.x = rail.rest + rail.far * share ** 3;

      if (share < 1) return;

      Object.assign(train, { phase: 'away', for: 0, due: rail.next, laps: 0 });
    }
  }
};

/** How fast the keeper walks, slower than the rider, so it can be led a dance. */
const keeperPace = 1.5;

/** How long into its stamp the keeper's stamp lands, and how long after it started the rider is sent up, in seconds. */
const stamping = { lands: 0.55, sends: 1.35 } as const;

/** Whether the builds that ride have all gone aboard, so the doorway is clear. */
const loaded = (limbo: Limbo) =>
  limbo.freight.every((each) => each.merge.red || each.state === 'aboard');

/**
 * Runs the keeper, who rides the train. At the first train it steps off, once the builds are
 * aboard, and tells the rider why it's held; the rider runs at the door all the same, and the
 * keeper shoves it back across the platform, walks over to tell it whose stop this is, and steps back on,
 * which is when the rider is held back and gets up. At the next it steps off, comes over to the
 * rider, wherever on the platform the rider goes, stamps it, which sends the rider up at once
 * from where it stands, and steps back on. With the rider gone, it goes back aboard.
 */
const stepKeeper = (limbo: Limbo, seconds: number) => {
  const { keeper, rider, train } = limbo;
  keeper.for += seconds;

  const face = (to: Spot) => {
    keeper.heading = Math.atan2(to.x - keeper.position.x, to.z - keeper.position.z);
  };

  const turnTo = (act: Keeper['act']) => {
    keeper.act = act;
    keeper.for = 0;
  };

  const turnRider = () => {
    if (rider === null) return;

    const toward = Math.atan2(
      keeper.position.x - rider.position.x,
      keeper.position.z - rider.position.z,
    );
    rider.heading += turnBetween(rider.heading, toward) * (1 - Math.exp(-9 * seconds));
  };

  const doorway = { x: train.x + keeper.door, z: steps.aboard };
  const controls = { x: train.x + rail.cab.x, z: stop.rails + rail.cab.z };

  switch (keeper.act) {
    case 'aboard': {
      keeper.line = null;

      if (train.phase !== 'boarding' && train.phase !== 'shut') {
        Object.assign(keeper.position, controls);
        keeper.heading = Math.PI / 2;

        return;
      }

      // Once the keeper has reboarded, walk down the aisle during the door warning.
      // Even the far door is less than one departure interval from the driving position.
      if (!walkTo(keeper.position, controls, seconds * 2.15)) {
        turnToward(keeper, controls, 10, seconds);

        return;
      }

      keeper.heading = Math.PI / 2;
      const open = train.phase === 'boarding' && train.doors >= 1 && loaded(limbo);
      if (rider === null || !open || !keeperDue(limbo)) return;

      keeper.met = train.calls;
      keeper.door = rail.doors.reduce((near, door) =>
        Math.abs(train.x + door - rider.position.x) < Math.abs(train.x + near - rider.position.x)
          ? door
          : near,
      );

      return turnTo('alighting');
    }

    case 'alighting': {
      if (keeper.position.x !== doorway.x) {
        const aisle = { x: doorway.x, z: controls.z };
        turnToward(keeper, aisle, 11, seconds);
        walkTo(keeper.position, aisle, keeperPace * seconds);

        return;
      }

      turnToward(keeper, { x: doorway.x, z: steps.out }, 11, seconds);

      if (!walkTo(keeper.position, { x: doorway.x, z: steps.out }, keeperPace * seconds)) return;

      if (rider === null) return turnTo('boarding');

      face(rider.position);

      if (limbo.heldBack) return turnTo('coming');

      keeper.line = told.held;

      return turnTo('telling');
    }

    case 'telling': {
      if (rider === null) return turnTo('boarding');

      face(rider.position);

      if (keeper.for < sayingOf(told.held)) return;

      keeper.line = null;

      if (rider.act !== 'led') {
        limbo.heldBack = true;

        return turnTo('boarding');
      }

      Object.assign(rider, { act: 'charging', for: 0 });

      return turnTo('bracing');
    }

    case 'bracing': {
      if (rider === null) return turnTo('boarding');

      face(rider.position);
      const [x, z] = [rider.position.x - keeper.position.x, rider.position.z - keeper.position.z];
      const far = Math.max(0.001, Math.hypot(x, z));
      if (far > shove.near) return;

      Object.assign(rider, { act: 'flung', for: 0 });
      Object.assign(rider.velocity, {
        x: (x / far) * shove.back,
        y: shove.up,
        z: (z / far) * shove.back,
      });
      limbo.heard.push('shove');

      return turnTo('warning');
    }

    case 'warning': {
      if (rider === null) return turnTo('boarding');

      face(rider.position);

      if (keeper.for < shove.speaks) return;

      keeper.line = told.rules;
      const far = Math.hypot(
        rider.position.x - keeper.position.x,
        rider.position.z - keeper.position.z,
      );
      if (far > shove.looms)
        walkTo(keeper.position, rider.position, Math.min(far - shove.looms, keeperPace * seconds));

      if (keeper.for < shove.speaks + sayingOf(told.rules)) return;

      limbo.heldBack = true;
      keeper.line = null;

      return turnTo('boarding');
    }

    case 'coming': {
      if (rider === null) return turnTo('boarding');

      face(rider.position);
      const reach = stop.halfLength - 0.5;
      const to = {
        x: Math.min(reach, Math.max(-reach, rider.position.x)),
        z: Math.max(stop.edge + 0.4, rider.position.z),
      };
      const far = Math.hypot(to.x - keeper.position.x, to.z - keeper.position.z);
      const near = Math.hypot(
        rider.position.x - keeper.position.x,
        rider.position.z - keeper.position.z,
      );
      if (far > patience.near * 0.9)
        walkTo(keeper.position, to, Math.min(far - patience.near * 0.9, keeperPace * seconds));

      if (rider.act !== 'free' || (near > patience.near && keeper.for < patience.longest)) return;

      rider.act = 'still';
      rider.goal = null;

      return turnTo('stamping');
    }

    case 'stamping': {
      if (rider === null) return turnTo('boarding');

      turnRider();

      if (!limbo.stamped && keeper.for >= stamping.lands) {
        limbo.stamped = true;
        keeper.line = told.reverted;
        limbo.heard.push('stamp');
      }

      if (keeper.for < stamping.sends) return;

      Object.assign(rider, { act: 'rising', for: 0, goal: null });
      rider.velocity.y = 0;
      limbo.heard.push('whoosh');

      return turnTo('boarding');
    }

    case 'boarding': {
      const out = { x: doorway.x, z: steps.out };
      const inLine = Math.abs(keeper.position.x - doorway.x) < 0.02;
      face(inLine ? doorway : out);

      if (!walkTo(keeper.position, inLine ? doorway : out, keeperPace * seconds) || !inLine) return;

      return turnTo('aboard');
    }
  }
};

/**
 * Takes off the wait for the next train the time a slow frame lost, a second of it at most: the
 * wait is then a minute by the visitor's own clock however slowly the stop draws, and a tab left
 * hidden doesn't bring the train.
 */
export const catchUp = (limbo: Limbo, lost: number) => {
  const { rider, train } = limbo;
  if (rider === null || rider.act === 'falling' || train.phase !== 'away') return;

  train.due -= Math.max(0, Math.min(1, lost));
};

/** Moves the stop on by `seconds`: its rider, its train and its keeper. With nobody down there, only a train still at the platform and a keeper off it move, until they're gone. */
export const stepLimbo = (limbo: Limbo, seconds: number) => {
  const { rider } = limbo;

  if (rider !== null) {
    limbo.for += seconds;
    stepRider(limbo, rider, seconds);
  }

  const { train } = limbo;
  const x = train.x;
  stepTrain(limbo, seconds);

  // Hearing each rail joint as it passes naturally slows the clatter into the platform.
  if (rider !== null && x !== train.x && Math.abs(train.x) < stop.halfLength + rail.halfCar) {
    if (Math.floor(x / 1.28) !== Math.floor(train.x / 1.28)) limbo.heard.push('joint');
    const brakes = rail.rest - 1.44;
    if (x < brakes && train.x >= brakes) limbo.heard.push('brake');
  }

  stepKeeper(limbo, seconds);
};

/** What became of a merge, for the board: a red build and a robot are held, a robot sent back is reverted, and a build boards until its train has gone. */
const stateOf = (limbo: Limbo, merge: Merge): BoardLine['state'] => {
  if (merge.reverted) return 'reverted';

  if (merge.red || merge.what === 'robot') return 'held';

  const waits = limbo.freight.some((each) => each.merge === merge && each.state !== 'aboard');

  return waits ? 'boarding' : 'departed';
};

/** What the board remarks of a merge: what a robot went without, what a red build failed, and nothing of a build that's fine. */
const wordsOf = (merge: Merge) => {
  if (merge.what === 'robot') return 'no review';

  return merge.red ? 'checks failed' : '';
};

/**
 * The board's lines: the session's last merges, newest last, each with what became of it. A robot
 * still held in the stop keeps its line however many builds merge after it.
 */
export const boardOf = (limbo: Limbo, lines = 6): ReadonlyArray<BoardLine> => {
  const held = limbo.log.filter(heldBelow).slice(-lines);
  const others = limbo.log.filter((merge) => !held.includes(merge));
  const rest = others.slice(Math.max(0, others.length - (lines - held.length)));

  return limbo.log.flatMap((merge) =>
    held.includes(merge) || rest.includes(merge)
      ? [{ name: merge.name, words: wordsOf(merge), state: stateOf(limbo, merge) }]
      : [],
  );
};
