import {
  createMemoryHistory,
  createRootRoute,
  createRouter,
  RouterProvider,
} from '@tanstack/react-router';
import { act, createElement, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';

/**
 * Draws a page for a test inside a router at `path`, as the site draws it, so the header can read
 * which page it's on; resolves to the page's container and how to take it down again.
 */
export const drawInRouter = async (page: ReactElement, path = '/') => {
  const container = document.body.appendChild(document.createElement('div'));
  const root = createRoot(container);
  const router = createRouter({
    routeTree: createRootRoute({ component: () => page }),
    history: createMemoryHistory({ initialEntries: [path] }),
  });
  await act(async () => {
    await router.load();
    root.render(createElement(RouterProvider, { router }));
  });

  return {
    container,
    remove: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
};
