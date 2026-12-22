import { env } from 'cloudflare:workers';

import {
  type CostPoint,
  costOf,
  costPoints,
  type CostRead,
  providerQueues,
  type QueueRow,
} from './cost';
import type { PeerRow, ReportRead, Stack, Standing, StoredReport } from './report';
import { badgeSvg } from './badge';
import { reportMarkdown } from './report-markdown';
import { similarOf } from './similar';

/** `/<owner>/<name>.json`'s repo, as GitHub's names allow, or undefined for any other path. */
export const reportJsonRepo = (pathname: string) => {
  const match = /^\/([\w.-]+)\/([\w.-]+)\.json$/.exec(pathname);

  return match === null ? undefined : `${match[1]}/${match[2]}`;
};

/** `/<owner>/<name>.md`'s repo, or undefined for any other path. */
export const reportMarkdownRepo = (pathname: string) => {
  const match = /^\/([\w.-]+)\/([\w.-]+)\.md$/.exec(pathname);

  return match === null ? undefined : `${match[1]}/${match[2]}`;
};

/** `/badge/<owner>/<name>.svg`'s repo, or undefined for any other path. */
export const badgeRepo = (pathname: string) => {
  const match = /^\/badge\/([\w.-]+)\/([\w.-]+)\.svg$/.exec(pathname);

  return match === null ? undefined : `${match[1]}/${match[2]}`;
};

/** `/<owner>/<name>`'s repo, its report page's, or undefined for any other path. */
export const reportPageRepo = (pathname: string) => {
  const match = /^\/([\w.-]+)\/([\w.-]+)$/.exec(pathname);

  return match === null || /\.(json|md)$/.test(match[2] ?? '')
    ? undefined
    : `${match[1]}/${match[2]}`;
};

interface LatestRow {
  repo: string;
  path: string;
  size: string | null;
  wait_p50: number | null;
  score: number | null;
}

/** The newest stored report of `repo`, named in any case: its row's file, size and PR wait. */
const latestRow = async (repo: string) =>
  await env.DB.prepare(
    `SELECT repos.repo, reports.path, reports.size, reports.wait_p50, reports.score
     FROM repos JOIN reports ON reports.id = repos.latest_report
     WHERE repos.repo = ?1 COLLATE NOCASE`,
  )
    .bind(repo)
    .first<LatestRow>();

/** The newest stored report of `repo`, named in any case, as R2 holds it, or undefined if none. */
const readLatest = async (repo: string) => {
  const row = await latestRow(repo);

  return row === null ? undefined : ((await env.REPORTS.get(row.path)) ?? undefined);
};

interface StoredPeerRow extends Omit<PeerRow, 'stack'> {
  readonly stack: string;
}

/**
 * The scored repos of `size`, `repo` aside, each by its newest report: what a report page sets
 * this one among. Each row's stack is JSON text in D1, read here as the report's own JSON is.
 */
const peerRows = async (repo: string, size: string): Promise<ReadonlyArray<PeerRow>> => {
  const { results } = await env.DB.prepare(
    `SELECT repos.repo, reports.lines, reports.language, reports.heads_per_week AS headsPerWeek,
       reports.wait_p50 AS waitP50, reports.job_minutes_per_merged_pr AS minutesPerMergedPr,
       reports.usd_per_merged_pr AS usdPerMergedPr, reports.score, reports.stack
     FROM repos JOIN reports ON reports.id = repos.latest_report
     WHERE reports.score IS NOT NULL AND reports.size = ?2 AND repos.repo <> ?1`,
  )
    .bind(repo, size)
    .all<StoredPeerRow>();

  return await Promise.all(
    results.map(async (row) => ({ ...row, stack: await new Response(row.stack).json<Stack>() })),
  );
};

/** `repo`'s cost per merged PR in each stored report with one, oldest first, a rescore after its measure. */
const costRows = async (repo: string) =>
  (
    await env.DB.prepare(
      `SELECT date, usd_per_merged_pr AS usd FROM reports
       WHERE repo = ?1 AND usd_per_merged_pr IS NOT NULL ORDER BY date, seq`,
    )
      .bind(repo)
      .all<CostPoint>()
  ).results;

/**
 * Every scored repo's main provider and how long a job waited for it, by its newest report: the
 * provider with the most job minutes and its own queue p90, where the report has its runners; else
 * the first provider in its stack, the one with the most jobs, and the repo's queue p90.
 */
const queueRows = async () =>
  (
    await env.DB.prepare(
      `SELECT provider, queueP90Sec FROM (
         SELECT
           COALESCE(json_extract(reports.runners, '$[0].name'),
             json_extract(reports.stack, '$.runners[0][0]')) AS provider,
           COALESCE(json_extract(reports.runners, '$[0].queueP90Sec'),
             reports.queue_p90_sec) AS queueP90Sec
         FROM repos JOIN reports ON reports.id = repos.latest_report
         WHERE reports.score IS NOT NULL
       ) WHERE provider IS NOT NULL AND queueP90Sec IS NOT NULL`,
    )
      .bind()
      .all<QueueRow>()
  ).results;

