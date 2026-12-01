import { createServerFn } from '@tanstack/react-start';

import type { LeaderboardRead } from './leaderboard';

/**
 * The leaderboard's data, every measured repo by its newest report, which `server.ts` read for its
 * path and put in the request's context. Nothing there, as for a call that didn't come through the
 * page's path, is no repos.
 */
export const readLeaderboardPage = createServerFn({ method: 'GET' }).handler(
  ({ context }): LeaderboardRead => context.leaderboard ?? { rows: [] },
);
