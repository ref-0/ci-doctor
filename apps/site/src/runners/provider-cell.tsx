import { cn } from '@ref0/ui/lib';

import { RunnerMark } from './runner-mark';
import { GITHUB, type Runner } from './runners';
import { stickyFirst } from './table-card';

/** A cell held at the table's left, on the card's ground, and on the row's tint while it's hovered. */
export const heldCell = cn(
  stickyFirst,
  'bg-card group-hover/row:bg-[color-mix(in_oklab,var(--color-accent)_60%,var(--color-card))]',
);

/**
 * A row's provider, held at the table's left: a box that picks it to compare, then its mark and
 * name, leading to its page, GitHub's own named as what the others are set against. `quiet` draws
 * its name in the muted ink, for a provider listed without numbers.
 */
export function ProviderCell({
  runner,
  picked,
  full,
  onPick,
  quiet = false,
}: {
  readonly runner: Runner;
  readonly picked: boolean;
  /** True once as many are picked as go side by side, so no more can be. */
  readonly full: boolean;
  readonly onPick: (picked: boolean) => void;
  readonly quiet?: boolean;
}) {
  return (
    <th scope="row" className={cn('px-3 py-2 text-left font-normal whitespace-nowrap', heldCell)}>
      <span className="flex items-center gap-2.5">
        <input
          type="checkbox"
          aria-label={`Compare ${runner.name}`}
          checked={picked}
          disabled={full && !picked}
          onChange={(event) => onPick(event.currentTarget.checked)}
          className="size-3.5 shrink-0 cursor-pointer accent-foreground disabled:cursor-default disabled:opacity-40"
        />
        <a
          href={`/runners/${runner.id}`}
          className={cn(
            'group/name flex w-fit items-center gap-2.5 font-medium',
            quiet && 'font-normal text-muted-foreground hover:text-foreground',
          )}
        >
          <RunnerMark id={runner.id} />
          <span className="flex flex-col">
            <span className="underline-offset-[0.15em] group-hover/name:underline">
              {runner.name}
            </span>
            {runner.name === GITHUB && (
              <span className="text-caption font-normal text-muted-foreground">Baseline</span>
            )}
          </span>
        </a>
      </span>
    </th>
  );
}
