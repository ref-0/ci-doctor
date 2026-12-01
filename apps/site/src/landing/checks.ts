/** The seconds one cell of a job's bar stands for. */
export const slice = 30;

/**
 * One check: its cells, one a `slice` of time, each keeping its ID from run to run so a fix moves
 * it; the jobs it waits for; its machine's vCPUs and load; whether it `fails`, on a flaky test; and
 * the tier that runs it instead when a pull request `skips` it.
 */
export interface Job {
  readonly key: string;
  readonly name: string;
  readonly cells: ReadonlyArray<string>;
  readonly needs: ReadonlyArray<string>;
  readonly vcpus: number;
  readonly load: number;
  readonly fails?: boolean;
  readonly skips?: 'main sweep' | 'release';
}

const ids = (prefix: string, from: number, to: number) =>
  Array.from({ length: to - from }, (_, i) => `${prefix}-${from + i}`);

const job = (key: string, name: string, work: ReadonlyArray<string>, more: Partial<Job>): Job => ({
  key,
  name,
  cells: [`setup-${key}`, ...work],
  needs: ['install'],
  vcpus: 4,
  load: 90,
  ...more,
});

/** The small jobs whose work cache-ci restores from a cache, leaving only their setup. */
const cached = ['build', 'types', 'lint'];

/** Five small jobs, each on its own 2 vCPU machine: key, name, cells of work, load. */
const small = [
  ['build', 'Build', 2, 35],
  ['types', 'Types', 2, 30],
  ['lint', 'Lint', 1, 25],
  ['format', 'Format', 1, 15],
  ['licenses', 'Licenses', 1, 10],
] as const;

/**
 * Three heavy checks every pull request runs before ci-doctor, until ci-workflows moves them to
 * the branch that needs them: key, name, cells of work, what it waits for, machine, branch.
 */
const heavy = [
  ['e2e', 'E2E (browsers)', 22, ['install'], { load: 80 }, 'main sweep'],
  ['load', 'Load test', 18, ['install'], { load: 70 }, 'main sweep'],
  ['publish', 'Publish dry run', 5, ['install', 'build'], { vcpus: 2, load: 45 }, 'release'],
] as const;

/**
 * The four shards before ci-doctor: each its tests' range, its slow tests, and its machine. A slow
 * test sits early, mid-run or late, and takes `slices` where any other takes one: speed-up-tests
 * speeds up every one, by varying amounts, to `sped` slices, and ci-runners `moves` those still a
 * little slow onto another shard. Test (3/4) fails on its flaky test, `flaky`.
 */
const shards: ReadonlyArray<{
  readonly from: number;
  readonly to: number;
  readonly slow: ReadonlyArray<
    readonly [at: number, key: string, slices: number, sped: number, moves: boolean]
  >;
  readonly more: Partial<Job>;
}> = [
  {
    from: 0,
    to: 5,
    slow: [
      [1, 'e', 3, 2, true],
      [3, 'a', 4, 1, false],
    ],
    more: { load: 30 },
  },
  { from: 5, to: 10, slow: [[2, 'd', 2, 1, false]], more: { load: 35 } },
  {
    from: 10,
    to: 18,
    slow: [
      [2, 'c', 4, 1, false],
      [5, 'b', 3, 2, true],
    ],
    more: { load: 25, fails: true },
  },
  { from: 18, to: 22, slow: [[1, 'f', 2, 1, false]], more: { vcpus: 8, load: 15 } },
];

/** The flaky test in Test (3/4), red while it fails the shard, until fix-flaky-test fixes it. */
export const flaky = 'test-13';

/**
 * The tests Pip's change can't reach, through any import or package it depends on: one or two in
 * each shard, early or mid-run, and one slow. optimize-graphs stops running them.
 */
const unreached = new Set(['test-1', 'test-7', 'test-12', 'test-16', 'test-20', 'slow-f']);

/** Whether Pip's change reaches a test, the one rule every fix after optimize-graphs runs by. */
const reaches = (id: string) => !unreached.has(id);

type Slow = (typeof shards)[number]['slow'][number];

const slowId = ([, key]: Slow) => `slow-${key}`;

/** The slow tests Pip's change reaches, which speed-up-tests speeds up. */
const reachedSlow = shards.flatMap(({ slow }) => slow).filter((each) => reaches(slowId(each)));

/** Of those, the ones still a little slow that ci-runners moves onto another shard. */
const movable = reachedSlow.filter(([, , , , moves]) => moves);

/** A slow test's cells, its ID once a slice, one cell as wide: `slow-c` four times, once `shrunk` once. */
const cellsOf = ([, key, slices, sped]: Slow, shrunk: boolean) =>
  Array.from({ length: shrunk ? sped : slices }, () => `slow-${key}`);

