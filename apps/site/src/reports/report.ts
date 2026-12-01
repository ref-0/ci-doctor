import type { CostRead } from './cost';
import type { Graphs } from './graphs-data';
import type { JobGraph } from './replay-data';
import { submittedLine, submittedOf } from './submitted';

/**
 * A stored report, the object `ci-doctor --json` printed when the repo was measured: the fields its
 * page reads. A report keeps the shape of the scorer that wrote it, so a field a later scorer
 * added may be missing from an older one, and each such field is optional here.
 */
export interface StoredReport {
  readonly repo: string;
  readonly date: string;
  readonly unscored?: string | null;
  readonly score: number | null;
  readonly size: 'tiny' | 'small' | 'medium' | 'large';
  readonly headsPerWeek: number;
  readonly parts: {
    readonly speed?: number;
    readonly reliability?: number;
    readonly efficiency?: number;
  };
  readonly window: { readonly days: number; readonly runs: number };
  readonly profile: {
    readonly linesOfCode: number;
    readonly languages: ReadonlyArray<readonly [string, number]>;
    readonly testShare: number;
    readonly packages: Readonly<Record<string, number>>;
    readonly commitsPerWeek: number | string;
    readonly activeAuthors28d: number | string;
    readonly pace?: number | null;
    /** Null where the scorer couldn't count the repo's merged PRs. */
    readonly prsMergedPerWeek: number | null;
    readonly botShareOfMergedPrs: number | null;
    readonly openToMergeHours: { readonly p50: number | null };
    readonly runsPerMergedPr: number | null;
  };
  readonly wait: {
    readonly p50: number | null;
    readonly p75: number | null;
    readonly p90: number | null;
    readonly redRate: number;
    readonly passedOnRerunRate: number;
    readonly redBy: ReadonlyArray<readonly [string, number]>;
    readonly lastToFinish: ReadonlyArray<readonly [string, number]>;
    readonly heavyWorkflows?: ReadonlyArray<string>;
    readonly allPushesP50?: number | null;
    /** What the waits are timed on: a repo whose pull requests run too little to time is timed on its merge queue's group builds. */
    readonly from?: 'pull-requests' | 'merge-queue';
  };
  readonly main: { readonly redRate: number | null };
  readonly efficiency: {
    readonly jobMinutesPerMergedPr: number | null;
    readonly expectedMinutesPerMergedPr: number;
    /** Each job's minutes times its runner's vCPUs, summed, for each merged PR: what the score reads. */
    readonly vcpuMinutesPerMergedPr?: number | null;
    readonly expectedVcpuMinutesPerMergedPr?: number;
    readonly expectedWait: number;
    readonly workflowsOnPrs: number;
    /** What a merged PR's CI costs at list prices, in US dollars: an estimate, null where no runner had a price. */
    readonly usdPerMergedPr?: number | null;
    /** The share of job minutes on a runner with a list price. */
    readonly pricedShare?: number | null;
    /** True for a public repo, which pays nothing for GitHub's standard runners. */
    readonly standardRunnersFree?: boolean;
    /** The day the list prices were read, and the providers priced. */
    readonly prices?: { readonly date?: string; readonly providers?: ReadonlyArray<string> };
    /** Each provider's runners the PR jobs ran on, the most job minutes first. */
    readonly runners?: ReadonlyArray<RunnerUse>;
    /** The share of the cost that is each job rounded up to a whole minute, where its runner bills that way. */
    readonly roundingShare?: number | null;
    /** The share of job minutes on runs that were cancelled, each counted as half a run. */
    readonly cancelledShare?: number | null;
    /** The share of job minutes on runs that failed. */
    readonly failedShare?: number | null;
    /** The macOS and Windows legs of jobs that also ran on another operating system, or null with none. */
    readonly osMatrix?: {
      readonly minutesShare?: number | null;
      readonly jobs?: ReadonlyArray<string>;
    } | null;
    /** The sampled PR jobs' slowest steps by their median, slowest first. */
    readonly slowestSteps?: ReadonlyArray<SlowStep>;
  };
  readonly jobs?: {
    readonly jobs: number;
    readonly jobMinutes: number;
    readonly spanMin: number;
    readonly queueP90Sec: number;
    readonly setupShare: number;
    /** The minutes each job of a sampled run spends in setup steps: what the score reads. */
    readonly setupMinPerJob?: number | null;
    readonly longest: { readonly name: string; readonly minutes: number };
    readonly shard?: {
      readonly name: string;
      readonly shards: number;
      readonly maxOverMedian: number;
      readonly idleTail: number;
    } | null;
  } | null;
  readonly tests?: {
    readonly logsRead?: number;
    readonly filesTimed?: number;
    readonly over10s?: number;
    readonly top: ReadonlyArray<{
      readonly file: string;
      readonly sec: number;
      readonly job?: string;
    }>;
  } | null;
  readonly fixes: ReadonlyArray<Advice>;
  readonly notes?: ReadonlyArray<Advice>;
  readonly detail?: ScoreDetail;
  readonly practices?: Practices;
  readonly stack?: Stack | null;
  readonly jobGraph?: JobGraph | null;
  readonly graphs?: Graphs | null;
  /**
   * Who sent the report with `ci-doctor --submit`, their GitHub login, and when, as an ISO time; a
   * report the site's own loop measured has none. A stranger wrote it: `submittedOf` checks it.
   */
  readonly submitted?: { readonly by?: string; readonly at?: string } | null;
}

