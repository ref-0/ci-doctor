import { expect, it } from 'vite-plus/test';

import {
  besideTheWork,
  overheadWords,
  costLines,
  costOf,
  costPoints,
  costStanding,
  FEWEST_JOBS_FOR_A_TAIL,
  FEWEST_ON_PROVIDER,
  providerQueues,
  queueTailSec,
  secondsWords,
  shareWords,
  spreadWords,
  unsteadyBy,
  usdScale,
  usdTick,
  usdWords,
} from './cost';
import type { RunnerUse, StoredReport } from './report';
import { report } from './report.fixture';

/** A provider's runners in a report, on Blacksmith unless a test says otherwise. */
const runner = (fields: Partial<RunnerUse> = {}): RunnerUse => ({
  name: 'Blacksmith',
  label: 'blacksmith-4vcpu-ubuntu-2404',
  jobs: 71,
  minutesShare: 0.98,
  usdShare: 0.98,
  pricedShare: 1,
  queueP50Sec: 6,
  queueP90Sec: 8,
  setupMinPerJob: 0.5,
  ...fields,
});

/** Pip's report with a cost: mostly Blacksmith, a little on GitHub's standard runners, in a public repo. */
const priced: StoredReport = {
  ...report,
  efficiency: {
    ...report.efficiency,
    usdPerMergedPr: 1.88,
    pricedShare: 1,
    standardRunnersFree: true,
    prices: { date: '2026-11-30', providers: ['GitHub', 'Blacksmith', 'Kiln'] },
    runners: [
      runner(),
      runner({ name: 'GitHub-hosted', label: 'ubuntu-latest', minutesShare: 0.02, usdShare: 0.02 }),
    ],
  },
};

it("reads a report's cost, its prices' day, each provider's page and what a public repo doesn't pay", () => {
  expect(costOf(priced)).toMatchObject({
    usd: 1.88,
    pricedShare: 1,
    pricesDate: '2026-11-30',
    sources: [
      { name: 'GitHub', page: expect.stringContaining('docs.github.com') },
      { name: 'Blacksmith', page: 'https://www.blacksmith.sh/pricing' },
      { name: 'Kiln', page: undefined },
    ],
    freeShare: 0.02,
  });
});

it('has no cost for a report from a scorer before it wrote one, and none to subtract in a private repo', () => {
  expect(costOf(report)).toBeUndefined();
  expect(
    costOf({ ...priced, efficiency: { ...priced.efficiency, standardRunnersFree: false } })
      ?.freeShare,
  ).toBe(0);
});

it('keeps the runners of a report no runner of which had a list price', () => {
  const selfHosted = {
    ...priced,
    efficiency: {
      ...priced.efficiency,
      usdPerMergedPr: null,
      pricedShare: 0,
      runners: [runner({ name: 'self-hosted', label: 'linux-x64', usdShare: 0, pricedShare: 0 })],
    },
  };

  expect(costOf(selfHosted)).toMatchObject({ usd: null, runners: [{ name: 'self-hosted' }] });
  expect(costLines(selfHosted)).toContain(
    'No list price: runners are self-hosted or use unpriced machine sizes.',
  );
});

it('says dollars, seconds and shares as the card shows them', () => {
  expect([1.88, 0.04, 99.999, 1240.4].map(usdWords)).toEqual([
    '$1.88',
    '$0.04',
    '$100.00',
    '$1,240',
  ]);
  expect([2, 1.5, 0.05].map(usdTick)).toEqual(['$2', '$1.50', '$0.05']);
  expect([8, 119, 128].map(secondsWords)).toEqual(['8 s', '119 s', '2.1 min']);
  expect([0, 0.004, 0.98].map(shareWords)).toEqual(['0%', 'under 1%', '98%']);
});

it('scales a dollar axis to a round tick at or above the highest cost, in at most 4 steps', () => {
  expect(usdScale([1.88, 1.2])).toEqual({ top: 2, ticks: [0, 0.5, 1, 1.5, 2] });
  expect(usdScale([0.03])).toEqual({ top: 0.03, ticks: [0, 0.01, 0.02, 0.03] });
  expect(usdScale([340])).toEqual({ top: 400, ticks: [0, 100, 200, 300, 400] });
});

it('keeps one cost a date, a rescore over the measure it rescored', () => {
  expect(
    costPoints([
      { date: '2026-11-30', usd: 1.88 },
      { date: '2026-11-30', usd: 1.9 },
      { date: '2026-12-07', usd: 1.5 },
    ]),
  ).toEqual([
    { date: '2026-11-30', usd: 1.9 },
    { date: '2026-12-07', usd: 1.5 },
  ]);
});

it("says where a cost stands among its size's repos, and nothing among too few", () => {
  expect(costStanding(2, [1, 3, 4, 5, 6], 'large')).toBe(
    'cheaper than 80% of 5 priced large repos',
  );
  expect(costStanding(5.5, [1, 3, 4, 5, 6], 'large')).toBe(
    'more expensive than 80% of 5 priced large repos',
  );
  expect(costStanding(2, [1, 3, 4, 5], 'large')).toBeUndefined();
});

