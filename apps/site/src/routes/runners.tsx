import { createFileRoute, useNavigate } from '@tanstack/react-router';

import { runnersCard } from '../cards/runner-card-links';
import { pageHead } from '../head';
import {
  benchOrderOf,
  benchSystemOf,
  benchViewOf,
  systemQuery,
  tabOf,
} from '../runners/bench/bench-table';
import { readRunnersPage } from '../runners/read-runners';
import { needsOf, picksOf, sortOf, viewOf } from '../runners/runners';
import { RunnersPage, runnersWords } from '../runners/runners-page';
import { origin } from '../site';

/**
 * The Runners page: every runner provider the scorer's catalogue holds, in one table, with how many
 * scored repos are on each, which `server.ts` read for this path, and runnersbench's medians in a
 * second tab. The tab, the needs it's narrowed by, each table's order, the system benchmarks are
 * of and the providers picked to set side by side are its query's, so a view can be shared; the
 * browser narrows the same rows, so the loader runs once.
 */
export const Route = createFileRoute('/runners')({
  validateSearch: (search: Parameters<typeof viewOf>[0] & Parameters<typeof benchViewOf>[0]) => ({
    ...viewOf(search),
    ...benchViewOf(search),
  }),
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
  const { need, sort, with: picked, side, tab, system, order } = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });

  return (
    <RunnersPage
      counts={counts}
      view={{
        tab: tabOf(tab),
        asked: needsOf(need),
        sort: sortOf(sort),
        system: benchSystemOf(system),
        order: benchOrderOf(order),
        picked: picksOf(picked),
        side: side === 1,
      }}
      onView={(view) =>
        void navigate({
          search: {
            ...viewOf({
              need: view.asked.join(','),
              sort: view.sort,
              with: view.picked.join(','),
              side: view.side ? 1 : undefined,
            }),
            ...benchViewOf({
              tab: view.tab,
              system: systemQuery(view.system),
              order: view.order,
            }),
          },
          resetScroll: view.side !== (side === 1),
        })
      }
    />
  );
}
