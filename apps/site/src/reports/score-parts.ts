import type { Practices, StoredReport } from './report';
import { repoFile } from '../site';
import { listWords, minutesWords } from './report-words';

/** One measure a part is scored from: what it's called, its points, its weight, what it measured. */
export interface Measure {
  readonly key: string;
  readonly name: string;
  /** Its points out of 100, or null where the run data couldn't measure it. */
  readonly points: number | null;
  /** How much of the whole score it carries, out of 100, among the measures that were measured. */
  readonly weight: number;
  /** What was measured and what full marks take, or why it wasn't measured. */
  readonly fact: string;
  /** What it measured, in a few words, "27.4 minutes"; null where it wasn't measured. */
  readonly value: string | null;
}

/** One of the score's three parts: its score, its share of the whole and its measures. */
export interface Part {
  readonly key: 'speed' | 'reliability' | 'efficiency';
  readonly name: string;
  readonly score: number | null;
  readonly weight: number;
  readonly measures: ReadonlyArray<Measure>;
}

/** A share as a whole percentage: "29%". */
const percent = (share: number) => `${Math.round(share * 100)}%`;

/** Seconds in words: "6 seconds", "1 second". */
const secondsWords = (seconds: number) => {
  const shown = Math.round(seconds);

  return `${shown} second${shown === 1 ? '' : 's'}`;
};

/** A time in words, in seconds under a minute: "36 seconds", "1.6 minutes". */
const durationWords = (minutes: number) =>
  minutes < 1 ? secondsWords(minutes * 60) : minutesWords(minutes);

/** A count to one decimal, dropping a trailing ".0": "8.4", "12". */
const decimal = (value: number) => `${Math.round(value * 10) / 10}`;

/** A count to one decimal under 100, and whole and grouped from it: "8.4", "1,347". */
const grouped = (value: number) =>
  value < 100 ? decimal(value) : Math.round(value).toLocaleString('en');

/** What a measure says when the run data had nothing to measure it by. */
const unmeasured = (why: string) => `Not measured: ${why}.`;

/** A finite number, or undefined for none: what a fact needs before it can say a value. */
const known = (value: number | null | undefined) =>
  value === null || value === undefined || !Number.isFinite(value) ? undefined : value;

/**
 * What a measure is whatever the repo: its name, its weight within its part, what it measures and
 * what full marks take, as `scoreOf` in ci-doctor's `scorer/src/score.ts` scores it.
 */
export interface MeasureScale {
  readonly name: string;
  readonly within: number;
  readonly about: string;
  readonly marks: string;
}

/** Every measure's scale, by its key, each part's in the order the scorer weighs them. */
const scales = {
  wait: {
    name: 'Median wait (p50)',
    within: 20,
    about: 'Median time PRs wait for CI, from push to last check.',
    marks: '100 at ≤3 min; 45 at 20 min.',
  },
  forSize: {
    name: 'Wait vs. repo size',
    within: 15,
    about: 'Median wait relative to repos with similar lines of code.',
    marks: '100 at 0.5× typical; 0 at 2.5×.',
  },
  tail: {
    name: 'Slowest PRs (p90)',
    within: 5,
    about: 'Wait time exceeded by the slowest 10% of PRs.',
    marks: '100 at ≤5 min; 40 at 40 min.',
  },
  flakes: {
    name: 'Green on rerun',
    within: 14,
    about: 'Share of PR pushes that failed, then passed on rerun.',
    marks: '100 at ≤1%; 0 at 12%.',
  },
  mainRed: {
    name: 'Main red',
    within: 10,
    about: 'Share of default-branch runs that failed.',
    marks: '100 at ≤5%; 0 at 40%.',
  },
  minutesPerPr: {
    name: 'CI per merged PR',
    within: 6,
    about: 'PR vCPU-minutes per merged PR (job minutes × runner vCPUs), relative to repo size.',
    marks: '100 at 0.5× typical; 0 at 4×.',
  },
  runsPerPr: {
    name: 'Runs per merged PR',
    within: 4,
    about: 'PR workflow runs per merged PR.',
    marks: '100 at ≤5 runs; 0 at 60.',
  },
  setup: {
    name: 'Setup',
    within: 4,
    about: 'Time each job spends on checkout, installs and caches.',
    marks: '100 at ≤30 s per job; 0 at 4 min.',
  },
  queue: {
    name: 'Runner queue',
    within: 3,
    about: 'Time the slowest 10% of jobs wait for a runner (p90).',
    marks: '100 at ≤10 s; 0 at 5 min.',
  },
  shardIdle: {
    name: 'Idle shards',
    within: 3,
    about: 'Share of sharded job time spent waiting on the slowest shard.',
    marks: '100 at ≤10%; 0 at 40%.',
  },
  path: {
    name: 'Job graph',
    within: 3,
    about:
      'Issues in job dependencies: blocking jobs, setup on the critical path, and jobs queued after dependencies finish.',
    marks: '100 with no flags; each flag type deducts a third.',
  },
  graphs: {
    name: 'Package & task graphs',
    within: 3,
    about:
      'Issues in workspace graphs: package cycles, overloaded exports, root barrels, missing or wide cache inputs, deep task chains and task cycles.',
    marks: '100 with no flags; each flag type deducts a quarter.',
  },
} as const satisfies Readonly<Record<string, MeasureScale>>;