it("gives a provider's queue across enough repos as its middle and its slow tenth, the most repos first", () => {
  const rows = [
    ...Array.from({ length: FEWEST_ON_PROVIDER + 1 }, (_, i) => ({
      provider: 'GitHub-hosted',
      queueP90Sec: i === FEWEST_ON_PROVIDER ? 900 : i,
    })),
    ...Array.from({ length: FEWEST_ON_PROVIDER }, (_, i) => ({
      provider: 'Blacksmith',
      queueP90Sec: 2 * i,
    })),
    ...Array.from({ length: FEWEST_ON_PROVIDER - 1 }, () => ({
      provider: 'Depot',
      queueP90Sec: 3,
    })),
  ];
  const [github, blacksmith, ...rest] = providerQueues(rows);

  expect(github).toEqual({ provider: 'GitHub-hosted', repos: 11, middleSec: 5, slowSec: 9 });
  expect(blacksmith).toMatchObject({ provider: 'Blacksmith', repos: 10, middleSec: 9 });
  expect(blacksmith?.slowSec).toBeCloseTo(16.2);
  expect(rest).toEqual([]);
  expect(spreadWords({ provider: 'GitHub-hosted', repos: 459, middleSec: 4, slowSec: 792 })).toBe(
    'median repo queue p90 is 4 s; 1 in 10 over 13.2 min',
  );
});

it("says a runner's slowest tenth only where enough jobs ran to have one", () => {
  expect(queueTailSec(runner())).toBe(8);
  expect(queueTailSec(runner({ jobs: FEWEST_JOBS_FOR_A_TAIL }))).toBe(8);
  expect(queueTailSec(runner({ jobs: FEWEST_JOBS_FOR_A_TAIL - 1 }))).toBeNull();
  expect(queueTailSec(runner({ queueP90Sec: null }))).toBeNull();
});

it('says what the bill holds beside the work, a share each, and nothing of a sliver or a share it lacks', () => {
  expect(
    besideTheWork({
      ...priced.efficiency,
      roundingShare: 0.13,
      cancelledShare: 0.004,
      failedShare: 0.59,
      osMatrix: { minutesShare: 0.36, jobs: ['Build: node-26, *', 'e2e'] },
    }),
  ).toMatchObject([
    { kind: 'rounding', share: 0.13, name: 'Whole-minute rounding', of: 'cost' },
    { kind: 'failed', share: 0.59, name: 'Failed runs', of: 'job minutes' },
    {
      kind: 'legs',
      share: 0.36,
      name: 'macOS and Windows legs of Build: node-26, *',
      of: 'job minutes',
    },
  ]);
  expect(
    besideTheWork({ ...priced.efficiency, roundingShare: 0.13, osMatrix: null }).map(overheadWords),
  ).toEqual(['13% of cost from whole-minute billing rounding']);
  expect(besideTheWork({ ...priced.efficiency, roundingShare: null, osMatrix: null })).toEqual([]);
  expect(costOf(priced)).toMatchObject({ beside: [], steps: [] });
});

it("writes what the bill holds and the slowest steps under the runners in the report's Markdown", () => {
  const lines = costLines({
    ...priced,
    efficiency: {
      ...priced.efficiency,
      roundingShare: 0.13,
      failedShare: 0.2,
      slowestSteps: [
        { workflow: 'CI', job: 'test (*)', step: 'Run tests', runs: 6, p50Sec: 300, p90Sec: 340 },
      ],
    },
  });

  expect(lines.slice(-6)).toEqual([
    '',
    'Overhead: 13% of cost from whole-minute billing rounding; 20% of job minutes in failed runs.',
    '',
    'Slowest steps (median):',
    '',
    '- Run tests (test (*)): 5.0 min p50, 5.7 min p90',
  ]);
});

it("writes the cost and its runners into the report's Markdown, and nothing without them", () => {
  expect(costLines(report)).toEqual([]);
  expect(costLines(priced)).toEqual([
    '## Cost',
    '',
    "~$1.88 per merged PR at list prices (as of 30 Nov 2026) — estimate, excluded from score. Public repos pay nothing for GitHub's standard runners (2% of this estimate).",
    '',
    '- Blacksmith (`blacksmith-4vcpu-ubuntu-2404`), 98% of job minutes, queue p90 8 s',
    '- GitHub-hosted (`ubuntu-latest`), 2% of job minutes, queue p90 8 s',
  ]);
});

it("says how many times its median a step's p90 is only where it's three or more", () => {
  expect(unsteadyBy({ p50Sec: 606, p90Sec: 3348 })).toBeCloseTo(5.52, 2);
  expect(unsteadyBy({ p50Sec: 100, p90Sec: 300 })).toBe(3);
  expect(unsteadyBy({ p50Sec: 100, p90Sec: 299 })).toBeUndefined();
  expect(unsteadyBy({ p50Sec: 0, p90Sec: 40 })).toBeUndefined();
});
