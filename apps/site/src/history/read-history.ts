import { createServerFn } from '@tanstack/react-start';

import type { HistoryRead } from './history';

/**
 * A history page's data: the repo's stored reports and adoption, which `server.ts` read for its
 * path and put in the request's context. Nothing there, as for a call that didn't come through a
 * history page's path, is no report.
 */
export const readHistoryPage = createServerFn({ method: 'GET' })
  .validator((repo: string) => repo)
  .handler(({ context, data }): HistoryRead => context.history ?? { kind: 'missing', repo: data });
