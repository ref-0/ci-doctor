import { describe, expect, it } from 'vite-plus/test';

import {
  type BoardRow,
  boardOf,
  boardRowsOf,
  classCounts,
  languagesOf,
  openingSize,
  rankedOf,
  trendOf,
  unscoredWhy,
  viewOf,
} from './leaderboard';

/** A scored large TypeScript repo, as the board reads one, unless a test says otherwise. */
const row = (repo: string, fields: Partial<BoardRow> = {}): BoardRow => ({
  repo,
  size: 'large',
  score: 80,
  unscored: null,
  speed: 80,
  reliability: 80,
  efficiency: 80,
  waitP50: 10,
  lines: 200_000,
  language: 'TypeScript',
  date: '2026-11-19',
  before: null,
  ...fields,
});

const unscored = (repo: string, reason: string, fields: Partial<BoardRow> = {}) =>
  row(repo, {
    score: null,
    speed: null,
    reliability: null,
    efficiency: null,
    unscored: reason,
    ...fields,
  });

describe('boardRowsOf', () => {
  it('folds the earlier report in, and leaves out a row with no size class', () => {
    const stored = {
      repo: 'pip/garden',
      size: 'medium',
      score: 70,
      unscored: null,
      speed: 60,
      reliability: 90,
      efficiency: 75,
      waitP50: 4.8,
      lines: 90_000,
      language: 'Rust',
      date: '2026-11-19',
      beforeDate: '2026-11-18',
      beforeWait: 4.9,
    };

    expect(
      boardRowsOf([stored, { ...stored, repo: 'mo/kiln', size: null, beforeDate: null }]),
    ).toEqual([
      {
        repo: 'pip/garden',
        size: 'medium',
        score: 70,
        unscored: null,
        speed: 60,
        reliability: 90,
        efficiency: 75,
        waitP50: 4.8,
        lines: 90_000,
        language: 'Rust',
        date: '2026-11-19',
        before: { date: '2026-11-18', waitP50: 4.9 },
      },
    ]);
  });
});

describe('viewOf', () => {
  it('keeps a class, an order and a language, and drops the default order', () => {
    expect(viewOf({ size: 'small', sort: 'wait', language: 'C++' })).toEqual({
      size: 'small',
      sort: 'wait',
      language: 'C++',
    });
    expect(viewOf({ sort: 'score' })).toEqual({});
  });

  it('drops what names no class, order or language', () => {
    expect(viewOf({ size: 'huge', sort: 'stars', language: 'Klingon' })).toEqual({});
    expect(viewOf({ size: 3, language: { name: 'Rust' } })).toEqual({});
  });
});

describe('rankedOf', () => {
  it('ranks by score, equal scores sharing a rank, the shorter wait first', () => {
    const ranked = rankedOf([
      row('mo/slow', { score: 90, waitP50: 20 }),
      row('mo/fast', { score: 90, waitP50: 5 }),
      row('pip/top', { score: 95 }),
      row('pip/low', { score: 60 }),
      unscored('mo/new', 'Only 0 PR pushes in the window ran the main workflows; 5 are needed.'),
    ]);

    expect(ranked.map(({ repo, rank }) => [rank, repo])).toEqual([
      [1, 'pip/top'],
      [2, 'mo/fast'],
      [2, 'mo/slow'],
      [4, 'pip/low'],
    ]);
  });

  it('puts a repo with no wait after the tied ones that have one', () => {
    const ranked = rankedOf([row('mo/none', { waitP50: null }), row('mo/some', { waitP50: 30 })]);

    expect(ranked.map(({ repo, rank }) => [rank, repo])).toEqual([
      [1, 'mo/some'],
      [1, 'mo/none'],
    ]);
  });
});

