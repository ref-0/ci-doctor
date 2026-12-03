import { Fragment } from 'react';

/** One side of a pair: whose it is, its amount, and its words. */
export interface Side {
  readonly name: string;
  readonly value: number;
  readonly words: string;
}

/**
 * Two amounts as bars on one scale, the larger the full width: the provider's in the site's blue
 * and GitHub's in gray, each named on its left and given in words on its right, on one grid so
 * both tracks end together. The difference shows by length and reads in numbers. For the eye only: the words around it say the
 * same for a screen reader.
 */
export function VersusBars({ ours, theirs }: { readonly ours: Side; readonly theirs: Side }) {
  const most = Math.max(ours.value, theirs.value);

  return (
    <div
      aria-hidden="true"
      className="grid grid-cols-[4.5rem_minmax(0,1fr)_minmax(4.5rem,auto)] items-center gap-x-2 gap-y-1.5 text-caption"
    >
      {[ours, theirs].map((side, at) => (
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
