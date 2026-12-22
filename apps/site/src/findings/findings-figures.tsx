import { BarListBar, Readout } from '@ref0/ui';
import { countOf } from '@ref0/ui/lib';
import { type ReactNode, useState } from 'react';

import {
  isDecade,
  type LogAxis,
  minutesAxis,
  minutesTick,
  placeOn,
  tickShift,
} from '../reports/peer-scales';
import { toneOf } from '../reports/peer-tone';
import { minutesWords } from '../reports/report-words';
import {
  type Bin,
  type Dot,
  type Figure,
  gapOf,
  type Pair,
  percent,
  type Range,
  type ScoreBin,
  type Share,
  SMALL,
} from './findings';

/** A place along an axis as a CSS length, `share` of the way. */
const along = (share: number) => `${(share * 100).toFixed(2)}%`;

/** A share of a whole, in words with its counts: "82% · 257 of 313". */
const shareParts = (count: number, of: number) => [
  percent(of === 0 ? 0 : count / of),
  `${count} of ${of}`,
];

interface CaptionProps {
  readonly children: ReactNode;
}

/** The readout under a figure: what's pointed at, or what the figure holds. */
function Caption({ children }: CaptionProps) {
  return (
    <figcaption className="min-h-5 font-mono text-mono-s text-muted-foreground tabular-nums">
      {children}
    </figcaption>
  );
}

/** Where `minutes` sits across a plot, slowest on the left and fastest on the right. */
const fromSlow = (axis: LogAxis, minutes: number) => 1 - placeOn(axis, minutes);

interface MinuteTicksProps {
  readonly axis: LogAxis;
  readonly every?: boolean;
  readonly className?: string;
}

/**
 * A log axis's round minutes, under a plot, the most on the left: the first reads on from its mark, the last up to it.
 * A phone keeps only the decades unless `every` says to keep them all.
 */
function MinuteTicks({ axis, every = false, className }: MinuteTicksProps) {
  return (
    <div
      aria-hidden
      className={`relative h-4 font-mono text-mono-s text-muted-foreground tabular-nums ${className ?? ''}`}
    >
      {axis.ticks.map((tick, index) => (
        <span
          key={tick}
          className={`absolute top-0 ${every || isDecade(tick) ? '' : 'max-sm:hidden'}`}
          style={{
            left: along(fromSlow(axis, tick)),
            transform: tickShift(axis.ticks.length - 1 - index, axis.ticks.length),
          }}
        >
          {minutesTick(tick)}
        </span>
      ))}
    </div>
  );
}

/** The score's bands, as the colour turns: under 50, 50 to 74, and 75 up. */
const bands = [
  { name: 'Under 50', from: 0, to: 50 },
  { name: '50–74', from: 50, to: 75 },
  { name: '75 and up', from: 75, to: 100 },
] as const;

interface ScoresProps {
  readonly bins: ReadonlyArray<ScoreBin>;
}

/**
 * Scores in bars of 5 points, each in its score's colour, the bands under them with their counts.
 * Pointing at a bar names its scores and count.
 */
