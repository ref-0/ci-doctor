import { describe, expect, it } from 'vite-plus/test';

import { stepWorkshop } from './robots';
import { backlogOf, scoreOf, working } from './story';
import { type World, worldOf } from './world';

const names = [
  'ci-doctor',
  'ci-runners',
  'shard-tests',
  'speed-up-tests',
  'cache-ci',
  'optimize-graphs',
  'fix-flaky-test',
  'ci-workflows',
  'test-audit',
  'proof-tiers',
  'prove-it',
  'review-gate',
  'ci-merge-workflow',
  'agent-knowledge',
];

/** A seeded random, so a failing run can be run again. */
const randomOf = (seed: number) => {
  let state = seed;

  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;

    return state / 4294967296;
  };
};

/** Runs a backed-up workshop at the scene's step until `done` says so, or `most` seconds pass; says when it was done, or null. */
const runUntil = (world: World, most: number, done: (world: World) => boolean) => {
  for (let step = 0; step < most * 60; step++) {
    stepWorkshop(world, 1 / 60);

    if (done(world)) return world.time;
  }

  return null;
};

/**
 * How long, in seconds, a backed-up line may take to come healthy: about three and a half minutes
 * on average across seeds, the slowest a little under five.
 */
const healthyWithin = 300;

const backedUp = (seed: number) =>
  worldOf(names, { lively: true, random: randomOf(seed), opening: 'chaos' });

describe('the story', () => {
  it('opens with the line backed up', () => {
    const world = backedUp(1);

    expect(world.story.phase).toBe('overwhelmed');
    expect(backlogOf(world)).toBeGreaterThan(10);
    expect(scoreOf(world)).toBe(58);
  });

  it('has ci-doctor measure the line and write the plan', () => {
    for (const seed of [1, 2, 3]) {
      const world = backedUp(seed);

      expect(runUntil(world, 60, ({ story }) => story.planned)).not.toBeNull();
      expect([...world.story.read].toSorted()).toEqual(['backlog', 'checks', 'merges']);
    }
  });

  it('has the workers fit every upgrade, and the score reach 92', () => {
    for (const seed of [1, 2, 3]) {
      const world = backedUp(seed);
      const fixedAt = runUntil(world, healthyWithin, ({ story }) => story.phase === 'healthy');

      expect(fixedAt).not.toBeNull();
      expect(world.upgrades.every(working)).toBe(true);
      expect(scoreOf(world)).toBe(92);
    }
  });

  it('drains the backlog once the line is fixed', () => {
    for (const seed of [1, 4]) {
      const world = backedUp(seed);
      runUntil(world, healthyWithin, ({ story }) => story.phase === 'healthy');
      const backlog = backlogOf(world);

      expect(runUntil(world, 50, (each) => backlogOf(each) <= backlog / 2)).not.toBeNull();
    }
  });

  it('mends the upgrades new code breaks', () => {
    const world = backedUp(5);
    runUntil(world, healthyWithin, ({ story }) => story.phase === 'healthy');

    expect(runUntil(world, 60, ({ story }) => story.phase === 'drifting')).not.toBeNull();
    expect(world.upgrades.some((upgrade) => upgrade.broken)).toBe(true);
    expect(runUntil(world, 90, ({ story }) => story.phase === 'healthy')).not.toBeNull();
  });
});
