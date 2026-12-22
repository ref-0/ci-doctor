import { cn } from '@ref0/ui/lib';
import { type CSSProperties, type ReactNode, useLayoutEffect, useRef, useState } from 'react';

import { amountAxis, isDecade, type LogAxis, placeOn, tickShift } from './reports/peer-scales';
import { placeNames, type Side } from './scatter-places';

/** One dot: whose it is, its two amounts and whether it's the page's own, whose name shows unpointed. */
export interface ScatterPoint {
  readonly key: string;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  /** The page's own, drawn larger in `tone`'s colour, or the site's blue without one. */
  readonly marked: boolean;
  /** What's drawn in place of the dot, such as a provider's logo, ringed in `tone` where marked. */
  readonly mark?: ReactNode;
}

/** One of a scatter's axes: what it measures, an amount in words and an amount as its ticks say it. */
export interface ScatterAxis {
  readonly name: string;
  readonly words: (value: number) => string;
  readonly tick: (value: number) => string;
}

/** A place along an axis as a CSS length, `share` of the way. */
const along = (share: number) => `${(share * 100).toFixed(2)}%`;

/**
 * Where each side puts a name, against its dot's box of 24 px: beside it, a pixel off; over or
 * under it, from 6 px left of its centre, 8 px off. `placeNames` lays them out by the same lengths.
 */
const nameAt: Record<Exclude<Side, 'none'>, string> = {
  right: 'top-1/2 left-full ml-px -translate-y-1/2',
  left: 'top-1/2 right-full mr-px -translate-y-1/2',
  above: 'bottom-[calc(100%-4px)] left-1.5',
  below: 'top-[calc(100%-4px)] left-1.5',
};

/** Past this share of the way across, a name reads best on its dot's left. */
const LEFT_FROM = 0.75;

/** Where the pointed dot's tooltip sits: under it near the top, and kept inside the plot at either side. */
const tipAt = (across: number, up: number) =>
  cn(
    up > 0.7 ? 'top-full mt-1' : 'bottom-full mb-1',
    across < 0.25 ? 'left-0' : across > 0.75 ? 'right-0' : 'left-1/2 -translate-x-1/2',
  );

interface XTicksProps {
  readonly axis: LogAxis;
  readonly words: (value: number) => string;
}

/** The ticks under the plot, as `MinuteTicks` lays them: the first reads on from its mark, the last up to it. */
function XTicks({ axis, words }: XTicksProps) {
  return (
    <div
      aria-hidden
      className="relative mt-2 h-4 font-mono text-mono-s text-muted-foreground tabular-nums"
    >
      {axis.ticks.map((tick, index) => (
        <span
          key={tick}
          className={cn(
            'absolute top-0 whitespace-nowrap',
            !isDecade(tick) && axis.ticks.length > 4 && 'max-sm:hidden',
          )}
          style={{
            left: along(placeOn(axis, tick)),
            transform: tickShift(index, axis.ticks.length),
          }}
        >
          {words(tick)}
        </span>
      ))}
    </div>
  );
}

interface ScatterProps {
  readonly label: string;
  readonly points: ReadonlyArray<ScatterPoint>;
  readonly x: ScatterAxis;
  readonly y: ScatterAxis;
  readonly tone?: CSSProperties;
  /** What less of both means, such as "Cheaper and faster": a note under the plot says it, pointing to that corner. */
  readonly best?: string;
}

/**
 * Two amounts of each point as a dot, both on log scales, less of each toward the bottom left:
 * round values ruled faintly, the page's own dot larger and coloured, its name beside it
 * where it covers the fewest dots. A point with a `mark` draws it in place of its dot. Pointing at one names it and gives both
 * amounts in a tooltip beside it. For the eye: `label` and the table beside it say the same for a
 * screen reader. With `best`, a note under the x axis points to the bottom left corner and says what less
 * of both means, out of the plot so no point covers it. Fewer than two points draw nothing.
 */
