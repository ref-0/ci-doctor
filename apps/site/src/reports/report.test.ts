import { expect, it } from 'vite-plus/test';

import { ciReport, gradeOf, type StoredReport } from './report';
import { report } from './report.fixture';

const fix = {
  text: 'Shard the slow suite',
  guide: 'https://github.com/ref-0/ci-doctor/blob/main/docs/pages/10-slow-tests-the-method.md',
};

it("writes the <ci-report> block as the scorer's promptBlock does", () => {
  expect(ciReport(report)).toBe(
    [
      '<ci-report repo="pip/garden" date="2026-11-19">',
      'Score 98/100, grade S+: speed 99, reliability 100, efficiency 91 (large: 2394 PR pushes a week)',
      "Repo: ~2.7M lines (TypeScript 97%, MDX 2%, Astro 0%, CSS 0%), tests 36% of source, 140 npm packages, 3 crates; ≥125 commits/week by ≥101 people (28 days, pace 5.3× the year); 1982 PRs merged/week, 0% by bots, people's open→merge p50 0.9 h; 8.4 PR runs per merged PR",
      'PR wait p50 / p75 / p90: 3.3 / 4.1 / 4.6 min (pushes that ran "CI"; all pushes p50 3.0) · queue p90 6.0 s · red heads 12% (Agent Context Budget ×22, CI ×4) · green only on rerun 0%',
      'CI per merged PR: 17.9 job-min, 71.6 vCPU-min, across 5 PR workflows (expected for this size ~1828.8 vCPU-min); p50 wait expected for this size ~23.2 min; main red 3%',
      'Last to finish: "CI", 13 jobs, 17.3 job-min; run 2.9 min; longest job "Test Server 6" 2.6 min; setup 0.8 min a job, 29% of job time',
      'Slowest test files: src/vcs/GitVcsDriverCore.test.ts 88.8 s, src/git/GitManager.test.ts 50.4 s, src/orchestration-v2/testkit/GrokReplayFixtures.integration.test.ts 19.1 s',
      'Fix first: 1. 6 test files take over 10 s; the slowest, src/vcs/GitVcsDriverCore.test.ts, takes 89 s (10)',
      '</ci-report>',
    ].join('\n'),
  );
});

it("says a report's cost and its runners as the scorer's promptBlock does", () => {
  const block = ciReport({
    ...report,
    efficiency: {
      ...report.efficiency,
      usdPerMergedPr: 1.88,
      pricedShare: 0.9,
      standardRunnersFree: true,
      prices: { date: '2026-11-30', providers: ['GitHub'] },
      runners: [
        {
          name: 'GitHub-hosted',
          label: 'ubuntu-latest',
          jobs: 13,
          minutesShare: 0.9,
          usdShare: 1,
          pricedShare: 1,
          queueP50Sec: 2,
          queueP90Sec: 6,
          setupMinPerJob: 0.8,
        },
      ],
    },
  });

  expect(block).toContain(
    "71.6 vCPU-min, about $1.88 at list prices (read 2026-11-30, 90% of job minutes priced; GitHub's standard runners are free on a public repo), across 5 PR workflows",
  );
  expect(block).toContain('Runners by PR job minutes: GitHub-hosted 90% (queue p90 6.0 s)');
});

it("says what the bill holds, the slowest steps and each fix's moves as the scorer's promptBlock does", () => {
  const block = ciReport({
    ...report,
    efficiency: {
      ...report.efficiency,
      roundingShare: 0.13,
      cancelledShare: 0.01,
      failedShare: 0.004,
      slowestSteps: [
        { workflow: 'CI', job: 'test (*)', step: 'Run tests', runs: 6, p50Sec: 66, p90Sec: 75 },
      ],
    },
    fixes: [{ ...fix, wait: 'down', bill: 'up' }],
  });

  expect(block).toContain(
    '\nOf the bill: 13% of the cost is jobs rounded up to a whole minute, 1% of job minutes ran in cancelled runs\n',
  );
  expect(block).toContain('\nSlowest steps, p50: "test (*)" Run tests 1.1 min\n');
  expect(block).toContain(`\nFix first: 1. ${fix.text} (10; wait down, bill up)\n`);
});