/** A measure's key. */
type MeasureKey = keyof typeof scales;

/** Which measures each part is scored from, in the scorer's order. */
const partMeasures = {
  speed: ['wait', 'forSize', 'tail'],
  reliability: ['flakes', 'mainRed'],
  efficiency: ['minutesPerPr', 'runsPerPr', 'setup', 'queue', 'shardIdle', 'path', 'graphs'],
} as const satisfies Readonly<Record<Part['key'], ReadonlyArray<MeasureKey>>>;

/** A measure as one report measured it, before the unmeasured ones drop out. */
interface Reading {
  readonly points: number | null | undefined;
  readonly fact: string;
  readonly value: string | null;
}

/**
 * The measures a later scorer added: a report from before it has no key for one in its detail, so
 * no reading and no row, and its part's other measures share the weight as they did.
 */
type Later = 'path' | 'graphs';

/** A part's readings, one for each of its measures in `partMeasures`, none for a later one it lacks. */
type ReadingsOf<P extends Part['key']> = Readonly<
  Record<Exclude<(typeof partMeasures)[P][number], Later>, Reading> &
    Record<Extract<(typeof partMeasures)[P][number], Later>, Reading | undefined>
>;

/** Whether the scorer that wrote a report weighed a later measure: its detail has its key. */
const scoredSince = ({ detail }: StoredReport, key: Later) =>
  detail?.efficiency !== undefined && key in detail.efficiency;

/** A measure as the scorer weighs it within its part, before the unmeasured ones drop out. */
interface Weighed extends Reading {
  readonly key: MeasureKey;
}

/** Speed's measures, as the scorer's `scoreOf` weighs them: 20, 15 and 5. */
const speedOf = ({ wait, efficiency, profile, detail }: StoredReport): ReadingsOf<'speed'> => {
  const p50 = known(wait.p50);
  const p90 = known(wait.p90);

  return {
    wait: {
      points: detail?.speed?.wait,
      value: p50 === undefined ? null : minutesWords(p50),
      fact:
        p50 === undefined
          ? unmeasured('no PR run finished')
          : `Median PR wait is ${minutesWords(p50)}. ${scales.wait.marks}`,
    },
    forSize: {
      points: detail?.speed?.forSize,
      value:
        p50 === undefined || efficiency.expectedWait <= 0
          ? null
          : `${decimal(p50 / efficiency.expectedWait)}× typical`,
      fact:
        p50 === undefined
          ? unmeasured('no PR run finished')
          : `Typical for ${profile.linesOfCode.toLocaleString('en')} lines is ~${minutesWords(efficiency.expectedWait)}. ${scales.forSize.marks}`,
    },
    tail: {
      points: detail?.speed?.tail,
      value: p90 === undefined ? null : `${minutesWords(p90)} (p90)`,
      fact:
        p90 === undefined
          ? unmeasured('no PR run finished')
          : `1 in 10 PRs waits over ${minutesWords(p90)}. ${scales.tail.marks}`,
    },
  };
};

