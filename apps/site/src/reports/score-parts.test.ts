import { expect, it } from 'vite-plus/test';

import type { StoredReport } from './report';
import { report } from './report.fixture';
import { costliest, partOfFix, partsOf, pointsLost, practicesOf, scoreScale } from './score-parts';

it("splits each part's share of the score among its measured measures, by the scorer's weights", () => {
  const parts = partsOf(report);
  const measures = parts.flatMap((part) => part.measures);
  const weight = (key: string) => measures.find((measure) => measure.key === key)?.weight;

  expect(measures.reduce((sum, measure) => sum + measure.weight, 0)).toBeCloseTo(100);
  expect(weight('wait')).toBeCloseTo(30);
  expect(weight('flakes')).toBeCloseTo((20 * 14) / 24);
  expect(weight('minutesPerPr')).toBeCloseTo((20 * 6) / 17);
  expect(weight('shardIdle')).toBe(0);
});

it("adds its measures' points, by their weights, up to the score", () => {
  const measures = partsOf(report).flatMap((part) => part.measures);
  const added = measures.reduce(
    (sum, measure) => sum + (measure.weight * (measure.points ?? 0)) / 100,
    0,
  );

  expect(Math.round(added)).toBe(report.score);
});

it("weighs every measure into 100 points when all were measured, each part's by its share", () => {
  const measures = scoreScale.flatMap((part) => part.measures);
  const weight = (key: string) => measures.find((measure) => measure.key === key)?.weight;

  expect(scoreScale.map((part) => part.weight)).toEqual([60, 20, 20]);
  expect(measures.reduce((sum, measure) => sum + measure.weight, 0)).toBeCloseTo(100);
  expect(weight('wait')).toBeCloseTo(30);
  expect(weight('forSize')).toBeCloseTo(22.5);
  expect(weight('flakes')).toBeCloseTo((20 * 14) / 24);
  expect(scoreScale[2]?.measures.map((measure) => Math.round(measure.weight * 10) / 10)).toEqual([
    4.6, 3.1, 3.1, 2.3, 2.3, 2.3, 2.3,
  ]);
});

it("says a measure's full marks the same way on its scale and in a report's fact", () => {
  const setup = scoreScale
    .flatMap((part) => part.measures)
    .find((measure) => measure.key === 'setup');
  const fact = partsOf(report)
    .flatMap((part) => part.measures)
    .find((measure) => measure.key === 'setup')?.fact;

  expect(fact?.endsWith(setup?.marks ?? '–')).toBe(true);
});

it('says what each measure measured, and why one was not measured', () => {
  const measures = partsOf(report).flatMap((part) => part.measures);

  expect(measures.find((measure) => measure.key === 'setup')?.fact).toBe(
    'Each job spends 45 seconds on setup. Full marks take 30 seconds a job; none at 4 minutes.',
  );
  expect(measures.find((measure) => measure.key === 'minutesPerPr')?.fact).toBe(
    '71.6 vCPU-minutes per merged PR, where about 1,829 is usual for its size. Full marks take half the usual; none at 4 times.',
  );
  expect(measures.find((measure) => measure.key === 'shardIdle')?.fact).toBe(
    'Not measured: no sharded job.',
  );
});

it('shows CI per merged PR and setup as a report older than the vCPU-minutes and setup minutes was scored', () => {
  const {
    vcpuMinutesPerMergedPr: _,
    expectedVcpuMinutesPerMergedPr: __,
    ...efficiency
  } = report.efficiency;
  const { setupMinPerJob: ___, ...jobs } = report.jobs!;
  const older: StoredReport = { ...report, efficiency, jobs };
  const measures = partsOf(older).find((part) => part.key === 'efficiency')?.measures ?? [];
  const measure = (key: string) => measures.find((each) => each.key === key);

  expect(measures.map((each) => each.key)).toEqual(
    partsOf(report)[2]?.measures.map((each) => each.key),
  );
  expect(measure('minutesPerPr')).toMatchObject({
    value: '18 job-minutes',
    fact: '17.9 job-minutes of CI per merged PR, where about 457 is usual for its size. Full marks take half the usual.',
    weight: (20 * 6) / 17,
  });
  expect(measure('setup')).toMatchObject({
    value: '29% of job time',
    fact: 'Setup takes 29% of job time. Full marks take 20% or less; none at 70%.',
  });
});

