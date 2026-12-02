import type { ReactNode } from 'react';

import { MIN_COMPARED, picksOf, runnerById, runners } from '../runners/runners';
import { ComparedCard, RunnerCard, RunnersCard } from './runner-cards';

/**
 * The card a path and its query name, as elements: `/runners.png` is the Runners page's, or with
 * `?with=` of two or more providers theirs side by side, and `/runners/<id>.png` one provider's.
 * Undefined for any other path, and for a provider the catalogue doesn't hold.
 */
export const cardAt = (pathname: string, search: URLSearchParams): ReactNode | undefined => {
  if (pathname === '/runners.png') {
    const picked = picksOf(search.get('with') ?? undefined);

    return picked.length < MIN_COMPARED ? (
      <RunnersCard />
    ) : (
      <ComparedCard picked={runners.filter(({ id }) => picked.includes(id))} />
    );
  }

  const runner = runnerById(/^\/runners\/([a-z0-9-]+)\.png$/.exec(pathname)?.[1] ?? '');

  return runner === undefined ? undefined : <RunnerCard runner={runner} />;
};

/** True for a path a card could be at, which is checked before the pages' own paths. */
export const isCardPath = (pathname: string) => /^\/runners(\/[a-z0-9-]+)?\.png$/.test(pathname);

/**
 * A card's PNG. The catalogue it's drawn from changes only with a deploy, so it's kept a day by a
 * browser and the edge, and the renderer loads only when a card is asked for.
 */
export const cardFile = async (card: ReactNode): Promise<Response> => {
  const { pngOf } = await import('./png');

  return new Response(await pngOf(card), {
    headers: {
      'content-type': 'image/png',
      'cache-control': 'public, max-age=86400, s-maxage=86400',
    },
  });
};
