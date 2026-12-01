import { expect, it } from 'vite-plus/test';

import { tileStatsOf } from './tile-stats';

const row = (n: number) => ({
  date: n % 2 === 0 ? '2026-11-19' : '2026-11-21',
  wait: n,
  minutes: n * 10,
  setup: null,
  runs: n,
  queue: n,
  flakes: n / 100,
});

it('gives each measure its median and worst tenth over the scored repos, and the dates they span', () => {
  const stats = tileStatsOf(Array.from({ length: 30 }, (_, i) => row(i + 1)));

  expect(stats).toMatchObject({ scored: 30, from: '2026-11-19', to: '2026-11-21' });
  expect(stats.spreads.wait).toEqual({ n: 30, typical: 15, tenth: 27 });
  expect(stats.spreads.minutes).toEqual({ n: 30, typical: 150, tenth: 270 });
});

it('leaves out a measure too few repos had', () => {
  expect(
    tileStatsOf(Array.from({ length: 30 }, (_, i) => row(i + 1))).spreads.setup,
  ).toBeUndefined();
  expect(tileStatsOf([row(1)]).spreads.wait).toBeUndefined();
});