describe('boardOf', () => {
  const rows = [
    row('pip/garden', { score: 90, waitP50: 12, speed: 70 }),
    row('mo/kiln', { score: 70, waitP50: 3, speed: 95 }),
    row('mo/rust', { score: 85, language: 'Rust', waitP50: 8 }),
    row('pip/small', { size: 'small', score: 99 }),
    unscored('mo/quiet', 'Only 2 PR pushes in the window ran the main workflows; 5 are needed.'),
  ];

  it('ranks one class, keeping its unscored repos apart', () => {
    const board = boardOf(rows, 'large', 'score', undefined);

    expect(board.ranked.map(({ repo, rank }) => [rank, repo])).toEqual([
      [1, 'pip/garden'],
      [2, 'mo/rust'],
      [3, 'mo/kiln'],
    ]);
    expect(board.unscored.map(({ repo }) => repo)).toEqual(['mo/quiet']);
  });

  it('ranks a language among itself', () => {
    const board = boardOf(rows, 'large', 'score', 'Rust');

    expect(board.ranked.map(({ repo, rank }) => [rank, repo])).toEqual([[1, 'mo/rust']]);
    expect(board.unscored).toEqual([]);
  });

  it('orders by the shorter wait, or the higher part, keeping each rank', () => {
    expect(
      boardOf(rows, 'large', 'wait', undefined).ranked.map(({ repo, rank }) => [rank, repo]),
    ).toEqual([
      [3, 'mo/kiln'],
      [2, 'mo/rust'],
      [1, 'pip/garden'],
    ]);
    expect(boardOf(rows, 'large', 'speed', undefined).ranked.map(({ repo }) => repo)).toEqual([
      'mo/kiln',
      'mo/rust',
      'pip/garden',
    ]);
  });

  it('draws a class of one', () => {
    expect(boardOf(rows, 'small', 'score', undefined).ranked.map(({ rank }) => rank)).toEqual([1]);
  });
});

describe('classCounts and openingSize', () => {
  it('counts scored repos only, and opens on the class with the most', () => {
    const rows = [
      row('pip/a', { size: 'medium' }),
      row('pip/b', { size: 'medium' }),
      row('mo/c'),
      unscored('mo/d', 'none'),
      unscored('mo/e', 'none'),
    ];

    expect([...classCounts(rows)]).toEqual([
      ['tiny', 0],
      ['small', 0],
      ['medium', 2],
      ['large', 1],
    ]);
    expect(openingSize(rows)).toBe('medium');
  });

  it('opens on the larger class on a tie', () => {
    expect(openingSize([row('pip/a', { size: 'small' }), row('mo/b')])).toBe('large');
  });
});

describe('languagesOf', () => {
  it('lists a class’s languages, commonest first, and one asked for that has none', () => {
    const rows = [
      row('pip/a', { language: 'Rust' }),
      row('pip/b'),
      row('pip/c'),
      row('mo/d', { language: 'Go', size: 'small' }),
    ];

    expect(languagesOf(rows, 'large', 'Go')).toEqual([
      { language: 'TypeScript', count: 2 },
      { language: 'Rust', count: 1 },
      { language: 'Go', count: 0 },
    ]);
  });
});

describe('unscoredWhy', () => {
  it('says too few PR pushes where that is every reason', () => {
    expect(
      unscoredWhy([
        unscored('mo/a', 'Only 0 PR pushes in the window ran the main workflows; 5 are needed.'),
        unscored('mo/b', 'Only 4 PR pushes in the window ran the main workflows; 5 are needed.'),
      ]),
    ).toBe('fewer than 5 PR pushes in their window ran the main workflows, too few to score');
  });

  it('gives one other reason in the scorer’s words, and many plainly', () => {
    expect(unscoredWhy([unscored('mo/a', 'No workflows.')])).toBe('the scorer says: No workflows');
    expect(unscoredWhy([unscored('mo/a', 'No workflows.'), unscored('mo/b', 'Private.')])).toBe(
      'their reports aren’t scored, each for its own reason on its page',
    );
  });
});

describe('trendOf', () => {
  it('gives the wait’s change since the earlier report, to a tenth of a minute', () => {
    expect(
      trendOf(row('pip/a', { waitP50: 4.8, before: { date: '2026-11-18', waitP50: 4.88 } })),
    ).toEqual({ since: '2026-11-18', change: -0.1 });
  });

  it('says nothing for a repo with one report, or a wait missing on either side', () => {
    expect(trendOf(row('pip/a'))).toBeUndefined();
    expect(
      trendOf(row('pip/a', { before: { date: '2026-11-18', waitP50: null } })),
    ).toBeUndefined();
  });
});