/** A step of the sampled PR jobs: its workflow and job, the runs it was timed in, and its p50 and p90 seconds. */
export interface SlowStep {
  readonly workflow: string;
  readonly job: string;
  readonly step: string;
  readonly runs: number;
  readonly p50Sec: number;
  readonly p90Sec: number;
}

/** One provider's runners in a report: its most-used label, its jobs, its shares and how long a job waits and sets up. */
export interface RunnerUse {
  readonly name: string;
  readonly label: string | null;
  readonly jobs: number | null;
  readonly minutesShare: number | null;
  readonly usdShare: number | null;
  /** The share of this provider's job minutes on a runner with a list price. */
  readonly pricedShare: number | null;
  readonly queueP50Sec: number | null;
  readonly queueP90Sec: number | null;
  readonly setupMinPerJob: number | null;
}

/** Each part's measures, each scored 0–100, or null where the run data couldn't measure it. */
export interface ScoreDetail {
  readonly speed?: {
    readonly wait?: number | null;
    readonly forSize?: number | null;
    readonly tail?: number | null;
  };
  readonly reliability?: { readonly flakes?: number | null; readonly mainRed?: number | null };
  readonly efficiency?: {
    readonly minutesPerPr?: number | null;
    readonly runsPerPr?: number | null;
    readonly setup?: number | null;
    readonly queue?: number | null;
    readonly shardIdle?: number | null;
    /** The job graph's flags: a report from before the scorer weighed them has no key. */
    readonly path?: number | null;
    /** The package and task graphs' flags: a report from before the scorer weighed them has no key. */
    readonly graphs?: number | null;
  };
}

/**
 * What the scorer found in the repo's workflows and files: true where it's there, false where
 * everything was read and it isn't, null where what was read can't say. A few name what's there.
 */
export interface Practices {
  readonly workflows?: number;
  readonly cancelInProgress?: boolean | null;
  readonly pathFilters?: boolean | null;
  readonly affected?: boolean | null;
  readonly draftSkip?: boolean | null;
  readonly mergeQueue?: boolean | null;
  readonly scheduled?: boolean | null;
  readonly depCache?: boolean | null;
  readonly remoteCache?: boolean | null;
  readonly compilerCache?: boolean | null;
  readonly stableCacheKeys?: boolean | null;
  readonly dockerLayerCache?: boolean | null;
  readonly artifactRetention?: boolean | null;
  readonly frozenInstall?: boolean | null;
  readonly shardsConfigured?: boolean | null;
  readonly timeouts?: boolean | null;
  readonly taskRunner?: string | false | null;
  readonly packageManager?: string | false | null;
  readonly fastLint?: boolean | null;
  readonly eslint?: boolean | null;
  readonly testRunner?: string | false | null;
  readonly testResults?: boolean | null;
  readonly depBotsBatched?: boolean | null;
  readonly agentsMd?: ReadonlyArray<string> | null;
  readonly agentRules?: boolean | null;
  readonly preCommit?: boolean | null;
}