/** Reliability's measures, as the scorer weighs them: 14 and 10. */
const reliabilityOf = ({ wait, main, detail }: StoredReport): ReadingsOf<'reliability'> => {
  const mainRed = known(main.redRate);

  return {
    flakes: {
      points: detail?.reliability?.flakes,
      value: `${percent(wait.passedOnRerunRate)} of PR pushes`,
      fact: `${percent(wait.passedOnRerunRate)} of PR pushes failed, then passed on rerun. ${scales.flakes.marks}`,
    },
    mainRed: {
      points: detail?.reliability?.mainRed,
      value: mainRed === undefined ? null : `${percent(mainRed)} of runs`,
      fact:
        mainRed === undefined
          ? unmeasured('no runs on main in window')
          : `${percent(mainRed)} of main runs failed. ${scales.mainRed.marks}`,
    },
  };
};

/**
 * CI per merged PR and setup as a report saved before the scorer wrote `vcpuMinutesPerMergedPr`
 * and `setupMinPerJob` was scored on them, job-minutes and setup's share of job time, in the words
 * the site had for them then. They go once no stored report lacks those fields.
 */
const olderMarks = {
  minutesPerPr: '100 at 0.5× typical.',
  setup: '100 at ≤20%; 0 at 70%.',
};

/** CI per merged PR in job-minutes, for a report older than its vCPU-minutes. */
const olderMinutesPerPr = ({ efficiency, detail }: StoredReport): Reading => {
  const minutes = known(efficiency.jobMinutesPerMergedPr);

  return {
    points: detail?.efficiency?.minutesPerPr,
    value: minutes === undefined ? null : `${Math.round(minutes).toLocaleString('en')} job-min`,
    fact:
      minutes === undefined
        ? unmeasured('no PR merged in window')
        : `${decimal(minutes)} job-min per merged PR (~${Math.round(efficiency.expectedMinutesPerMergedPr)} is typical for this size). ${olderMarks.minutesPerPr}`,
  };
};

/** Setup as its share of job time, for a report older than its minutes per job. */
const olderSetup = (setupShare: number, { detail }: StoredReport): Reading => ({
  points: detail?.efficiency?.setup,
  value: `${percent(setupShare)} of job time`,
  fact: `Setup is ${percent(setupShare)} of job time. ${olderMarks.setup}`,
});

/**
 * What each kind of flag the job graph and the package and task graphs raise is, in words, by the
 * scorer's `PATH_FLAGS` and `GRAPH_FLAGS` in ci-doctor's `scorer/src/score.ts`, in their order.
 */
const pathKinds = new Map([
  ['top-blocker', 'blocking job'],
  ['setup-in-path', 'setup on the critical path'],
  ['hidden-wait', 'jobs queued after dependencies finish'],
]);

const graphKinds = new Map([
  ['package-cycle', 'package cycle'],
  ['overloaded-entry', 'overloaded entry'],
  ['root-barrel', 'root barrel'],
  ['no-inputs', 'cached tasks without inputs'],
  ['wide-inputs', 'cached tasks with wide inputs'],
  ['deep-chain', 'deep task chain'],
  ['task-cycle', 'task cycle'],
]);

interface FlaggedGraph {
  readonly flags?: ReadonlyArray<{ readonly kind: string }>;
}

/** The words of each kind of `kinds` the graphs flag, once each, in `kinds`' order, as `flagCounts` counts them. */
const flaggedKinds = (
  graphs: ReadonlyArray<FlaggedGraph | null | undefined>,
  kinds: ReadonlyMap<string, string>,
) => {
  const found = new Set(graphs.flatMap((graph) => graph?.flags ?? []).map((flag) => flag.kind));

  return [...kinds].flatMap(([kind, words]) => (found.has(kind) ? [words] : []));
};

/** A count of kinds of flag: "1 flag type", "2 flag types". */
const kindsWords = (count: number) => `${count} flag ${count === 1 ? 'type' : 'types'}`;

/** How many kinds were flagged, in a few words: "No flags", "1 flag type". */
const flaggedValue = (count: number) => (count === 0 ? 'No flags' : kindsWords(count));

/** The job graph's flags, as the scorer weighs them: a third off for each kind. */
const pathOf = ({ graphs, detail }: StoredReport): Reading => {
  const found = flaggedKinds([graphs?.jobs], pathKinds);

  return {
    points: detail?.efficiency?.path,
    value: flaggedValue(found.length),
    fact:
      known(detail?.efficiency?.path) === undefined
        ? unmeasured('job graph incomplete')
        : found.length === 0
          ? `No job-graph flags. ${scales.path.marks}`
          : `${found.length} of ${pathKinds.size} flag types triggered: ${listWords(found)}. ${scales.path.marks}`,
  };
};

