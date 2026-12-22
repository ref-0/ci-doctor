import { priceOf, type System } from '../catalogue';
import { bestOf, type Runner, textIn } from '../runners';
import { benchSystems, type Measured, measured, medianOf, type MetricKey, metrics } from './bench';

/**
 * A column of the Benchmarks table: the measured runner's list price, then the medians that say
 * most about a build's wait and run. The disk's is 4K random writes: a build writes many small
 * files, it tracks the Redis and Docker builds and the cache save on x64 Linux nearly as closely
 * as fsync does, and unlike fsync it's measured on every system, macOS too.
 */
export interface BenchColumn {
  /** Its word in the query's `order`. */
  readonly key: BenchColumnKey;
  /** Its name on the head, short so the head keeps to one line. */
  readonly name: string;
  /** Its whole name, in its information popover. */
  readonly full: string;
  readonly unit: string;
  readonly better: 'lower' | 'higher';
  /** What it is, in a sentence, behind its head's information button. */
  readonly means: string;
  /** The median it shows, or none for the price. */
  readonly metric: MetricKey | undefined;
}

/** Each column's word in the query's `order`. */
export type BenchColumnKey =
  | 'price'
  | 'queue'
  | 'redis'
  | 'cpu1'
  | 'cpu'
  | 'disk'
  | 'download'
  | 'restore';

const metricColumn = (
  key: BenchColumnKey,
  metric: MetricKey,
  name: string,
  overrideMeans?: string,
): BenchColumn => {
  const {
    name: full,
    unit,
    better,
    means: metricMeans,
  } = metrics.find((each) => each.key === metric) ?? metrics[0];
  const base = (overrideMeans ?? metricMeans).replace(/\.$/, '');

  return { key, name, full, unit, better, means: `${base} (${better} is better).`, metric };
};

/** The Benchmarks table's number columns, in its order. */
export const benchColumns: ReadonlyArray<BenchColumn> = [
  {
    key: 'price',
    name: 'Price',
    full: 'Price',
    unit: '$/min',
    better: 'lower',
    means: 'List price per minute for the measured runner, in USD (lower is better).',
    metric: undefined,
  },
  metricColumn('queue', 'queueSec', 'Queue'),
  metricColumn('redis', 'redisBuildSec', 'Build'),
  metricColumn('cpu1', 'cpuSingle', 'CPU 1'),
  metricColumn('cpu', 'cpuMulti', 'CPU all'),
  metricColumn('disk', 'randWriteIops', 'Disk', 'Random 4K disk writes per second.'),
  metricColumn('download', 'downloadMbSec', 'Network', 'Network download speed in MB/s.'),
  metricColumn('restore', 'cacheRestoreSec', 'Cache'),
];

/** What the Benchmarks table can be put in order by: a column, best first, or the provider's name. */
const orderKeys: ReadonlyArray<string> = ['name', ...benchColumns.map(({ key }) => key)];

const columnOf = (by: string) => benchColumns.find(({ key }) => key === by);

/**
 * The Benchmarks table's order: a column's key, its best first, or the name's, by the alphabet;
 * with a hyphen before it, the reverse. The fastest Redis build first, unless the query says.
 */
export type BenchOrder = string;

const DEFAULT_ORDER: BenchOrder = 'redis';

/** The order a query's `order` names, or the fastest Redis build first. */
export const benchOrderOf = (order: string | undefined): BenchOrder => {
  const key = (order ?? '').replace(/^-/, '');

  return orderKeys.includes(key) ? (order ?? DEFAULT_ORDER) : DEFAULT_ORDER;
};

/** What an order is by, without its direction. */
export const orderBy = (order: BenchOrder) => order.replace(/^-/, '');

/** The order pressing a head asks for: its own, best first, or its reverse when it's already in it. */
export const orderAfter = (now: BenchOrder, by: string): BenchOrder =>
  benchOrderOf(now === by ? `-${by}` : by);

/** Whether an order runs from the smallest number, or the alphabet's start, down the table. */
export const ascending = (order: BenchOrder) => {
  const by = orderBy(order);
  const better = columnOf(by)?.better ?? 'lower';

  return (better === 'lower') === (order === by);
};

/** The systems the Benchmarks table switches between, by the query's word for each. */
const systemWords: ReadonlyArray<readonly [string | undefined, System]> = [
  [undefined, 'linux'],
  ['arm64', 'linuxArm'],
  ['macos', 'macos'],
];

/** The system a query's `system` names, or x64 Linux. */
export const benchSystemOf = (system: string | undefined): System =>
  systemWords.find(([word]) => word !== undefined && word === system)?.[1] ?? 'linux';

