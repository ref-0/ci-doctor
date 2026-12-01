import { createServerFn } from '@tanstack/react-start';

import type { TileStats } from './tile-stats';

/**
 * The findings page's tiles, which `server.ts` read from D1 for its path and put in the request's
 * context. Nothing there, as for a call that didn't come through that path, is none: the page then
 * leaves its tiles out.
 */
export const readTileStatsPage = createServerFn({ method: 'GET' }).handler(
  ({ context }): TileStats | null => context.tiles ?? null,
);