/**
 * A shard's tests, each its cells: before speed-up-tests or once `shrunk`, without those `moved`
 * away, and once `reached`, only those Pip's change reaches.
 */
const testsOf = (
  { from, to, slow }: (typeof shards)[number],
  { shrunk = false, moved = false, reached = false } = {},
) =>
  ids('test', from, to)
    .flatMap((id, i) => [
      ...slow
        .filter(([at, , , , moves]) => at === i && !(moved && moves))
        .map((each) => cellsOf(each, shrunk)),
      [id],
    ])
    .filter(([id]) => !reached || id === undefined || reaches(id));

/**
 * The shards once ci-runners has spread them, as ci-doctor fills them by recorded time: the
 * `movable` tests, slowest first, each onto the shard with the least time so far, at its start, so
 * each shard runs its slowest first.
 */
const rebalanced = (() => {
  const kept = shards.map((shard) => testsOf(shard, { shrunk: true, moved: true, reached: true }));
  const moved = movable.toSorted((one, other) => other[3] - one[3]);
  const homes = moved.reduce<ReadonlyArray<number>>((placed, _, n) => {
    const time = kept.map(
      (units, shard) =>
        units.flat().length +
        moved
          .slice(0, n)
          .filter((__, k) => placed[k] === shard)
          .reduce((sum, [, , , sped]) => sum + sped, 0),
    );

    return [...placed, time.indexOf(Math.min(...time))];
  }, []);

  return kept.map((units, shard) => [
    ...moved.flatMap((each, k) => (homes[k] === shard ? [cellsOf(each, true)] : [])),
    ...units,
  ]);
})();

const tests = rebalanced.flat();

/**
 * The eight shards the tests are spread onto, filled as ci-doctor fills them: slowest first, each
 * onto the shard with the least time so far.
 */
const spread = tests
  .toSorted((one, other) => other.length - one.length)
  .reduce<ReadonlyArray<ReadonlyArray<string>>>(
    (shards, test) => {
      const least = shards.reduce(
        (best, shard, k) => (shard.length < (shards[best]?.length ?? 0) ? k : best),
        0,
      );

      return shards.map((shard, k) => (k === least ? [...shard, ...test] : shard));
    },
    Array.from({ length: 8 }, () => []),
  );

/** The heavy checks, on every pull request until ci-workflows `moved` them, then skipped. */
const heavyAfter = (moved: boolean) =>
  heavy.map(([key, name, work, needs, more, branch]) =>
    job(key, name, ids(key, 0, work), {
      ...more,
      needs,
      ...(moved && { cells: [], skips: branch }),
    }),
  );

/** What one fix changes in the run, which the run reads by name, never by the fix's place. */
type Change =
  | 'cached'
  | 'tiered'
  | 'reached'
  | 'sped'
  | 'deflaked'
  | 'rebalanced'
  | 'merged'
  | 'resized';

/**
 * The run once the changes `done` have landed. Before any: an install with no cache, five small
 * jobs on idle machines, four uneven shards waiting on Build, one failing, and three heavy checks.
 */
const runAfter = (done: ReadonlySet<Change>): ReadonlyArray<Job> => {
  const install = job('install', 'Install', [], {
    cells: ids('install', 0, done.has('cached') ? 1 : 8),
    needs: [],
    vcpus: 2,
    load: done.has('cached') ? 85 : 40,
  });
  const merged = done.has('merged');
  const resized = done.has('resized');
  const checks = merged
    ? [
        job('build', 'Checks', ['checks-0'], {
          vcpus: resized ? 4 : 2,
          load: resized ? 85 : 100,
        }),
      ]
    : small.map(([key, name, work, load]) =>
        job(key, name, ids(key, 0, done.has('cached') && cached.includes(key) ? 0 : work), {
          vcpus: 2,
          load,
        }),
      );
  const tests = resized
    ? spread.map((cells, i) =>
        job(`shard-${i + 1}`, `Test (${i + 1}/${spread.length})`, cells, {
          load: cells.length > 3 ? 90 : 70,
        }),
      )
    : shards.map((shard, i) =>
        job(
          `shard-${i + 1}`,
          `Test (${i + 1}/4)`,
          (done.has('rebalanced')
            ? rebalanced[i]
            : testsOf(shard, { shrunk: done.has('sped'), reached: done.has('reached') })
          )?.flat() ?? [],
          {
            needs: merged ? ['install'] : ['install', 'build'],
            ...shard.more,
            fails: !done.has('deflaked') && shard.more.fails === true,
          },
        ),
      );

  return [install, ...checks, ...tests, ...heavyAfter(done.has('tiered'))];
};

/**
 * ci-doctor's fixes, in the order it makes them: the skill, the problem, what it did, what it
 * `does` to the run, and the cells
 * it marks before it acts, those of the jobs `marks` names, only those `cells` when it's given; and
 * the jobs whose `machines` it resizes or adds, whose machines it marks too.
 */