/** What the repo is built with, as the scorer read it from its manifests, workflows and files. */
export interface Stack {
  readonly languages?: ReadonlyArray<readonly [string, number]>;
  readonly workspace?: {
    readonly packageManagers?: ReadonlyArray<string> | null;
    readonly tools?: ReadonlyArray<string> | null;
  } | null;
  readonly packages?: Readonly<Record<string, number>> | null;
  readonly testRunners?: ReadonlyArray<string> | null;
  readonly lintFormat?: ReadonlyArray<string> | null;
  readonly libraries?: ReadonlyArray<{
    readonly name: string;
    readonly ecosystem: string;
    readonly packages: number;
  }> | null;
  readonly runners?: ReadonlyArray<readonly [string, number]> | null;
  readonly agentFiles?: ReadonlyArray<string> | null;
  readonly unknown?: ReadonlyArray<string>;
}

/** One stored repo of the same size, by its newest scored report, as D1's row holds it. */
export interface PeerRow {
  readonly repo: string;
  readonly lines: number | null;
  readonly language: string | null;
  readonly headsPerWeek: number | null;
  readonly waitP50: number | null;
  readonly minutesPerMergedPr: number | null;
  readonly usdPerMergedPr: number | null;
  readonly score: number;
  readonly stack: Stack;
}

/** A repo like this one, for the similar repos table, with what its stack shares with this one. */
export interface Peer {
  readonly repo: string;
  readonly lines: number | null;
  readonly language: string | null;
  readonly waitP50: number | null;
  readonly minutesPerMergedPr: number | null;
  readonly usdPerMergedPr: number | null;
  readonly score: number;
  readonly shared: ReadonlyArray<string>;
}

/**
 * The repos of the same size a report page sets this one among: every one's PR wait p50, for
 * where it stands, and the nearest, for similar repos.
 */
export interface Peers {
  readonly waits: ReadonlyArray<number>;
  readonly similar: ReadonlyArray<Peer>;
}

/** A fix or a note: what to do, and the guide page that says how. */
export interface Advice {
  readonly text: string;
  readonly guide: string;
  /** Which way a fix moves the wait from a push to its last check: a report from before the scorer said has none. */
  readonly wait?: Move;
  /** Which way a fix moves the bill, every job's minutes. */
  readonly bill?: Move;
}

/** Which way a fix moves a number. */
export type Move = 'down' | 'same' | 'up';

/** Which way a fix moves the wait and the bill, "wait down, bill up", or nothing for a fix that doesn't say. */
export const movesWords = ({ wait, bill }: Advice) =>
  wait === undefined || bill === undefined ? '' : `wait ${wait}, bill ${bill}`;

/** Where a repo stands on its PR wait among the scored repos of its size: how many wait longer. */
export interface Standing {
  readonly slower: number;
  readonly of: number;
}

/** A repo's report page's data: its newest report, its standing and what its Cost card reads, or no report for that repo. */
export type ReportRead =
  | {
      readonly kind: 'report';
      readonly report: StoredReport;
      readonly standing: Standing;
      readonly peers: Peers;
      readonly cost: CostRead;
    }
  | { readonly kind: 'missing'; readonly repo: string };

/** The grades by the lowest score each takes, as the scorer's `grade` has them; under 50 is F. */
export const grades: ReadonlyArray<readonly [number, string]> = [
  [95, 'S+'],
  [94, 'A+'],
  [90, 'A'],
  [85, 'B+'],
  [75, 'B'],
  [70, 'C+'],
  [60, 'C'],
  [57, 'D+'],
  [50, 'D'],
];

/** A score's grade, from the score, since a report from an older scorer may not carry one. */
export const gradeOf = (score: number) => grades.find(([from]) => score >= from)?.[1] ?? 'F';

/** A share as a whole percentage, or a dash for none. */
const percent = (share: number | null) =>
  share !== null && Number.isFinite(share) ? `${Math.round(share * 100)}%` : '–';

/** Minutes to one decimal, or a dash for none. */
const minutes = (value: number | null | undefined) =>
  value === null || value === undefined || !Number.isFinite(value) ? '–' : value.toFixed(1);

/** A count of lines as the scorer writes it: "2.7M", "48k", or the count under a thousand. */
export const linesWords = (lines: number) =>
  lines >= 1e6
    ? `${(lines / 1e6).toFixed(1)}M`
    : lines >= 1e3
      ? `${Math.round(lines / 1e3)}k`
      : `${lines}`;

/** What each kind of package is called, by the scorer's name for its kind. */
const packageNouns = new Map([
  ['npm', 'npm package'],
  ['cargo', 'crate'],
  ['go', 'Go module'],
  ['python', 'Python project'],
]);

