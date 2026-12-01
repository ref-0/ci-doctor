import { createFileRoute } from '@tanstack/react-router';

import { FindingsPage, findingsWords } from '../findings/findings-page';
import { readFindingsPage } from '../findings/read-findings';
import { readTileStatsPage } from '../findings/read-tile-stats';
import { pageHead } from '../head';
import { findingsCard } from '../landing/card';
import { origin } from '../site';

/** Dated claims from the stored reports, and each measure's tile, which `server.ts` read from D1 for this path. */
export const Route = createFileRoute('/scores_/findings')({
  loader: async () => {
    const [read, tiles] = await Promise.all([readFindingsPage(), readTileStatsPage()]);

    return { read, tiles };
  },
  shouldReload: false,
  head: ({ loaderData }) =>
    pageHead({
      title: 'Findings',
      description: loaderData === undefined ? undefined : findingsWords(loaderData.read),
      url: `${origin}/scores/findings`,
      type: 'website',
      image: findingsCard,
    }),
  component: Findings,
});

function Findings() {
  const { read, tiles } = Route.useLoaderData();

  return <FindingsPage read={read} tiles={tiles} />;
}
