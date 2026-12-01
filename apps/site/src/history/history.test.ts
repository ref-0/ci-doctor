import { describe, expect, it } from 'vite-plus/test';

import {
  beforeAfterOf,
  changesOf,
  datePlaces,
  type HistoryReport,
  historyRepo,
  minutesScale,
  pointsOf,
} from './history';

/** A measured report of pip/garden on `date`, unless a test says otherwise. */
const measured = (date: string, fields: Partial<HistoryReport> = {}): HistoryReport => ({
  id: `pip/garden/${date}`,
  date,
  seq: 0,
  score: 70,
  unscored: null,
  waitP50: 10,
  waitP90: 14,
  runs: 1000,
  rescoredFrom: null,
  scoreWas: null,
  ...fields,
});

/** A rescore of the report on `date`, from `was` to `score`. */
const rescore = (date: string, was: number, score: number) =>
  measured(date, {
    id: `pip/garden/${date}_rescored`,
    seq: 1,
    score,
    rescoredFrom: `pip/garden/${date}`,
    scoreWas: was,
  });

it('reads the repo a history path names, and no other', () => {
  expect(historyRepo('/pip/garden/history')).toBe('pip/garden');
  expect(historyRepo('/pip/garden')).toBeUndefined();
  expect(historyRepo('/pip/garden/history/more')).toBeUndefined();
});

it('takes one point a date, a rescore over the measure it rescored', () => {
  const points = pointsOf([
    rescore('2026-11-19', 55, 78),
    measured('2026-11-18'),
    measured('2026-11-19'),
  ]);

  expect(points.map((point) => [point.date, point.score])).toEqual([
    ['2026-11-18', 70],
    ['2026-11-19', 78],
  ]);
});

describe('beforeAfterOf', () => {
  it('sets the first date against the latest: days, minutes saved and times faster', () => {
    const change = beforeAfterOf([
      measured('2026-11-01', { waitP50: 24.1 }),
      measured('2026-11-12', { waitP50: 3.2 }),
    ]);

    expect(change).toMatchObject({ kind: 'faster', times: '7.5', days: 11 });
    expect(change?.saved).toBeCloseTo(20.9);
  });

  it('says slower, with the minutes added, when the wait grew', () => {
    expect(
      beforeAfterOf([
        measured('2026-11-01', { waitP50: 5 }),
        measured('2026-11-03', { waitP50: 10 }),
      ]),
    ).toMatchObject({
      kind: 'slower',
      times: '2.0',
      saved: -5,
    });
  });

  it('says about the same under 1.1× either way', () => {
    expect(
      beforeAfterOf([
        measured('2026-11-18', { waitP50: 26.83 }),
        measured('2026-11-19', { waitP50: 27.35 }),
      ]),
    ).toMatchObject({ kind: 'same' });
  });

  it('has none for a repo measured on one day, its rescore aside', () => {
    expect(beforeAfterOf([measured('2026-11-19'), rescore('2026-11-19', 74, 79)])).toBeUndefined();
  });
});

it('says what each report changed against the one before it', () => {
  const changes = changesOf([
    measured('2026-11-18', { score: 76, waitP50: 1.77 }),
    measured('2026-11-19', { score: 74, waitP50: 1.77 }),
    { ...rescore('2026-11-19', 74, 79), waitP50: 1.77 },
    measured('2026-11-20', { score: 79, waitP50: 1.77 }),
  ]);

  expect(changes.map(({ change }) => change)).toEqual([
    'First check',
    'Checked again: score −2',
    'Rescored by a newer scorer, from 74 to 79',
    'Checked again: no change',
  ]);
});

it('says a rescore that kept its score kept it', () => {
  expect(changesOf([measured('2026-11-19'), rescore('2026-11-19', 89, 89)])[1]?.change).toBe(
    'Rescored by a newer scorer: still 89',
  );
});

it('scales minutes to a round top with at most 5 ticks', () => {
  expect(minutesScale([1.77, 1.95])).toEqual({ top: 2, ticks: [0, 0.5, 1, 1.5, 2] });
  expect(minutesScale([26.8, 43.9])).toEqual({ top: 45, ticks: [0, 15, 30, 45] });
});

it('places dates along the chart by the days between them', () => {
  expect(datePlaces(['2026-11-01', '2026-11-03', '2026-11-11'])).toEqual([0, 0.2, 1]);
  expect(datePlaces(['2026-11-01'])).toEqual([0.5]);
});