/** The workspace's packages, by kind, in words: "274 npm packages, 73 crates". */
export const packagesWords = (packages: Readonly<Record<string, number>>) =>
  Object.entries(packages)
    .filter(([, count]) => count > 0)
    .map(([kind, count]) => `${count} ${packageNouns.get(kind) ?? kind}${count === 1 ? '' : 's'}`)
    .join(', ') || 'one package';

/** The report's profile in one line, as the scorer's `<ci-report>` block has it. */
const profileLine = ({ profile }: StoredReport) => {
  const languages = profile.languages.map(([name, share]) => `${name} ${share}%`).join(', ');
  const people = profile.activeAuthors28d === 1 ? 'person' : 'people';
  const bots = profile.botShareOfMergedPrs === null ? '–' : `${profile.botShareOfMergedPrs}%`;

  return `Repo: ~${linesWords(profile.linesOfCode)} lines (${languages}), tests ${percent(profile.testShare)} of source, ${packagesWords(profile.packages)}; ${profile.commitsPerWeek} commits/week by ${profile.activeAuthors28d} ${people} (28 days, pace ${profile.pace ?? '–'}× the year); ${profile.prsMergedPerWeek} PRs merged/week, ${bots} by bots, people's open→merge p50 ${profile.openToMergeHours.p50 ?? '–'} h; ${profile.runsPerMergedPr ?? '–'} PR runs per merged PR`;
};

/** The cost on the CI per merged PR line, as the scorer's `costPhrase` has it, or nothing without one. */
const costPhrase = ({ efficiency }: StoredReport) => {
  const usd = efficiency.usdPerMergedPr ?? null;
  if (usd === null) return '';

  const covered =
    (efficiency.pricedShare ?? 1) < 0.995
      ? `, ${percent(efficiency.pricedShare ?? null)} of job minutes priced`
      : '';
  const standard =
    (efficiency.runners ?? []).find((runner) => runner.name === 'GitHub-hosted')?.minutesShare ?? 0;
  const free =
    efficiency.standardRunnersFree === true && standard >= 0.5
      ? "; GitHub's standard runners are free on a public repo"
      : '';

  return ` about $${usd.toFixed(2)} at list prices (read ${efficiency.prices?.date}${covered}${free}),`;
};

/** The runners' line, as the scorer's `runnersLine` has it, or nothing without them. */
const runnersLine = ({ efficiency }: StoredReport) => {
  const runners = efficiency.runners ?? [];
  if (runners.length === 0) return false;

  return `Runners by PR job minutes: ${runners
    .slice(0, 4)
    .map(
      (runner) =>
        `${runner.name} ${percent(runner.minutesShare)} (queue p90 ${minutes(runner.queueP90Sec)} s)`,
    )
    .join(', ')}`;
};

/** What the bill holds beside the work, as the scorer's `billLine` has it, or nothing where it's all nothing. */
const billLine = ({ efficiency }: StoredReport) => {
  const part = (share: number | null | undefined, words: string) =>
    share === null || share === undefined || share < 0.005 ? [] : [`${percent(share)} ${words}`];
  const parts = [
    ...part(efficiency.roundingShare, 'of the cost is jobs rounded up to a whole minute'),
    ...part(efficiency.cancelledShare, 'of job minutes ran in cancelled runs'),
    ...part(efficiency.failedShare, 'in failed runs'),
  ];

  return parts.length > 0 && `Of the bill: ${parts.join(', ')}`;
};

/** The slowest steps' line, as the scorer's `stepsLine` has it, or nothing without them. */
const stepsLine = ({ efficiency }: StoredReport) => {
  const steps = efficiency.slowestSteps ?? [];

  return (
    steps.length > 0 &&
    `Slowest steps, p50: ${steps
      .slice(0, 3)
      .map((each) => `"${each.job}" ${each.step} ${minutes(each.p50Sec / 60)} min`)
      .join(', ')}`
  );
};

/**
 * The `<ci-report>` block the report's prompt hands the agent, ported from the scorer's
 * `promptBlock` in ci-doctor's `scorer/src/report.ts`, its one definition: change them together.
 * The lines for the job graph and the workspace's graphs aren't drawn here yet. A report from a
 * scorer before it named the workflows it timed leaves them out of the wait's line, and one from
 * before it wrote vCPU-minutes or setup minutes a job keeps the lines it had without them. A report
 * timed on the merge queue says so where one timed on pull requests says "PR". A submitted report
 * says who sent it, on its first line, which the scorer's block doesn't have. One with a cost says
 * it on the CI per merged PR line, and one with its runners has their line.
 */
