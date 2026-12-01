import { nameOf, toneOf } from './peer-tone';

/** One bar: a repo and its figure, this report's repo marked as its own. */
export interface PeerBar {
  readonly repo: string;
  readonly value: number;
  readonly own: boolean;
}

/**
 * Some repos and this one as bars of one figure, the smallest at the top, each bar its figure long
 * against the largest, named on its left and its figure in words on its right; this repo's in its
 * score's colour, or the foreground's where it has no score. Fewer than two bars draw nothing.
 */
export function PeerBars({
  caption,
  rows,
  words,
  score,
}: {
  readonly caption: string;
  readonly rows: ReadonlyArray<PeerBar>;
  readonly words: (value: number) => string;
  readonly score: number | null;
}) {
  const sorted = rows.toSorted((a, b) => a.value - b.value || a.repo.localeCompare(b.repo));
  const largest = Math.max(...sorted.map(({ value }) => value), 0);
  if (sorted.length < 2 || largest <= 0) return null;

  return (
    <figure
      className="m-0 flex flex-col gap-2 [--tone:var(--foreground)]"
      style={score === null ? undefined : toneOf(score)}
    >
      <figcaption className="text-body-s text-muted-foreground">{caption}</figcaption>
      <ol className="flex flex-col gap-1.5">
        {sorted.map((row, index) => (
          <li
            key={row.repo}
            className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 sm:grid-cols-[minmax(0,13rem)_1fr_auto]"
          >
            <span
              className={`truncate font-mono text-mono-s ${row.own ? 'font-medium text-(--tone)' : 'text-foreground'}`}
            >
              {nameOf(row.repo)}
            </span>
            <span className="h-3 min-w-0">
              <span
                className={`block h-full rounded-r-md animate-in fade-in slide-in-from-left-2 fill-mode-backwards duration-500 ease-(--ease-fold) motion-reduce:animate-none ${row.own ? 'bg-(--tone)' : 'bg-foreground/20'}`}
                style={{
                  width: `${Math.max(1, (row.value / largest) * 100).toFixed(2)}%`,
                  animationDelay: `${index * 30}ms`,
                }}
              />
            </span>
            <span
              className={`text-right font-mono text-mono-s tabular-nums ${row.own ? 'font-medium text-foreground' : 'text-muted-foreground'}`}
            >
              {words(row.value)}
            </span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
