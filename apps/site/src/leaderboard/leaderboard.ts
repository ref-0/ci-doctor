import { languageMarks } from '../reports/language-marks';
import type { StoredReport } from '../reports/report';

/** A repo's size class, as the scorer sets it from its lines of code. */
export type Size = StoredReport['size'];

/** The size classes, smallest first, as the tabs show them. */
export const sizes: ReadonlyArray<Size> = ['tiny', 'small', 'medium', 'large'];

/** What a board can be ordered by: the score, the PR wait or one of the score's three parts. */
export type SortKey = 'score' | 'wait' | 'speed' | 'reliability' | 'efficiency';

export const sortKeys: ReadonlyArray<SortKey> = [
  'score',
  'wait',
  'speed',
  'reliability',
  'efficiency',
];

/** What each order is called, in the sort control and a column's head. */
export const sortWords = new Map<SortKey, string>([
  ['score', 'Score'],
  ['wait', 'PR wait p50'],
  ['speed', 'Speed'],
  ['reliability', 'Reliability'],
  ['efficiency', 'Efficiency'],
]);

/** A repo's report before its newest, on an earlier date: when, and how long a PR waited then. */
export interface Before {
  readonly date: string;
  readonly waitP50: number | null;
}

/** One measured repo, by its newest report: what the board shows of it, scored or not. */
export interface BoardRow {
  readonly repo: string;
  readonly size: Size;
  readonly score: number | null;
  /** Why it isn't scored, when it isn't. */
  readonly unscored: string | null;
  readonly speed: number | null;
  readonly reliability: number | null;
  readonly efficiency: number | null;
  /** Minutes from a PR's push to its last check, at the median. */
  readonly waitP50: number | null;
  readonly lines: number | null;
  /** The main language, GitHub's largest share. */
  readonly language: string | null;
  readonly date: string;
  /** Its newest report on an earlier date, or null where every report it has is from one date. */
  readonly before: Before | null;
}

/** What the leaderboard reads: every measured repo, by its newest report. */
export interface LeaderboardRead {
  readonly rows: ReadonlyArray<BoardRow>;
}

/** A row as D1 gives it, its earlier report's columns flat beside its own. */
export interface StoredBoardRow {
  readonly repo: string;
  readonly size: string | null;
  readonly score: number | null;
  readonly unscored: string | null;
  readonly speed: number | null;
  readonly reliability: number | null;
  readonly efficiency: number | null;
  readonly waitP50: number | null;
  readonly lines: number | null;
  readonly language: string | null;
  readonly date: string;
  readonly beforeDate: string | null;
  readonly beforeWait: number | null;
}

/** `value` as a size class, or undefined where it names none. */
export const sizeNamed = (value: string | null): Size | undefined =>
  sizes.find((size) => size === value);

/** D1's rows as the board's, each earlier report folded in; a row with no size class is left out. */
export const boardRowsOf = (stored: ReadonlyArray<StoredBoardRow>): ReadonlyArray<BoardRow> =>
  stored.flatMap(({ size, beforeDate, beforeWait, ...row }) => {
    const known = sizeNamed(size);
    if (known === undefined) return [];

    return [
      {
        ...row,
        size: known,
        before: beforeDate === null ? null : { date: beforeDate, waitP50: beforeWait },
      },
    ];
  });

/** What the page's address says it shows: a size class, an order and a main language. */
export interface BoardView {
  readonly size?: Size | undefined;
  readonly sort?: SortKey | undefined;
  readonly language?: string | undefined;
}

/**
 * The view a query names, keeping what names a class, an order other than the score, or a language
 * the site has a mark for, which is every main language the reports name.
 */
export const viewOf = (search: {
  readonly size?: unknown;
  readonly sort?: unknown;
  readonly language?: unknown;
}): BoardView => {
  return {
    size: sizes.find((name) => name === search.size),
    sort: sortKeys.find((key) => key !== 'score' && key === search.sort),
    language: [...languageMarks.keys()].find((name) => name === search.language),
  };
};

/** A scored row: the score and every part a number. */
export interface ScoredRow extends BoardRow {
  readonly score: number;
}

/** A ranked row: its rank by score among the rows it's ranked with, equal scores sharing one. */
export interface RankedRow extends ScoredRow {
  readonly rank: number;
}

const isScored = (row: BoardRow): row is ScoredRow => row.score !== null;

/** How many of `rows` are scored, in every class. */
export const scoredCount = (rows: ReadonlyArray<BoardRow>) => rows.filter(isScored).length;

/** How many repos of each size class are scored, the board's tabs' counts. */
export const classCounts = (rows: ReadonlyArray<BoardRow>) =>
  new Map(
    sizes.map((size) => [size, rows.filter((row) => row.size === size && isScored(row)).length]),
  );

/** The class the board opens on: the one with the most scored repos, the larger on a tie. */
export const openingSize = (rows: ReadonlyArray<BoardRow>): Size => {
  const counts = classCounts(rows);

  return sizes.reduce((most, size) =>
    (counts.get(size) ?? 0) >= (counts.get(most) ?? 0) ? size : most,
  );
};