/** The package and task graphs' flags, as the scorer weighs them: a quarter off for each kind. */
const graphsOf = ({ graphs, detail }: StoredReport): Reading => {
  const found = flaggedKinds([graphs?.packages, graphs?.exports, graphs?.tasks], graphKinds);
  const nothingToFlag =
    graphs !== undefined &&
    graphs !== null &&
    (graphs.packages?.count?.nodes ?? 0) <= 1 &&
    (graphs.tasks?.count?.cached ?? 0) === 0;

  return {
    points: detail?.efficiency?.graphs,
    value: flaggedValue(found.length),
    fact:
      known(detail?.efficiency?.graphs) === undefined
        ? unmeasured(
            nothingToFlag ? 'single package with no cached tasks' : 'workspace graphs incomplete',
          )
        : found.length === 0
          ? `No workspace-graph flags. ${scales.graphs.marks}`
          : `${kindsWords(found.length)} triggered: ${listWords(found)}. ${scales.graphs.marks}`,
  };
};

/** Efficiency's measures, as the scorer weighs them: 6, 4, 4, 3, 3, 3 and 3. */
const efficiencyOf = (report: StoredReport): ReadingsOf<'efficiency'> => {
  const { efficiency, profile, jobs, detail } = report;
  const { vcpuMinutesPerMergedPr, expectedVcpuMinutesPerMergedPr } = efficiency;
  const minutes = known(vcpuMinutesPerMergedPr);
  const runs = known(profile.runsPerMergedPr);
  const setup = known(jobs?.setupMinPerJob);
  const shard = jobs?.shard;

  return {
    minutesPerPr:
      vcpuMinutesPerMergedPr === undefined || expectedVcpuMinutesPerMergedPr === undefined
        ? olderMinutesPerPr(report)
        : {
            points: detail?.efficiency?.minutesPerPr,
            value:
              minutes === undefined ? null : `${Math.round(minutes).toLocaleString('en')} vCPU-min`,
            fact:
              minutes === undefined
                ? unmeasured('no PR merged in window')
                : `${grouped(minutes)} vCPU-min per merged PR (~${grouped(expectedVcpuMinutesPerMergedPr)} is typical for this size). ${scales.minutesPerPr.marks}`,
          },
    runsPerPr: {
      points: detail?.efficiency?.runsPerPr,
      value: runs === undefined ? null : `${decimal(runs)} runs`,
      fact:
        runs === undefined
          ? unmeasured('no PR merged in window')
          : `${decimal(runs)} PR runs per merged PR. ${scales.runsPerPr.marks}`,
    },
    setup:
      jobs !== undefined && jobs !== null && jobs.setupMinPerJob === undefined
        ? olderSetup(jobs.setupShare, report)
        : {
            points: detail?.efficiency?.setup,
            value: setup === undefined ? null : `${durationWords(setup)} per job`,
            fact:
              setup === undefined
                ? unmeasured('no job steps read')
                : `${durationWords(setup)} per job on setup. ${scales.setup.marks}`,
          },
    queue: {
      points: detail?.efficiency?.queue,
      value: jobs === undefined || jobs === null ? null : `${secondsWords(jobs.queueP90Sec)} (p90)`,
      fact:
        jobs === undefined || jobs === null
          ? unmeasured('no job start times read')
          : `1 in 10 jobs waits over ${secondsWords(jobs.queueP90Sec)} for a runner. ${scales.queue.marks}`,
    },
    shardIdle: {
      points: detail?.efficiency?.shardIdle,
      value: shard === undefined || shard === null ? null : `${percent(shard.idleTail)} idle`,
      fact:
        shard === undefined || shard === null
          ? unmeasured('no sharded jobs')
          : `"${shard.name}" leaves ${percent(shard.idleTail)} of shard time idle waiting on the slowest shard. ${scales.shardIdle.marks}`,
    },
    path: scoredSince(report, 'path') ? pathOf(report) : undefined,
    graphs: scoredSince(report, 'graphs') ? graphsOf(report) : undefined,
  };
};

