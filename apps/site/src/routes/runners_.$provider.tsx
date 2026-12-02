import { createFileRoute, notFound, useNavigate } from '@tanstack/react-router';

import { runnerCard } from '../cards/runner-card-links';
import { pageHead } from '../head';
import { providerSearchOf } from '../runners/price-view';
import { readRunnerPage } from '../runners/read-runners';
import { RunnerPage, runnerWords } from '../runners/runner-page';
import { runnerById } from '../runners/runners';
import { origin } from '../site';

/**
 * One provider's page, by its id in the path: its prices and answers from the scorer's catalogue,
 * and the scored repos on it, which `server.ts` read for this path. An id that names no provider is
 * a not-found, a 404. The price it works out and the measured runner it shows are its query's, so
 * a view can be shared; changing them replaces the address rather than adding to the history.
 */
export const Route = createFileRoute('/runners_/$provider')({
  validateSearch: providerSearchOf,
  loader: async ({ params }) => {
    if (runnerById(params.provider) === undefined) throw notFound();

    return { id: params.provider, read: await readRunnerPage() };
  },
  shouldReload: false,
  head: ({ loaderData }) => {
    const runner = loaderData === undefined ? undefined : runnerById(loaderData.id);

    return runner === undefined
      ? {}
      : pageHead({
          title: `${runner.name}'s runners`,
          description: runnerWords(runner),
          url: `${origin}/runners/${runner.id}`,
          type: 'article',
          image: runnerCard(runner.id, runner.name),
        });
  },
  component: Provider,
});

function Provider() {
  const { id, read } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: Route.fullPath });
  const runner = runnerById(id);
  if (runner === undefined) return null;

  return (
    <RunnerPage
      runner={runner}
      read={read}
      search={search}
      onSearch={(next) =>
        void navigate({ search: providerSearchOf(next), replace: true, resetScroll: false })
      }
    />
  );
}
