import { cn } from '@ref0/ui/lib';
import type { CSSProperties, ReactNode } from 'react';

interface InsetTileProps {
  readonly as?: 'div' | 'li';
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly children: ReactNode;
}

/**
 * The site's inset tile: a gray well with a hairline edge, under a key number, a fix list, one side
 * of a before and after, or a grade. A `div`, or an `li` in a list; each place sets its own padding
 * and layout through `className`.
 */
export function InsetTile({ as: Element = 'div', className, style, children }: InsetTileProps) {
  return (
    <Element
      className={cn('rounded-md bg-muted/60 inset-ring inset-ring-border', className)}
      style={style}
    >
      {children}
    </Element>
  );
}

interface TileLabelProps {
  readonly as?: 'span' | 'p';
  readonly className?: string;
  readonly children: ReactNode;
}

/** A tile's label, in small mono capitals, muted: a `span`, or a `p` where it leads a block. */
export function TileLabel({ as: Element = 'span', className, children }: TileLabelProps) {
  return (
    <Element className={cn('font-mono text-label uppercase text-muted-foreground', className)}>
      {children}
    </Element>
  );
}
