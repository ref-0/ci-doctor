import { describe, expect, it } from 'vite-plus/test';

import type { StoredReport } from '../reports/report';
import { report } from '../reports/report.fixture';
import {
  type CompareEntry,
  compareRepos,
  headlineOf,
  headlineText,
  measureRows,
  byPlace,
  medalsOf,
  practiceRows,
  shortNames,
  swapped,
  typedRepo,
} from './compare';

/** A scored repo like pip/garden, with its own score and PR wait p50. */
const scored = (
  repo: string,
  score: number,
  p50: number | null,
  fields: Partial<StoredReport> = {},
): CompareEntry => ({
  kind: 'scored',
  repo,
  language: 'TypeScript',
  report: { ...report, repo, score, wait: { ...report.wait, p50 }, ...fields },
  score,
});

describe('compareRepos', () => {
  it('reads 2 or 3 repos from the path, in order', () => {
    expect(compareRepos('/compare/pip/garden/mo/kiln')).toEqual({
      kind: 'repos',
      repos: ['pip/garden', 'mo/kiln'],
    });
    expect(compareRepos('/compare/pip/garden/mo/kiln/pip/cli')).toEqual({
      kind: 'repos',
      repos: ['pip/garden', 'mo/kiln', 'pip/cli'],
    });
  });

  it('names an odd count of segments, one repo, four, or one twice invalid: a 404', () => {
    for (const path of [
      '/compare',
      '/compare/',
      '/compare/pip/garden/mo',
      '/compare/pip/garden',
      '/compare/a/b/c/d/e/f/g/h',
      '/compare/pip/garden/Pip/Garden',
      '/compare/pip/garden/mo/kiln/',
    ])
      expect(compareRepos(path)).toEqual({ kind: 'invalid' });
  });

  it('leaves any other path alone', () => {
    expect(compareRepos('/pip/garden')).toBeUndefined();
    expect(compareRepos('/compared/pip/garden/mo/kiln')).toBeUndefined();
  });
});

describe('headlineOf', () => {
  it('sets the fastest against the slowest by PR wait p50, to one decimal', () => {
    const headline = headlineOf([
      scored('pip/oxc', 90, 5.2),
      scored('mo/ruff', 70, 10),
      scored('mo/biome', 60, 21.3),
    ]);

    expect(headline).toEqual({ kind: 'faster', fast: 'oxc', slow: 'biome', times: '4.1' });
    expect(headline === undefined ? '' : headlineText(headline)).toBe(
      'oxc finishes PR checks 4.1× faster than biome',
    );
  });

  it('says about the same time under 1.1×', () => {
    const headline = headlineOf([scored('pip/django', 80, 10), scored('mo/cli', 81, 10.9)]);

    expect(headline).toEqual({ kind: 'same', names: ['django', 'cli'] });
    expect(headline === undefined ? '' : headlineText(headline)).toBe(
      'django and cli finish PR checks in about the same time',
    );
  });

  it('has none when fewer than two repos have a wait', () => {
    expect(
      headlineOf([scored('pip/garden', 80, 4), { kind: 'missing', repo: 'mo/kiln' }]),
    ).toBeUndefined();
    expect(headlineOf([scored('pip/garden', 80, 4), scored('mo/kiln', 70, null)])).toBeUndefined();
  });
});

it('keeps the owner on names two repos share', () => {
  expect(shortNames(['pip/cli', 'mo/cli', 'mo/kiln'])).toEqual(['pip/cli', 'mo/cli', 'kiln']);
});

it('gives medals by score, a tie to the shorter wait, and none to a repo without a score', () => {
  const medals = medalsOf([
    scored('pip/a', 70, 9),
    { kind: 'missing', repo: 'mo/b' },
    scored('pip/c', 70, 4),
  ]);

  expect([...medals]).toEqual([
    ['pip/c', 'gold'],
    ['pip/a', 'silver'],
  ]);
});

it('gives no medal to a lone scored repo', () => {
  expect(medalsOf([scored('pip/a', 70, 9), { kind: 'missing', repo: 'mo/b' }]).size).toBe(0);
});

describe('measureRows', () => {
  it('flags the lowest wait best, and every repo that ties it', () => {
    const rows = measureRows([
      scored('pip/a', 70, 9),
      scored('pip/b', 80, 4),
      scored('pip/c', 60, 4),
    ]);
    const p50 = rows.find((row) => row.key === 'p50');

    expect(p50?.values).toEqual([9, 4, 4]);
    expect([...(p50?.best ?? [])]).toEqual([1, 2]);
  });

  it("flags none where all tie, where the measure has no better, or for a missing repo's dashes", () => {
    const rows = measureRows([
      scored('pip/a', 70, 4),
      scored('pip/b', 80, 4),
      { kind: 'missing', repo: 'mo/c' },
    ]);

    expect(rows.find((row) => row.key === 'p50')?.best.size).toBe(0);
    expect(rows.find((row) => row.key === 'lines')?.best.size).toBe(0);
    expect(rows.find((row) => row.key === 'p50')?.values[2]).toBeNull();
  });
});

it('reads each practice as in place, missing or unknown in each repo', () => {
  const rows = practiceRows([
    scored('pip/a', 70, 4, { practices: { mergeQueue: true } }),
    scored('pip/b', 70, 4, { practices: { mergeQueue: false } }),
    { kind: 'missing', repo: 'mo/c' },
  ]);

  expect(rows.find((row) => row.name === 'Merge queue')?.found).toEqual(['yes', 'no', 'unknown']);
});

describe('the form', () => {
  it('adds a repo while there is room, or swaps one in place', () => {
    expect(swapped(['pip/a', 'pip/b'], 'mo/c', 'add')).toEqual(['pip/a', 'pip/b', 'mo/c']);
    expect(swapped(['pip/a', 'pip/b', 'pip/c'], 'mo/d', 1)).toEqual(['pip/a', 'mo/d', 'pip/c']);
  });

  it('leaves the comparison as it is for a repo already in it', () => {
    const repos = ['pip/a', 'pip/b'];

    expect(swapped(repos, 'Pip/A', 'add')).toBe(repos);
  });

  it('takes owner/name or a GitHub address, and nothing else', () => {
    expect(typedRepo(' pip/garden ')).toBe('pip/garden');
    expect(typedRepo('https://github.com/pip/garden.git')).toBe('pip/garden');
    expect(typedRepo('github.com/pip/garden/')).toBe('pip/garden');
    expect(typedRepo('garden')).toBeUndefined();
    expect(typedRepo('pip/garden/tree/main')).toBeUndefined();
  });
});

it('orders the columns gold to bronze, a repo without a medal last', () => {
  const entries = [
    scored('pip/a', 60, 9),
    { kind: 'missing', repo: 'mo/b' } as const,
    scored('pip/c', 90, 3),
    scored('pip/d', 75, 5),
  ];

  expect(byPlace(entries, medalsOf(entries)).map((entry) => entry.repo)).toEqual([
    'pip/c',
    'pip/d',
    'pip/a',
    'mo/b',
  ]);
});