/** A system's word in the query, or none for x64 Linux, the usual one. */
export const systemQuery = (system: System) => systemWords.find(([, each]) => each === system)?.[0];

/** The Runners page's tabs, by the query's word for each, the price table being the usual one. */
export type Tab = 'prices' | 'bench';

/** The tab a query's `tab` names, or the price table. */
export const tabOf = (tab: string | undefined): Tab => (tab === 'bench' ? 'bench' : 'prices');

interface RawBenchSearch {
  readonly tab?: unknown;
  readonly system?: unknown;
  readonly order?: unknown;
}

/**
 * The Benchmarks tab's part of the page's query: the tab, the system and the order, each left out
 * when it's the usual one, so the price table's addresses don't change.
 */
export const benchViewOf = (search: RawBenchSearch) => {
  const tab = tabOf(textIn(JSON.stringify(search.tab ?? '')));
  const system = systemQuery(benchSystemOf(textIn(JSON.stringify(search.system ?? ''))));
  const order = benchOrderOf(textIn(JSON.stringify(search.order ?? '')));

  return {
    tab: tab === 'prices' ? undefined : tab,
    system,
    order: order === DEFAULT_ORDER ? undefined : order,
  };
};

/** One measured runner's row: its provider, the runner, and its list price, or null where it has none. */
export interface BenchRow {
  readonly runner: Runner;
  readonly measured: Measured;
  readonly price: number | null;
}

/** A row's number in a column, or null where it has none. */
export const valueIn = (row: BenchRow, column: BenchColumn) =>
  column.metric === undefined ? row.price : medianOf(row.measured, column.metric);

/** A provider the table lists after the measured, and the systems it was measured on instead. */
export interface Unmeasured {
  readonly runner: Runner;
  readonly elsewhere: ReadonlyArray<System>;
}

/** The table's rows: the measured, then the providers listed after them. */
export interface BenchRows {
  readonly rows: ReadonlyArray<BenchRow>;
  readonly unmeasured: ReadonlyArray<Unmeasured>;
}

/**
 * The table's rows on one system, of the providers shown: a row each runner runnersbench measured
 * on it, then the providers it hasn't, by name, each with where it was measured instead.
 */
export const benchRowsOf = (system: System, shown: ReadonlyArray<Runner>): BenchRows => {
  const rows = shown.flatMap((runner) =>
    measured
      .filter((each) => each.provider === runner.id && each.system === system)
      .map((each) => ({
        runner,
        measured: each,
        price: priceOf([each.label])?.usdPerMinute ?? null,
      })),
  );
  const unmeasured = shown
    .filter((runner) => !rows.some((row) => row.runner === runner))
    .toSorted((a, b) => a.name.localeCompare(b.name))
    .map((runner) => ({
      runner,
      elsewhere: benchSystems.filter((each) =>
        measured.some((one) => one.provider === runner.id && one.system === each),
      ),
    }));

  return { rows, unmeasured };
};

/**
 * Rows in the order `order` names: by a column, its best first, or its reverse; a row with no
 * number in it last either way; a tie by name.
 */
export const benchInOrder = (
  rows: ReadonlyArray<BenchRow>,
  order: BenchOrder,
): ReadonlyArray<BenchRow> => {
  const by = orderBy(order);
  const reversed = order !== by;
  const byName = (a: BenchRow, b: BenchRow) =>
    a.runner.name.localeCompare(b.runner.name) || a.measured.label.localeCompare(b.measured.label);
  if (by === 'name') return rows.toSorted((a, b) => (reversed ? -1 : 1) * byName(a, b));

  const column = columnOf(by);
  if (column === undefined) return rows;

  const sign = (column.better === 'higher' ? -1 : 1) * (reversed ? -1 : 1);
  const value = (row: BenchRow) => valueIn(row, column);
  const had = rows.filter((row) => value(row) !== null);
  const none = rows.filter((row) => value(row) === null);

  return [
    ...had.toSorted((a, b) => sign * ((value(a) ?? 0) - (value(b) ?? 0)) || byName(a, b)),
    ...none.toSorted(byName),
  ];
};

/** The place of each column's best number among the rows, by the column, where it has one best. */
export const bestByColumn = (rows: ReadonlyArray<BenchRow>): ReadonlyMap<BenchColumnKey, number> =>
  new Map(
    benchColumns.flatMap((column) => {
      const best = bestOf(
        rows.map((row) => valueIn(row, column)),
        column.better,
      );

      return best === undefined ? [] : [[column.key, best] as const];
    }),
  );
