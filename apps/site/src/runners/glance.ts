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

/** The fastest builds the home page shows, from runnersbench's copy. */
export interface Glance {
  /** The x64 Linux runners with the fastest Redis builds, fastest first. */
  readonly fastest: ReadonlyArray<Fastest>;
  /** GitHub's own x64 Linux runner, the one the rest are set against. */
  readonly github: Fastest | undefined;
}

const timed = (row: BenchRow): ReadonlyArray<Fastest> => {
  const seconds = build === undefined ? null : valueIn(row, build);

  return seconds === null ? [] : [{ row, seconds }];
};

/** The glance: the `count` fastest x64 Linux builds, and GitHub's own. */
export const glanceOf = (count: number): Glance => {
  const ordered = benchInOrder(benchRowsOf('linux', runners).rows, 'redis').flatMap(timed);

  return {
    fastest: ordered.slice(0, count),
    github: ordered.find(({ row }) => row.runner.id === 'github'),
  };
};
