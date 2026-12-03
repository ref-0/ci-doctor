import { costOf, priceOf, type System } from '../catalogue';
import { snapshot } from './runnersbench';

/**
 * What runnersbench measured: the same jobs run on each provider's runner, three times, and the
 * median of each. The numbers are runnersbench's, used with credit; the site copies them with
 * `refresh.ts` and measures none of them itself.
 */
export const BENCH = {
  name: 'runnersbench',
  site: 'https://runnersbench.com',
  repo: 'https://github.com/lockyer-labs/runnersbench',
  generatedOn: snapshot.generatedOn,
  version: snapshot.version,
} as const;

/** Each median runnersbench reports, by the name the site gives it. */
export const metrics = [
  {
    key: 'queueSec',
    name: 'Queue',
    unit: 's',
    better: 'lower',
    means: 'Seconds from job queued to first step starting.',
  },
  {
    key: 'cpuSingle',
    name: 'CPU (1 thread)',
    unit: 'events/s',
    better: 'higher',
    means: 'sysbench prime test on one thread, in events per second.',
  },
  {
    key: 'cpuMulti',
    name: 'CPU (all threads)',
    unit: 'events/s',
    better: 'higher',
    means: 'sysbench prime test across all threads, in events per second.',
  },
  {
    key: 'memoryMibSec',
    name: 'Memory',
    unit: 'MiB/s',
    better: 'higher',
    means: 'Memory bandwidth.',
  },
  {
    key: 'seqReadMbSec',
    name: 'Disk read',
    unit: 'MB/s',
    better: 'higher',
    means: 'Sequential disk read speed.',
  },
  {
    key: 'seqWriteMbSec',
    name: 'Disk write',
    unit: 'MB/s',
    better: 'higher',
    means: 'Sequential disk write speed.',
  },
  {
    key: 'randReadIops',
    name: '4K random read',
    unit: 'IOPS',
    better: 'higher',
    means: 'Random 4K reads per second.',
  },
  {
    key: 'randWriteIops',
    name: '4K random write',
    unit: 'IOPS',
    better: 'higher',
    means: 'Random 4K writes per second.',
  },
  {
    key: 'fsyncSec',
    name: 'fsync',
    unit: 'writes/s',
    better: 'higher',
    means: 'Disk-flushed writes per second.',
  },
  {
    key: 'downloadMbSec',
    name: 'Download',
    unit: 'MB/s',
    better: 'higher',
    means: 'Network download speed.',
  },
  {
    key: 'aptInstallSec',
    name: 'Package install',
    unit: 's',
    better: 'lower',
    means: 'Seconds to install a set of apt packages.',
  },
  {
    key: 'cacheSaveSec',
    name: 'Cache save',
    unit: 's',
    better: 'lower',
    means: 'Seconds to save 1 GB with actions/cache.',
  },
  {
    key: 'cacheRestoreSec',
    name: 'Cache restore',
    unit: 's',
    better: 'lower',
    means: 'Seconds to restore 1 GB with actions/cache.',
  },
  {
    key: 'dockerColdSec',
    name: 'Docker build',
    unit: 's',
    better: 'lower',
    means: 'Seconds to build an uncached Docker image.',
  },
  {
    key: 'dockerCachedSec',
    name: 'Docker build (cached)',
    unit: 's',
    better: 'lower',
    means: 'Seconds to rebuild the Docker image with cached layers.',
  },
  {
    key: 'redisBuildSec',
    name: 'Build',
    unit: 's',
    better: 'lower',
    means: 'Seconds to compile Redis from source across all cores.',
  },
] as const;

export type MetricKey = (typeof metrics)[number]['key'];

export type Metric = (typeof metrics)[number];

/** One runner's medians, as `refresh.ts` copied them. A median runnersbench doesn't have is null. */
export interface Measured {
  /** The provider's id, as its page's path has it. */
  readonly provider: string;
  readonly label: string;
  readonly system: string;
  readonly vcpus: number;
  readonly memoryGib: number | null;
  readonly diskGb: number | null;
  /** The CPU the runs landed on, or two where they landed on different ones. */
  readonly cpu: string | null;
  readonly location: string | null;
  /** How many runs each median is of. */
  readonly samples: number;
  readonly measuredOn: string;
  readonly run: string;
  readonly medians: Readonly<Record<string, number | null>>;
}

