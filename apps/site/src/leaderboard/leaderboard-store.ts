import { env } from 'cloudflare:workers';

import { boardRowsOf, type LeaderboardRead, type StoredBoardRow } from './leaderboard';

/**
 * Every measured repo by its newest report, scored or not, with its newest report on an earlier
 * date, where it has one: a rescore shares its report's date, so it's never the one before.
 */
const boardSql = `SELECT repos.repo, r.size, r.score, r.unscored, r.speed, r.reliability,
    r.efficiency, r.wait_p50 AS waitP50, r.lines, r.language, r.date,
    p.date AS beforeDate, p.wait_p50 AS beforeWait
  FROM repos JOIN reports r ON r.id = repos.latest_report
  LEFT JOIN reports p ON p.id = (
    SELECT e.id FROM reports e WHERE e.repo = repos.repo AND e.date < r.date
    ORDER BY e.date DESC, e.seq DESC LIMIT 1)`;

/** The leaderboard's data: every measured repo by its newest report, from D1. */
export const readLeaderboard = async (): Promise<LeaderboardRead> => {
  const { results } = await env.DB.prepare(boardSql).all<StoredBoardRow>();

  return { rows: boardRowsOf(results) };
};

/** `/leaderboard`, the leaderboard's one path, whatever its query. */
export const isLeaderboardPath = (pathname: string) => pathname === '/scores';
