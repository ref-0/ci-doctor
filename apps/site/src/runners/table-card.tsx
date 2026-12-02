import { Card } from '@ref0/ui';
import { ChevronLeftIcon } from '@ref0/ui/icons';
import { cn } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

/**
 * The frame a card's table scrolls in. From 1280 px, where the widest table fits, it doesn't
 * scroll, so its sticky head holds at the window's top as the page scrolls; narrower, the table
 * scrolls inside a frame a window high, its head and first column held at the frame's edges.
 */
export const stickyFrame =
  'max-h-[calc(100dvh-1rem)] overflow-auto overscroll-x-contain xl:max-h-none xl:overflow-visible';

/** A table's head row group, held at the top while its rows scroll under it. */
export const stickyHead =
  'sticky top-0 z-20 bg-card [&_tr:last-child>th]:shadow-[inset_0_-1px_0_var(--color-border)] [&_tr]:border-b-0';

/** A row's first cell, held at the left while the table scrolls sideways. */
export const stickyFirst = 'sticky left-0 z-10';

/**
 * The best number in a row or a column, as the design system draws a selected table row but on
 * its one cell: the subject's corners in the reference ink over the quiet tint, its number in
 * medium ink. The cell takes `data-selected` with it, and says "best" to a screen reader.
 */
export const bestCell = 'ref0-subject bg-muted well-deep font-medium text-foreground';

/**
 * A table as the Scores page draws one: inside a card, under a bar that names it, with what it
 * holds or what to do on the bar's right and a line of notes at its foot. It clips rather than
 * hides what spills, so a sticky head inside still holds against the window.
 */
export function TableCard({
  id,
  title,
  action,
  footer,
  children,
}: {
  /** The heading's id, which names the section for a screen reader. */
  readonly id: string;
  readonly title: ReactNode;
  readonly action?: ReactNode;
  readonly footer?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <Card render={<section aria-labelledby={id} />} className="min-w-0 gap-0 overflow-clip py-0">
      <div className="flex min-h-14 flex-col gap-2 border-b bg-muted/60 px-(--card-spacing) py-3 sm:flex-row sm:items-center">
        <h2 id={id} className="min-w-0 flex-1 text-h4">
          {title}
        </h2>
        {action !== undefined && <div className="flex shrink-0 items-center">{action}</div>}
      </div>
      {children}
      {footer !== undefined && (
        <div className="flex flex-col gap-1.5 border-t px-(--card-spacing) py-3 text-caption text-muted-foreground">
          {footer}
        </div>
      )}
    </Card>
  );
}

/** The way back to a page this one is part of, set apart from the title under it. */
export function BackLink({
  href,
  onClick,
  children,
}: {
  readonly href: string;
  readonly onClick?: () => void;
  readonly children: ReactNode;
}) {
  return (
    <a
      href={href}
      onClick={
        onClick === undefined
          ? undefined
          : (event) => {
              event.preventDefault();
              onClick();
            }
      }
      className={cn(
        '-ml-1 inline-flex w-fit items-center gap-1 rounded-sm px-1 py-1 text-body-s text-muted-foreground outline-none hover:text-foreground',
        'focus-visible:outline-[1.5px] focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid',
      )}
    >
      <ChevronLeftIcon aria-hidden="true" className="size-4" />
      {children}
    </a>
  );
}
