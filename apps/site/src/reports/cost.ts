import type { Scale } from '../history/history';
import type { Peer, RunnerUse, SlowStep, StoredReport } from './report';
import { dateWords } from './report-words';

/** Fewer repos of a size with a cost than this, and a standing among them says too little to show. */
export const FEWEST_COSTS = 5;

/** Fewer jobs on a provider's runners than this, and their slowest tenth is a job or two: only the middle shows. */
export const FEWEST_JOBS_FOR_A_TAIL = 20;

/** Fewer repos on a provider's runners than this, and their queue says too little to show. */
export const FEWEST_ON_PROVIDER = 10;

/**
 * The page each provider's list prices were read from, by the name a report's `prices.providers`
 * gives it: the scorer's `PRICES.sources`, from the catalogue in ci-doctor's
 * `scorer/src/providers.ts`, their one definition. A report holds no link of its own, so change
 * them together.
 */
export const pricePages: ReadonlyMap<string, string> = new Map([
  ['GitHub', 'https://docs.github.com/en/billing/reference/actions-runner-pricing'],
  ['Blacksmith', 'https://www.blacksmith.sh/pricing'],
  ['Checklane', 'https://checklane.sh/pricing'],
  ['Depot', 'https://depot.dev/docs/github-actions/runner-types'],
  ['Namespace', 'https://namespace.so/pricing'],
  ['WarpBuild', 'https://www.warpbuild.com/pricing'],
  ['Ubicloud', 'https://www.ubicloud.com/docs/about/pricing'],
  ['Avrea', 'https://avrea.com/pricing'],
  ['Luxor', 'https://luxor.ai/docs/pricing'],
  ['Groundbox', 'https://groundbox.dev/pricing'],
  ['Celesto', 'https://celesto.ai/docs/ci'],
  ['boat', 'https://docs.boat.dev/pricing'],
  ['Homemade', 'https://docs.homemade.dev/pricing'],
  ['Instabox', 'https://instabox.sh/docs/pricing'],
  ['Run Cloud', 'https://run.cloud/pricing'],
  ['Archil', 'https://docs.archil.com/compute/ci-runners'],
  ['StarSling', 'https://docs.starsling.dev/pricing'],
  ['Runloft', 'https://runloft.dev/pricing/'],
  ['Monk CI', 'https://monkci.com/docs/pricing'],
  ['FlameWill', 'https://flamewill.com/pricing/'],
  ['Jog', 'https://usejog.com/pricing.md'],
  ['FasterCI', 'https://fasterci.com/docs/ephemeral-runners/'],
]);

/** The provider whose standard runners a public repo pays nothing for, as the scorer names it. */
const STANDARD = 'GitHub-hosted';

/** A repo's cost per merged PR on one date, as D1's row holds it. */
export interface CostPoint {
  readonly date: string;
  readonly usd: number;
}

/** A scored repo's main provider and how long a job waited for one of its runners, as D1's row gives them. */
export interface QueueRow {
  readonly provider: string;
  readonly queueP90Sec: number;
}

/**
 * How long a job waits for a provider's runner across the scored repos that mostly run on it, by
 * each repo's queue p90: the middle repo's, and the one 9 in 10 are under.
 */
export interface ProviderQueue {
  readonly provider: string;
  readonly repos: number;
  readonly middleSec: number;
  readonly slowSec: number;
}

/**
 * What a report page's Cost card reads beside the report: the repo's cost on each date it has one,
 * oldest first; what a merged PR costs in each scored repo of its size; and each provider's queue
 * across every scored repo.
 */
export interface CostRead {
  readonly history: ReadonlyArray<CostPoint>;
  readonly peers: ReadonlyArray<number>;
  readonly providers: ReadonlyArray<ProviderQueue>;
}