/**
 * What a report's Cost card reads beside it: nothing for a report without a cost or its runners,
 * so an older report's page asks D1 no more than it did.
 */
const readCost = async (
  report: StoredReport,
  repo: string,
  rows: ReadonlyArray<PeerRow>,
): Promise<CostRead> => {
  if (costOf(report) === undefined) return { history: [], peers: [], providers: [] };

  const [history, queues] = await Promise.all([costRows(repo), queueRows()]);

  return {
    history: costPoints(history),
    peers: rows.flatMap((peer) => (peer.usdPerMergedPr === null ? [] : [peer.usdPerMergedPr])),
    providers: providerQueues(queues),
  };
};

/** How many of `waits` are longer than `wait`, and of how many. */
const standingAmong = (waits: ReadonlyArray<number>, wait: number | null): Standing => ({
  slower: wait === null ? 0 : waits.filter((other) => other > wait).length,
  of: wait === null ? 0 : waits.length,
});

/**
 * `repo`'s report page's data: its newest stored report, named in any case, the scored repos of
 * its size it's set among, and where it stands on its PR wait among them, none for an unscored
 * report; and what its Cost card reads.
 */
export const readReport = async (repo: string): Promise<ReportRead> => {
  const row = await latestRow(repo);
  const file = row === null ? null : await env.REPORTS.get(row.path);
  if (row === null || file === null) return { kind: 'missing', repo };

  const report: StoredReport = await file.json();
  const rows = row.score === null || row.size === null ? [] : await peerRows(row.repo, row.size);
  const waits = rows.flatMap((peer) => (peer.waitP50 === null ? [] : [peer.waitP50]));

  return {
    kind: 'report',
    report,
    standing: standingAmong(waits, row.wait_p50),
    peers: { waits, similar: similarOf(report, rows) },
    cost: await readCost(report, row.repo, rows),
  };
};

/**
 * `repo`'s newest stored report, the JSON `ci-doctor --json` printed, for agents and tools: 404
 * when there's none, and 304 when the caller's copy is current. Browsers and the edge keep it an
 * hour, since a report changes at most nightly.
 */
export const reportJson = async (request: Request, repo: string) => {
  const report = await readLatest(repo);
  if (report === undefined)
    return new Response(`No report for ${repo} yet.\n`, {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });

  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=3600',
    ETag: report.httpEtag,
  };
  if (request.headers.get('if-none-match') === report.httpEtag)
    return new Response(null, { status: 304, headers });

  return new Response(request.method === 'HEAD' ? null : report.body, { headers });
};

/** What a file the site draws from a report sends with it: its type, an hour's cache and its tag. */
const drawnHeaders = (type: string, etag: string) => ({
  'Content-Type': `${type}; charset=utf-8`,
  'Cache-Control': 'public, max-age=3600',
  ETag: etag,
});

/** A file drawn from a report: 304 to a copy that's current, no body to a HEAD. */
const drawn = (request: Request, body: string, headers: Record<string, string>) =>
  request.headers.get('if-none-match') === headers.ETag
    ? new Response(null, { status: 304, headers })
    : new Response(request.method === 'HEAD' ? null : body, { headers });

/**
 * `repo`'s newest report as Markdown, what its page says, for agents and for pasting: 404 when
 * there's none. Its tag is the report's own, with its standing, which other repos' checks move.
 */
export const reportMarkdownFile = async (request: Request, repo: string) => {
  const read = await readReport(repo);
  if (read.kind === 'missing')
    return new Response(`No report for ${repo} yet.\n`, {
      status: 404,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });

  const { report, standing } = read;
  const etag = `"${report.repo}/${report.date}/${report.score ?? '-'}/${standing.slower}-${standing.of}"`;

  return drawn(
    request,
    reportMarkdown(report, standing),
    drawnHeaders('text/markdown', etag.replaceAll(/[^\w"/.-]/g, '_')),
  );
};

/**
 * `repo`'s README badge, from its newest report's score, or a badge that says "check" where it has
 * none. GitHub's image proxy keeps it by these headers, so a nightly score shows within the hour.
 */
export const badgeFile = async (request: Request, repo: string) => {
  const row = await latestRow(repo);
  const score = row?.score ?? null;
  const etag = `"${row === null ? 'none' : `${row.path}/${score ?? '-'}`}"`;

  return drawn(
    request,
    badgeSvg(score),
    drawnHeaders('image/svg+xml', etag.replaceAll(/[^\w"/.-]/g, '_')),
  );
};
