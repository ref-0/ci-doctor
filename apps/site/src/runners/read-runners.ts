import { createServerFn } from '@tanstack/react-start';

import type { RunnerRead, RunnersRead } from './runners';

/**
 * How many scored repos are on each provider, which `server.ts` read for `/runners` and put in the
 * request's context. Nothing there, as for a call that didn't come through that path, is no repos.
 */
export const readRunnersPage = createServerFn({ method: 'GET' }).handler(
  ({ context }): RunnersRead => context.runners ?? { counts: {} },
);

/**
 * The scored repos on one provider, which `server.ts` read for its `/runners/<id>` path and put in
 * the request's context. Nothing there is no repos.
 */
export const readRunnerPage = createServerFn({ method: 'GET' }).handler(
  ({ context }): RunnerRead => context.runner ?? { count: 0, repos: [] },
);
