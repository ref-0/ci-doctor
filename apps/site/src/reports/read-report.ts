import { createServerFn } from '@tanstack/react-start';

import type { ReportRead } from './report';

/**
 * A report page's data: the repo's newest stored report and its standing, which `server.ts` read
 * for its path and put in the request's context. Nothing there, as for a call that didn't come
 * through a report page's path, is no report.
 */
export const readReportPage = createServerFn({ method: 'GET' })
  .validator((repo: string) => repo)
  .handler(({ context, data }): ReportRead => context.report ?? { kind: 'missing', repo: data });
