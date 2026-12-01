import { createRootRoute, HeadContent, Scripts } from '@tanstack/react-router';
import { type ReactNode, useEffect } from 'react';

import { NotFound } from '../not-found';
import { rootTitle } from '../head';
import { themeScript } from '../theme';
import styles from '../styles.css?url';

// CLONE: each app's root is its own TanStack Start shell, as apps/web's and apps/overlord's are:
// apps import no app, and @ref0/ui, which they share, doesn't depend on TanStack's router.
export const Route = createRootRoute({
  head: ({ matches }) => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: rootTitle(matches) },
    ],
    links: [
      { rel: 'stylesheet', href: styles },
      // The favicon, from the brand kit: the zero in dark ink, in light ink for dark tabs, and an SVG
      // that follows the browser's scheme where it reads SVG.
      { rel: 'icon', href: '/favicon.ico', sizes: '32x32' },
      {
        rel: 'icon',
        href: '/favicon-dark.ico',
        sizes: '32x32',
        media: '(prefers-color-scheme: dark)',
      },
      { rel: 'icon', href: '/icon.svg', type: 'image/svg+xml' },
    ],
    scripts: [{ children: themeScript }],
  }),
  shellComponent: Document,
  notFoundComponent: NotFound,
});

// CLONE: overlord's document, for the reason above Route.
function Document({ children }: { readonly children: ReactNode }) {
  // Layout as text for an agent working on a screen, `window.__layout`, in development only. An
  // effect runs only in the browser, never while the server renders.
  useEffect(() => {
    if (import.meta.env.DEV) void import('@ref0/ui/inspect');
  }, []);

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body className="bg-background text-foreground">
        {children}
        <Scripts />
      </body>
    </html>
  );
}