export function Scatter({ label, points, x, y, tone, best }: ScatterProps) {
  const [pointed, setPointed] = useState<ScatterPoint | undefined>(undefined);
  const [sides, setSides] = useState<ReadonlyMap<string, Side>>(new Map());
  const plot = useRef<HTMLDivElement>(null);
  const names = useRef(new Map<string, HTMLElement>());

  const xAxis = amountAxis(points.map((point) => point.x));
  const yAxis = amountAxis(points.map((point) => point.y));
  /**
   * The tick column fits its longest tick, so the plot starts as far left as it can. On a phone it
   * takes no room: each tick sits inside the plot, over its rule's left end.
   */
  const tickWidth: CSSProperties & { readonly '--ticks': string } = {
    '--ticks': `${Math.max(...yAxis.ticks.map((tick) => y.tick(tick).length))}ch`,
  };
  const drawn = points.toSorted((a, b) => Number(a.marked) - Number(b.marked));
  /** What the names' places hang on, so a caller's new array of the same points places nothing again. */
  const layout = drawn
    .map((point) => [point.key, point.x, point.y, point.marked].join(' '))
    .join('\n');
  const placed = (point: ScatterPoint) => ({
    across: placeOn(xAxis, point.x),
    up: placeOn(yAxis, point.y),
  });

  useLayoutEffect(() => {
    const box = plot.current;
    if (box === null) return;

    const place = () => {
      const { width, height } = box.getBoundingClientRect();
      const spots = drawn.toReversed().map((point) => {
        const { across, up } = placed(point);

        return {
          key: point.key,
          cx: across * width,
          cy: (1 - up) * height,
          width: point.marked ? names.current.get(point.key)?.offsetWidth : undefined,
          prefers: across > LEFT_FROM ? ('left' as const) : ('right' as const),
          kept: point.marked,
        };
      });

      setSides(placeNames(spots, width, height));
    };

    const observer = new ResizeObserver(place);

    observer.observe(box);

    return () => observer.disconnect();
    // `layout` holds every input `place` reads.
  }, [layout]);

  if (points.length < 2) return null;

  return (
    <figure className="m-0 [--tone:var(--primary)]" style={tone} aria-label={label}>
      <div
        aria-hidden
        className="grid grid-cols-[0_minmax(0,1fr)] font-mono text-mono-s sm:grid-cols-[var(--ticks)_minmax(0,1fr)] sm:gap-x-2"
        style={tickWidth}
      >
        <div className="relative h-56 text-muted-foreground tabular-nums sm:h-72">
          {yAxis.ticks.map((tick) => (
            <span
              key={tick}
              className={cn(
                'absolute left-1 -translate-y-[calc(100%+2px)] whitespace-nowrap sm:right-0 sm:left-auto sm:-translate-y-1/2',
                !isDecade(tick) && yAxis.ticks.length > 4 && 'max-sm:hidden',
              )}
              style={{ top: along(1 - placeOn(yAxis, tick)) }}
            >
              {y.tick(tick)}
            </span>
          ))}
        </div>
        <div
          ref={plot}
          className="relative h-56 border-b border-l border-border sm:h-72"
          onPointerLeave={() => setPointed(undefined)}
        >
          {yAxis.ticks.map((tick) => (
            <span
              key={tick}
              className="absolute inset-x-0 border-t border-dashed border-border/70"
              style={{ top: along(1 - placeOn(yAxis, tick)) }}
            />
          ))}
          {xAxis.ticks.map((tick) => (
            <span
              key={tick}
              className="absolute inset-y-0 border-l border-dashed border-border/70"
              style={{ left: along(placeOn(xAxis, tick)) }}
            />
          ))}
          {drawn.map((point) => {
            const { across, up } = placed(point);
            const isPointed = pointed === point;
            const prefers = across > LEFT_FROM ? 'left' : 'right';
            const side = sides.get(point.key) ?? 'none';

            return (
              <span
                key={point.key}
                className={cn(
                  'absolute flex size-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center',
                  isPointed && 'z-10',
                )}
                style={{ left: along(across), top: along(1 - up) }}
                onPointerEnter={() => setPointed(point)}
              >
                {point.mark === undefined ? (
                  <span
                    className={cn(
                      'rounded-full ring-2 ring-card transition-[width,height] duration-150',
                      point.marked ? 'size-3 bg-(--tone)' : 'size-2.5 bg-foreground/40',
                      isPointed && 'size-3.5 bg-foreground',
                      isPointed && point.marked && 'bg-(--tone)',
                    )}
                  />
                ) : (
                  <span
                    className={cn(
                      'flex rounded-md ring-2 transition-transform duration-150',
                      point.marked ? 'ring-(--tone)' : 'ring-card',
                      isPointed && 'scale-125',
                    )}
                  >
                    {point.mark}
                  </span>
                )}
                {point.marked && (
                  <span
                    ref={(name) => {
                      if (name === null) names.current.delete(point.key);
                      else names.current.set(point.key, name);
                    }}
                    className={cn(
                      'pointer-events-none absolute rounded-sm px-0.5 whitespace-nowrap leading-4',
                      nameAt[side === 'none' ? prefers : side],
                      (side === 'none' || isPointed) && 'invisible',
                      point.marked
                        ? 'bg-card font-medium text-foreground'
                        : 'text-muted-foreground',
                    )}
                  >
                    {point.name}
                  </span>
                )}
                {isPointed && (
                  <span
                    className={cn(
                      'pointer-events-none absolute z-20 flex flex-col rounded-md border bg-popover px-2 py-1 whitespace-nowrap text-popover-foreground tabular-nums shadow-md',
                      tipAt(across, up),
                    )}
                  >
                    <span className="font-medium">{point.name}</span>
                    <span className="text-muted-foreground">
                      {x.name} {x.words(point.x)} · {y.name} {y.words(point.y)}
                    </span>
                  </span>
                )}
              </span>
            );
          })}
        </div>
        <span />
        <XTicks axis={xAxis} words={x.tick} />
        {best !== undefined && (
          <>
            <span />
            <span className="mt-3 flex items-center gap-1 font-sans text-caption text-muted-foreground">
              <svg
                viewBox="0 0 12 12"
                className="size-3"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M10 2 2 10M2 4.5V10h5.5" />
              </svg>
              {best}
            </span>
          </>
        )}
      </div>
    </figure>
  );
}
