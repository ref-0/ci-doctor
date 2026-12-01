import { cn } from '@ref0/ui/lib';

import { dateWords, minutesWords } from '../reports/report-words';
import { toneOf } from '../reports/score-ring';
import { type Adoption, datePlaces, type HistoryReport, minutesScale, type Scale } from './history';

/** The plot's height in pixels, above its dates. */
const HEIGHT = 160;

/** A place along or up the plot as a CSS length, `share` of the way. */
const along = (share: number) => `${(share * 100).toFixed(2)}%`;

/** How a label at `x` sits: centred, or held inside the plot at its ends. */
const labelShift = (x: number) => {
  if (x <= 0.02) return 'translateX(0)';

  return x >= 0.98 ? 'translateX(-100%)' : 'translateX(-50%)';
};

/** A series on a plot: its name, its role's classes, and its values by date, none where unmeasured. */
export interface Series {
  readonly name: string;
  readonly line: string;
  readonly dot: string;
  readonly values: ReadonlyArray<number | null>;
  /** Each value's dot colour, by score, where the series is a score. */
  readonly toned?: boolean;
}

/** One plot, the history page's and the report's Cost card's: its gridlines and ticks, each series' line and dots, the adoption marked, and the dates under it. */
export function Plot({
  label,
  scale,
  series,
  dates,
  adoption,
  tick,
}: {
  readonly label: string;
  readonly scale: Scale;
  readonly series: ReadonlyArray<Series>;
  readonly dates: ReadonlyArray<string>;
  readonly adoption: ReadonlyArray<Adoption>;
  readonly tick: (value: number) => string;
}) {
  const xs = datePlaces(dates);
  const up = (value: number) => 1 - value / scale.top;
  const first = dates[0];
  const last = dates.at(-1);
  const adopted = adoption.flatMap((sign) =>
    first === undefined || last === undefined || sign.firstSeen < first || sign.firstSeen > last
      ? []
      : [sign.firstSeen],
  );

  return (
    <figure className="m-0 flex min-w-0 flex-col gap-2" aria-label={label}>
      <div className="flex">
        <div className="relative w-9 shrink-0" style={{ height: HEIGHT }} aria-hidden="true">
          {scale.ticks.map((value) => (
            <span
              key={value}
              className="absolute right-2 -translate-y-1/2 font-mono text-mono-s text-muted-foreground tabular-nums"
              style={{ top: along(up(value)) }}
            >
              {tick(value)}
            </span>
          ))}
        </div>
        <div className="relative mx-3 min-w-0 flex-1" style={{ height: HEIGHT }} aria-hidden="true">
          {scale.ticks.map((value) => (
            <span
              key={value}
              className="absolute inset-x-0 h-px bg-border"
              style={{ top: along(up(value)) }}
            />
          ))}
          {adopted.map((date) => (
            <span
              key={date}
              className="absolute inset-y-0 w-0 border-l border-dashed border-foreground"
              style={{ left: along(xs[dates.indexOf(date)] ?? 0) }}
            />
          ))}
          <svg
            className="absolute inset-0 size-full overflow-visible"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
          >
            {series.map((each) => {
              const points = each.values.flatMap((value, i) =>
                value === null ? [] : [`${(xs[i] ?? 0) * 100},${up(value) * 100}`],
              );

              return (
                <polyline
                  key={each.name}
                  points={points.join(' ')}
                  fill="none"
                  strokeWidth={2}
                  vectorEffect="non-scaling-stroke"
                  className={each.line}
                />
              );
            })}
          </svg>
          {series.map((each) =>
            each.values.map((value, i) =>
              value === null ? null : (
                <span
                  key={`${each.name}-${dates[i]}`}
                  className={cn(
                    'absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card',
                    each.toned === true ? 'bg-(--tone)' : each.dot,
                  )}
                  style={{
                    left: along(xs[i] ?? 0),
                    top: along(up(value)),
                    ...toneOf(value),
                  }}
                />
              ),
            ),
          )}
        </div>
      </div>
      <div className="relative mr-3 ml-12 h-5" aria-hidden="true">
        {dates.map((date, i) => (
          <span
            key={date}
            className="absolute top-0 font-mono text-mono-s whitespace-nowrap text-muted-foreground"
            style={{ left: along(xs[i] ?? 0), transform: labelShift(xs[i] ?? 0) }}
          >
            {dateWords(date)}
          </span>
        ))}
      </div>
    </figure>
  );
}

/** A series' name in its key, beside its mark. */
function Key({ series }: { readonly series: ReadonlyArray<Series> }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-body-s text-muted-foreground">
      {series.map((each) => (
        <li key={each.name} className="flex items-center gap-1.5">
          <span aria-hidden="true" className={cn('h-0.5 w-3 rounded-[1px]', each.dot)} />
          {each.name}
        </li>
      ))}
    </ul>
  );
}

/**
 * The repo's score and PR wait over time, one point a date: its score, 0 to 100, each dot in its
 * score's colour, and its wait's p50 and p90 in minutes, the adoption dashed where it's known.
 */
export function HistoryChart({
  points,
  adoption,
}: {
  readonly points: ReadonlyArray<HistoryReport>;
  readonly adoption: ReadonlyArray<Adoption>;
}) {
  const dates = points.map((point) => point.date);
  const scores: Series = {
    name: 'Score',
    line: 'stroke-chart-quiet',
    dot: 'bg-chart-quiet',
    values: points.map((point) => point.score),
    toned: true,
  };
  const waits: ReadonlyArray<Series> = [
    {
      name: 'p50',
      line: 'stroke-chart-1',
      dot: 'bg-chart-1',
      values: points.map((point) => point.waitP50),
    },
    {
      name: 'p90',
      line: 'stroke-chart-2',
      dot: 'bg-chart-2',
      values: points.map((point) => point.waitP90),
    },
  ];
  const minutes = waits.flatMap((each) =>
    each.values.flatMap((value) => (value === null ? [] : [value])),
  );
  const scoreWords = points
    .map((point) => `${dateWords(point.date)} ${point.score ?? 'unscored'}`)
    .join(', ');
  const waitWords = points
    .map((point) =>
      point.waitP50 === null
        ? `${dateWords(point.date)} unmeasured`
        : `${dateWords(point.date)} ${minutesWords(point.waitP50)}`,
    )
    .join(', ');

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-body-m font-medium">Score</h3>
          <p className="text-body-s text-muted-foreground">
            Out of 100, each dot in its score&rsquo;s colour.
          </p>
        </div>
        <Plot
          label={`Score by date: ${scoreWords}.`}
          scale={{ top: 100, ticks: [0, 50, 100] }}
          series={[scores]}
          dates={dates}
          adoption={adoption}
          tick={(value) => `${value}`}
        />
      </div>
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h3 className="text-body-m font-medium">PR wait</h3>
          <p className="text-body-s text-muted-foreground">
            Minutes from a push to its last check.
          </p>
        </div>
        <Plot
          label={`PR wait p50 by date: ${waitWords}.`}
          scale={minutesScale(minutes)}
          series={waits}
          dates={dates}
          adoption={adoption}
          tick={(value) => `${value}`}
        />
        <Key series={waits} />
      </div>
    </div>
  );
}
