import { DownIcon, WarnIcon } from '@ref0/ui/icons';
import { cn } from '@ref0/ui/lib';

import { bandOf } from './score-parts';

/** How much a reading needs looking at: worth watching, or a problem. */
export type Concern = 'watch' | 'problem';

/** A measure's concern by its points: worth watching from 50 to 75, a problem under; none from 75 or unmeasured. */
export const concernOfPoints = (points: number | null | undefined): Concern | undefined => {
  if (points === null || points === undefined) return undefined;

  return { good: undefined, fair: 'watch' as const, poor: 'problem' as const }[bandOf(points)];
};

/** Each concern's words, for a screen reader. */
const concernWords: Readonly<Record<Concern, string>> = {
  watch: 'Worth a look',
  problem: 'Needs fixing',
};

/** Each concern's colour as a fill, for a bar. */
export const concernFill: Readonly<Record<Concern, string>> = {
  watch: 'bg-attention',
  problem: 'bg-conflict',
};

interface ConcernMarkProps {
  readonly concern: Concern;
  readonly className?: string;
}

/**
 * A concern's mark: an amber warning for one worth watching, a red down arrow for a problem, so the
 * two differ by shape as well as colour. A screen reader hears its words.
 */
export function ConcernMark({ concern, className }: ConcernMarkProps) {
  const Icon = concern === 'watch' ? WarnIcon : DownIcon;

  return (
    <span className={cn('inline-flex shrink-0', className)}>
      <Icon
        aria-hidden="true"
        className={cn('size-4', concern === 'watch' ? 'text-attention' : 'text-conflict')}
      />
      <span className="sr-only">{concernWords[concern]}:</span>
    </span>
  );
}