/** The copy of runnersbench's file. */
export interface Snapshot {
  readonly generatedOn: string;
  readonly version: number;
  readonly runners: ReadonlyArray<Measured>;
}

/** The systems runnersbench measures, in the order the site lists them. */
export const benchSystems: ReadonlyArray<System> = ['linux', 'linuxArm', 'macos'];

/** Every measured runner. */
export const measured: ReadonlyArray<Measured> = snapshot.runners;

/** The runners measured of the provider with this id, x64 Linux first. */
export const measuredOf = (id: string): ReadonlyArray<Measured> =>
  benchSystems.flatMap((system) =>
    measured.filter((each) => each.provider === id && each.system === system),
  );

/** One median, or null where runnersbench has none. */
export const medianOf = (runner: Measured, key: MetricKey) => runner.medians[key] ?? null;

/**
 * A provider's measured runner to set another against: its runner of the same system with as many
 * vCPUs, else the nearest, the larger on a tie. Undefined where it measured none of the system,
 * and for the provider's own.
 */
export const measuredBeside = (id: string, runner: Measured): Measured | undefined => {
  if (runner.provider === id) return undefined;

  return measured
    .filter((each) => each.provider === id && each.system === runner.system)
    .toSorted(
      (a, b) =>
        Math.abs(a.vcpus - runner.vcpus) - Math.abs(b.vcpus - runner.vcpus) || b.vcpus - a.vcpus,
    )[0];
};

/**
 * How many times better than another runner a median is: 2 is twice as fast, 0.5 half. Null
 * where there's no other or either has no median.
 */
export const against = (
  runner: Measured,
  other: Measured | undefined,
  { key, better }: Metric,
): number | null => {
  if (other === undefined) return null;

  const [ours, theirs] = [medianOf(runner, key), medianOf(other, key)];
  if (ours === null || theirs === null || ours === 0 || theirs === 0) return null;

  return better === 'higher' ? ours / theirs : theirs / ours;
};

/** The same against GitHub's runner of the system, which every other is set against: null for GitHub's own. */
export const againstGithub = (runner: Measured, metric: Metric): number | null =>
  against(runner, measuredBeside('github', runner), metric);

/**
 * What the Redis build costs on a runner at its list price, as its provider bills it, a whole
 * minute where it bills by the minute. Null where the catalogue has no price for the label.
 */
export const buildUsd = (runner: Measured): number | null => {
  const seconds = medianOf(runner, 'redisBuildSec');
  const price = priceOf([runner.label]);
  if (seconds === null || price === null) return null;

  return Number(costOf(seconds / 60, price).toPrecision(4));
};

/** The medians a page shows, the rest being in `/runners.json`: what a job waits for, then what it runs on. */
export const shown: ReadonlyArray<MetricKey> = [
  'queueSec',
  'cpuSingle',
  'cpuMulti',
  'seqWriteMbSec',
  'cacheRestoreSec',
  'dockerColdSec',
  'redisBuildSec',
];

const byKey: ReadonlyMap<string, Metric> = new Map(metrics.map((metric) => [metric.key, metric]));

/** The metrics a page shows, in its order. */
export const shownMetrics: ReadonlyArray<Metric> = shown.flatMap((key) => {
  const metric = byKey.get(key);

  return metric === undefined ? [] : [metric];
});

/** A median in words: "2.4", "19.3", "13,672". */
export const medianWords = (value: number) => {
  if (value >= 1000) return Math.round(value).toLocaleString('en-US');

  return value >= 100 ? String(Math.round(value)) : String(Number(value.toPrecision(3)));
};

/** A ratio in words: "1.6×", "0.8×". */
export const timesWords = (times: number) => `${times.toFixed(times >= 10 ? 0 : 1)}×`;
