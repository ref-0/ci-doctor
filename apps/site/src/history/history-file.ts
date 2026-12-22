import { env } from 'cloudflare:workers';

import type { Adoption, HistoryRead, HistoryReport } from './history';

interface RepoRow {
  repo: string;
  language: string | null;
}

/** `repo`'s own name and newest report's language, named in any case, or none stored. */
const repoRow = async (repo: string) =>
  await env.DB.prepare(
    `SELECT repos.repo, reports.language
     FROM repos LEFT JOIN reports ON reports.id = repos.latest_report
     WHERE repos.repo = ?1 COLLATE NOCASE`,
  )
    .bind(repo)
    .first<RepoRow>();

/** Every stored report of `repo`, by its own name, oldest first: what its history is drawn from. */
const reportRows = async (repo: string) =>
  (
    await env.DB.prepare(
      `SELECT id, date, seq, score, unscored, wait_p50 AS waitP50, wait_p90 AS waitP90,
         window_runs AS runs, rescored_from AS rescoredFrom, score_was AS scoreWas
       FROM reports WHERE repo = ?1 ORDER BY date, seq`,
    )
      .bind(repo)
      .all<HistoryReport>()
  ).results;

/** The public signs that `repo` adopted ci-doctor, the first seen first. */
const adoptionRows = async (repo: string) =>
  (
    await env.DB.prepare(
      `SELECT signal, first_seen AS firstSeen, evidence
       FROM adoption WHERE repo = ?1 ORDER BY first_seen`,
    )
      .bind(repo)
      .all<Adoption>()
  ).results;

/**
 * `repo`'s history page's data, named in any case: every stored report and its adoption, or none
 * for a repo with no report.
 */
export const readHistory = async (repo: string): Promise<HistoryRead> => {
  const row = await repoRow(repo);
  if (row === null) return { kind: 'missing', repo };

  const [reports, adoption] = await Promise.all([reportRows(row.repo), adoptionRows(row.repo)]);
  if (reports.length === 0) return { kind: 'missing', repo };

  return { kind: 'history', repo: row.repo, language: row.language, reports, adoption };
};
