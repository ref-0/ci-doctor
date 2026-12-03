import { type Measured, measured, medianOf } from '../runners/bench/bench';
import { MOST_COMPARED } from '../runners/price-view';
import { answerTo, GITHUB, type Need, needs, type Runner, runners } from '../runners/runners';
import type { StoredReport } from './report';

/** How many other providers the Cost card lists beside the one a repo runs on now. */
export const OTHERS_SHOWN = 5;

/** The scorer's names for GitHub's own runners, standard and larger, which the catalogue calls GitHub. */
const GITHUBS = new Set(['GitHub-hosted', 'GitHub larger']);

/** A runner whose jobs waited longer than this to start in runnersbench isn't listed. */
const SLOW_START_SEC = 60;

/** A share of GitHub's free standard runners at or over this makes a repo's CI free, near enough. */
const MOSTLY = 0.5;

/** One provider's row: what a merged PR would cost on it, and how its benchmark runner did. */
export interface OtherRunner {
  readonly runner: Runner;
  /** US dollars a merged PR, estimated. */
  readonly usd: number;
  /** How many times the cost now this is: 0.5 is half. */
  readonly times: number;
  /** The x64 Linux runner of 4 vCPUs runnersbench measured, or the nearest size, or none. */
  readonly bench: Measured | undefined;
  /** The needs the provider's pages don't say it meets. */
  readonly unknown: ReadonlyArray<Need>;
}

/** The repo's provider now and the others, in the order they're listed, with what they're listed by. */
export interface OtherRunners {
  readonly now: OtherRunner;
  readonly others: ReadonlyArray<OtherRunner>;
  /** True where the repo is public and mostly on GitHub's standard runners, so it pays nothing now. */
  readonly free: boolean;
  /** What the repo's jobs need of a runner, read from its labels and workflows. */
  readonly needs: ReadonlyArray<Need>;
  /** Cheapest first, or fastest Redis build first for a repo that pays nothing now. */
  readonly by: 'cost' | 'speed';
}

/** The catalogue's provider a report's runner name is, or undefined for one it doesn't price. */
const catalogued = (name: string) =>
  runners.find((runner) => runner.name === (GITHUBS.has(name) ? GITHUB : name));

/** What 4 vCPUs of Linux cost a minute on a provider: its x64's, or its arm64's where that's all it runs. */
const rateOf = (runner: Runner) => (runner.armOnly ? runner.at4.linuxArm : runner.at4.linux);

/** The provider's x64 Linux runner runnersbench measured, 4 vCPUs or the size nearest. */
export const benchOf = (runner: Runner): Measured | undefined =>
  measured
    .filter((each) => each.provider === runner.id && each.system === 'linux')
    .toSorted((a, b) => Math.abs(a.vcpus - 4) - Math.abs(b.vcpus - 4))[0];

/**
 * What a repo's jobs need of a runner, from what the report holds: macOS, Windows and arm64 from
 * each provider's most-used label. A Docker layer cache isn't one: the Actions cache keeps layers
 * on any runner.
 */
export const needsOf = (report: StoredReport): ReadonlyArray<Need> => {
  const labels = (report.efficiency.runners ?? []).map(({ label }) => label ?? '').join(' ');
  const has: ReadonlyMap<string, boolean> = new Map([
    ['macos', /mac|xcode/i.test(labels)],
    ['windows', /windows/i.test(labels)],
    ['arm64', /arm/i.test(labels)],
  ]);

  return needs.flatMap(({ key }) => (has.get(key) === true ? [key] : []));
};

/**
 * The repo's CI priced on other providers, from its cost now: each one's 4-vCPU Linux rate against
 * the rate of the provider most of its job minutes are on, less the whole-minute rounding it pays
 * now where the other bills by the second. A provider whose pages say it lacks something the repo
 * needs isn't listed, nor one whose jobs waited over a minute to start in runnersbench; one whose pages don't say is, with that noted. Undefined where the report
 * has no cost or its main provider has no list price.
 */
export const otherRunnersOf = (report: StoredReport): OtherRunners | undefined => {
  const { efficiency } = report;
  const usd = efficiency.usdPerMergedPr ?? null;
  const main = efficiency.runners?.[0];
  const current = main === undefined ? undefined : catalogued(main.name);
  const currentRate = current === undefined ? null : rateOf(current);
  if (usd === null || usd <= 0 || current === undefined || currentRate === null) return undefined;

  const asked = needsOf(report);
  const rounding = current.billedBy === 'minute' ? (efficiency.roundingShare ?? 0) : 0;
  const rowOf = (runner: Runner, rate: number): OtherRunner => {
    const rounded = runner.billedBy === 'second' ? 1 - rounding : 1;
    const times = (rate / currentRate) * rounded;

    return {
      runner,
      usd: usd * times,
      times,
      bench: benchOf(runner),
      unknown: asked.filter((need) => answerTo(runner, need) === 'unknown'),
    };
  };

  const free = efficiency.standardRunnersFree === true && GITHUBS.has(main?.name ?? '');
  const mostlyFree =
    free &&
    (efficiency.runners ?? [])
      .filter(({ name }) => name === 'GitHub-hosted')
      .reduce((sum, { minutesShare }) => sum + (minutesShare ?? 0), 0) >= MOSTLY;

  const fits = runners.flatMap((runner) => {
    const rate = rateOf(runner);
    const lacks = asked.some((need) => answerTo(runner, need) === 'no');
    const wrongLinux = runner.armOnly && !asked.includes('arm64');
    const bench = benchOf(runner);
    const slow = bench !== undefined && (medianOf(bench, 'queueSec') ?? 0) > SLOW_START_SEC;

    return runner === current || rate === null || lacks || wrongLinux || slow
      ? []
      : [rowOf(runner, rate)];
  });
  const build = (row: OtherRunner) =>
    row.bench === undefined ? Infinity : (medianOf(row.bench, 'redisBuildSec') ?? Infinity);
  const ordered = mostlyFree
    ? fits.filter((row) => build(row) !== Infinity).toSorted((a, b) => build(a) - build(b))
    : fits.toSorted((a, b) => a.usd - b.usd || a.runner.name.localeCompare(b.runner.name));

  return {
    now: rowOf(current, currentRate),
    others: ordered.slice(0, OTHERS_SHOWN),
    free: mostlyFree,
    needs: asked,
    by: mostlyFree ? 'speed' : 'cost',
  };
};

/** The page of the repo's provider now, compared with the first few listed beside it. */
export const compareHref = ({ now, others }: OtherRunners) => {
  const ids = others.slice(0, MOST_COMPARED).map(({ runner }) => runner.id);

  return ids.length === 0
    ? `/runners/${now.runner.id}`
    : `/runners/${now.runner.id}?vs=${ids.join(',')}`;
};