function Scores({ bins }: ScoresProps) {
  const [pointed, setPointed] = useState<ScoreBin | undefined>(undefined);
  const most = Math.max(1, ...bins.map((bin) => bin.repos));
  const n = bins.reduce((sum, bin) => sum + bin.repos, 0);

  return (
    <figure
      className="m-0 flex flex-col gap-2"
      aria-label={`Scores of ${countOf(n, 'repo', 'repos')}, in bars of 5 points: ${bands
        .map(
          (band) =>
            `${band.name} ${bins.reduce((sum, bin) => sum + (bin.from >= band.from && bin.from < band.to ? bin.repos : 0), 0)}`,
        )
        .join(', ')}.`}
    >
      <div
        aria-hidden
        className="flex h-44 items-end gap-0.5"
        onPointerLeave={() => setPointed(undefined)}
      >
        {bins.map((bin) => (
          <span
            key={bin.from}
            className="flex h-full flex-1 items-end"
            onPointerEnter={() => setPointed(bin)}
          >
            <span
              className="w-full rounded-t-xs bg-(--tone) transition-opacity data-dim:opacity-40"
              data-dim={pointed !== undefined && pointed !== bin ? '' : undefined}
              style={{
                ...toneOf(bin.from + 2),
                height: bin.repos === 0 ? 0 : `max(2px, ${along(bin.repos / most)})`,
              }}
            />
          </span>
        ))}
      </div>
      <div aria-hidden className="flex gap-0.5 border-t border-border pt-2">
        {bands.map((band) => (
          <span
            key={band.name}
            className="flex flex-col gap-0.5 font-mono text-mono-s tabular-nums"
            style={{ flex: (band.to - band.from) / 5 }}
          >
            <span className="text-muted-foreground">{band.name}</span>
            <span>
              {countOf(
                bins.reduce(
                  (sum, bin) => sum + (bin.from >= band.from && bin.from < band.to ? bin.repos : 0),
                  0,
                ),
                'repo',
                'repos',
              )}
            </span>
          </span>
        ))}
      </div>
      <Caption>
        {pointed === undefined
          ? 'Point at a bar for its count.'
          : `Scores ${pointed.from}–${pointed.from === 95 ? 100 : pointed.from + 4}: ${countOf(pointed.repos, 'repo', 'repos')}`}
      </Caption>
    </figure>
  );
}

interface SizeNameProps {
  readonly range: Range;
}

/** A size class's name and count, and on a phone its median, which a wider screen sets at the row's end. */
function SizeName({ range }: SizeNameProps) {
  return (
    <span className="flex flex-col font-mono text-mono-s tabular-nums">
      <span>{range.size}</span>
      <span className="text-muted-foreground">{countOf(range.n, 'repo', 'repos')}</span>
      <span className="sm:hidden">{minutesWords(range.p50)}</span>
    </span>
  );
}

interface RangesProps {
  readonly ranges: ReadonlyArray<Range>;
  readonly thin: ReadonlyArray<{ readonly size: string; readonly n: number }>;
}

/**
 * Each size class's PR wait on one log axis of minutes, slower to faster: the middle half of its repos as a grey line, its
 * median as a blue dot and in words. A class of too few repos is named under it, not drawn.
 */
function Ranges({ ranges, thin }: RangesProps) {
  const axis = minutesAxis(ranges.flatMap((range) => [range.p25, range.p75]));

  return (
    <figure
      className="m-0 flex flex-col gap-3"
      aria-label={ranges
        .map(
          (range) =>
            `${range.size}, ${countOf(range.n, 'repo', 'repos')}: median ${minutesWords(range.p50)}, middle half ${minutesWords(range.p25)} to ${minutesWords(range.p75)}`,
        )
        .join('; ')}
    >
      <div
        aria-hidden
        className="grid grid-cols-[7rem_minmax(0,1fr)] items-center sm:grid-cols-[5.5rem_minmax(0,1fr)_7.5rem] gap-x-3 gap-y-4"
      >
        {ranges.map((range) => (
          <div key={range.size} className="contents">
            <SizeName range={range} />
            <div className="relative mx-1.5 h-6">
              <span className="absolute inset-x-0 top-1/2 h-px bg-border" />
              <span
                className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-foreground/35"
                style={{
                  left: along(fromSlow(axis, range.p75)),
                  width: along(fromSlow(axis, range.p25) - fromSlow(axis, range.p75)),
                }}
              />
              <span
                className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-card"
                style={{ left: along(fromSlow(axis, range.p50)) }}
              />
            </div>
            <span className="text-right font-mono text-mono-s tabular-nums max-sm:hidden">
              {minutesWords(range.p50)}
            </span>
          </div>
        ))}
        <span />
        <MinuteTicks axis={axis} every className="mx-1.5" />
        <span className="max-sm:hidden" />
      </div>
      <Caption>
        {[
          'Minutes, on a log scale, slower to faster',
          ...thin.map((row) => `${row.size}: ${countOf(row.n, 'repo', 'repos')}, too few to place`),
        ].join(' · ')}
      </Caption>
    </figure>
  );
}

