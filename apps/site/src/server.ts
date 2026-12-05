import handler, { createServerEntry } from '@tanstack/react-start/server-entry';
import { env } from 'cloudflare:workers';

import { type CompareRead, compareRepos } from './compare/compare';
import { readCompare } from './compare/compare-file';
import { robots, sitemap } from './crawl';
import type { FindingsRead } from './findings/findings';
import { isFindingsPath, readFindings } from './findings/findings-store';
import type { TileStats } from './findings/tile-stats';
import { readTileStats } from './findings/tile-stats-store';
import type { HowItWorksRead } from './how-it-works/how-it-works';
import { isHowItWorksPath, readHowItWorks } from './how-it-works/how-it-works-store';
import { docsOnGitHub, isLlmsPath, llmsOnGitHub, llmsWorkerPath } from './docs-on-github';
import { type HistoryRead, historyRepo } from './history/history';
import { readHistory } from './history/history-file';
import type { LeaderboardRead } from './leaderboard/leaderboard';
import { isLeaderboardPath, readLeaderboard } from './leaderboard/leaderboard-store';
import { cardAt, cardFile, isCardPath } from './cards/card-file';
import type { ReportRead } from './reports/report';
import {
  badgeFile,
  badgeRepo,
  readReport,
  reportJson,
  reportJsonRepo,
  reportMarkdownFile,
  reportMarkdownRepo,
  reportPageRepo,
} from './reports/report-file';
import {
  isRunnersPath,
  type RunnerRead,
  runnerById,
  runnerPathId,
  type RunnersRead,
} from './runners/runners';
import { runnersFilePath, runnersJson, runnersMarkdown } from './runners/runners-file';
import { readRunner, readRunners, readScored } from './runners/runners-store';
import { origin } from './site';

/** What a page reads of the request: a repo's stored report, on its report page's, and the rest below. */
export interface SiteContext {
  readonly report?: ReportRead | undefined;
  /** Every measured repo by its newest report, read on `/scores`. */
  readonly leaderboard?: LeaderboardRead | undefined;
  /** The repos a `/compare/…` path names, each by its newest stored report. */
  readonly compare?: CompareRead | undefined;
  /** Every stored report of the repo a `/<owner>/<repo>/history` path names. */
  readonly history?: HistoryRead | undefined;
  /** What CI costs the scored repos, as tiles, read on `/scores` and `/scores/findings`. */
  readonly tiles?: TileStats | undefined;
  /** What the stored reports show, read on `/findings`. */
  readonly findings?: FindingsRead | undefined;
  /** How the stored reports were measured, read on `/scores/how-it-works`. */
  readonly howItWorks?: HowItWorksRead | undefined;
  /** How many scored repos are on each runner provider, read on `/runners`. */
  readonly runners?: RunnersRead | undefined;
  /** The scored repos on the provider a `/runners/<id>` path names. */
  readonly runner?: RunnerRead | undefined;
}

declare module '@tanstack/react-start' {
  interface Register {
    server: { requestContext: SiteContext };
  }
}

/** A permanent redirect to `to`, a path here, keeping the request's query. */
const moved = (to: string, url: URL) =>
  new Response(null, { status: 308, headers: { Location: `${to}${url.search}` } });

/** The pages that moved under Scores, the leaderboard among them, by their old paths, sent on for good so old links land. */
const movedToScores: ReadonlyMap<string, string> = new Map([
  ['/leaderboard', '/scores'],
  ['/findings', '/scores/findings'],
  ['/how-it-works', '/scores/how-it-works'],
]);

/**
 * A `llms` file from the guide Worker, its links pointed at GitHub: a summary of ci-doctor's guides
 * for agents, or every guide whole.
 */
const llmsFile = async (request: Request, url: URL) => {
  const at = new URL(url);
  at.pathname = llmsWorkerPath(url.pathname);
  const answer = await env.GUIDE.fetch(new Request(at, request));
  if (!answer.ok) return answer;

  return new Response(llmsOnGitHub(await answer.text()), answer);
};

/**
 * A page drawn here, what it reads of the request in its context. A `HEAD` is drawn as a `GET`,
 * then sent without its body.
 */
