import { createServerFn } from '@tanstack/react-start';

import type { FindingsRead } from './findings';

/**
 * The findings page's data, which `server.ts` read from D1 for its path and put in the request's
 * context. Nothing there, as for a call that didn't come through the page's path, is no findings.
 */
export const readFindingsPage = createServerFn({ method: 'GET' }).handler(
  ({ context }): FindingsRead =>
    context.findings ?? { read: '', scored: 0, from: null, to: null, findings: [] },
);