/** The scatter's height, in pixels. */
const DOTS_HEIGHT = 320;

/** Where a score sits up the scatter, from 0 at its foot to 1 at 100. */
const up = (score: number) => Math.min(1, Math.max(0, score / 100));

interface DotsProps {
  readonly dots: ReadonlyArray<Dot>;
  readonly fast: number;
  readonly slow: number;
}

/**
 * Every repo as a dot, its PR wait p50 across on a log axis, faster to the right, and its score up, in its score's
 * colour; the fast and slow waits shaded, and the score's turns at 50 and 75 as dashed lines.
 * Pointing at a dot names its repo.
 */
function Dots({ dots, fast, slow }: DotsProps) {
  const [pointed, setPointed] = useState<Dot | undefined>(undefined);
  const axis = minutesAxis(dots.map((dot) => dot.wait));
  const fastAt = fromSlow(axis, fast);
  const slowAt = fromSlow(axis, slow);

  return (
    <figure
      className="m-0 flex flex-col gap-2"
      aria-label={`${countOf(dots.length, 'repo', 'repos')} by PR wait p50 and score, from ${minutesWords(Math.min(...dots.map((dot) => dot.wait)))} to ${minutesWords(Math.max(...dots.map((dot) => dot.wait)))}.`}
    >
      <div aria-hidden className="grid grid-cols-[2rem_minmax(0,1fr)] gap-x-2">
        <div
          className="relative font-mono text-mono-s text-muted-foreground tabular-nums"
          style={{ height: DOTS_HEIGHT }}
        >
          {[100, 75, 50, 0].map((score) => (
            <span
              key={score}
              className="absolute right-0 -translate-y-1/2"
              style={{ top: along(1 - up(score)) }}
            >
              {score}
            </span>
          ))}
        </div>
        <div
          className="relative border-b border-l border-border"
          style={{ height: DOTS_HEIGHT }}
          onPointerLeave={() => setPointed(undefined)}
        >
          <span
            className="absolute inset-y-0 left-0 bg-muted/60"
            style={{ width: along(slowAt) }}
          />
          <span
            className="absolute inset-y-0 right-0 bg-muted/60"
            style={{ left: along(fastAt) }}
          />
          <span className="absolute bottom-2 left-2 font-mono text-mono-s text-muted-foreground">
            {slow} min or more
          </span>
          <span className="absolute right-2 bottom-2 font-mono text-mono-s text-muted-foreground">
            {fast} min or less
          </span>
          {[75, 50].map((score) => (
            <span
              key={score}
              className="absolute inset-x-0 border-t border-dashed border-border"
              style={{ top: along(1 - up(score)) }}
            />
          ))}
          {dots.map((dot) => (
            <span
              key={dot.repo}
              className="absolute flex size-3 -translate-x-1/2 -translate-y-1/2 items-center justify-center"
              style={{ left: along(fromSlow(axis, dot.wait)), top: along(1 - up(dot.score)) }}
              onPointerEnter={() => setPointed(dot)}
            >
              <span
                className="size-2 rounded-full bg-(--tone) opacity-80 data-pointed:size-3 data-pointed:opacity-100 data-pointed:ring-2 data-pointed:ring-card"
                data-pointed={pointed === dot ? '' : undefined}
                style={toneOf(dot.score)}
              />
            </span>
          ))}
        </div>
        <span />
        <MinuteTicks axis={axis} className="mt-2" />
      </div>
      <Caption>
        {pointed === undefined ? (
          'PR wait p50 in minutes, on a log scale, slower to faster across; score up. Point at a dot for its repo.'
        ) : (
          <Readout
            parts={[
              <span key="repo" className="text-foreground">
                {pointed.repo}
              </span>,
              minutesWords(pointed.wait),
              `score ${pointed.score}`,
            ]}
          />
        )}
      </Caption>
    </figure>
  );
}

/** A ratio as the pairs' axis says it: "0.8×". */
const timesWords = (ratio: number) => `${Math.round(ratio * 100) / 100}×`;

