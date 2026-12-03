import { Readout } from '@ref0/ui';
import { cn } from '@ref0/ui/lib';
import { type CSSProperties, useLayoutEffect, useRef, useState } from 'react';

import { amountAxis, isDecade, type LogAxis, placeOn, tickShift } from './reports/peer-scales';
import { placeNames, type Side } from './scatter-places';

/** One dot: whose it is, its two amounts, whether it's the page's own and whether its name shows unpointed. */
export interface ScatterPoint {
  readonly key: string;
  readonly name: string;
  readonly x: number;
  readonly y: number;
  /** The page's own, drawn larger in `tone`'s colour, or the site's blue without one. */
  readonly marked: boolean;
  /** Its name shows beside it before it's pointed at, where it has room. */
  readonly labeled: boolean;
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

/** The ticks under the plot, as `MinuteTicks` lays them: the first reads on from its mark, the last up to it. */
function XTicks({
  axis,
  words,
}: {
  readonly axis: LogAxis;
  readonly words: (value: number) => string;
}) {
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

/**
 * Two amounts of each point as a dot, both on log scales, less of each toward the bottom left:
 * round values ruled faintly, the page's own dot larger and coloured, and the names of `labeled`
 * dots beside them, the own one's first, each where it covers no other name or dot, or left out.
 * Pointing at a dot names it and gives both amounts under the plot. For the eye: `label` and the
 * table beside it say the same for a screen reader. Fewer than two points draw nothing.
 */
export function Scatter({
  label,
  points,
  x,
  y,
  hint,
  tone,
}: {
  readonly label: string;
  readonly points: ReadonlyArray<ScatterPoint>;
  readonly x: ScatterAxis;
  readonly y: ScatterAxis;
  /** What the caption says while nothing is pointed at. */
  readonly hint: string;
  readonly tone?: CSSProperties;
}) {
  const [pointed, setPointed] = useState<ScatterPoint | undefined>(undefined);
  const [sides, setSides] = useState<ReadonlyMap<string, Side>>(new Map());
  const plot = useRef<HTMLDivElement>(null);
  const names = useRef(new Map<string, HTMLElement>());

  const xAxis = amountAxis(points.map((point) => point.x));
  const yAxis = amountAxis(points.map((point) => point.y));
  const drawn = points.toSorted((a, b) => Number(a.marked) - Number(b.marked));
  /** What the names' places hang on, so a caller's new array of the same points places nothing again. */
  const layout = drawn
    .map((point) => [point.key, point.x, point.y, point.marked, point.labeled].join(' '))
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
        const shown = point.marked || point.labeled;

        return {
          key: point.key,
          cx: across * width,
          cy: (1 - up) * height,
          width: shown ? names.current.get(point.key)?.offsetWidth : undefined,
          prefers: across > LEFT_FROM ? ('left' as const) : ('right' as const),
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
    <figure
      className="m-0 flex flex-col gap-2 [--tone:var(--primary)]"
      style={tone}
      aria-label={label}
    >
      <div aria-hidden className="grid grid-cols-[3.5rem_minmax(0,1fr)] gap-x-2">
        <div className="relative h-56 font-mono text-mono-s text-muted-foreground tabular-nums sm:h-72">
          {yAxis.ticks.map((tick) => (
            <span
              key={tick}
              className={cn(
                'absolute right-0 -translate-y-1/2 whitespace-nowrap',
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
            const shown = side !== 'none' || isPointed;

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
                <span
                  className={cn(
                    'rounded-full ring-2 ring-card transition-[width,height] duration-150',
                    point.marked ? 'size-3 bg-(--tone)' : 'size-2.5 bg-foreground/40',
                    isPointed && 'size-3.5 bg-foreground',
                    isPointed && point.marked && 'bg-(--tone)',
                  )}
                />
                {(point.labeled || point.marked || isPointed) && (
                  <span
                    ref={(name) => {
                      if (name === null) names.current.delete(point.key);
                      else names.current.set(point.key, name);
                    }}
                    className={cn(
                      'pointer-events-none absolute rounded-sm px-0.5 whitespace-nowrap font-mono text-mono-s leading-4',
                      nameAt[side === 'none' ? prefers : side],
                      !shown && 'invisible',
                      isPointed && 'bg-card',
                      point.marked || isPointed
                        ? 'font-medium text-foreground'
                        : 'text-muted-foreground',
                    )}
                  >
                    {point.name}
                  </span>
                )}
              </span>
            );
          })}
        </div>
        <span />
        <XTicks axis={xAxis} words={x.tick} />
      </div>
      <figcaption className="min-h-5 font-mono text-mono-s text-muted-foreground tabular-nums">
        {pointed === undefined ? (
          hint
        ) : (
          <Readout
            parts={[
              <span key="name" className="text-foreground">
                {pointed.name}
              </span>,
              `${x.name} ${x.words(pointed.x)}`,
              `${y.name} ${y.words(pointed.y)}`,
            ]}
          />
        )}
      </figcaption>
    </figure>
  );
}
