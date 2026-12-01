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
    name: 'Typical wait',
    within: 20,
    about: 'How long half of PRs wait for CI, from the push to its last check: the p50.',
    marks: 'Full marks take 3 minutes; 20 minutes scores 45.',
  },
  forSize: {
    name: 'Wait for its size',
    within: 15,
    about: "The p50 wait against what's usual for a repo with as many lines of code.",
    marks: 'Full marks take half the usual; none at 2.5 times.',
  },
  tail: {
    name: 'Slowest PRs',
    within: 5,
    about: 'The wait 1 PR in 10 goes over: the p90.',
    marks: 'Full marks take 5 minutes; 40 minutes scores 40.',
  },
  flakes: {
    name: 'Green only on a rerun',
    within: 14,
    about: 'The share of PR heads that failed, then passed when rerun: a flake.',
    marks: 'Full marks take 1% or less; none at 12%.',
  },
  mainRed: {
    name: 'Main red',
    within: 10,
    about: "The share of the default branch's runs that failed.",
    marks: 'Full marks take 5% or less; none at 40%.',
  },
  minutesPerPr: {
    name: 'CI per merged PR',
    within: 6,
    about:
      "vCPU-minutes of CI on PRs for each PR merged, each job's minutes times its runner's vCPUs, against what's usual for its size.",
    marks: 'Full marks take half the usual; none at 4 times.',
  },
  runsPerPr: {
    name: 'Runs per merged PR',
    within: 4,
    about: 'PR runs for each PR merged.',
    marks: 'Full marks take 5 or fewer; none at 60.',
  },
  setup: {
    name: 'Setup',
    within: 4,
    about:
      "The time each of a sampled run's jobs spends in setup steps: checkout, installs and caches.",
    marks: 'Full marks take 30 seconds a job; none at 4 minutes.',
  },
  queue: {
    name: 'Waiting for a runner',
    within: 3,
    about: 'How long 1 job in 10 waits for a runner to start: the p90.',
    marks: 'Full marks take 10 seconds; none at 5 minutes.',
  },
  shardIdle: {
    name: 'Idle shards',
    within: 3,
    about: "The share of a sharded job's time its shards sit idle, waiting on the slowest.",
    marks: 'Full marks take 10%; none at 40%.',
  },
  path: {
    name: 'Job graph',
    within: 3,
    about:
      'The kinds of flag in how the jobs wait on each other: a job that holds up the rest, setup on the chain that sets the wait, and jobs left queued after their needs finish.',
    marks: 'Full marks take no flags; each kind takes a third off.',
  },
  graphs: {
    name: 'Package and task graphs',
    within: 3,
    about:
      "The kinds of flag in the workspace's package and task graphs: package cycles, overloaded entries, root barrels, cached tasks with no inputs or with inputs over half the repo, deep task chains and task cycles.",
    marks: 'Full marks take no flags; each kind takes a quarter off.',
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
          : `Half of PRs wait ${minutesWords(p50)} or less for CI. ${scales.wait.marks}`,
    },
    forSize: {
      points: detail?.speed?.forSize,
      value:
        p50 === undefined || efficiency.expectedWait <= 0
          ? null
          : `${decimal(p50 / efficiency.expectedWait)}× the usual`,
      fact:
        p50 === undefined
          ? unmeasured('no PR run finished')
          : `About ${minutesWords(efficiency.expectedWait)} is usual for a repo of ${profile.linesOfCode.toLocaleString('en')} lines. ${scales.forSize.marks}`,
    },
    tail: {
      points: detail?.speed?.tail,
      value: p90 === undefined ? null : `${minutesWords(p90)} at p90`,
      fact:
        p90 === undefined
          ? unmeasured('no PR run finished')
          : `1 PR in 10 waits over ${minutesWords(p90)}. ${scales.tail.marks}`,
    },
  };
};