/** The pairs' axis: from a tenth under the least median to a tenth over the most, 1× always on it. */
const ratioAxis = (pairs: ReadonlyArray<Pair>) => {
  const medians = pairs.flatMap((pair) => [pair.with.median, pair.without.median]);
  const low = Math.floor(Math.min(1, ...medians) * 10 - 1) / 10;
  const high = Math.ceil(Math.max(1, ...medians) * 10 + 1) / 10;

  return { low: Math.max(0, low), high };
};

/** A gap in words: "18% less", "17% more". */
const gapWords = (gap: number) => (gap >= 0 ? `${percent(gap)} less` : `${percent(-gap)} more`);

interface PairsProps {
  readonly pairs: ReadonlyArray<Pair>;
  readonly enough: number;
}

/**
 * Each practice as a row: its repos' median wait for their size with it, a blue dot, and without
 * it, a ring, on one axis with 1× marked, longer waits on the left and shorter on the right, and the gap between in words. A practice with too few
 * repos on a side is faint; a gap under `SMALL` is muted.
 */
function Pairs({ pairs, enough }: PairsProps) {
  const { low, high } = ratioAxis(pairs);
  const at = (ratio: number) => (high - ratio) / (high - low);
  const ticks = Array.from(
    { length: Math.floor((high - low) * 5) + 1 },
    (_, step) => Math.round((Math.ceil(low * 5) / 5 + step / 5) * 10) / 10,
  ).filter((tick) => tick <= high);

  return (
    <figure
      className="m-0 flex flex-col gap-3"
      aria-label={pairs
        .map(
          (pair) =>
            `${pair.name}: with it ${timesWords(pair.with.median)}, ${countOf(pair.with.n, 'repo', 'repos')}; without ${timesWords(pair.without.median)}, ${countOf(pair.without.n, 'repo', 'repos')}`,
        )
        .join('; ')}
    >
      <div
        aria-hidden
        className="flex flex-wrap gap-x-5 gap-y-1 font-mono text-mono-s text-muted-foreground"
      >
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-primary" /> With it
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-full ring-[1.5px] ring-foreground ring-inset" /> Without
        </span>
        <span>Faint: under {enough} repos on a side</span>
      </div>
      <div
        aria-hidden
        className="grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-x-4 gap-y-2 sm:grid-cols-[14rem_minmax(0,1fr)_5.5rem]"
      >
        {pairs.map((pair) => {
          const gap = gapOf(pair);
          const left = at(Math.max(pair.with.median, pair.without.median));
          const right = at(Math.min(pair.with.median, pair.without.median));

          return (
            <div
              key={pair.name}
              className="contents data-faint:*:opacity-45"
              data-faint={pair.enough ? undefined : ''}
            >
              <span className="col-span-2 truncate text-body-s sm:col-span-1">{pair.name}</span>
              <div className="relative mx-1.5 h-5">
                <span
                  className="absolute inset-y-0 border-l border-dashed border-border"
                  style={{ left: along(at(1)) }}
                />
                <span
                  className="absolute top-1/2 h-0.5 -translate-y-1/2 bg-foreground/30"
                  style={{ left: along(left), width: along(right - left) }}
                />
                <span
                  className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-card ring-[1.5px] ring-foreground ring-inset"
                  style={{ left: along(at(pair.without.median)) }}
                />
                <span
                  className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary"
                  style={{ left: along(at(pair.with.median)) }}
                />
              </div>
              <span
                className="flex flex-col text-right font-mono text-mono-s tabular-nums data-small:text-muted-foreground"
                data-small={Math.abs(gap) < SMALL ? '' : undefined}
              >
                <span>{gapWords(gap)}</span>
                <span className="text-muted-foreground">
                  {pair.with.n} / {pair.without.n}
                </span>
              </span>
            </div>
          );
        })}
        <span className="max-sm:hidden" />
        <div className="relative mx-1.5 h-4 font-mono text-mono-s text-muted-foreground tabular-nums">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute top-0 -translate-x-1/2"
              style={{ left: along(at(tick)) }}
            >
              {timesWords(tick)}
            </span>
          ))}
        </div>
        <span />
      </div>
      <Caption>
        The wait over what&rsquo;s usual for a repo&rsquo;s lines of code, slower to faster. Right:
        the gap, and repos with it / without.
      </Caption>
    </figure>
  );
}

