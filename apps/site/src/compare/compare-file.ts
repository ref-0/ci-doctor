import { env } from 'cloudflare:workers';

import type { StoredReport } from '../reports/report';
import type { CompareEntry, CompareRead } from './compare';

interface LatestRow {
  repo: string;
  path: string;
  score: number | null;
  language: string | null;
}

/** `repo`'s newest stored report's row, named in any case: its own name, file, score and language. */
const latestRow = async (repo: string) =>
  await env.DB.prepare(
    `SELECT repos.repo, reports.path, reports.score, reports.language
     FROM repos JOIN reports ON reports.id = repos.latest_report
     WHERE repos.repo = ?1 COLLATE NOCASE`,
  )
    .bind(repo)
    .first<LatestRow>();

/** One repo of a comparison, by its newest stored report: scored, unscored, or none stored. */
const readEntry = async (repo: string): Promise<CompareEntry> => {
  const row = await latestRow(repo);
  const file = row === null ? null : await env.REPORTS.get(row.path);
  if (row === null || file === null) return { kind: 'missing', repo };

  const report: StoredReport = await file.json();

  return report.score === null
    ? { kind: 'unscored', repo: row.repo, language: row.language, report }
    : { kind: 'scored', repo: row.repo, language: row.language, report, score: report.score };
};

/** A comparison's repos, each by its newest stored report, in the order the path names them. */
export const readCompare = async (repos: ReadonlyArray<string>): Promise<CompareRead> => ({
  kind: 'compare',
  entries: await Promise.all(repos.map(readEntry)),
});