/** The fixture as a scorer since the job graph and the package and task graphs would write it. */
const graphed = (
  path: number | null,
  graphs: number | null,
  read: NonNullable<StoredReport['graphs']>,
): StoredReport => ({
  ...report,
  parts: { ...report.parts, efficiency: 89 },
  detail: { ...report.detail, efficiency: { ...report.detail?.efficiency, path, graphs } },
  graphs: read,
});

const efficiencyMeasure = (of: StoredReport, key: string) =>
  partsOf(of)
    .find((part) => part.key === 'efficiency')
    ?.measures.find((measure) => measure.key === key);

it("shows the job graph's and the package and task graphs' kinds of flag, each once", () => {
  const flagged = graphed(67, 50, {
    jobs: {
      flags: [
        { kind: 'top-blocker', subject: 'build' },
        { kind: 'top-blocker', subject: 'lint' },
      ],
    },
    packages: { count: { nodes: 12 }, flags: [{ kind: 'package-cycle', subject: 'a ↔ b' }] },
    exports: { flags: [{ kind: 'unheard-of', subject: 'a#.' }] },
    tasks: {
      count: { cached: 4 },
      flags: [
        { kind: 'no-inputs', subject: 'a#build' },
        { kind: 'top-blocker', subject: 'a#test' },
      ],
    },
  });

  expect(efficiencyMeasure(flagged, 'path')).toMatchObject({
    name: 'Job graph',
    points: 67,
    value: '1 kind flagged',
    fact: '1 of 3 kinds flagged in how the jobs wait on each other: a job that holds up the rest. Full marks take no flags; each kind takes a third off.',
  });
  expect(efficiencyMeasure(flagged, 'graphs')).toMatchObject({
    name: 'Package and task graphs',
    points: 50,
    value: '2 kinds flagged',
    fact: '2 kinds flagged in its package and task graphs: a package cycle and cached tasks with no inputs. Full marks take no flags; each kind takes a quarter off.',
  });
});

it('says nothing was flagged in graphs read clean', () => {
  const clean = graphed(100, 100, { jobs: { flags: [] }, packages: { count: { nodes: 2 } } });

  expect(efficiencyMeasure(clean, 'path')).toMatchObject({
    value: 'Nothing flagged',
    fact: 'Nothing flagged in how the jobs wait on each other. Full marks take no flags; each kind takes a third off.',
  });
  expect(efficiencyMeasure(clean, 'graphs')).toMatchObject({
    value: 'Nothing flagged',
    fact: 'Nothing flagged in its package and task graphs. Full marks take no flags; each kind takes a quarter off.',
  });
});

it("says why the job graph or the package and task graphs weren't measured, and weighs them nothing", () => {
  const alone = graphed(null, null, {
    packages: { count: { nodes: 1 } },
    tasks: { count: { cached: 0 } },
  });
  const unread = graphed(100, null, { packages: { count: { nodes: 30 } }, unknown: ['cut short'] });

  expect(efficiencyMeasure(alone, 'path')).toMatchObject({
    points: null,
    weight: 0,
    value: null,
    fact: "Not measured: the job graph couldn't be read in full.",
  });
  expect(efficiencyMeasure(alone, 'graphs')).toMatchObject({
    points: null,
    weight: 0,
    value: null,
    fact: "Not measured: one package and no cached task, so there's nothing to flag.",
  });
  expect(efficiencyMeasure(unread, 'graphs')?.fact).toBe(
    "Not measured: part of the graphs couldn't be read.",
  );
});

