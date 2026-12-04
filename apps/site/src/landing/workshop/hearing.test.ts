import { describe, expect, it } from 'vite-plus/test';

import { earOf } from './hearing';
import type { Cue } from './kit/audio';
import { stepWorkshop, switchLights } from './robots';
import { worldOf } from './world';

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

describe('the ear', () => {
  it('hears nothing of what was already so when it began', () => {
    const world = worldOf(names, { lively: true, random: randomOf(1), opening: 'chaos' });

    expect(earOf(world)()).toEqual([]);
  });

  it('hears a switch thrown and the lights coming on', () => {
    const world = worldOf(names, { lively: true, random: randomOf(2), opening: 'chaos' });
    const listen = earOf(world);
    switchLights(world, 'ceiling', true, true);

    expect(listen().map((heard) => heard.cue)).toEqual(['lever', 'lightsOn']);
    expect(listen()).toEqual([]);
  });

  it('hears the money catch fire a few seconds in, and the fire put out', () => {
    const world = worldOf(names, { lively: true, random: randomOf(4), opening: 'chaos' });
    const listen = earOf(world);
    const heard: Array<{ cue: Cue; at: number }> = [];

    for (let step = 0; step < 45 * 60; step++) {
      stepWorkshop(world, 1 / 60);
      listen().forEach((each) => heard.push({ cue: each.cue, at: world.time }));
    }

    const ignite = heard.find((each) => each.cue === 'ignite');
    const douse = heard.find((each) => each.cue === 'douse');

    expect(ignite?.at ?? 0).toBeGreaterThan(3);
    expect(douse?.at ?? 0).toBeGreaterThan(ignite?.at ?? 99);
  });

  it('hears the line run: builds lifted and set down, checked, and merged', () => {
    const world = worldOf(names, { lively: true, random: randomOf(3), opening: 'chaos' });
    const listen = earOf(world);
    const cues = new Set<Cue>();

    for (let step = 0; step < 60 * 60; step++) {
      stepWorkshop(world, 1 / 60);
      listen().forEach((heard) => cues.add(heard.cue));
    }

    expect([...cues]).toEqual(expect.arrayContaining(['lift', 'set', 'scan', 'merge', 'voice']));
    expect(cues.has('pass') || cues.has('fail') || cues.has('flake')).toBe(true);
  });
});
