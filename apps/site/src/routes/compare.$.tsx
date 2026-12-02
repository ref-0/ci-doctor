import { createFileRoute } from '@tanstack/react-router';

import { headlineOf, headlineText, shortNames } from '../compare/compare';
import { ComparePage } from '../compare/compare-page';
import { loadComparePage } from '../compare/compare-route';
import { pageHead } from '../head';
import { scoresCard } from '../landing/card';
import { listWords } from '../reports/report-words';
import { origin } from '../site';

/**
 * A comparison of 2 or 3 repos, `/compare/<owner>/<repo>/<owner>/<repo>[/<owner>/<repo>]`, from
 * their newest stored reports, which `server.ts` read for this path; any other count of segments
 * is a not-found, a 404.
 */
export const Route = createFileRoute('/compare/$')({
  loader: loadComparePage,
  head: ({ loaderData }) => {
    if (loaderData === undefined) return {};

    const repos = loaderData.entries.map((entry) => entry.repo);
    const headline = headlineOf(loaderData.entries);

    return pageHead({
      title: shortNames(repos).join(' vs. '),
      description: `${headline === undefined ? listWords(repos) : headlineText(headline)} — compare CI scores, PR wait times, metrics and practices side by side.`,
      url: `${origin}/compare/${repos.join('/')}`,
      type: 'website',
      image: scoresCard,
    });
  },
  component: Compare,
});

function Compare() {
  const { entries } = Route.useLoaderData();

  return <ComparePage entries={entries} />;
}
