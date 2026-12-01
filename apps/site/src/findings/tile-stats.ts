import { nearestRank } from '@ref0/ui/lib';

import type { Query } from './findings';

/** The measures the findings page's tiles lead with, each a column of a scored repo's newest report. */
export const statColumns = {
  wait: 'wait_p50',
  minutes: 'job_minutes_per_merged_pr',
  setup: 'setup_share',
  runs: 'runs_per_merged_pr',
  queue: 'queue_p90_sec',
  flakes: 'passed_on_rerun_rate',
} as const;

export type StatKey = keyof typeof statColumns;

const statKeys: ReadonlyArray<StatKey> = ['wait', 'minutes', 'setup', 'runs', 'queue', 'flakes'];

/** Fewer repos with a measure than this, and its tile says too little to show. */
const FEWEST = 20;

/** One measure across the scored repos: how many had it, the typical repo's, and the worst tenth's edge. */
export interface Spread {
  readonly n: number;
  /** The median. */
  readonly typical: number;
  /** The 90th percentile: every measure here is worse the higher it is. */
  readonly tenth: number;
}

/** What the findings page's tiles show: the scored repos, the dates their newest reports span, and each measure's spread. */
export interface TileStats {
  readonly scored: number;
  readonly from: string | null;
  readonly to: string | null;
  readonly spreads: Readonly<Partial<Record<StatKey, Spread>>>;
}

type Row = Readonly<Record<StatKey, number | null>> & { readonly date: string };

/** Every scored repo's newest report, with the date and each tile's measure. */
export const tileStatsSql = `SELECT reports.date AS date, ${Object.entries(statColumns)
  .map(([key, column]) => `reports.${column} AS ${key}`)
  .join(', ')}
FROM repos JOIN reports ON reports.id = repos.latest_report
WHERE reports.score IS NOT NULL`;

/** The spread of one measure over `rows`, or none where fewer than `FEWEST` repos had it. */
const spreadOf = (rows: ReadonlyArray<Row>, key: StatKey): Spread | undefined => {
  const sorted = rows
    .flatMap((row) => {
      const value = row[key];

      return value === null ? [] : [value];
    })
    .toSorted((a, b) => a - b);
  if (sorted.length < FEWEST) return undefined;

  return {
    n: sorted.length,
    typical: nearestRank(sorted, 0.5) ?? 0,
    tenth: nearestRank(sorted, 0.9) ?? 0,
  };
};

/** The findings page's tiles from the scored repos' rows. */
export const tileStatsOf = (rows: ReadonlyArray<Row>): TileStats => {
  const dates = rows.map((row) => row.date).toSorted();

  return {
    scored: rows.length,
    from: dates[0] ?? null,
    to: dates.at(-1) ?? null,
    spreads: Object.fromEntries(
      statKeys.flatMap((key) => {
        const spread = spreadOf(rows, key);

        return spread === undefined ? [] : [[key, spread]];
      }),
    ),
  };
};

/** The findings page's tiles, read through `query` now. */
export const readTileStatsWith = async (query: Query) =>
  tileStatsOf(await query<Row>(tileStatsSql));