it("shares efficiency's 20 among its measured measures, the graphs' too, adding up to its score", () => {
  const measured = graphed(67, 100, { packages: { count: { nodes: 2 } } });
  const measures = partsOf(measured).find((part) => part.key === 'efficiency')?.measures ?? [];
  const shown = measures.map((measure) => Math.round(measure.weight * 10) / 10);
  const added = measures.reduce((sum, measure) => sum + measure.weight * (measure.points ?? 0), 0);

  expect(measures.map((measure) => measure.key)).toEqual([
    'minutesPerPr',
    'runsPerPr',
    'setup',
    'queue',
    'shardIdle',
    'path',
    'graphs',
  ]);
  expect(shown).toEqual([5.2, 3.5, 3.5, 2.6, 0, 2.6, 2.6]);
  expect(measures.reduce((sum, measure) => sum + measure.weight, 0)).toBeCloseTo(20);
  expect(Math.round(added / 20)).toBe(measured.parts.efficiency);
});

it('shows no job graph or package and task graphs row for a report scored before them', () => {
  const measures = partsOf(report).find((part) => part.key === 'efficiency')?.measures ?? [];

  expect(measures.map((measure) => measure.key)).toEqual([
    'minutesPerPr',
    'runsPerPr',
    'setup',
    'queue',
    'shardIdle',
  ]);
  expect(measures.map((measure) => measure.weight)).toEqual([
    (20 * 6) / 17,
    (20 * 4) / 17,
    (20 * 4) / 17,
    (20 * 3) / 17,
    0,
  ]);
});

it('names the measures that cost the score a point or more, the costliest first', () => {
  const slow: StoredReport = {
    ...report,
    detail: { ...report.detail, speed: { wait: 40, forSize: 70, tail: 100 } },
  };
  const lost = costliest(partsOf(slow));

  expect(lost.map((measure) => measure.key)).toEqual(['wait', 'forSize']);
  expect(pointsLost(lost[0]!)).toBeCloseTo(18);
  expect(costliest(partsOf(report))).toEqual([]);
});

it("sorts a repo's practices into in place and missing, each under its part, counting those it couldn't tell", () => {
  const found = practicesOf(report.practices);

  expect(found?.inPlace).toContainEqual(
    expect.objectContaining({ name: 'Instructions for agents', part: 'efficiency' }),
  );
  expect(found?.missing).toContainEqual(
    expect.objectContaining({
      name: 'Shares a remote build cache',
      guide:
        'https://github.com/ref-0/ci-doctor/blob/main/docs/pages/06-reuse-work-by-its-real-inputs.md',
      part: 'efficiency',
    }),
  );
  expect(found?.missing).toContainEqual(
    expect.objectContaining({ name: 'Merge queue', part: 'reliability' }),
  );
  expect(found?.unknown).toBe(1);
  // A repo that builds no image has no layer cache to find: null there isn't one it couldn't tell.
  expect(practicesOf({ ...report.practices, dockerLayerCache: null })?.unknown).toBe(1);
  expect(practicesOf(undefined)).toBeUndefined();
});

it('puts each fix under the part its guide page improves, and the rest under efficiency', () => {
  const page = (name: string) => `https://github.com/ref-0/ci-doctor/blob/main/docs/pages/${name}`;

  expect(partOfFix(page('10-slow-tests-the-method.md'))).toBe('speed');
  expect(
    partOfFix(
      page('07-shards-runners-and-billing.md#shorten-the-critical-path-before-buying-cores'),
    ),
  ).toBe('speed');
  expect(partOfFix(page('11-flakes.md'))).toBe('reliability');
  expect(partOfFix(page('03-workflow-anatomy.md'))).toBe('reliability');
  expect(partOfFix(page('06-reuse-work-by-its-real-inputs.md'))).toBe('efficiency');
  expect(
    partOfFix(
      page('02-runners-blacksmith-and-the-cost-of-getting-fast.md#when-jobs-wait-to-start'),
    ),
  ).toBe('efficiency');
  expect(partOfFix('https://example.com/elsewhere')).toBe('efficiency');
});