/** Reliability's measures, as the scorer weighs them: 14 and 10. */
const reliabilityOf = ({ wait, main, detail }: StoredReport): ReadingsOf<'reliability'> => {
  const mainRed = known(main.redRate);

  return {
    flakes: {
      points: detail?.reliability?.flakes,
      value: `${percent(wait.passedOnRerunRate)} of PR heads`,
      fact: `${percent(wait.passedOnRerunRate)} of PR heads failed, then passed when rerun: a flake. ${scales.flakes.marks}`,
    },
    mainRed: {
      points: detail?.reliability?.mainRed,
      value: mainRed === undefined ? null : `${percent(mainRed)} of runs`,
      fact:
        mainRed === undefined
          ? unmeasured('no runs on main in the window')
          : `${percent(mainRed)} of main's runs failed. ${scales.mainRed.marks}`,
    },
  };
};

/**
 * CI per merged PR and setup as a report saved before the scorer wrote `vcpuMinutesPerMergedPr`
 * and `setupMinPerJob` was scored on them, job-minutes and setup's share of job time, in the words
 * the site had for them then. They go once no stored report lacks those fields.
 */
const olderMarks = {
  minutesPerPr: 'Full marks take half the usual.',
  setup: 'Full marks take 20% or less; none at 70%.',
};

/** CI per merged PR in job-minutes, for a report older than its vCPU-minutes. */
const olderMinutesPerPr = ({ efficiency, detail }: StoredReport): Reading => {
  const minutes = known(efficiency.jobMinutesPerMergedPr);

  return {
    points: detail?.efficiency?.minutesPerPr,
    value: minutes === undefined ? null : `${Math.round(minutes).toLocaleString('en')} job-minutes`,
    fact:
      minutes === undefined
        ? unmeasured('no PR merged in the window')
        : `${decimal(minutes)} job-minutes of CI per merged PR, where about ${Math.round(efficiency.expectedMinutesPerMergedPr)} is usual for its size. ${olderMarks.minutesPerPr}`,
  };
};

/** Setup as its share of job time, for a report older than its minutes a job. */
const olderSetup = (setupShare: number, { detail }: StoredReport): Reading => ({
  points: detail?.efficiency?.setup,
  value: `${percent(setupShare)} of job time`,
  fact: `Setup takes ${percent(setupShare)} of job time. ${olderMarks.setup}`,
});

/**
 * What each kind of flag the job graph and the package and task graphs raise is, in words, by the
 * scorer's `PATH_FLAGS` and `GRAPH_FLAGS` in ci-doctor's `scorer/src/score.ts`, in their order.
 */
const pathKinds = new Map([
  ['top-blocker', 'a job that holds up the rest'],
  ['setup-in-path', 'setup on the chain that sets the wait'],
  ['hidden-wait', 'jobs left queued after their needs finish'],
]);

const graphKinds = new Map([
  ['package-cycle', 'a package cycle'],
  ['overloaded-entry', 'an overloaded entry'],
  ['root-barrel', 'a root barrel'],
  ['no-inputs', 'cached tasks with no inputs'],
  ['wide-inputs', 'cached tasks with inputs over half the repo'],
  ['deep-chain', 'a deep task chain'],
  ['task-cycle', 'a task cycle'],
]);

/** The words of each kind of `kinds` the graphs flag, once each, in `kinds`' order, as `flagCounts` counts them. */
const flaggedKinds = (
  graphs: ReadonlyArray<
    { readonly flags?: ReadonlyArray<{ readonly kind: string }> } | null | undefined
  >,
  kinds: ReadonlyMap<string, string>,
) => {
  const found = new Set(graphs.flatMap((graph) => graph?.flags ?? []).map((flag) => flag.kind));

  return [...kinds].flatMap(([kind, words]) => (found.has(kind) ? [words] : []));
};

/** A count of kinds of flag: "1 kind", "2 kinds". */
const kindsWords = (count: number) => `${count} kind${count === 1 ? '' : 's'}`;

/** How many kinds were flagged, in a few words: "Nothing flagged", "1 kind flagged". */
const flaggedValue = (count: number) =>
  count === 0 ? 'Nothing flagged' : `${kindsWords(count)} flagged`;

/** The job graph's flags, as the scorer weighs them: a third off for each kind. */
const pathOf = ({ graphs, detail }: StoredReport): Reading => {
  const found = flaggedKinds([graphs?.jobs], pathKinds);
  const where = 'in how the jobs wait on each other';

  return {
    points: detail?.efficiency?.path,
    value: flaggedValue(found.length),
    fact:
      known(detail?.efficiency?.path) === undefined
        ? unmeasured("the job graph couldn't be read in full")
        : found.length === 0
          ? `Nothing flagged ${where}. ${scales.path.marks}`
          : `${found.length} of ${pathKinds.size} kinds flagged ${where}: ${listWords(found)}. ${scales.path.marks}`,
  };
};

