import { createServerFn } from '@tanstack/react-start';

import type { CompareRead } from './compare';

/**
 * A comparison page's data: its repos' newest stored reports, which `server.ts` read for its path
 * and put in the request's context. Nothing there, as for a call that didn't come through a
 * comparison's path, is a path that names none.
 */
export const readComparePage = createServerFn({ method: 'GET' }).handler(
  ({ context }): CompareRead => context.compare ?? { kind: 'invalid' },
);
