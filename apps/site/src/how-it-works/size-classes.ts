import { linesTick } from '../reports/peer-scales';
import type { StoredReport } from '../reports/report';

/** A size class, and where it starts by PR traffic and by lines of code. */
export interface SizeClass {
  readonly size: StoredReport['size'];
  /** PR pushes a week from which a repo is at least this size. */
  readonly pushesFrom: number;
  /** Lines of code from which a repo is at least this size. */
  readonly linesFrom: number;
}

/**
 * The size classes, smallest first, a repo taking the larger of its class by PR pushes a week and
 * by lines of code, as `sizeClass` in ci-doctor's `scorer/src/score.ts` draws
 * them, its one definition: change them together.
 */
export const sizeClasses: ReadonlyArray<SizeClass> = [
  { size: 'tiny', pushesFrom: 0, linesFrom: 0 },
  { size: 'small', pushesFrom: 10, linesFrom: 20_000 },
  { size: 'medium', pushesFrom: 50, linesFrom: 200_000 },
  { size: 'large', pushesFrom: 250, linesFrom: 1_000_000 },
];

/** A class's start to the next one's, in words: "10 to under 50", "250 or more", "under 10". */
const boundWords = (from: number, next: number | undefined, words: (value: number) => string) => {
  if (next === undefined) return `${words(from)} or more`;

  return from === 0 ? `under ${words(next)}` : `${words(from)} to under ${words(next)}`;
};

/** Each size class with its PR pushes a week and lines of code, in words, smallest first. */
export const sizeBounds = sizeClasses.map((size, index) => {
  const next = sizeClasses[index + 1];

  return {
    size: size.size,
    pushes: boundWords(size.pushesFrom, next?.pushesFrom, (value) => `${value}`),
    lines: boundWords(size.linesFrom, next?.linesFrom, linesTick),
  };
});

/**
 * What puts a repo in `size`, as one sentence: "Repos with 200k to under 1M lines of code, or 50 to
 * under 250 PR pushes a week." A tiny repo is under both bounds; any other takes the larger of the two.
 */
export const sizeWords = (size: StoredReport['size']) => {
  const bounds = sizeBounds.find((bound) => bound.size === size);
  if (bounds === undefined) return '';

  return `Repos with ${bounds.lines} lines of code ${size === 'tiny' ? 'and' : 'or'} ${bounds.pushes} PR pushes per week.`;
};
