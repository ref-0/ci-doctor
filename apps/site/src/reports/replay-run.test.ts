import { countOf } from '@ref0/ui/lib';
import { describe, expect, it } from 'vite-plus/test';

import type { JobGraph, RunJob, SampledRun } from './replay-data';
import {
  introWords,
  MOST_ROWS,
  replayLabel,
  pickRun,
  replayOf,
  rowWords,
  shardsOf,
  ticksOf,
} from './replay-run';

/** A job of pip/garden's CI, started at `startMin` and ended at `endMin`, with its waits. */
const job = (
  name: string,
  times: Partial<RunJob> & { readonly startMin: number; readonly endMin: number },
): RunJob => ({
  name,
  needs: [],
  readyMin: times.startMin - (times.queueMin ?? 0),
  createdMin: times.startMin - (times.queueMin ?? 0),
  blockedMin: 0,
  hiddenMin: 0,
  queueMin: 0,
  workMin: times.endMin - times.startMin,
  setupMin: 0,
  ...times,
});

/** pip/garden's build, four test shards waiting on their slowest, and the gate after them. */
const gardenJobs: ReadonlyArray<RunJob> = [
  job('build', { startMin: 0.5, endMin: 4, queueMin: 0.5, setupMin: 1 }),
  job('test (1)', { startMin: 4.2, endMin: 10, queueMin: 0.2, setupMin: 2, readyMin: 4 }),
  job('test (2)', { startMin: 4.2, endMin: 12, queueMin: 0.2, setupMin: 2, readyMin: 4 }),
  job('test (3)', { startMin: 4.2, endMin: 16.9, queueMin: 0.2, setupMin: 2, readyMin: 4 }),
  job('test (4)', { startMin: 4.2, endMin: 11, queueMin: 0.2, setupMin: 2, readyMin: 4 }),
  job('result', { startMin: 16.9, endMin: 17, readyMin: 16.9 }),
];

const gardenRun = (overrides: Partial<SampledRun> = {}): SampledRun => ({
  id: 1,
  fits: true,
  spanMin: 17,
  path: ['build', 'test (3)', 'result'],
  topBlocker: 'build',
  jobs: gardenJobs,
  ...overrides,
});

const garden: JobGraph = {
  runsUsed: 3,
  pathMinP50: 17,
  topBlockers: [{ name: 'build', runs: 3, heldJobs: 5, jobs: 6, tookMin: 3.5, heldJobMin: 40 }],
  perRun: [
    gardenRun({ id: 1, spanMin: 21 }),
    gardenRun({ id: 2, spanMin: 17 }),
    gardenRun({ id: 3, spanMin: 15 }),
  ],
};

describe('pickRun', () => {
  it('picks the run nearest the median wait', () => {
    expect(pickRun(garden)?.id).toBe(2);
  });

  it('prefers runs that fit the job graph, and the lower median without a p50', () => {
    const mixed: JobGraph = {
      perRun: [
        gardenRun({ id: 1, spanMin: 10, fits: false }),
        gardenRun({ id: 2, spanMin: 30 }),
        gardenRun({ id: 3, spanMin: 20 }),
      ],
    };

    expect(pickRun(mixed)?.id).toBe(3);
  });
});

describe('shardsOf', () => {
  it('groups jobs whose names count 1 to n, but not versions', () => {
    const jobs = [
      job('test (darwin, 1)', { startMin: 0, endMin: 1 }),
      job('test (darwin, 2)', { startMin: 0, endMin: 1 }),
      job('lint on Python 3.11', { startMin: 0, endMin: 1 }),
      job('lint on Python 3.12', { startMin: 0, endMin: 1 }),
      job('build arm64', { startMin: 0, endMin: 1 }),
    ];

    expect(shardsOf(jobs).map((group) => group.map(({ name }) => name))).toEqual([
      ['test (darwin, 1)', 'test (darwin, 2)'],
    ]);
  });
});

