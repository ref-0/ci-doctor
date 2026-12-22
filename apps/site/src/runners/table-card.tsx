import { Card, TableHead } from '@ref0/ui';
import { ChevronLeftIcon, SortedDownIcon, SortedUpIcon, SortIcon } from '@ref0/ui/icons';
import { cn } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { Info } from '../info';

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
 * its one cell: the subject's corners in the primary over the primary's tint, its number in
 * the primary, medium. The cell takes `data-selected` with it, and says "best" to a screen reader.
 */
export const bestCell = 'ref0-subject well-deep font-medium text-primary';

/** A column's tint while the pointer is on it: the row's hover tint, so where they cross is deeper. */
const columnTint = 'color-mix(in oklab, var(--color-accent) 60%, transparent)';

/** The same tint on a head, laid on the card's ground, so rows don't show through a sticky head. */
const columnHeadTint = 'color-mix(in oklab, var(--color-accent) 60%, var(--color-card))';

interface ColumnHoverProps {
  readonly scope: string;
  readonly keys: ReadonlyArray<string>;
}

/**
 * Tints a column down the table, its head and every cell, while the pointer is on any of them, as
 * the row under it is tinted, and like the row only where there's a pointer to hover. Each cell of
 * a column carries `data-col` with the column's key, and the table carries `data-columns` with
 * `scope`. It's CSS alone, a rule a key through `:has`, so the page doesn't render again as the
 * pointer moves. A cell drawn as the best keeps its own ground.
 */
export function ColumnHover({ scope, keys }: ColumnHoverProps) {
  const of = (cell: string) =>
    keys
      .map(
        (key) =>
          `[data-columns="${scope}"]:has([data-col="${key}"]:hover) ${cell}[data-col="${key}"]:not([data-selected])`,
      )
      .join(',');

  return (
    <style>{`@media (hover:hover){${of('td')}{background-color:${columnTint}}${of('th')}{background-color:${columnHeadTint}}}`}</style>
  );
}

interface SortArrowProps {
  readonly on: boolean;
  readonly ascending: boolean;
}

/** The arrow on a column's head: which way it's in order, or that it can be. */
function SortArrow({ on, ascending }: SortArrowProps) {
  if (!on) return <SortIcon aria-hidden="true" className="size-3.5 opacity-60" />;

  return ascending ? (
    <SortedUpIcon aria-hidden="true" className="size-3.5" />
  ) : (
    <SortedDownIcon aria-hidden="true" className="size-3.5" />
  );
}

const sortButton =
  '-mx-1 inline-flex h-9 items-center gap-1 rounded-sm px-1 uppercase outline-none hover:text-foreground focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:outline-ring';

interface SortHeadProps {
  readonly on: boolean;
  readonly ascending: boolean;
  readonly onSort: () => void;
  readonly rowSpan?: number;
  readonly className?: string;
  /** The column's key, which `ColumnHover` tints it by. */
  readonly col?: string | undefined;
  /** What the column claims, behind an information button beside its name. */
  readonly info?: ReactNode;
  /** Its name, which the information button is named by too. */
  readonly name: string;
  /** Its unit, on a line under the name, in the words' case. */
  readonly unit?: string | undefined;
}

/**
 * A head the table can be put in order by: pressing it asks for its order, and again for the
 * reverse. `ascending` says which way the table runs when it's in this column's order, or would
 * on the first press. Its name, arrow and information button are on one line, and a unit, where
 * it has one, on a quiet line under them.
 */
export function SortHead({
  on,
  ascending,
  onSort,
  rowSpan,
  className,
  col,
  info,
  name,
  unit,
}: SortHeadProps) {
  return (
    <TableHead
      rowSpan={rowSpan}
      data-col={col}
      aria-sort={on ? (ascending ? 'ascending' : 'descending') : undefined}
      className={cn('align-bottom', on && 'text-foreground', className)}
    >
      <span className="inline-flex items-center gap-1">
        <button type="button" onClick={onSort} className={sortButton}>
          {name}
          <SortArrow on={on} ascending={ascending} />
        </button>
        {info !== undefined && (
          <Info label={`About ${name}`} className="-mr-[5px] normal-case">
            {info}
          </Info>
        )}
      </span>
      {unit !== undefined && (
        <span className="block pb-1.5 text-caption font-normal normal-case opacity-70">{unit}</span>
      )}
    </TableHead>
  );
}

interface TableCardProps {
  /** The heading's id, which names the section for a screen reader. */
  readonly id: string;
  readonly title: ReactNode;
  /** What switches the table's view, beside its name. */
  readonly controls?: ReactNode;
  readonly action?: ReactNode;
  readonly footer?: ReactNode;
  readonly children: ReactNode;
}

/**
 * A table as the Scores page draws one: inside a card, under a bar that names it, with what it
 * holds or what to do on the bar's right and a line of notes at its foot. It clips rather than
 * hides what spills, so a sticky head inside still holds against the window.
 */
export function TableCard({ id, title, controls, action, footer, children }: TableCardProps) {
  return (
    <Card render={<section aria-labelledby={id} />} className="min-w-0 gap-0 overflow-clip py-0">
      <div className="flex min-h-14 flex-col gap-2 border-b bg-muted/60 px-(--card-spacing) py-3 sm:flex-row sm:items-center">
        <h2 id={id} className="min-w-0 flex-1 text-h4">
          {title}
        </h2>
        {controls !== undefined && <div className="flex shrink-0 items-center">{controls}</div>}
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

interface BackLinkProps {
  readonly href: string;
  readonly onClick?: () => void;
  readonly children: ReactNode;
}

/** The way back to a page this one is part of, set apart from the title under it. */
export function BackLink({ href, onClick, children }: BackLinkProps) {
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
