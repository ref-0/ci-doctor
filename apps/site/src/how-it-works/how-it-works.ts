import type { Query } from '../findings/findings';
import type { StoredReport } from '../reports/report';

/** What the stored reports say of how they were measured, counted over every repo's newest. */
export interface Measured {
  /** Repos measured, and how many of them scored. */
  readonly repos: number;
  readonly scored: number;
  /** The newest report's date, YYYY-MM-DD, or none before the first. */
  readonly latest: string | null;
  /** Scored repos whose window stopped at GitHub's 1,000 runs, and those it left under a day. */
  readonly capped: number;
  readonly underADay: number;
  /** Scored repos with a job log read, and those whose logs gave test-file timings. */
  readonly logsRead: number;
  readonly timed: number;
  /** The median GitHub API calls a check took, where the import kept the count. */
  readonly callsP50: number | null;
  /** Scored repos by size class. */
  readonly sizes: ReadonlyArray<{ readonly size: StoredReport['size']; readonly repos: number }>;
}

/** How the score is measured, with the stored reports' counts, or none where D1 had nothing. */
export interface HowItWorksRead {
  readonly measured: Measured | undefined;
}

/** What every repo's newest report says of how it was measured. */
export const measuredSql = `WITH newest AS (
  SELECT reports.*
  FROM repos JOIN reports ON reports.id = repos.latest_report
),
calls AS (
  SELECT api_calls,
    ROW_NUMBER() OVER (ORDER BY api_calls) AS k,
    COUNT(*) OVER () AS n
  FROM newest
  WHERE api_calls IS NOT NULL
)
SELECT COUNT(*) AS repos,
  COUNT(score) AS scored,
  MAX(date) AS latest,
  SUM(score IS NOT NULL AND window_truncated = 1) AS capped,
  SUM(score IS NOT NULL AND window_days < 1) AS under_a_day,
  SUM(score IS NOT NULL AND logs_read > 0) AS logs_read,
  SUM(score IS NOT NULL AND files_timed > 0) AS timed,
  (SELECT AVG(api_calls) FROM calls WHERE k IN ((n + 1) / 2, (n + 2) / 2)) AS calls_p50,
  SUM(score IS NOT NULL AND size = 'tiny') AS tiny,
  SUM(score IS NOT NULL AND size = 'small') AS small,
  SUM(score IS NOT NULL AND size = 'medium') AS medium,
  SUM(score IS NOT NULL AND size = 'large') AS large
FROM newest`;

/** The row `measuredSql` reads; a sum over no rows is null. */
interface MeasuredRow {
  readonly repos: number;
  readonly scored: number;
  readonly latest: string | null;
  readonly capped: number | null;
  readonly under_a_day: number | null;
  readonly logs_read: number | null;
  readonly timed: number | null;
  readonly calls_p50: number | null;
  readonly tiny: number | null;
  readonly small: number | null;
  readonly medium: number | null;
  readonly large: number | null;
}

/** The size classes, smallest first. */
const sizes: ReadonlyArray<StoredReport['size']> = ['tiny', 'small', 'medium', 'large'];

/** How the stored reports were measured, read through `query`; none before any repo is. */
export const measuredOf = async (query: Query): Promise<Measured | undefined> => {
  const [row] = await query<MeasuredRow>(measuredSql);
  if (row === undefined || row.repos === 0) return undefined;

  return {
    repos: row.repos,
    scored: row.scored,
    latest: row.latest,
    capped: row.capped ?? 0,
    underADay: row.under_a_day ?? 0,
    logsRead: row.logs_read ?? 0,
    timed: row.timed ?? 0,
    callsP50: row.calls_p50,
    sizes: sizes.map((size) => ({ size, repos: row[size] ?? 0 })),
  };
};
