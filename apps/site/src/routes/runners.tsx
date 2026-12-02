import { createFileRoute, useNavigate } from '@tanstack/react-router';

import { runnersCard } from '../cards/runner-card-links';
import { pageHead } from '../head';
import { readRunnersPage } from '../runners/read-runners';
import { needsOf, picksOf, sortOf, viewOf } from '../runners/runners';
import { RunnersPage, runnersWords } from '../runners/runners-page';
import { origin } from '../site';

/**
 * The Runners page: every runner provider the scorer's catalogue holds, in one table, with how many
 * scored repos are on each, which `server.ts` read for this path. The needs it's narrowed by, its order
 * and the providers picked to set side by side are its query's, so a view can be shared; the browser narrows the same rows, so the loader runs once.
 */
export const Route = createFileRoute('/runners')({
  validateSearch: viewOf,
  loader: async () => await readRunnersPage(),
  shouldReload: false,
  head: ({ match }) => {
    const picked = match.search.side === 1 ? picksOf(match.search.with) : [];

    return pageHead({
      title: 'Runners',
      description: runnersWords,
      url: `${origin}/runners`,
      type: 'website',
      image: runnersCard(picked),
    });
  },
  component: Runners,
});

function Runners() {
  const { counts } = Route.useLoaderData();
  const { need, sort, with: picked, side } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  return (
    <RunnersPage
      counts={counts}
      asked={needsOf(need)}
      sort={sortOf(sort)}
      picked={picksOf(picked)}
      side={side === 1}
      onView={(view) =>
        void navigate({
          search: viewOf({
            need: view.asked.join(','),
            sort: view.sort,
            with: view.picked.join(','),
            side: view.side ? 1 : undefined,
          }),
          resetScroll: view.side !== (side === 1),
        })
      }
    />
  );
}
