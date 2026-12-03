import { Fragment } from 'react';

/** One side of a pair: whose it is, its amount, and its words. */
export interface Side {
  readonly name: string;
  readonly value: number;
  readonly words: string;
}

/**
 * Amounts as bars on one scale, the largest the full width: the provider's first in the site's
 * blue and each it's compared with in gray, each named on its left and given in words on its
 * right, on one grid so the tracks end together. The difference shows by length and reads in
 * numbers. For the eye only: the words around it say the same for a screen reader.
 */
export function VersusBars({
  ours,
  theirs,
}: {
  readonly ours: Side;
  readonly theirs: ReadonlyArray<Side>;
}) {
  const sides = [ours, ...theirs];
  const most = Math.max(...sides.map(({ value }) => value));

  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-[4.5rem_minmax(0,1fr)_minmax(4.5rem,auto)] items-center gap-x-2 gap-y-1.5 text-caption"
    >
      {sides.map((side, at) => (
        <Fragment key={at}>
          <span className="truncate text-muted-foreground">{side.name}</span>
          <span className="h-1.5 min-w-0 rounded-full bg-muted">
            <span
              className={`block h-full rounded-full ${at === 0 ? 'bg-primary' : 'bg-foreground/30'}`}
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

/**
 * Where an amount places among those it's compared with, best first: "Cheapest of 3", "2nd
 * fastest of 4", and last as its own word, "Priciest of 3", even when tied with others.
 */
export const rankWords = (
  ours: number,
  theirs: ReadonlyArray<number>,
  {
    best,
    worst,
    lower,
  }: { readonly best: string; readonly worst: string; readonly lower: boolean },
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
