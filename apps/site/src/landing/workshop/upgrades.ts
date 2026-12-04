import type { ToolKind } from './models/things-model';
import type { Line } from './world';

/** Everything the workshop needs to know about one skill's upgrade. */
interface UpgradeOf {
  /** What it does to the line once it's fitted and working. */
  readonly effect: (line: Line) => Line;
  /** How many points it adds to ci-doctor's score once it works. */
  readonly points: number;
  /** The tool its work takes, or null for one worked by hand, reading. */
  readonly tool: ToolKind | null;
  /** Its place in ci-doctor's plan, from 0: what costs the line most first. */
  readonly plan: number;
  /**
   * Its socket along the belt's front, from 0 at the belt's start: what runs and on what first,
   * then the checks the gate makes, then what merges, and last the agents' own know-how.
   */
  readonly socket: number;
}

/**
 * Every skill's upgrade, one entry each. The hub, ci-doctor, has none: it works its console.
 * Together the points come to 34, over the 58 the line starts at.
 */
export const upgrades = {
  'ci-workflows': {
    effect: (line) => ({ ...line, beltSpeed: line.beltSpeed * 3 }),
    points: 2,
    tool: 'wrench',
    plan: 7,
    socket: 0,
  },
  'optimize-graphs': {
    effect: (line) => ({ ...line, checkSeconds: line.checkSeconds * 0.75 }),
    points: 3,
    tool: 'wrench',
    plan: 5,
    socket: 1,
  },
  'cache-ci': {
    effect: (line) => ({ ...line, cacheShare: 0.45 }),
    points: 3,
    tool: 'screwdriver',
    plan: 2,
    socket: 2,
  },
  'ci-runners': {
    effect: (line) => ({ ...line, checkSeconds: line.checkSeconds * 0.6 }),
    points: 3,
    tool: 'wrench',
    plan: 3,
    socket: 3,
  },
  'shard-tests': {
    effect: (line) => ({ ...line, checkSeconds: line.checkSeconds * 0.75 }),
    points: 2,
    tool: 'hammer',
    plan: 6,
    socket: 4,
  },
  'speed-up-tests': {
    effect: (line) => ({ ...line, checkSeconds: line.checkSeconds * 0.5 }),
    points: 4,
    tool: 'oilcan',
    plan: 1,
    socket: 5,
  },
  'test-audit': {
    effect: (line) => ({ ...line, checkSeconds: line.checkSeconds * 0.85 }),
    points: 2,
    tool: 'magnifier',
    plan: 8,
    socket: 6,
  },
  'proof-tiers': {
    effect: (line) => ({ ...line, checkSeconds: line.checkSeconds * 0.85 }),
    points: 2,
    tool: 'screwdriver',
    plan: 9,
    socket: 7,
  },
  'fix-flaky-test': {
    effect: (line) => ({ ...line, flakyShare: 0.03 }),
    points: 4,
    tool: 'magnifier',
    plan: 0,
    socket: 8,
  },
  'prove-it': {
    effect: (line) => ({ ...line, failShare: 0.02 }),
    points: 2,
    tool: 'magnifier',
    plan: 11,
    socket: 9,
  },
  'review-gate': {
    effect: (line) => ({ ...line, mergeSeconds: line.mergeSeconds * 0.55 }),
    points: 2,
    tool: 'magnifier',
    plan: 10,
    socket: 10,
  },
  'ci-merge-workflow': {
    effect: (line) => ({ ...line, mergeSeconds: line.mergeSeconds * 0.3, ejects: true }),
    points: 3,
    tool: 'oilcan',
    plan: 4,
    socket: 11,
  },
  'agent-knowledge': {
    effect: (line) => ({ ...line, pace: line.pace * 1.25 }),
    points: 2,
    tool: null,
    plan: 12,
    socket: 12,
  },
} satisfies Record<string, UpgradeOf>;

/** A skill that has an upgrade. */
export type UpgradeSkill = keyof typeof upgrades;

/** Whether a skill has an upgrade. */
export const isUpgradeSkill = (skill: string): skill is UpgradeSkill =>
  Object.hasOwn(upgrades, skill);

const skills = Object.keys(upgrades).filter(isUpgradeSkill);

/** The order the upgrades fit along the belt's front, from its start to its end. */
export const slotOrder: ReadonlyArray<UpgradeSkill> = [...skills].sort(
  (one, other) => upgrades[one].socket - upgrades[other].socket,
);

/** The order ci-doctor's plan takes the upgrades in: what costs the line most first. */
export const planOrder: ReadonlyArray<UpgradeSkill> = [...skills].sort(
  (one, other) => upgrades[one].plan - upgrades[other].plan,
);
