import { bin, kicker, pile, shelf, switchBox } from './layout';
import type { Book, Circuit, Crate, Robot, Say, Upgrade, World } from './world';

/**
 * A sound the workshop makes, by what made it: an arm lifting a build or setting it down, the gate
 * starting a check and how it ends, the cache press's stamp, the kicker, a build landing in the
 * bin, the bin's elevator starting down, a switch thrown and the lights coming on or going off, a
 * robot's voice, a skill's book taken to read, the money catching fire and the fire put out, an upgrade seated or broken by
 * new code, and ci-doctor's cheer when the line is fixed.
 */
export type Cue =
  | 'lift'
  | 'set'
  | 'scan'
  | 'pass'
  | 'fail'
  | 'flake'
  | 'stamp'
  | 'kick'
  | 'merge'
  | 'lower'
  | 'book'
  | 'ignite'
  | 'douse'
  | 'lever'
  | 'lightsOn'
  | 'lightsOff'
  | 'voice'
  | 'fit'
  | 'break'
  | 'cheer';

/**
 * One sound, as the workshop heard it: its cue, where across the bench it came from, and, for a
 * robot's voice, what it said and which robot, so each robot keeps its own pitch.
 */
export interface Heard {
  readonly cue: Cue;
  readonly x: number;
  readonly say?: Exclude<Say, null>;
  readonly robot?: number;
}

/** A crate's state as the ear compares it frame to frame. */
const crateState = (crate: Crate) => `${crate.place}:${crate.check}:${crate.cached}`;

/** An upgrade's state as the ear compares it frame to frame. */
const upgradeState = (upgrade: Upgrade) => `${upgrade.state}:${upgrade.broken}`;

/** What a crate's change from `was` to now sounds like, if anything. */
const crateCue = (crate: Crate, was: string): Cue | null => {
  const [place, check, cached] = was.split(':');
  if (cached === 'false' && crate.cached) return 'stamp';

  if (place !== 'lifted' && crate.place === 'lifted') return 'lift';

  if (place === 'lifted' && crate.place === 'bin') return 'merge';

  if (place === 'lifted' && (crate.place === 'belt' || crate.place === 'looped')) return 'set';

  if (crate.place !== 'belt') return null;

  if (check === 'new' && crate.check === 'checking') return 'scan';

  if (check !== 'checking') return null;

  if (crate.check === 'passed') return 'pass';

  if (crate.check === 'failed') return crate.flaky ? 'flake' : 'fail';

  return null;
};

/** What an upgrade's change from `was` to now sounds like, if anything. */
const upgradeCue = (upgrade: Upgrade, was: string): Cue | null => {
  const [state, broken] = was.split(':');
  if (broken === 'false' && upgrade.broken) return 'break';

  return state !== 'fitted' && upgrade.state === 'fitted' ? 'fit' : null;
};

/**
 * An ear on the workshop: each call compares the world with how it was at the last call and
 * returns what it heard in between, in no particular order. It hears nothing of what was already
 * so when it began.
 */
export const earOf = (world: World) => {
  const crates = new Map<Crate, string>(world.crates.map((crate) => [crate, crateState(crate)]));
  const upgrades = new Map<Upgrade, string>(
    world.upgrades.map((upgrade) => [upgrade, upgradeState(upgrade)]),
  );
  const power = new Map<Circuit, boolean>(
    [...world.power].map(([circuit, { on }]) => [circuit, on]),
  );
  const voices = new Map<Robot, readonly [Say, number]>(
    world.robots.map((robot) => [robot, [robot.say, robot.sayFor]]),
  );
  const readers = new Map<Book, Robot | null>(world.books.map((book) => [book, book.readBy]));
  let kickedAt = world.kickedAt;
  let cheered = world.story.cheered;
  let lowering = world.elevator.phase === 'lowering';
  let burning = world.fire.level > 0;

  return (): ReadonlyArray<Heard> => {
    const heard: Array<Heard> = [];

    world.crates.forEach((crate) => {
      const now = crateState(crate);
      const was = crates.get(crate) ?? now;
      crates.set(crate, now);

      if (was === now) return;

      const cue = crateCue(crate, was);
      if (cue !== null) heard.push({ cue, x: crate.body.position.x });
    });

    world.upgrades.forEach((upgrade) => {
      const now = upgradeState(upgrade);
      const was = upgrades.get(upgrade) ?? now;
      upgrades.set(upgrade, now);

      if (was === now) return;

      const cue = upgradeCue(upgrade, was);
      if (cue !== null) heard.push({ cue, x: upgrade.body.position.x });
    });

    world.power.forEach(({ on }, circuit) => {
      if (power.get(circuit) === on) return;

      power.set(circuit, on);
      heard.push({ cue: 'lever', x: switchBox.x }, { cue: on ? 'lightsOn' : 'lightsOff', x: 0 });
    });

    world.robots.forEach((robot) => {
      const [said, sayFor] = voices.get(robot) ?? [null, 0];
      voices.set(robot, [robot.say, robot.sayFor]);
      const fresh = robot.say !== said || robot.sayFor > sayFor + 0.2;
      if (robot.say === null || robot.sayFor <= 0 || !fresh) return;

      heard.push({ cue: 'voice', x: robot.body.position.x, say: robot.say, robot: robot.id });
    });

    world.books.forEach((book) => {
      const was = readers.get(book) ?? null;
      readers.set(book, book.readBy);

      if (was === null && book.readBy !== null) heard.push({ cue: 'book', x: shelf.x });
    });

    if (world.elevator.phase === 'lowering' && !lowering) heard.push({ cue: 'lower', x: bin.x });
    lowering = world.elevator.phase === 'lowering';

    if (!burning && world.fire.level > 0) heard.push({ cue: 'ignite', x: pile.x });

    if (burning && world.fire.level <= 0) heard.push({ cue: 'douse', x: pile.x });
    burning = world.fire.level > 0;

    if (world.kickedAt !== kickedAt) {
      kickedAt = world.kickedAt;
      heard.push({ cue: 'kick', x: kicker.x });
    }

    if (world.story.cheered && !cheered) heard.push({ cue: 'cheer', x: 0 });
    cheered = world.story.cheered;

    return heard;
  };
};
