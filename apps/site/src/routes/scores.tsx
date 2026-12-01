import { createFileRoute, useNavigate } from '@tanstack/react-router';

import { pageHead } from '../head';
import { scoresCard } from '../landing/card';
import { scoredCount, viewOf } from '../leaderboard/leaderboard';
import { LeaderboardPage, leaderboardWords } from '../leaderboard/leaderboard-page';
import { readLeaderboardPage } from '../leaderboard/read-leaderboard';
import { readTileStatsPage } from '../findings/read-tile-stats';
import { origin } from '../site';

/**
 * The Scores page: checking a repo, then the board, from every measured repo's newest report, then
 * the ways to How it works and Findings, with the findings' tiles, which `server.ts` read for this path.
 * Its class, order and language are its query's, so a view can be shared; the server draws the
 * first, and the browser draws the rest from the same rows, so the loader runs once.
 */
export const Route = createFileRoute('/scores')({
  validateSearch: viewOf,
  loader: async () => {
    const [leaderboard, tiles] = await Promise.all([readLeaderboardPage(), readTileStatsPage()]);

    return { ...leaderboard, tiles };
  },
  shouldReload: false,
  head: ({ loaderData }) =>
    pageHead({
      title: 'Scores',
      description: leaderboardWords(scoredCount(loaderData?.rows ?? [])),
      url: `${origin}/scores`,
      type: 'website',
      image: scoresCard,
    }),
  component: Scores,
});

function Scores() {
  const { rows, tiles } = Route.useLoaderData();
  const view = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  return (
    <LeaderboardPage
      rows={rows}
      tiles={tiles}
      view={view}
      onView={(next) => void navigate({ search: viewOf(next), resetScroll: false })}
    />
  );
}