const render = async (request: Request, context: SiteContext = {}) => {
  const asGet =
    request.method === 'HEAD' ? new Request(request.url, { headers: request.headers }) : request;
  const page = await handler.fetch(asGet, { context });

  return request.method === 'HEAD' ? new Response(null, page) : page;
};

/** A text file the site writes itself, as UTF-8. */
const text = (body: string, type: string) =>
  new Response(body, { headers: { 'Content-Type': `${type}; charset=utf-8` } });

/**
 * Worker "ci-doctor-site": ci-doctor's pages, server-rendered. `/llms.txt` and `/llms-full.txt`
 * come from Worker "ci-doctor-guide", through the `GUIDE` binding, their links pointed at GitHub,
 * where the guides and skills are read; the docs' old addresses, `/docs/…` and `/guide/…`, go
 * there too. `/<owner>/<name>.json` is that repo's
 * newest stored report, `/<owner>/<name>.md` the same as Markdown, `/badge/<owner>/<name>.svg` its
 * README badge, `/<owner>/<name>` its page and `/<owner>/<name>/history` every stored report of it.
 * `/compare/…` sets 2 or 3 repos side by side. `/runners` is the runner providers' table,
 * `/runners/<id>` one provider's page, and `/runners.json` and `/runners.md` the table for an agent.
 * Every other path is a page here.
 */
export default createServerEntry({
  fetch: async (request) => {
    const url = new URL(request.url);
    if (url.protocol === 'http:' && url.host === new URL(origin).host)
      return Response.redirect(`${origin}${url.pathname}${url.search}`, 308);

    if (url.pathname === '/robots.txt') return text(robots, 'text/plain');

    if (url.pathname === '/sitemap.xml') return text(sitemap, 'application/xml');

    if (isLlmsPath(url.pathname)) return await llmsFile(request, url);

    const onGitHub = docsOnGitHub(url.pathname);
    if (onGitHub !== undefined) return Response.redirect(onGitHub, 308);

    if (isCardPath(url.pathname)) {
      const card = cardAt(url.pathname, url.searchParams);

      return card === undefined ? await render(request) : await cardFile(card);
    }

    const runnersFile = runnersFilePath(url.pathname);
    if (runnersFile === 'json') return text(runnersJson(await readScored()), 'application/json');

    if (runnersFile === 'markdown')
      return text(runnersMarkdown(await readScored()), 'text/markdown');

    if (isRunnersPath(url.pathname)) return await render(request, { runners: await readRunners() });

    // A provider's page, ahead of the repo pages, whose `/<owner>/<name>` its path would match.
    const runnerId = runnerPathId(url.pathname);

    if (runnerId !== undefined) {
      const runner = runnerById(runnerId);

      return await render(
        request,
        runner === undefined ? {} : { runner: await readRunner(runner.name) },
      );
    }

    const reportOf = reportJsonRepo(url.pathname);
    if (reportOf !== undefined) return await reportJson(request, reportOf);

    const markdownOf = reportMarkdownRepo(url.pathname);
    if (markdownOf !== undefined) return await reportMarkdownFile(request, markdownOf);

    const badgeOf = badgeRepo(url.pathname);
    if (badgeOf !== undefined) return await badgeFile(request, badgeOf);

    const scoresPage = movedToScores.get(url.pathname);
    if (scoresPage !== undefined) return moved(scoresPage, url);

    if (isFindingsPath(url.pathname))
      return await render(
        request,
        await Promise.all([readFindings(), readTileStats()]).then(([findings, tiles]) => ({
          findings,
          tiles,
        })),
      );

    if (isHowItWorksPath(url.pathname))
      return await render(request, { howItWorks: await readHowItWorks() });

    if (isLeaderboardPath(url.pathname))
      return await render(
        request,
        await Promise.all([readLeaderboard(), readTileStats()]).then(([leaderboard, tiles]) => ({
          leaderboard,
          tiles,
        })),
      );

    const compared = compareRepos(url.pathname);
    if (compared !== undefined)
      return await render(request, {
        compare: compared.kind === 'invalid' ? compared : await readCompare(compared.repos),
      });

    const historyOf = historyRepo(url.pathname);
    if (historyOf !== undefined)
      return await render(request, { history: await readHistory(historyOf) });

    const pageOf = reportPageRepo(url.pathname);

    return await render(request, pageOf === undefined ? {} : { report: await readReport(pageOf) });
  },
});
