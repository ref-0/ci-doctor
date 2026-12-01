import { createFileRoute } from '@tanstack/react-router';

import { scoresCard } from '../landing/card';
import { pageHead } from '../head';
import { NoReport, ReportPage } from '../reports/report-page';
import { loadReportPage } from '../reports/report-route';
import { reportDescription } from '../reports/report-words';
import { origin } from '../site';

/**
 * A repo's report page, from its newest stored report, which `server.ts` read for this path; a
 * repo with none is a not-found, a 404, that says how to score it.
 */
export const Route = createFileRoute('/$owner/$repo')({
  loader: loadReportPage,
  head: ({ loaderData }) =>
    loaderData === undefined
      ? {}
      : pageHead({
          title: loaderData.report.repo,
          description: reportDescription(loaderData.report, loaderData.standing),
          url: `${origin}/${loaderData.report.repo}`,
          type: 'article',
          image: scoresCard,
        }),
  component: Report,
  notFoundComponent: Missing,
});

function Report() {
  const { report, standing, peers, cost } = Route.useLoaderData();

  return <ReportPage report={report} standing={standing} peers={peers} cost={cost} />;
}

/** The page of a repo with no stored report, named as the path names it. */
function Missing() {
  const { owner, repo } = Route.useParams();

  return <NoReport repo={`${owner}/${repo}`} />;
}