interface SharesProps {
  readonly shares: ReadonlyArray<Share>;
}

/** Each practice as a bar as long as the share of repos it was found in, most common first. */
function Shares({ shares }: SharesProps) {
  return (
    <ul className="m-0 list-none gap-x-8 p-0 lg:columns-2">
      {shares.map((share) => (
        <li
          key={share.name}
          className="mb-1 grid break-inside-avoid grid-cols-[minmax(0,1fr)_3rem_6.5rem] items-center gap-x-3 font-mono text-mono-s tabular-nums"
        >
          <BarListBar share={share.read === 0 ? 0 : share.found / share.read} className="h-7">
            <span className="relative truncate px-2 font-sans text-body-s">{share.name}</span>
          </BarListBar>
          {shareParts(share.found, share.read).map((part, index) => (
            <span key={part} className={`text-right ${index === 1 ? 'text-muted-foreground' : ''}`}>
              {part}
            </span>
          ))}
        </li>
      ))}
    </ul>
  );
}

/** A marked bar's ink, the site's blue, stronger than the rest's grey: the bars the claim counts. */
const MARKED_OPACITY = 0.32;

interface BinsProps {
  readonly bins: ReadonlyArray<Bin>;
  readonly marked: number;
}

/**
 * Repos by a share, a bar a range in order, the bars the claim counts blue and the rest grey, each
 * with its count and share of the repos.
 */
function Bins({ bins, marked }: BinsProps) {
  const n = bins.reduce((sum, bin) => sum + bin.repos, 0);
  const most = Math.max(1, ...bins.map((bin) => bin.repos));
  const counted = bins.slice(marked).reduce((sum, bin) => sum + bin.repos, 0);

  return (
    <figure className="m-0 flex flex-col gap-2">
      <ul className="m-0 flex list-none flex-col gap-1 p-0">
        {bins.map((bin, index) => (
          <li
            key={bin.label}
            className="grid grid-cols-[minmax(0,1fr)_2.5rem_3rem] items-center gap-x-3 font-mono text-mono-s tabular-nums"
          >
            <BarListBar
              share={bin.repos / most}
              fill={index >= marked ? 'var(--primary)' : 'var(--foreground)'}
              opacity={index >= marked ? MARKED_OPACITY : 0.12}
              className="h-7"
            >
              <span className="relative truncate px-2">{bin.label}</span>
            </BarListBar>
            <span className="text-right">{bin.repos}</span>
            <span className="text-right text-muted-foreground">
              {percent(n === 0 ? 0 : bin.repos / n)}
            </span>
          </li>
        ))}
      </ul>
      <Caption>
        Blue: the claim&rsquo;s {counted} of {n}
      </Caption>
    </figure>
  );
}

interface FindingFigureProps {
  readonly figure: Figure;
}

/** A finding's figure, by its kind. */
export function FindingFigure({ figure }: FindingFigureProps) {
  switch (figure.kind) {
    case 'scores':
      return <Scores bins={figure.bins} />;
    case 'ranges':
      return <Ranges ranges={figure.ranges} thin={figure.thin} />;
    case 'dots':
      return <Dots dots={figure.dots} fast={figure.fast} slow={figure.slow} />;
    case 'pairs':
      return <Pairs pairs={figure.pairs} enough={figure.enough} />;
    case 'shares':
      return <Shares shares={figure.shares} />;
    case 'bins':
      return <Bins bins={figure.bins} marked={figure.marked} />;
  }
}

/** How much of a wide page's row a figure takes, of its 6 tracks: a third, a half or all of it. */
export const spanOf = (figure: Figure) => {
  switch (figure.kind) {
    case 'bins':
      return 'lg:col-span-2';
    case 'scores':
    case 'ranges':
      return 'lg:col-span-3';
    default:
      return 'lg:col-span-6';
  }
};