export const fixes: ReadonlyArray<{
  readonly skill: string;
  readonly problem: string;
  readonly did: string;
  readonly does: Change;
  readonly marks: ReadonlyArray<string>;
  readonly cells?: ReadonlyArray<string>;
  readonly machines?: ReadonlyArray<string>;
}> = [
  {
    skill: 'cache-ci',
    problem:
      'Install downloads every package, and Build, Types and Lint redo all their work, every run.',
    did: 'It restores the packages and their outputs from caches.',
    does: 'cached',
    marks: ['install', ...cached],
  },
  {
    skill: 'ci-workflows',
    problem: 'Every pull request runs E2E, the load test and the publish dry run.',
    did: 'It runs E2E and the load test in the main sweep, and the dry run on release.',
    does: 'tiered',
    marks: heavy.map(([key]) => key),
  },
  {
    skill: 'optimize-graphs',
    problem: 'Pip’s change touches one package, yet every pull request runs every test.',
    did: 'It runs only the tests the change can reach.',
    does: 'reached',
    marks: ['shard-1', 'shard-2', 'shard-3', 'shard-4'],
    cells: [...unreached],
  },
  {
    skill: 'speed-up-tests',
    problem: 'Five slow tests hold up their shards.',
    did: 'It speeds up every one, some to one slice, some only part way.',
    does: 'sped',
    marks: ['shard-1', 'shard-2', 'shard-3', 'shard-4'],
    cells: reachedSlow.map(slowId),
  },
  {
    skill: 'fix-flaky-test',
    problem: 'A flaky test fails Test (3/4) now and then.',
    did: 'It finds why, fixes it and proves the fix.',
    does: 'deflaked',
    marks: ['shard-3'],
    cells: [flaky],
  },
  {
    skill: 'ci-runners',
    problem: 'The tests still a little slow leave the shards ending unevenly.',
    did: 'It spreads them by their recorded time, slowest first, so the shards end together.',
    does: 'rebalanced',
    marks: ['shard-1', 'shard-2', 'shard-3', 'shard-4'],
    cells: movable.map(slowId),
  },
  {
    skill: 'ci-workflows',
    problem: 'The tests wait on Build, and five small jobs each set up a machine of their own.',
    did: 'It starts the tests after Install, and runs the five as one job.',
    does: 'merged',
    marks: small.map(([key]) => key),
  },
  {
    skill: 'ci-runners',
    problem:
      'Checks crowds a 2 vCPU machine, Test (4/4) idles on 8, and four shards hold the tests.',
    did: 'It moves both to 4 vCPU, and spreads the tests over eight 4 vCPU shards by recorded time.',
    does: 'resized',
    marks: ['shard-1', 'shard-2', 'shard-3', 'shard-4'],
    machines: ['build', 'shard-4', 'shard-5', 'shard-6', 'shard-7', 'shard-8'],
  },
];

/**
 * The run before ci-doctor, then after each fix, each job starting, in cells, when the last of its
 * needs ends: a run's end is the critical path's, never the jobs' sum.
 */
const timed = Array.from({ length: fixes.length + 1 }, (_, landed) => {
  const ends = new Map<string, number>();

  return runAfter(new Set(fixes.slice(0, landed).map(({ does }) => does))).map((each) => {
    const start = Math.max(0, ...each.needs.map((need) => ends.get(need) ?? 0));
    ends.set(each.key, start + each.cells.length);

    return { ...each, start, end: start + each.cells.length };
  });
});

/** The most rows any run draws: the timeline keeps that height the whole way through. */
export const rows = Math.max(...timed.map((run) => run.length));

/**
 * Each run, every job on its row: the heavy checks on the last rows always, so a run with fewer
 * jobs, once ci-workflows merges five, leaves its gap above them for the shards to fill.
 */
export const runs = timed.map((run) =>
  run.map((each, i) => ({
    ...each,
    row: heavy.some(([key]) => key === each.key) ? rows - (run.length - i) : i,
  })),
);

export type Placed = (typeof runs)[number][number];

/** A duration as CI's own pages write it: `45s`, `1m`, `1m 30s`. */
export const ciDuration = (seconds: number) =>
  seconds < 60
    ? `${seconds}s`
    : `${Math.floor(seconds / 60)}m${seconds % 60 === 0 ? '' : ` ${seconds % 60}s`}`;

/**
 * A duration as a clock counts it, its seconds always two digits once it passes a minute, so a
 * changing time keeps its width: `45s`, `2m 00s`, `2m 30s`.
 */
export const clockDuration = (seconds: number) =>
  seconds < 60
    ? `${seconds}s`
    : `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