describe('replayOf', () => {
  it('draws each job queued, set up and at work, and the shards waiting on their slowest', () => {
    const replay = replayOf(garden);
    const second = replay?.rows.find((row) => row.name === 'test (2)');

    expect(replay?.jobs).toBe(6);
    expect(second?.queued).toEqual({ from: 4, to: 4.2 });
    expect(second?.setup).toEqual({ from: 4.2, to: 6.2 });
    expect(second?.work).toEqual({ from: 6.2, to: 12 });
    expect(second?.waiting).toEqual({ from: 12, to: 16.9 });
    expect(replay?.rows.find((row) => row.name === 'test (3)')?.waiting).toBeNull();
  });

  it('marks the path, and its longest job', () => {
    const rows = replayOf(garden)?.rows ?? [];

    expect(rows.filter((row) => row.onPath).map((row) => row.name)).toEqual([
      'build',
      'test (3)',
      'result',
    ]);
    expect(rows.filter((row) => row.setsWait).map((row) => row.name)).toEqual(['test (3)']);
  });

  it('says the numbers that matter, and the top blocker that ran', () => {
    const replay = replayOf(garden);

    expect(replay?.facts).toEqual([
      'Slowest of 4 shards 1.74× the median',
      'setup 25% of job time',
      '0.7 minutes waiting for runners on the path',
    ]);
    expect(replay?.blocker).toEqual({ name: 'build', heldJobs: 5, runs: 3, of: 3 });
  });

  it('folds a big matrix into its slowest leg, keeping the path', () => {
    const legs = Array.from({ length: 40 }, (_, index) =>
      job(`mo/kiln (shard ${index + 1})`, { startMin: 1, endMin: 2 + (index % 7) }),
    );
    const replay = replayOf({
      perRun: [gardenRun({ jobs: [...gardenJobs, ...legs], path: ['build', 'mo/kiln (shard 7)'] })],
    });

    expect(replay?.rows.length).toBeLessThanOrEqual(MOST_ROWS);
    expect(replay?.rows.find((row) => row.name === 'mo/kiln (shard 7)')?.also).toBe(39);
  });

  it('caps rows, keeping the path and the longest, and says what it left out', () => {
    const many = Array.from({ length: 30 }, (_, index) =>
      job(`check ${String.fromCharCode(97 + (index % 26))}${index}`, {
        startMin: 0,
        endMin: 0.1 * (index + 1),
      }),
    );
    const replay = replayOf({ perRun: [gardenRun({ jobs: [...gardenJobs, ...many] })] });

    expect(replay?.rows.length).toBe(MOST_ROWS);
    expect(replay?.rows.some((row) => row.name === 'result')).toBe(true);
    expect(replay?.unshown?.jobs).toBe(36 - MOST_ROWS);
  });

  it('is nothing for a report without sampled runs, as older scorers wrote', () => {
    expect(replayOf(undefined)).toBeUndefined();
    expect(replayOf(null)).toBeUndefined();
    expect(replayOf({ runsUsed: 0 })).toBeUndefined();
    expect(replayOf({ perRun: [gardenRun({ jobs: [] })] })).toBeUndefined();
  });
});

describe('words', () => {
  it('says what was replayed, and a row in words', () => {
    const replay = replayOf(garden);
    const build = replay?.rows.find((row) => row.name === 'build');

    expect(replay && introWords(replay)).toBe(
      `The median of 3 sampled PR runs: 17 minutes, ${countOf(6, 'job', 'jobs')}.`,
    );
    expect(build && rowWords(build)).toBe(
      'queued 0.5 minutes · setup 1 minute · work 2.5 minutes · on the path that sets the wait',
    );
  });

  it('labels a row without repeated parts, a group by its count, cutting only the first part', () => {
    expect(replayLabel('linux-x64-asan / build / build', 0, 30)).toBe('linux-x64-asan / build');
    expect(replayLabel('linux-x64-asan / test / test (linux, 1)', 2, 30)).toBe(
      'linux-x64-asan / test ×3',
    );
    expect(replayLabel('windows-arm64-native-preview / test / test (win, 1)', 1, 30)).toBe(
      'windows-arm64-nativ… / test ×2',
    );
    expect(replayLabel('build', 0, 30)).toBe('build');
  });

  it('ticks at a round step, at most six', () => {
    expect(ticksOf(54.6)).toEqual([0, 15, 30, 45]);
    expect(ticksOf(0.6)).toEqual([0, 0.2, 0.4, 0.6]);
    expect(ticksOf(17)).toEqual([0, 5, 10, 15]);
  });
});
