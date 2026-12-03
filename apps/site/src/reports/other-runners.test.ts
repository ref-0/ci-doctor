import { expect, it } from 'vite-plus/test';

import { medianOf } from '../runners/bench/bench';
import { GITHUB, runnerById } from '../runners/runners';
import { compareHref, needsOf, otherRunnersOf } from './other-runners';
import type { RunnerUse, StoredReport } from './report';
import { report } from './report.fixture';

/** A provider's runners in a report, on GitHub's standard runners unless a test says otherwise. */
const runner = (fields: Partial<RunnerUse> = {}): RunnerUse => ({
  name: 'GitHub-hosted',
  label: 'ubuntu-latest',
  jobs: 40,
  minutesShare: 1,
  usdShare: 1,
  pricedShare: 1,
  queueP50Sec: 4,
  queueP90Sec: 6,
  setupMinPerJob: 0.4,
  ...fields,
});

/** Pip's report at $2.40 a merged PR, a fifth of it whole-minute rounding, on the runners given. */
const on = (
  runners: ReadonlyArray<RunnerUse>,
  { free = false, usd = 2.4 }: { readonly free?: boolean; readonly usd?: number | null } = {},
): StoredReport => ({
  ...report,
  efficiency: {
    ...report.efficiency,
    usdPerMergedPr: usd,
    standardRunnersFree: free,
    roundingShare: 0.2,
    runners,
  },
});

it("prices a private repo's CI on each other provider from its own rate, cheapest first, less the rounding a per-second one doesn't bill", () => {
  const other = otherRunnersOf(on([runner()]));
  const github = runnerById('github');

  expect(other?.by).toBe('cost');
  expect(other?.now).toMatchObject({ runner: { name: GITHUB }, usd: 2.4, times: 1 });
  expect(other?.others).toHaveLength(5);

  for (const row of other?.others ?? []) {
    const rate = row.runner.at4.linux ?? 0;
    const rounded = row.runner.billedBy === 'second' ? 0.8 : 1;

    expect(row.times).toBeCloseTo((rate / (github?.at4.linux ?? 1)) * rounded);
    expect(row.usd).toBeCloseTo(2.4 * row.times);
  }

  const costs = (other?.others ?? []).map(({ usd }) => usd);
  expect(costs).toEqual(costs.toSorted((a, b) => a - b));
});

it('lists a public repo on free standard runners by how fast each built Redis, as it pays nothing now', () => {
  const other = otherRunnersOf(on([runner()], { free: true }));
  const builds = (other?.others ?? []).map(({ bench }) =>
    bench === undefined ? null : medianOf(bench, 'redisBuildSec'),
  );

  expect(other).toMatchObject({ by: 'speed', free: true });
  expect(builds).not.toContain(null);
  expect(builds).toEqual(builds.toSorted((a, b) => (a ?? 0) - (b ?? 0)));
});

it('leaves out a runner whose jobs took over a minute to start, the provider it runs on now, and an arm64-only one for x64 jobs', () => {
  const ids = (otherRunnersOf(on([runner()]))?.others ?? []).map(({ runner }) => runner.id);

  expect(ids).not.toContain('instabox');
  expect(ids).not.toContain('github');
  expect(ids).not.toContain('flamewill');
});

it("reads the systems a repo's jobs need from its labels, lists none whose pages say it lacks one, and notes where they don't say", () => {
  const macos = on([runner(), runner({ label: 'macos-14', minutesShare: 0.2 })]);
  const rows = otherRunnersOf(macos)?.others ?? [];

  expect(needsOf(macos)).toEqual(['macos']);
  expect(rows.length).toBeGreaterThan(0);

  for (const row of rows) {
    expect(row.runner.runs.macos).not.toBe(false);
    expect(row.unknown).toEqual(row.runner.runs.macos === undefined ? ['macos'] : []);
  }
});

it('links the page of the provider a repo runs on now, compared with the first three listed', () => {
  const other = otherRunnersOf(on([runner()]));
  if (other === undefined) throw new Error('the repo has no cost to compare');

  const [first, second, third] = other.others.map(({ runner: listed }) => listed.id);

  expect(compareHref(other)).toBe(`/runners/github?vs=${first},${second},${third}`);
  expect(compareHref({ ...other, others: [] })).toBe('/runners/github');
});

it('has nothing to price where the repo has no cost or its main provider has no list price', () => {
  expect(otherRunnersOf(on([runner()], { usd: null }))).toBeUndefined();
  expect(
    otherRunnersOf(on([runner({ name: 'self-hosted', label: 'self-hosted' })])),
  ).toBeUndefined();
});
