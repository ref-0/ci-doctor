import { Button } from '@ref0/ui';
import { ChevronDownIcon } from '@ref0/ui/icons';
import { cn } from '@ref0/ui/lib';
import { type ReactNode, useEffect, useRef, useState } from 'react';

/** How far past its last whole row a fold held to rows reaches, under the scrim: about a row's height. */
const PEEK_PX = 96;

interface FoldProps {
  /** The height it's held to, as a `max-h-*` class. */
  readonly height?: string;
  /** The table rows it shows whole, in place of `height`. */
  readonly rows?: number;
  /** The scrim's colour, as a `from-*` class: the ground it fades into. */
  readonly scrim?: string;
  readonly className?: string;
  readonly children: ReactNode;
}

/**
 * Content held to a height: past it, its first lines show under a scrim with Show more, centred at
 * its foot, and Show less once it's open. Content that fits shows whole, with neither. Held to
 * `rows`, it shows a table's first rows whole, whatever their height, and the next under the scrim.
 */
export function Fold({
  height = 'max-h-80',
  rows,
  scrim = 'from-card',
  className,
  children,
}: FoldProps) {
  const [open, setOpen] = useState(false);
  const [overflows, setOverflows] = useState(true);
  const [heldPx, setHeldPx] = useState<number>();
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const shown = body.current;
    if (shown === null || open) return;

    const measure = () => {
      const last = rows === undefined ? undefined : shown.querySelectorAll('tbody tr')[rows - 1];
      const held =
        last === undefined
          ? undefined
          : last.getBoundingClientRect().bottom - shown.getBoundingClientRect().top + PEEK_PX;

      setHeldPx(held);
      setOverflows(shown.scrollHeight > (held ?? shown.clientHeight) + 1);
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(shown);

    return () => observer.disconnect();
  }, [open, rows]);

  return (
    <div className={cn('flex flex-col', className)}>
      <div className="relative">
        <div
          ref={body}
          className={cn(
            'flex flex-col gap-5',
            !open && 'overflow-hidden',
            !open && heldPx === undefined && height,
          )}
          style={!open && heldPx !== undefined ? { maxHeight: heldPx } : undefined}
        >
          {children}
        </div>
        {!open && overflows && (
          <div
            className={cn(
              'absolute inset-x-0 bottom-0 flex h-28 items-end justify-center bg-linear-to-t from-30% to-transparent pb-4',
              scrim,
            )}
          >
            <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
              Show more
              <ChevronDownIcon data-icon="inline-end" />
            </Button>
          </div>
        )}
      </div>
      {open && overflows && (
        <div className="flex justify-center pt-3">
          <Button variant="ghost" size="sm" onClick={() => setOpen(false)}>
            Show less
          </Button>
        </div>
      )}
    </div>
  );
}