it("grades a score on the scorer's scale, whatever grade an older report carried", () => {
  expect([95, 94, 90, 89, 75, 74, 60, 59, 50, 49].map(gradeOf)).toEqual([
    'S+',
    'A+',
    'A',
    'B+',
    'B',
    'C+',
    'C',
    'D+',
    'D',
    'F',
  ]);
});

it("leaves out what a report from an older scorer doesn't carry", () => {
  const { heavyWorkflows: _, allPushesP50: __, ...wait } = report.wait;
  const older = { ...report, wait, main: { redRate: null } };

  expect(ciReport(older).split('\n')[3]).toBe(
    'PR wait p50 / p75 / p90: 3.3 / 4.1 / 4.6 min · queue p90 6.0 s · red heads 12% (Agent Context Budget ×22, CI ×4) · green only on rerun 0%',
  );
  expect(ciReport(older)).toContain('main red –');
});

it("says a report timed on the merge queue's group builds is, as the scorer does", () => {
  const queued: StoredReport = { ...report, wait: { ...report.wait, from: 'merge-queue' } };
  const lines = ciReport(queued).split('\n');

  expect(lines[1]).toContain('(large: 2394 PR pushes and merge-queue groups a week)');
  expect(lines[3]).toContain(
    'Merge-queue wait p50 / p75 / p90: 3.3 / 4.1 / 4.6 min (a group\'s build, since pull requests run too little to time; those that ran "CI"; all pushes and groups p50 3.0)',
  );
  expect(ciReport({ ...report, wait: { ...report.wait, from: 'pull-requests' } })).toBe(
    ciReport(report),
  );
});

it('writes CI per merged PR in vCPU-minutes and setup in minutes a job, as the scorer does', () => {
  const measured: StoredReport = {
    ...report,
    wait: { ...report.wait, lastToFinish: [['Validation', 6]] },
    main: { redRate: 0 },
    efficiency: {
      jobMinutesPerMergedPr: 53.8,
      expectedMinutesPerMergedPr: 281.4,
      vcpuMinutesPerMergedPr: 215.3,
      expectedVcpuMinutesPerMergedPr: 1125.6,
      expectedWait: 16.2,
      workflowsOnPrs: 6,
    },
    jobs: {
      jobs: 10,
      jobMinutes: 14.116666666666667,
      spanMin: 7.35,
      queueP90Sec: 372,
      setupShare: 0.26335403726708073,
      setupMinPerJob: 0.4222222222222222,
      longest: { name: 'ITs (1)', minutes: 3.2 },
    },
  };
  const lines = ciReport(measured).split('\n');

  expect(lines[4]).toBe(
    'CI per merged PR: 53.8 job-min, 215.3 vCPU-min, across 6 PR workflows (expected for this size ~1125.6 vCPU-min); p50 wait expected for this size ~16.2 min; main red 0%',
  );
  expect(lines[5]).toBe(
    'Last to finish: "Validation", 10 jobs, 14.1 job-min; run 7.3 min; longest job "ITs (1)" 3.2 min; setup 0.4 min a job, 26% of job time',
  );
});

it('keeps job-minutes and setup share for a report from before vCPU-minutes and setup minutes', () => {
  const {
    vcpuMinutesPerMergedPr: _,
    expectedVcpuMinutesPerMergedPr: __,
    ...efficiency
  } = report.efficiency;
  const { setupMinPerJob: ___, ...jobs } = report.jobs!;
  const lines = ciReport({ ...report, efficiency, jobs }).split('\n');

  expect(lines[4]).toBe(
    'CI per merged PR: 17.9 job-min across 5 PR workflows (expected for this size ~457.2); p50 wait expected for this size ~23.2 min; main red 3%',
  );
  expect(lines[5]).toBe(
    'Last to finish: "CI", 13 jobs, 17.3 job-min; run 2.9 min; longest job "Test Server 6" 2.6 min; setup 29% of job time',
  );
});