/**
 * Each part's measures with their weight in the whole score: a part's share, split among its
 * measures that were measured by the scorer's weights, as `scoreOf` in ci-doctor's
 * `scorer/src/score.ts` weighs them, its one definition: change them together.
 */
const measuresOf = (weighed: ReadonlyArray<Weighed>, share: number): ReadonlyArray<Measure> => {
  const measured = weighed.filter((measure) => known(measure.points) !== undefined);
  const total = measured.reduce((sum, measure) => sum + scales[measure.key].within, 0);

  return weighed.map(({ key, points, fact, value }) => {
    const scored = known(points) ?? null;
    const { name, within } = scales[key];

    return {
      key,
      name,
      points: scored,
      weight: scored === null || total === 0 ? 0 : (share * within) / total,
      fact,
      value: scored === null ? null : value,
    };
  });
};

/** The score's three parts, their names and their shares of it: speed 60, the rest 20 each. */
const partScales = [
  { key: 'speed', name: 'Speed', weight: 60 },
  { key: 'reliability', name: 'Reliability', weight: 20 },
  { key: 'efficiency', name: 'Efficiency', weight: 20 },
] as const satisfies ReadonlyArray<Pick<Part, 'key' | 'name' | 'weight'>>;

/** Each part's readings, as one report measured them. */
const readingsOf = {
  speed: speedOf,
  reliability: reliabilityOf,
  efficiency: efficiencyOf,
} satisfies { readonly [P in Part['key']]: (report: StoredReport) => ReadingsOf<P> };

/** A part's measures as one report measured them, in `partMeasures`' order. */
const weighedOf = (part: Part['key'], report: StoredReport): ReadonlyArray<Weighed> => {
  const readings: Readonly<Partial<Record<MeasureKey, Reading | undefined>>> =
    readingsOf[part](report);

  return partMeasures[part].flatMap((key) => {
    const reading = readings[key];

    return reading === undefined ? [] : [{ key, ...reading }];
  });
};

/**
 * The score's three parts, speed 60, reliability 20 and efficiency 20, each with its measures,
 * their points and their weight in the whole: how the score adds up.
 */
export const partsOf = (report: StoredReport): ReadonlyArray<Part> =>
  partScales.map(({ key, name, weight }) => ({
    key,
    name,
    score: known(report.parts[key]) ?? null,
    weight,
    measures: measuresOf(weighedOf(key, report), weight),
  }));

/** A measure as the score weighs it when every measure was measured. */
export interface ScaleMeasure extends MeasureScale {
  readonly key: MeasureKey;
  /** Its share of the whole score, out of 100. */
  readonly weight: number;
}

/**
 * How the score is made, whatever the repo: its three parts, each with its share and its measures,
 * what each measures, what full marks take and its share of the whole when every one was measured.
 * A measure a report couldn't measure drops out, and its part's others share its weight.
 */
export const scoreScale = partScales.map(({ key, name, weight }) => {
  const keys = partMeasures[key];
  const total = keys.reduce((sum, measure) => sum + scales[measure].within, 0);

  return {
    key,
    name,
    weight,
    measures: keys.map((measure): ScaleMeasure => ({
      key: measure,
      ...scales[measure],
      weight: (weight * scales[measure].within) / total,
    })),
  };
});

/** How many of the score's points a measure gives up: its weight times what it's short of 100. */
export const pointsLost = (measure: Measure) =>
  measure.points === null ? 0 : (measure.weight * (100 - measure.points)) / 100;

/** A measure's band, as the score's colour turns: good from 75, fair from 50, poor under. */
export const bandOf = (points: number): 'good' | 'fair' | 'poor' => {
  if (points >= 75) return 'good';

  return points >= 50 ? 'fair' : 'poor';
};

/**
 * Which part each guide page's fixes improve, by its number: speed's pages cut the wait (sharding,
 * the critical path, slow tests, slow runs and the graphs' blockers), reliability's make a red
 * mean something (flakes, timeouts), and efficiency's cut the work (runners, running less, tiers,
 * caches, tooling, agents). A page not listed here is efficiency's.
 */
const guidePart = new Map<string, Part['key']>([
  ['07', 'speed'],
  ['10', 'speed'],
  ['12', 'speed'],
  ['21', 'speed'],
  ['03', 'reliability'],
  ['11', 'reliability'],
]);

