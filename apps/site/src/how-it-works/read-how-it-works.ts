import { createServerFn } from '@tanstack/react-start';

import type { HowItWorksRead } from './how-it-works';

/**
 * The how-it-works page's counts, which `server.ts` read from D1 for its path and put in the
 * request's context. Nothing there, as for a call that didn't come through the page's path, is no
 * counts: the page still says how the score is made.
 */
export const readHowItWorksPage = createServerFn({ method: 'GET' }).handler(
  ({ context }): HowItWorksRead => context.howItWorks ?? { measured: undefined },
);
