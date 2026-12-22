import { cn } from '@ref0/ui/lib';

import { type Logo, logos } from './logos';

/** A mark's tile: beside a name in a row, or beside a page's title. */
const sizes = {
  row: 'size-5 rounded-md',
  page: 'size-9 rounded-lg',
} as const;

/** The tile under a mark with no ground of its own, the same in either theme so its colours read. */
const grounds: Readonly<Record<Logo['ground'], string>> = {
  own: '',
  light: 'bg-white',
  dark: 'bg-neutral-950',
};

/**
 * A tile's edge, drawn over the mark in a little of the text's ink: it closes a white tile on the
 * light page and a black one on the dark page, and is lost on the others, which need none.
 */
const edge =
  'relative after:absolute after:inset-0 after:rounded-[inherit] after:inset-ring after:inset-ring-foreground/15';

interface RunnerMarkProps {
  readonly id: string;
  readonly size?: keyof typeof sizes;
  readonly className?: string;
}

/**
 * A provider's own mark on a small square tile, which says who a row or a page is about. It's
 * beside the provider's name wherever it's drawn, so it says nothing to a screen reader. A provider
 * with no mark gets the empty tile, so names still line up.
 */
export function RunnerMark({ id, size = 'row', className }: RunnerMarkProps) {
  const logo = logos.get(id);

  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden',
        edge,
        sizes[size],
        logo === undefined ? 'bg-muted' : grounds[logo.ground],
        className,
      )}
    >
      {logo !== undefined && (
        <img
          src={logo.src}
          alt=""
          decoding="async"
          className={logo.ground === 'own' ? 'size-full object-cover' : 'size-[72%] object-contain'}
        />
      )}
    </span>
  );
}
