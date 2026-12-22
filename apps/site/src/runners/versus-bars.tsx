import { cn } from '@ref0/ui/lib';
import { Fragment } from 'react';

/** One side of a pair: whose it is, its amount, and its words. */
export interface Side {
  readonly name: string;
  readonly value: number;
  readonly words: string;
}

/** Which way an amount is better: lower, as a queue or a price, or higher, as a CPU's events. */
export type Better = 'lower' | 'higher';

/**
 * Each amount's place, best first, ties sharing one and the next skipping past them: [3, 4, 3, 12]
 * lower-better places [1, 3, 1, 4].
 */
export const placesOf = (values: ReadonlyArray<number>, better: Better) =>
  values.map(
    (value) =>
      1 + values.filter((other) => (better === 'lower' ? other < value : other > value)).length,
  );

/** A place as an ordinal: "1st", "2nd", "3rd", "4th", "11th", "21st". */
export const ordinalWords = (place: number) => {
  const suffix = { one: 'st', two: 'nd', few: 'rd', other: 'th', zero: 'th', many: 'th' }[
    new Intl.PluralRules('en-US', { type: 'ordinal' }).select(place)
  ];

  return `${place}${suffix}`;
};

interface VersusBarsProps {
  readonly ours: Side;
  readonly theirs: ReadonlyArray<Side>;
  readonly better?: Better;
}

/**
 * Amounts as bars on one scale, the largest the full width: the provider's in the site's blue and
 * each it's compared with in gray, each named on its left and given in words on its right, on one
 * grid so the tracks end together. The difference shows by length and reads in numbers. Given
 * which way is `better`, the bars run best first, each with its place before its name, so the
 * order reads at a glance; without it the provider's comes first. For the eye only: the words
 * around it say the same for a screen reader.
 */
export function VersusBars({ ours, theirs, better }: VersusBarsProps) {
  const sides = [ours, ...theirs].map((side, at) => ({ side, ours: at === 0 }));
  const most = Math.max(...sides.map(({ side }) => side.value));
  const places =
    better === undefined
      ? []
      : placesOf(
          sides.map(({ side }) => side.value),
          better,
        );
  const rows =
    better === undefined
      ? sides.map((each) => ({ ...each, place: undefined }))
      : sides
          .map((each, at) => ({ ...each, place: places[at] }))
          .toSorted((a, b) => (a.place ?? 0) - (b.place ?? 0));

  return (
    <div
      aria-hidden="true"
      className={cn(
        'grid items-center gap-x-2 gap-y-1.5 text-caption',
        better === undefined
          ? 'grid-cols-[4.5rem_minmax(0,1fr)_minmax(4.5rem,auto)]'
          : 'grid-cols-[1rem_4.5rem_minmax(0,1fr)_minmax(4.5rem,auto)]',
      )}
    >
      {rows.map(({ side, ours: isOurs, place }) => (
        <Fragment key={side.name}>
          {place !== undefined && (
            <span
              className={cn(
                'font-mono tabular-nums',
                place === 1 ? 'text-foreground' : 'text-muted-foreground',
              )}
            >
              {place}
            </span>
          )}
          <span className={cn('truncate', isOurs ? 'text-foreground' : 'text-muted-foreground')}>
            {side.name}
          </span>
          <span className="h-1.5 min-w-0 rounded-full bg-muted">
            <span
              className={cn(
                'block h-full rounded-full',
                isOurs ? 'bg-primary' : 'bg-foreground/30',
              )}
              style={{
                width: `${Math.max(2, most > 0 ? (side.value / most) * 100 : 0).toFixed(1)}%`,
              }}
            />
          </span>
          <span className="text-right font-mono text-muted-foreground tabular-nums">
            {side.words}
          </span>
        </Fragment>
      ))}
    </div>
  );
}

/** How many times one price is another, as a reader compares them: "3× less than", "1.5× more than", "same as". */
export const priceRatioWords = (ours: number, theirs: number) => {
  if (ours === theirs || theirs === 0 || ours === 0) return 'same as';

  const times = ours < theirs ? theirs / ours : ours / theirs;
  const words = `${Number(times.toFixed(times >= 10 ? 0 : 1))}×`;

  return ours < theirs ? `${words} less than` : `${words} more than`;
};

/** A place's words before a superlative, the first needing none: "", "2nd ", "3rd ", "4th ". */
const ORDINALS = ['', '2nd ', '3rd ', '4th '];

interface RankNames {
  readonly best: string;
  readonly worst: string;
  readonly lower: boolean;
}

/**
 * Where an amount places among those it's compared with, best first: "Cheapest of 3", "2nd
 * fastest of 4", and last as its own word, "Priciest of 3", even when tied with others.
 */
export const rankWords = (
  ours: number,
  theirs: ReadonlyArray<number>,
  { best, worst, lower }: RankNames,
) => {
  const place = 1 + theirs.filter((each) => (lower ? each < ours : each > ours)).length;
  const last = theirs.every((each) => (lower ? each <= ours : each >= ours));
  const words =
    last && place > 1
      ? `${worst} of ${theirs.length + 1}`
      : `${ORDINALS[place - 1] ?? `${place}th `}${best} of ${theirs.length + 1}`;

  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** Names as a sentence lists them: "GitHub", "GitHub and Depot", "GitHub, Depot, and Namespace". */
export const namesWords = (names: ReadonlyArray<string>) =>
  new Intl.ListFormat('en-US', { style: 'long', type: 'conjunction' }).format(names);