/** The part a fix improves, by the guide page it links. */
export const partOfFix = (guide: string): Part['key'] =>
  guidePart.get(/\/(\d\d)-[^/]*$/.exec(guide.replace(/(\.md)?(#.*)?$/, ''))?.[1] ?? '') ??
  'efficiency';

/** Fewer points lost than this, and a measure isn't where the score went. */
const LOST_ENOUGH = 1;

/** The measures that cost the score most, the most first: at most three, each a point or more. */
export const costliest = (parts: ReadonlyArray<Part>) =>
  parts
    .flatMap((part) => part.measures)
    .filter((measure) => pointsLost(measure) >= LOST_ENOUGH)
    .toSorted((a, b) => pointsLost(b) - pointsLost(a))
    .slice(0, 3);

/** A practice the scorer looks for: what it's called, and the guide page that says how. */
export interface Practice {
  readonly name: string;
  /** What it is and what it saves, in a line. */
  readonly about: string;
  readonly guide?: string;
  /** The part of the score it helps: what a missing one costs. */
  readonly part: Part['key'];
  /** The report's field it's read from. */
  readonly key: keyof Practices;
  readonly found: (practices: Practices) => boolean | null | undefined;
  /**
   * True for a practice only some repos have a use for, such as a Docker layer cache: the scorer
   * gives null where the repo has nothing for it, which isn't one it couldn't tell.
   */
  readonly whereUsed?: true;
}

/** A guide page on GitHub, by its file's name without `.md`, and an anchor where it has one. */
const page = (name: string) => {
  const [file = '', anchor] = name.split('#');

  return `${repoFile(`docs/pages/${file}.md`)}${anchor === undefined ? '' : `#${anchor}`}`;
};

/** What the scorer looks for in a repo's workflows and files, in the order its guide takes them. */
export const practiceList: ReadonlyArray<Practice> = [
  {
    name: 'Cancels superseded PR runs',
    about: "Cancels older runs on new pushes so runners don't waste work.",
    guide: page('04-run-only-what-a-change-can-reach'),
    part: 'efficiency',
    key: 'cancelInProgress',
    found: (p) => p.cancelInProgress,
  },
  {
    name: 'Path filters on PR workflows',
    about: 'Runs workflows only when relevant files change.',
    guide: page('04-run-only-what-a-change-can-reach'),
    part: 'efficiency',
    key: 'pathFilters',
    found: (p) => p.pathFilters,
  },
  {
    name: 'Affected-only checks',
    about: 'Runs only packages affected by a change, not the whole repo.',
    guide: page('04-run-only-what-a-change-can-reach'),
    part: 'speed',
    key: 'affected',
    found: (p) => p.affected,
  },
  {
    name: 'Skips draft PRs',
    about: 'Holds full checks until a draft PR is marked ready.',
    part: 'efficiency',
    key: 'draftSkip',
    found: (p) => p.draftSkip,
  },
  {
    name: 'Merge queue',
    about: 'Tests PRs on top of main before merging to keep main green.',
    part: 'reliability',
    key: 'mergeQueue',
    found: (p) => p.mergeQueue,
  },
  {
    name: 'Scheduled broad checks',
    about: 'Runs slow, broad suites on a schedule instead of every PR.',
    guide: page('05-tiers-what-runs-where'),
    part: 'speed',
    key: 'scheduled',
    found: (p) => p.scheduled,
  },
  {
    name: 'Caches dependencies',
    about: 'Restores dependencies from cache instead of downloading every run.',
    guide: page('06-reuse-work-by-its-real-inputs'),
    part: 'efficiency',
    key: 'depCache',
    found: (p) => p.depCache,
  },
  {
    name: 'Remote build cache',
    about: 'Shares build and test cache across runs and machines to skip unchanged work.',
    guide: page('06-reuse-work-by-its-real-inputs'),
    part: 'efficiency',
    key: 'remoteCache',
    found: (p) => p.remoteCache,
  },
  {
    name: 'Caches compiler output',
    about: 'Restores compiled output between runs instead of rebuilding.',
    guide: page('06-reuse-work-by-its-real-inputs'),
    part: 'efficiency',
    key: 'compilerCache',
    found: (p) => p.compilerCache,
  },
  {
    name: 'Stable cache keys',
    about: 'Avoids per-commit or per-run cache keys without fallbacks.',
    guide: page('06-reuse-work-by-its-real-inputs'),
    part: 'efficiency',
    key: 'stableCacheKeys',
    found: (p) => p.stableCacheKeys,
    whereUsed: true,
  },
  {
    name: 'Docker layer cache',
    about: 'Reuses image layers from earlier builds.',
    guide: page('06-reuse-work-by-its-real-inputs'),
    part: 'efficiency',
    key: 'dockerLayerCache',
    found: (p) => p.dockerLayerCache,
    whereUsed: true,
  },
  {
    name: 'Artifact retention limits',
    about: 'Sets explicit retention days instead of the 90-day default.',
    part: 'efficiency',
    key: 'artifactRetention',
    found: (p) => p.artifactRetention,
    whereUsed: true,
  },
  {
    name: 'Frozen lockfile installs',
    about: 'Installs exact versions from the lockfile for reproducible builds.',
    part: 'reliability',
    key: 'frozenInstall',
    found: (p) => p.frozenInstall,
  },
  {
    name: 'Sharded tests',
    about: 'Splits long test suites across parallel runners.',
    guide: page('07-shards-runners-and-billing'),
    part: 'speed',
    key: 'shardsConfigured',
    found: (p) => p.shardsConfigured,
  },
  {
    name: 'Job timeouts',
    about: 'Fails hung jobs at a limit instead of holding runners for hours.',
    guide: page('03-workflow-anatomy'),
    part: 'reliability',
    key: 'timeouts',
    found: (p) => p.timeouts,
  },
  {
    name: 'Fast linter (Oxlint or Biome)',
    about: 'Lints in seconds instead of minutes.',
    guide: page('09-workspace-tooling'),
    part: 'speed',
    key: 'fastLint',
    found: (p) => p.fastLint,
  },
  {
    name: 'Uploads test results',
    about: 'Uploads test reports so failures and flakes trace to specific tests.',
    guide: page('11-flakes'),
    part: 'reliability',
    key: 'testResults',
    found: (p) => p.testResults,
  },
  {
    name: 'Batched dependency updates',
    about: 'Groups dependency bot updates into fewer PRs and CI runs.',
    part: 'efficiency',
    key: 'depBotsBatched',
    found: (p) => p.depBotsBatched,
  },
  {
    name: 'Agent instructions (AGENTS.md)',
    about: "Gives coding agents targeted test commands so they don't run everything.",
    part: 'efficiency',
    key: 'agentsMd',
    found: (p) => (p.agentsMd === null || p.agentsMd === undefined ? null : p.agentsMd.length > 0),
  },
  {
    name: 'Agent rules or skills',
    about: 'Repo rules or skills that guide coding agents.',
    part: 'efficiency',
    key: 'agentRules',
    found: (p) => p.agentRules,
  },
  {
    name: 'Pre-commit hooks',
    about: 'Catches lint and format errors before code reaches CI.',
    part: 'reliability',
    key: 'preCommit',
    found: (p) => p.preCommit,
  },
];

/** A practice as the report shows it: its name, and its guide page where it's missing. */
export interface PracticeRow {
  readonly name: string;
  readonly about: string;
  readonly guide?: string;
  readonly part: Part['key'];
}

/**
 * What the scorer found in place, what it found missing where it read everything, and how many it
 * couldn't tell, for a repo whose report has practices.
 */
export const practicesOf = (practices: Practices | undefined) => {
  if (practices === undefined) return undefined;

  const read = practiceList.map((practice) => ({ practice, found: practice.found(practices) }));

  return {
    inPlace: read.flatMap(({ practice, found }): ReadonlyArray<PracticeRow> =>
      found === true ? [{ name: practice.name, about: practice.about, part: practice.part }] : [],
    ),
    missing: read.flatMap(({ practice, found }): ReadonlyArray<PracticeRow> =>
      found === false
        ? [
            practice.guide === undefined
              ? { name: practice.name, about: practice.about, part: practice.part }
              : {
                  name: practice.name,
                  about: practice.about,
                  guide: practice.guide,
                  part: practice.part,
                },
          ]
        : [],
    ),
    unknown: read.filter(
      ({ practice, found }) =>
        practice.whereUsed !== true && (found === null || found === undefined),
    ).length,
  };
};