/** A wait for ordering: none goes last. */
const waitOrder = (wait: number | null) => wait ?? Number.POSITIVE_INFINITY;

/** Score first, the higher first; then the shorter PR wait; then by name, so the order is one. */
const byScore = (a: ScoredRow, b: ScoredRow) =>
  b.score - a.score || waitOrder(a.waitP50) - waitOrder(b.waitP50) || a.repo.localeCompare(b.repo);

/**
 * `rows`' scored ones ranked by score, the highest first: equal scores share a rank, as "1, 2, 2,
 * 4" counts, and sit in order of their PR wait, the shorter first.
 */
export const rankedOf = (rows: ReadonlyArray<BoardRow>): ReadonlyArray<RankedRow> => {
  const ordered = rows.filter(isScored).toSorted(byScore);

  return ordered.map((row, index) => {
    const first = ordered.findIndex((other) => other.score === row.score);

    return { ...row, rank: (first === -1 ? index : first) + 1 };
  });
};

/** A part's or the wait's value for ordering, the better first: a higher part, a shorter wait. */
const orderOf = (row: RankedRow, key: Exclude<SortKey, 'score'>) =>
  key === 'wait' ? waitOrder(row.waitP50) : -(row[key] ?? Number.NEGATIVE_INFINITY);

/** Ranked rows in the order `key` puts them, the better first, ties left in rank order. */
export const sortedBy = (rows: ReadonlyArray<RankedRow>, key: SortKey) =>
  key === 'score' ? rows : rows.toSorted((a, b) => orderOf(a, key) - orderOf(b, key));

/** One class's board: its ranked rows, in the order asked, and its rows that aren't scored. */
export interface Board {
  readonly ranked: ReadonlyArray<RankedRow>;
  readonly unscored: ReadonlyArray<BoardRow>;
}

/**
 * The board of `size`, for `language` where one is asked: its scored repos ranked among themselves
 * and ordered by `sort`, and its repos that aren't scored, which don't rank.
 */
export const boardOf = (
  rows: ReadonlyArray<BoardRow>,
  size: Size,
  sort: SortKey,
  language: string | undefined,
): Board => {
  const shown = rows.filter(
    (row) => row.size === size && (language === undefined || row.language === language),
  );

  return {
    ranked: sortedBy(rankedOf(shown), sort),
    unscored: shown.filter((row) => !isScored(row)),
  };
};

/** A main language and how many of a class's scored repos it is. */
export interface LanguageCount {
  readonly language: string;
  readonly count: number;
}

/**
 * The main languages of `size`'s scored repos, the commonest first, then by name: the language
 * filter's choices. One asked for that has none here still shows, with none.
 */
export const languagesOf = (
  rows: ReadonlyArray<BoardRow>,
  size: Size,
  asked: string | undefined,
): ReadonlyArray<LanguageCount> => {
  const counts = new Map<string, number>();

  for (const row of rows)
    if (row.size === size && isScored(row) && row.language !== null)
      counts.set(row.language, (counts.get(row.language) ?? 0) + 1);

  if (asked !== undefined && !counts.has(asked)) counts.set(asked, 0);

  return [...counts]
    .map(([language, count]) => ({ language, count }))
    .toSorted((a, b) => b.count - a.count || a.language.localeCompare(b.language));
};

/** The scorer's reason for too few PR pushes: how many ran, and how many it needs. */
const tooFewPushes =
  /^Only \d+ PR pushes? in the window ran the main workflows; (\d+) are needed\.$/;

/**
 * Why `unscored` aren't ranked, in one clause: too few PR pushes where that's every one's reason,
 * the scorer's own words where there's one reason, or plainly that they aren't scored.
 */
export const unscoredWhy = (unscored: ReadonlyArray<BoardRow>) => {
  const reasons = new Set(unscored.map((row) => row.unscored ?? ''));
  const needed = new Set([...reasons].map((reason) => tooFewPushes.exec(reason)?.[1]));
  const [only] = needed;
  if (needed.size === 1 && only !== undefined)
    return `fewer than ${only} PR pushes in their window ran the main workflows, too few to score`;

  const [reason] = reasons;
  if (reasons.size === 1 && reason !== undefined && reason !== '')
    return `the scorer says: ${reason.replace(/\.$/, '')}`;

  return 'their reports aren’t scored, each for its own reason on its page';
};

/** A PR wait's change since the repo's earlier report, in tenths of a minute, or none to say. */
export interface Trend {
  readonly since: string;
  /** Minutes, rounded to a tenth: below zero, a shorter wait. */
  readonly change: number;
}

/** The PR wait's change since a row's earlier report, where it has one and both have a wait. */
export const trendOf = (row: BoardRow): Trend | undefined => {
  const { before } = row;
  if (before === null || before.waitP50 === null || row.waitP50 === null) return undefined;

  return { since: before.date, change: Math.round((row.waitP50 - before.waitP50) * 10) / 10 };
};