/** A report's cost and its runners, as its Cost card reads them. */
export interface Cost {
  /** US dollars a merged PR, or null where no runner had a list price. */
  readonly usd: number | null;
  /** The share of job minutes on a runner with a list price. */
  readonly pricedShare: number | null;
  /** The day the list prices were read, or none where the report's isn't a date. */
  readonly pricesDate: string | undefined;
  /** The providers priced, each with its page where the site knows it. */
  readonly sources: ReadonlyArray<{ readonly name: string; readonly page: string | undefined }>;
  readonly runners: ReadonlyArray<RunnerUse>;
  /** The share of the cost on GitHub's standard runners, where the repo is public and pays nothing for them. */
  readonly freeShare: number;
  /** What the bill holds beside the work, a line each. */
  readonly beside: ReadonlyArray<string>;
  /** The sampled PR jobs' slowest steps, slowest first. */
  readonly steps: ReadonlyArray<SlowStep>;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A share under this is nothing to say. */
const SLIVER = 0.005;

/**
 * What the bill holds beside the work, a line each: jobs rounded up to a whole minute, runs that
 * were cancelled or failed, and an OS matrix's macOS and Windows legs. A share the report doesn't
 * hold, or one under half a percent, has no line.
 */
export const besideTheWork = (efficiency: StoredReport['efficiency']): ReadonlyArray<string> => {
  const line = (share: number | null | undefined, words: string) =>
    share === null || share === undefined || share < SLIVER
      ? []
      : [`${shareWords(share)} ${words}`];
  const legs = efficiency.osMatrix?.jobs?.[0];

  return [
    ...line(efficiency.roundingShare, 'of the cost is jobs rounded up to a whole minute'),
    ...line(efficiency.cancelledShare, 'of job minutes ran in runs that were cancelled'),
    ...line(efficiency.failedShare, 'of job minutes ran in runs that failed'),
    ...(legs === undefined
      ? []
      : line(
          efficiency.osMatrix?.minutesShare,
          `of job minutes ran on the macOS and Windows legs of ${legs}`,
        )),
  ];
};

/**
 * A report's cost and the runners it ran on, or undefined for a report from a scorer before it
 * wrote either.
 */
export const costOf = ({ efficiency }: StoredReport): Cost | undefined => {
  const runners = efficiency.runners ?? [];
  if (efficiency.usdPerMergedPr === undefined && runners.length === 0) return undefined;

  const date = efficiency.prices?.date;
  const standard = runners.find((runner) => runner.name === STANDARD)?.usdShare ?? 0;

  return {
    usd: efficiency.usdPerMergedPr ?? null,
    pricedShare: efficiency.pricedShare ?? null,
    pricesDate: date !== undefined && DATE.test(date) ? date : undefined,
    sources: (efficiency.prices?.providers ?? []).map((name) => ({
      name,
      page: pricePages.get(name),
    })),
    runners,
    freeShare: efficiency.standardRunnersFree === true ? Math.min(1, standard) : 0,
    beside: besideTheWork(efficiency),
    steps: efficiency.slowestSteps ?? [],
  };
};

const cents = new Intl.NumberFormat('en', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
});