export const ciReport = (report: StoredReport) => {
  const { wait, jobs, efficiency } = report;
  const submitted = submittedOf(report);
  const inQueue = wait.from === 'merge-queue';
  const pushes =
    wait.heavyWorkflows === undefined
      ? ''
      : ` (${inQueue ? "a group's build, since pull requests run too little to time; those" : 'pushes'} that ran ${wait.heavyWorkflows.map((name) => `"${name}"`).join(', ')}; all ${inQueue ? 'pushes and groups' : 'pushes'} p50 ${minutes(wait.allPushesP50)})`;
  const redBy =
    wait.redBy.length > 0
      ? ` (${wait.redBy.map(([name, count]) => `${name} ×${count}`).join(', ')})`
      : '';
  const ciPerPr =
    efficiency.vcpuMinutesPerMergedPr === undefined ||
    efficiency.expectedVcpuMinutesPerMergedPr === undefined
      ? `${minutes(efficiency.jobMinutesPerMergedPr ?? Number.NaN)} job-min across ${efficiency.workflowsOnPrs} PR workflows (expected for this size ~${efficiency.expectedMinutesPerMergedPr})`
      : `${minutes(efficiency.jobMinutesPerMergedPr ?? Number.NaN)} job-min, ${minutes(efficiency.vcpuMinutesPerMergedPr ?? Number.NaN)} vCPU-min,${costPhrase(report)} across ${efficiency.workflowsOnPrs} PR workflows (expected for this size ~${efficiency.expectedVcpuMinutesPerMergedPr} vCPU-min)`;
  const setup =
    jobs?.setupMinPerJob === undefined
      ? `${percent(jobs?.setupShare ?? null)} of job time`
      : `${minutes(jobs.setupMinPerJob)} min a job, ${percent(jobs.setupShare)} of job time`;
  const fixes = report.fixes
    .slice(0, 3)
    .map(
      (fix, i) =>
        `${i + 1}. ${fix.text} (${[fix.guide.split('/').at(-1)?.slice(0, 2), movesWords(fix)].filter(Boolean).join('; ')})`,
    )
    .join('  ');

  return [
    `<ci-report repo="${report.repo}" date="${report.date}">`,
    submitted && submittedLine(submitted),
    `Score ${report.score}/100, grade ${report.score === null ? '–' : gradeOf(report.score)}: speed ${report.parts.speed}, reliability ${report.parts.reliability}, efficiency ${report.parts.efficiency} (${report.size}: ${report.headsPerWeek} ${inQueue ? 'PR pushes and merge-queue groups' : 'PR pushes'} a week)`,
    profileLine(report),
    `${inQueue ? 'Merge-queue wait' : 'PR wait'} p50 / p75 / p90: ${minutes(wait.p50)} / ${minutes(wait.p75)} / ${minutes(wait.p90)} min${pushes} · queue p90 ${minutes(jobs?.queueP90Sec)} s · red heads ${percent(wait.redRate)}${redBy} · green only on rerun ${percent(wait.passedOnRerunRate)}`,
    `CI per merged PR: ${ciPerPr}; p50 wait expected for this size ~${efficiency.expectedWait} min; main red ${percent(report.main.redRate)}`,
    runnersLine(report),
    billLine(report),
    stepsLine(report),
    jobs &&
      `Last to finish: "${wait.lastToFinish[0]?.[0]}", ${jobs.jobs} jobs, ${minutes(jobs.jobMinutes)} job-min; run ${minutes(jobs.spanMin)} min; longest job "${jobs.longest.name}" ${minutes(jobs.longest.minutes)} min; setup ${setup}`,
    jobs?.shard &&
      `Shards "${jobs.shard.name}": ${jobs.shard.shards}, slowest ${jobs.shard.maxOverMedian.toFixed(2)}× the median, ${percent(jobs.shard.idleTail)} idle tail`,
    report.tests?.top.length &&
      `Slowest test files: ${report.tests.top
        .slice(0, 3)
        .map((test) => `${test.file} ${test.sec.toFixed(1)} s`)
        .join(', ')}`,
    `Fix first: ${fixes || 'nothing urgent'}`,
    '</ci-report>',
  ]
    .filter(Boolean)
    .join('\n');
};
