import type { ToolKind } from './models/things-model';

/**
 * What the visitor does with what they hold, pressing F: knocks with the hammer, tightens with the
 * wrench, turns the screwdriver, looks closer through the magnifier, oils with the can, sprays the
 * extinguisher for as long as F is held, shakes a build or an upgrade, tickles a robot, or, with
 * the robot back from the stop below in its coat, slows time for as long as F is held; and,
 * holding a drone, scans with the scanner, takes a photo with the camera, and drops a new build
 * from the courier.
 */
export type Use =
  | 'knock'
  | 'tighten'
  | 'turn'
  | 'inspect'
  | 'oil'
  | 'spray'
  | 'shake'
  | 'tickle'
  | 'slow'
  | 'scan'
  | 'snap'
  | 'deliver';

/** Each tool's use. */
export const toolUses: Readonly<Record<ToolKind, Use>> = {
  hammer: 'knock',
  wrench: 'tighten',
  screwdriver: 'turn',
  magnifier: 'inspect',
  oilcan: 'oil',
  extinguisher: 'spray',
};

/**
 * How a use plays: the word its key's hint shows, and the verb a tool's tip uses for it; how long
 * one press of F plays, in seconds, or 0 for one that plays while F is held; the shares of that
 * time at which it does something, a knock striking or a ratchet clicking, the first of them
 * touching whatever is below; how far over that the grip comes at its lowest; and how far right
 * of the grip the tool's working end is then.
 */
export interface Play {
  readonly words: string;
  readonly verb: string;
  readonly lasts: number;
  readonly beats: ReadonlyArray<number>;
  readonly above: number;
  readonly reach: number;
}

export const plays: Readonly<Record<Use, Play>> = {
  knock: { words: 'Knock', verb: 'knock', lasts: 0.42, beats: [0.5], above: 0.13, reach: 0.21 },
  tighten: {
    words: 'Tighten',
    verb: 'tighten',
    lasts: 1,
    beats: [0.33, 0.5, 0.67],
    above: 0.31,
    reach: 0,
  },
  turn: { words: 'Turn', verb: 'turn it', lasts: 0.9, beats: [0.22], above: 0.24, reach: 0 },
  inspect: {
    words: 'Look closer',
    verb: 'look closer',
    lasts: 1.1,
    beats: [0.3],
    above: 0.16,
    reach: 0,
  },
  oil: { words: 'Oil', verb: 'oil', lasts: 1, beats: [0.3, 0.45, 0.6], above: 0.42, reach: 0.25 },
  spray: { words: 'Hold to spray', verb: 'spray', lasts: 0, beats: [], above: 0, reach: 0 },
  shake: { words: 'Shake', verb: 'shake it', lasts: 0.55, beats: [0], above: 0, reach: 0 },
  tickle: { words: 'Tickle', verb: 'tickle', lasts: 0.9, beats: [0], above: 0, reach: 0 },
  slow: { words: 'Slow time', verb: 'slow time', lasts: 0, beats: [], above: 0, reach: 0 },
  scan: { words: 'Scan', verb: 'scan', lasts: 1.2, beats: [0.2], above: 0, reach: 0 },
  snap: {
    words: 'Take a photo',
    verb: 'take a photo',
    lasts: 0.7,
    beats: [0.15],
    above: 0,
    reach: 0,
  },
  deliver: {
    words: 'Drop a build',
    verb: 'drop a build',
    lasts: 0.9,
    beats: [0.15],
    above: 0,
    reach: 0,
  },
};

/**
 * Where a held thing is partway through a use: how far it's lowered toward what's below, from 0,
 * where the visitor holds it, to 1, its play's height over it; how far it rises, and how far it's
 * nudged right, in units; and its turn, as angles about the world's axes applied Z, then X, then
 * Y: the turn a tool takes in the world, or, for a shake, a jiggle on top of how it's held.
 */
export interface Pose {
  readonly lower: number;
  readonly rise: number;
  readonly nudge: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/** Eases from 0 to 1 over the shares from `from` to `to`, held beyond them. */
const between = (share: number, from: number, to: number) => {
  const along = Math.min(1, Math.max(0, (share - from) / (to - from)));

  return along * along * (3 - 2 * along);
};

/** Down over the first fifth, held, and up over the last: how low a tool working below goes. */
const dip = (share: number) => between(share, 0, 0.2) - between(share, 0.8, 1);

const held: Pose = { lower: 0, rise: 0, nudge: 0, x: 0, y: 0, z: 0 };

/**
 * A held thing's pose a `share` of the way through a use. The hammer swings back, then down and
 * over to the right, its face striking what's below, and comes back up. The wrench, head down,
 * works to and fro over what's below; the screwdriver, tip down, spins. The magnifier comes down
 * and tips its lens up to the camera; the oil can tips its spout over. A build or an upgrade
 * jiggles, dying away; a robot wriggles. The scanner dips over what it scans, the camera kicks up
 * as it flashes, and the courier bobs up as it lets its build go. The spray has no pose of its
 * own: the scene aims it; nor has slowing time: the robot poses itself.
 */
export const poseOf = (use: Use, share: number): Pose => {
  const working = dip(share);

  switch (use) {
    case 'knock': {
      const raised = between(share, 0, 0.3) - between(share, 0.3, 0.46);
      const struck = between(share, 0.3, 0.46) - between(share, 0.62, 1);

      return { ...held, lower: struck, rise: raised * 0.12, z: raised * 0.6 - struck * 1.5 };
    }

    case 'tighten':
      return {
        ...held,
        lower: working,
        z: Math.PI + working * 0.45 * Math.sin(share * Math.PI * 6),
      };
    case 'turn':
      return {
        ...held,
        lower: working,
        x: Math.sin(share * 40) * 0.05 * working,
        y: between(share, 0.15, 0.85) * Math.PI * 8,
        z: Math.PI,
      };
    case 'inspect':
      return {
        ...held,
        lower: working,
        x: -0.45 * working,
        z: Math.sin(share * Math.PI * 3) * 0.15 * working,
      };
    case 'oil':
      return { ...held, lower: working, z: -1.6 * working };
    case 'shake': {
      const at = share * plays.shake.lasts;
      const left = 1 - share;

      return {
        ...held,
        nudge: Math.sin(at * 55) * 0.05 * left,
        x: Math.sin(at * 47) * 0.3 * left,
        z: Math.sin(at * 39) * 0.35 * left,
      };
    }

    case 'tickle':
      return { ...held, nudge: Math.sin(share * 40) * 0.04 * (1 - share) };
    case 'scan':
      return { ...held, rise: 0.12 * (between(share, 0.7, 1) - between(share, 0, 0.15)) };
    case 'snap':
      return { ...held, rise: 0.08 * (between(share, 0.1, 0.2) - between(share, 0.2, 1)) };
    case 'deliver':
      return { ...held, rise: 0.3 * (between(share, 0.1, 0.3) - between(share, 0.5, 1)) };
    case 'spray':
    case 'slow':
      return held;
  }
};
