import { createFileRoute } from '@tanstack/react-router';
import { countOf } from '@ref0/ui/lib';

import { pageHead } from '../head';
import { HistoryPage } from '../history/history-page';
import { loadHistoryPage } from '../history/history-route';
import { scoresCard } from '../landing/card';
import { NoReport } from '../reports/report-page';
import { dateWords } from '../reports/report-words';
import { origin } from '../site';

/**
 * A repo's history, every stored report of it, which `server.ts` read for this path; a repo with
 * none is a not-found, a 404, that says how to score it.
 */
export const Route = createFileRoute('/$owner/$repo_/history')({
  loader: loadHistoryPage,
  head: ({ loaderData }) =>
    loaderData === undefined
      ? {}
      : pageHead({
          title: `${loaderData.repo} history`,
          description: `CI score and PR wait history for ${loaderData.repo}, from ${countOf(loaderData.reports.length, 'report', 'reports')} since ${dateWords(loaderData.reports[0]?.date ?? '')}.`,
          url: `${origin}/${loaderData.repo}/history`,
          type: 'article',
          image: scoresCard,
        }),
  component: History,
  notFoundComponent: Missing,
});

function History() {
  const { repo, language, reports, adoption } = Route.useLoaderData();

  return <HistoryPage repo={repo} language={language} reports={reports} adoption={adoption} />;
}

/** The page of a repo with no stored report, named as the path names it. */
function Missing() {
  const { owner, repo } = Route.useParams();

  return <NoReport repo={`${owner}/${repo}`} />;
}