const dollars = new Intl.NumberFormat('en', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

/** US dollars in words: "$1.88", and whole from a hundred, "$1,240". */
export const usdWords = (usd: number) => (usd < 100 ? cents.format(usd) : dollars.format(usd));

/** A dollar axis's tick, without the cents it doesn't need: "$2", "$1.50", "$0.05". */
export const usdTick = (usd: number) =>
  Number.isInteger(usd) ? dollars.format(usd) : cents.format(usd);

/** Seconds in words: "8 s", and in minutes from two of them, "2.1 min". */
export const secondsWords = (seconds: number) =>
  seconds < 120 ? `${Math.round(seconds)} s` : `${(seconds / 60).toFixed(1)} min`;

/** A share as a whole percentage, "under 1%" for the smallest that isn't none. */
export const shareWords = (share: number) =>
  share > 0 && share < 0.005 ? 'under 1%' : `${Math.round(share * 100)}%`;

/** Steps a dollar axis's ticks can take, the first that gives at most 4 ticks winning. */
const STEPS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

/** A dollar axis from 0 up to a round tick at or above the highest cost. */
export const usdScale = (costs: ReadonlyArray<number>): Scale => {
  const most = Math.max(0.01, ...costs);
  const step = STEPS.find((each) => most / each <= 4) ?? Math.ceil(most / 4);
  const count = Math.ceil(most / step - 1e-9);
  const cent = (value: number) => Math.round(value * 100) / 100;

  return {
    top: cent(count * step),
    ticks: Array.from({ length: count + 1 }, (_, i) => cent(i * step)),
  };
};

/** One point a date, a rescore over the measure it rescored, from rows in the store's order. */
export const costPoints = (rows: ReadonlyArray<CostPoint>): ReadonlyArray<CostPoint> => [
  ...new Map(rows.map((row) => [row.date, row])).values(),
];

/**
 * Where a repo's cost stands among the scored repos of its size with one: "cheaper than 61% of
 * the 40 large repos with a cost" once it costs less than half of them, "dearer than 39%"
 * otherwise, or nothing among too few to say.
 */
export const costStanding = (usd: number, peers: ReadonlyArray<number>, size: string) => {
  if (peers.length < FEWEST_COSTS) return undefined;

  const cheaper = peers.filter((other) => other > usd).length / peers.length;
  const among = `the ${peers.length} ${size} repos with a cost`;

  return cheaper >= 0.5
    ? `cheaper than ${Math.round(cheaper * 100)}% of ${among}`
    : `dearer than ${Math.round((1 - cheaper) * 100)}% of ${among}`;
};

/** The value `share` of the way up some numbers in order, between the two nearest. */
const percentile = (values: ReadonlyArray<number>, share: number) => {
  const sorted = values.toSorted((a, b) => a - b);
  const at = (sorted.length - 1) * share;
  const low = sorted[Math.floor(at)] ?? 0;
  const high = sorted[Math.ceil(at)] ?? low;

  return low + (high - low) * (at - Math.floor(at));
};

/**
 * Each provider's queue across the scored repos that mostly run on it, the most repos first: the
 * middle repo's queue p90 and the one 9 in 10 are under, since a few repos queue for minutes while
 * most start in seconds, and one figure would hide either. A provider with fewer than
 * `FEWEST_ON_PROVIDER` sits out, since a few repos' queues say little of a provider.
 */
export const providerQueues = (rows: ReadonlyArray<QueueRow>): ReadonlyArray<ProviderQueue> => {
  const queues = new Map<string, ReadonlyArray<number>>();

  for (const { provider, queueP90Sec } of rows)
    queues.set(provider, [...(queues.get(provider) ?? []), queueP90Sec]);

  return [...queues]
    .flatMap(([provider, seconds]) =>
      seconds.length < FEWEST_ON_PROVIDER
        ? []
        : [
            {
              provider,
              repos: seconds.length,
              middleSec: percentile(seconds, 0.5),
              slowSec: percentile(seconds, 0.9),
            },
          ],
    )
    .toSorted((a, b) => b.repos - a.repos || a.provider.localeCompare(b.provider));
};

/** A provider's spread in words: "half queue under 4 s, 1 in 10 over 13.2 min". */
export const spreadWords = ({ middleSec, slowSec }: ProviderQueue) =>
  `half queue under ${secondsWords(middleSec)}, 1 in 10 over ${secondsWords(slowSec)}`;

/** The queue 9 in 10 of a runner's jobs started within, or none where too few jobs ran to have one. */
export const queueTailSec = ({ jobs, queueP90Sec }: RunnerUse) =>
  (jobs ?? 0) < FEWEST_JOBS_FOR_A_TAIL ? null : queueP90Sec;

/** The similar repos with a cost, and this one, cheapest first: what the card's bars draw. */
export const costRows = (report: StoredReport, usd: number, similar: ReadonlyArray<Peer>) =>
  [
    ...similar.flatMap((peer) =>
      peer.usdPerMergedPr === null
        ? []
        : [{ repo: peer.repo, value: peer.usdPerMergedPr, own: false }],
    ),
    { repo: report.repo, value: usd, own: true },
  ].toSorted((a, b) => a.value - b.value || a.repo.localeCompare(b.repo));

/** The cost's lines for the report as Markdown: the cost, its prices' day, and the runners. */
export const costLines = (report: StoredReport): ReadonlyArray<string> => {
  const cost = costOf(report);
  if (cost === undefined) return [];

  const read = cost.pricesDate === undefined ? '' : `, read ${dateWords(cost.pricesDate)}`;
  const priced =
    cost.pricedShare === null || cost.pricedShare >= 0.995
      ? ''
      : ` ${shareWords(cost.pricedShare)} of job minutes ran on a runner with a list price.`;
  const free =
    cost.freeShare > 0
      ? ` A public repo pays nothing for GitHub's standard runners, ${shareWords(cost.freeShare)} of this.`
      : '';

  return [
    '## Cost',
    '',
    cost.usd === null
      ? 'No list price: its runners are self-hosted, or of no known size.'
      : `About ${usdWords(cost.usd)} a merged PR at list prices${read}: an estimate, and no part of the score.${priced}${free}`,
    ...(cost.runners.length === 0 ? [] : ['']),
    ...cost.runners.map((runner) =>
      [
        `- ${runner.name}${runner.label === null ? '' : ` (\`${runner.label}\`)`}`,
        runner.minutesShare === null
          ? undefined
          : `${shareWords(runner.minutesShare)} of job minutes`,
        runner.queueP90Sec === null ? undefined : `queue p90 ${secondsWords(runner.queueP90Sec)}`,
      ]
        .flatMap((part) => (part === undefined ? [] : [part]))
        .join(', '),
    ),
    ...(cost.beside.length === 0 ? [] : ['', `Beside the work: ${cost.beside.join('; ')}.`]),
    ...(cost.steps.length === 0 ? [] : ['', 'Slowest steps, by their median:', '']),
    ...cost.steps.map(
      (each) =>
        `- ${each.step}, in ${each.job}: ${secondsWords(each.p50Sec)}, p90 ${secondsWords(each.p90Sec)}`,
    ),
  ];
};
