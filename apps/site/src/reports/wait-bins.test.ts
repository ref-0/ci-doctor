import { expect, it } from 'vite-plus/test';

import { binOf, waitBins } from './wait-bins';

it('puts a wait on its bar’s lower edge in that bar, and past the last edge in the last', () => {
  expect(binOf(1.9)).toBe(0);
  expect(binOf(2)).toBe(1);
  expect(binOf(59.9)).toBe(5);
  expect(binOf(60)).toBe(6);
});

it('counts waits into every bar, fastest first, keeping empty ones', () => {
  expect(waitBins([1, 3, 4, 12, 90])).toEqual([
    { label: '<2', count: 1 },
    { label: '2–5', count: 2 },
    { label: '5–10', count: 0 },
    { label: '10–20', count: 1 },
    { label: '20–40', count: 0 },
    { label: '40–60', count: 0 },
    { label: '60+', count: 1 },
  ]);
});
