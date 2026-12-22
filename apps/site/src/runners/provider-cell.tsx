import { cn } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { RunnerMark } from './runner-mark';
import { GITHUB, type Runner } from './runners';
import { stickyFirst } from './table-card';

/** A cell held at the table's left, on the card's ground, and on the row's tint while it's hovered. */
export const heldCell = cn(
  stickyFirst,
  'bg-card group-hover/row:bg-[color-mix(in_oklab,var(--color-accent)_60%,var(--color-card))]',
);

interface ProviderCellProps {
  readonly runner: Runner;
  readonly picked?: boolean;
  /** True once as many are picked as go side by side, so no more can be. */
  readonly full?: boolean;
  /** Where a row can be picked to compare, what a press on its box does; without it, no box. */
  readonly onPick?: ((picked: boolean) => void) | undefined;
  readonly quiet?: boolean;
  readonly beside?: ReactNode;
  readonly detail?: ReactNode;
}

/**
 * A row's provider, held at the table's left: a box that picks it to compare, where it can be,
 * then its mark and name, leading to its page, GitHub's own named as what the others are set
 * against. `quiet` draws its name in the muted ink, for a provider listed without numbers.
 * `beside` follows the name on its line, quietly, and `detail` is a second line under the
 * name, lined up with it, in the Baseline's place: such as the size of the runner a row is of.
 */
export function ProviderCell({
  runner,
  picked = false,
  full = false,
  onPick,
  quiet = false,
  beside,
  detail,
}: ProviderCellProps) {
  const link = (
    <a
      href={`/runners/${runner.id}`}
      className={cn(
        'group/name flex w-fit items-center gap-2.5 font-medium',
        quiet && 'font-normal text-muted-foreground hover:text-foreground',
      )}
    >
      <RunnerMark id={runner.id} />
      <span className="flex flex-col">
        <span className="underline-offset-[0.15em] group-hover/name:underline">{runner.name}</span>
        {runner.name === GITHUB && detail === undefined && (
          <span className="text-caption font-normal text-muted-foreground">Baseline</span>
        )}
      </span>
    </a>
  );

  return (
    <th
      scope="row"
      className={cn(
        'px-3 text-left font-normal whitespace-nowrap',
        detail === undefined ? 'py-2' : 'py-1.5',
        heldCell,
      )}
    >
      <span className={cn('flex gap-2.5', detail === undefined ? 'items-center' : 'items-start')}>
        {onPick !== undefined && (
          <input
            type="checkbox"
            aria-label={`Compare ${runner.name}`}
            checked={picked}
            disabled={full && !picked}
            onChange={(event) => onPick(event.currentTarget.checked)}
            className={cn(
              'size-3.5 shrink-0 cursor-pointer accent-foreground disabled:cursor-default disabled:opacity-40',
              detail !== undefined && 'mt-[3px]',
            )}
          />
        )}
        {detail === undefined ? (
          link
        ) : (
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex items-center gap-2">
              {link}
              {beside}
            </span>
            <span className="pl-[calc(--spacing(5)+--spacing(2.5))]">{detail}</span>
          </span>
        )}
      </span>
    </th>
  );
}
