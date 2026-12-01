import { createRouter } from '@tanstack/react-router';

import { routeTree } from './routeTree.gen';

/**
 * ci-doctor's pages, one file each under `routes/`. A path keeps its trailing slash, or lacks it,
 * as it came.
 */
export function getRouter() {
  return createRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreload: 'intent',
    trailingSlash: 'preserve',
  });
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
