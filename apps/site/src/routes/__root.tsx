import { createRootRoute, HeadContent, Scripts } from '@tanstack/react-router';
import { type ReactNode, useEffect } from 'react';

import { NotFound } from '../not-found';
import { rootTitle } from '../head';
import { themeScript } from '../theme';
import styles from '../styles.css?url';

export const Route = createRootRoute({
  head: ({ matches }) => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: rootTitle(matches) },
    ],
    links: [
      { rel: 'stylesheet', href: styles },
      // The favicon, @ref0/brand's: the zero in dark ink, in light ink for dark tabs, and an SVG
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

interface DocumentProps {
  readonly children: ReactNode;
}

function Document({ children }: DocumentProps) {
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