/** The package and task graphs' flags, as the scorer weighs them: a quarter off for each kind. */
const graphsOf = ({ graphs, detail }: StoredReport): Reading => {
  const found = flaggedKinds([graphs?.packages, graphs?.exports, graphs?.tasks], graphKinds);
  const where = 'in its package and task graphs';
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
            nothingToFlag
              ? "one package and no cached task, so there's nothing to flag"
              : "part of the graphs couldn't be read",
          )
        : found.length === 0
          ? `Nothing flagged ${where}. ${scales.graphs.marks}`
          : `${kindsWords(found.length)} flagged ${where}: ${listWords(found)}. ${scales.graphs.marks}`,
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
              minutes === undefined
                ? null
                : `${Math.round(minutes).toLocaleString('en')} vCPU-minutes`,
            fact:
              minutes === undefined
                ? unmeasured('no PR merged in the window')
                : `${grouped(minutes)} vCPU-minutes per merged PR, where about ${grouped(expectedVcpuMinutesPerMergedPr)} is usual for its size. ${scales.minutesPerPr.marks}`,
          },
    runsPerPr: {
      points: detail?.efficiency?.runsPerPr,
      value: runs === undefined ? null : `${decimal(runs)} runs`,
      fact:
        runs === undefined
          ? unmeasured('no PR merged in the window')
          : `${decimal(runs)} PR runs for each PR merged. ${scales.runsPerPr.marks}`,
    },
    setup:
      jobs !== undefined && jobs !== null && jobs.setupMinPerJob === undefined
        ? olderSetup(jobs.setupShare, report)
        : {
            points: detail?.efficiency?.setup,
            value: setup === undefined ? null : `${durationWords(setup)} a job`,
            fact:
              setup === undefined
                ? unmeasured("no job's steps were read")
                : `Each job spends ${durationWords(setup)} on setup. ${scales.setup.marks}`,
          },
    queue: {
      points: detail?.efficiency?.queue,
      value:
        jobs === undefined || jobs === null ? null : `${secondsWords(jobs.queueP90Sec)} at p90`,
      fact:
        jobs === undefined || jobs === null
          ? unmeasured("no job's start was read")
          : `1 job in 10 waits over ${secondsWords(jobs.queueP90Sec)} for a runner. ${scales.queue.marks}`,
    },
    shardIdle: {
      points: detail?.efficiency?.shardIdle,
      value: shard === undefined || shard === null ? null : `${percent(shard.idleTail)} idle`,
      fact:
        shard === undefined || shard === null
          ? unmeasured('no sharded job')
          : `"${shard.name}" leaves ${percent(shard.idleTail)} of its shards' time idle, waiting on the slowest. ${scales.shardIdle.marks}`,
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
    about: "A new push cancels the PR's older run, so runners stop on work nobody will read.",
    guide: page('04-run-only-what-a-change-can-reach'),
    part: 'efficiency',
    key: 'cancelInProgress',
    found: (p) => p.cancelInProgress,
  },
  {
    name: 'Path filters on PR workflows',
    about: 'A workflow runs only when files it checks change.',
    guide: page('04-run-only-what-a-change-can-reach'),
    part: 'efficiency',
    key: 'pathFilters',
    found: (p) => p.pathFilters,
  },
  {
    name: 'Runs only what a change affects',
    about: 'An affected mode runs the packages a change reaches, not the whole repo.',
    guide: page('04-run-only-what-a-change-can-reach'),
    part: 'speed',
    key: 'affected',
    found: (p) => p.affected,
  },
  {
    name: 'Skips draft PRs',
    about: "A draft PR waits for the full suite until it's marked ready.",
    part: 'efficiency',
    key: 'draftSkip',
    found: (p) => p.draftSkip,
  },
  {
    name: 'Merge queue',
    about: 'PRs merge through a queue that tests each on top of main, so main stays green.',
    part: 'reliability',
    key: 'mergeQueue',
    found: (p) => p.mergeQueue,
  },
  {
    name: 'Broad checks on a schedule',
    about: 'Slow, broad suites run on a schedule, not on every PR.',
    guide: page('05-tiers-what-runs-where'),
    part: 'speed',
    key: 'scheduled',
    found: (p) => p.scheduled,
  },
  {
    name: 'Caches dependencies',
    about: 'Installs restore from a cache instead of downloading on every run.',
    guide: page('06-reuse-work-by-its-real-inputs'),
    part: 'efficiency',
    key: 'depCache',
    found: (p) => p.depCache,
  },
  {
    name: 'Shares a remote build cache',
    about:
      'Build and test results are shared across runs and machines, so unchanged work is skipped.',
    guide: page('06-reuse-work-by-its-real-inputs'),
    part: 'efficiency',
    key: 'remoteCache',
    found: (p) => p.remoteCache,
  },
  {
    name: 'Caches compiler output',
    about: 'Compiled output is restored between runs instead of built again.',
    guide: page('06-reuse-work-by-its-real-inputs'),
    part: 'efficiency',
    key: 'compilerCache',
    found: (p) => p.compilerCache,
  },
  {
    name: 'Cache keys that can hit',
    about:
      'No cache is keyed on the commit or the run with nothing to fall back on, which misses every time.',
    guide: page('06-reuse-work-by-its-real-inputs'),
    part: 'efficiency',
    key: 'stableCacheKeys',
    found: (p) => p.stableCacheKeys,
    whereUsed: true,
  },
  {
    name: 'Caches Docker layers',
    about: 'An image build reuses the layers an earlier build made.',
    guide: page('06-reuse-work-by-its-real-inputs'),
    part: 'efficiency',
    key: 'dockerLayerCache',
    found: (p) => p.dockerLayerCache,
    whereUsed: true,
  },
  {
    name: 'Sets artifact retention',
    about: 'Every uploaded artifact names its days, where the default keeps it for 90.',
    part: 'efficiency',
    key: 'artifactRetention',
    found: (p) => p.artifactRetention,
    whereUsed: true,
  },
  {
    name: 'Installs from the lockfile',
    about: 'Installs take the lockfile exactly, so every run gets the same dependencies.',
    part: 'reliability',
    key: 'frozenInstall',
    found: (p) => p.frozenInstall,
  },
  {
    name: 'Shards its tests',
    about: 'Long test jobs split across runners that run at once.',
    guide: page('07-shards-runners-and-billing'),
    part: 'speed',
    key: 'shardsConfigured',
    found: (p) => p.shardsConfigured,
  },
  {
    name: 'Job timeouts',
    about: 'A hung job fails at its limit instead of holding a runner for hours.',
    guide: page('03-workflow-anatomy'),
    part: 'reliability',
    key: 'timeouts',
    found: (p) => p.timeouts,
  },
  {
    name: 'A fast linter, Oxlint or Biome',
    about: 'Linting takes seconds where ESLint takes minutes.',
    guide: page('09-workspace-tooling'),
    part: 'speed',
    key: 'fastLint',
    found: (p) => p.fastLint,
  },
  {
    name: 'Reports test results',
    about: 'Test results are uploaded, so a failure or a flake can be traced to its test.',
    guide: page('11-flakes'),
    part: 'reliability',
    key: 'testResults',
    found: (p) => p.testResults,
  },
  {
    name: 'Batches dependency updates',
    about: 'Dependency bots group their updates into fewer PRs and fewer runs.',
    part: 'efficiency',
    key: 'depBotsBatched',
    found: (p) => p.depBotsBatched,
  },
  {
    name: 'Instructions for agents',
    about:
      "An AGENTS.md gives coding agents the narrow test command, so they don't run everything.",
    part: 'efficiency',
    key: 'agentsMd',
    found: (p) => (p.agentsMd === null || p.agentsMd === undefined ? null : p.agentsMd.length > 0),
  },
  {
    name: 'Agent rules or skills',
    about: 'Rules or skills in the repo steer coding agents to its own way of working.',
    part: 'efficiency',
    key: 'agentRules',
    found: (p) => p.agentRules,
  },
  {
    name: 'Pre-commit hooks',
    about: 'Hooks catch lint and format errors before a push reaches CI.',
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
