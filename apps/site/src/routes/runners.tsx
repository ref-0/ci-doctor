import { createFileRoute, useNavigate } from '@tanstack/react-router';

import { pageHead } from '../head';
import { readRunnersPage } from '../runners/read-runners';
import { needsOf, sortOf, viewOf } from '../runners/runners';
import { RunnersPage, runnersWords } from '../runners/runners-page';
import { origin } from '../site';

/**
 * The Runners page: every runner provider the scorer's catalogue holds, in one table, with how many
 * scored repos are on each, which `server.ts` read for this path. The needs it's narrowed by and its order are
 * its query's, so a view can be shared; the browser narrows the same rows, so the loader runs once.
 */
export const Route = createFileRoute('/runners')({
  validateSearch: viewOf,
  loader: async () => await readRunnersPage(),
  shouldReload: false,
  head: () =>
    pageHead({
      title: 'Runners',
      description: runnersWords,
      url: `${origin}/runners`,
      type: 'website',
    }),
  component: Runners,
});

function Runners() {
  const { counts } = Route.useLoaderData();
  const { need, sort } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  return (
    <RunnersPage
      counts={counts}
      asked={needsOf(need)}
      sort={sortOf(sort)}
      onView={(view) =>
        void navigate({
          search: viewOf({ need: view.asked.join(','), sort: view.sort }),
          resetScroll: false,
        })
      }
    />
  );
}
