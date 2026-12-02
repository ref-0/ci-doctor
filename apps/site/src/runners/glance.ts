import { measured } from './bench/bench';
import {
  type BenchRow,
  benchColumns,
  benchInOrder,
  benchRowsOf,
  valueIn,
} from './bench/bench-table';
import { runners } from './runners';

/** The Redis build's column, the one the glance ranks runners by. */
const build = benchColumns.find(({ key }) => key === 'redis');

/** One runner in the glance: its row, and its Redis build in seconds. */
export interface Fastest {
  readonly row: BenchRow;
  readonly seconds: number;
}

/** What the home page shows of the Runners pages, from the catalogue and runnersbench's copy. */
export interface Glance {
  /** How many providers the catalogue holds. */
  readonly providers: number;
  /** How many runners runnersbench measured, on every system. */
  readonly measured: number;
  /** The least and most 4 vCPUs of x64 Linux cost a minute, among providers that list a price for it. */
  readonly cheapest: number;
  readonly dearest: number;
  /** The x64 Linux runners with the fastest Redis builds, fastest first. */
  readonly fastest: ReadonlyArray<Fastest>;
  /** GitHub's own x64 Linux runner, the one the rest are set against. */
  readonly github: Fastest | undefined;
}

const timed = (row: BenchRow): ReadonlyArray<Fastest> => {
  const seconds = build === undefined ? null : valueIn(row, build);

  return seconds === null ? [] : [{ row, seconds }];
};

/** The glance: the catalogue's size and price range, and the `count` fastest x64 Linux builds. */
export const glanceOf = (count: number): Glance => {
  const prices = runners.flatMap(({ usdAt4, armOnly }) =>
    usdAt4 === null || armOnly ? [] : [usdAt4],
  );
  const ordered = benchInOrder(benchRowsOf('linux', runners).rows, 'redis').flatMap(timed);

  return {
    providers: runners.length,
    measured: measured.length,
    cheapest: Math.min(...prices),
    dearest: Math.max(...prices),
    fastest: ordered.slice(0, count),
    github: ordered.find(({ row }) => row.runner.id === 'github'),
  };
};
