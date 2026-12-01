import type { StoredReport } from './report';

/** A measured report's fields, trimmed to those its page reads, under a made-up name. */
export const report: StoredReport = {
  repo: 'pip/garden',
  date: '2026-11-19',
  score: 98,
  size: 'large',
  headsPerWeek: 2394,
  parts: {
    speed: 99,
    reliability: 100,
    efficiency: 91,
  },
  window: {
    days: 0.1,
    runs: 994,
  },
  fixes: [
    {
      text: '6 test files take over 10 s; the slowest, src/vcs/GitVcsDriverCore.test.ts, takes 89 s',
      guide: 'https://github.com/ref-0/ci-doctor/blob/main/docs/pages/10-slow-tests-the-method.md',
    },
  ],
  profile: {
    linesOfCode: 2652676,
    languages: [
      ['TypeScript', 97],
      ['MDX', 2],
      ['Astro', 0],
      ['CSS', 0],
    ],
    testShare: 0.3599125083003098,
    packages: {
      npm: 140,
      cargo: 3,
      go: 0,
      python: 0,
    },
    commitsPerWeek: '≥125',
    activeAuthors28d: '≥101',
    pace: 5.3,
    prsMergedPerWeek: 1982,
    botShareOfMergedPrs: 0,
    openToMergeHours: {
      p50: 0.9,
    },
    runsPerMergedPr: 8.4,
  },
  wait: {
    p50: 3.283333333333333,
    p75: 4.1,
    p90: 4.583333333333333,
    redRate: 0.12280701754385964,
    passedOnRerunRate: 0,
    redBy: [
      ['Agent Context Budget', 22],
      ['CI', 4],
    ],
    lastToFinish: [
      ['CI', 94],
      ['Mobile Fingerprint Check', 2],
      ['Agent Context Budget', 2],
    ],
    heavyWorkflows: ['CI'],
    allPushesP50: 2.966666666666667,
  },
  main: {
    redRate: 0.02702702702702703,
  },
  efficiency: {
    jobMinutesPerMergedPr: 17.9,
    expectedMinutesPerMergedPr: 457.2,
    vcpuMinutesPerMergedPr: 71.6,
    expectedVcpuMinutesPerMergedPr: 1828.8,
    expectedWait: 23.2,
    workflowsOnPrs: 5,
  },
  jobs: {
    jobs: 13,
    jobMinutes: 17.25,
    spanMin: 2.85,
    queueP90Sec: 6,
    setupShare: 0.29141716566866266,
    setupMinPerJob: 0.75,
    longest: {
      name: 'Test Server 6',
      minutes: 2.6,
    },
  },
  tests: {
    top: [
      {
        file: 'src/vcs/GitVcsDriverCore.test.ts',
        sec: 88.75,
      },
      {
        file: 'src/git/GitManager.test.ts',
        sec: 50.428,
      },
      {
        file: 'src/orchestration-v2/testkit/GrokReplayFixtures.integration.test.ts',
        sec: 19.121,
      },
      {
        file: 'src/orchestration-v2/testkit/KiroReplayFixtures.integration.test.ts',
        sec: 16.688,
      },
      {
        file: 'src/pullRequest/PullRequestService.test.ts',
        sec: 12.455,
      },
    ],
    over10s: 6,
    filesTimed: 133,
  },
  detail: {
    speed: { wait: 98, forSize: 100, tail: 100 },
    reliability: { flakes: 100, mainRed: 100 },
    efficiency: { minutesPerPr: 100, runsPerPr: 79, setup: 82, queue: 100, shardIdle: null },
  },
  practices: {
    workflows: 27,
    cancelInProgress: true,
    pathFilters: true,
    affected: false,
    draftSkip: true,
    mergeQueue: false,
    scheduled: true,
    depCache: true,
    remoteCache: false,
    compilerCache: true,
    frozenInstall: true,
    shardsConfigured: true,
    timeouts: true,
    taskRunner: 'vite-plus',
    packageManager: 'pnpm',
    fastLint: false,
    eslint: false,
    testResults: false,
    depBotsBatched: null,
    agentsMd: ['AGENTS.md', 'CLAUDE.md'],
    agentRules: true,
    preCommit: false,
  },
};
