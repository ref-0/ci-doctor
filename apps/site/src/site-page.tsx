import type { ReactNode } from 'react';

import { SiteHeader } from './site-header';

/**
 * How wide a page's column grows: 704 px; 75ch, 780 px at the body's 16 px, for the home page; or
 * 1,200 px for a report's cards.
 */
const widths = {
  text: 'max-w-[752px]',
  wide: 'max-w-[calc(75ch+2rem)] sm:max-w-[calc(75ch+3rem)]',
  report: 'max-w-[1200px]',
} as const;

interface SitePageProps {
  readonly width?: keyof typeof widths;
  readonly children: ReactNode;
}

/**
 * A page of the site: its header, then the page, in one column, with the gutters outside it.
 */
export function SitePage({ width = 'text', children }: SitePageProps) {
  return (
    <div className={`mx-auto flex min-h-dvh w-full flex-col px-4 sm:px-6 ${widths[width]}`}>
      <SiteHeader />
      <main className="flex-1 pb-24">{children}</main>
    </div>
  );
}
