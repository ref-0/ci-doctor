import type { CSSProperties } from 'react';

import { scoreColour } from '../landing/score-colour';

interface ToneStyle extends CSSProperties {
  readonly '--tone': string;
}

/** A score's colour on each ground, picked by the page's theme through `light-dark()`. */
export const toneOf = (score: number): ToneStyle => ({
  '--tone': `light-dark(${scoreColour(score, 'light')}, ${scoreColour(score, 'dark')})`,
});

/** The ring's radius and stroke on its 100-unit grid. */
const RADIUS = 42;

const STROKE = 9;

const AROUND = 2 * Math.PI * RADIUS;

interface ScoreRingProps {
  readonly label: string;
  readonly score: number | null;
  /** A line under the label, such as its share of the whole score. */
  readonly note?: string;
  readonly size?: number;
}

/**
 * A score out of 100 as a ring filled that far round, in the score's colour, its number in the
 * middle, and what it scores under it. One with no score draws an empty ring and a dash.
 */
export function ScoreRing({ label, score, note, size = 88 }: ScoreRingProps) {
  const filled = score === null ? 0 : Math.min(100, Math.max(0, score)) / 100;

  return (
    <figure
      className="m-0 flex flex-col items-center gap-2 text-center"
      style={score === null ? undefined : toneOf(score)}
      aria-label={score === null ? `${label}: not measured` : `${label}: ${score} out of 100`}
    >
      <span
        className="relative inline-grid place-items-center"
        style={{ width: size, height: size }}
      >
        <svg
          viewBox="0 0 100 100"
          width={size}
          height={size}
          aria-hidden="true"
          className="-rotate-90"
        >
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            className="stroke-well"
          />
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            fill="none"
            strokeWidth={STROKE}
            strokeDasharray={`${AROUND * filled} ${AROUND}`}
            className="stroke-(--tone) transition-[stroke-dasharray] duration-700 ease-(--ease-snappy) motion-reduce:transition-none"
          />
        </svg>
        <span
          aria-hidden="true"
          className="absolute font-mono text-h3 font-medium text-(--tone) tabular-nums"
        >
          {score ?? '–'}
        </span>
      </span>
      <figcaption className="flex flex-col">
        <span className="text-body-m font-medium">{label}</span>
        {note !== undefined && <span className="text-body-s text-muted-foreground">{note}</span>}
      </figcaption>
    </figure>
  );
}
