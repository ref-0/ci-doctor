import { describe, expect, it } from 'vite-plus/test';

import { expectedWait, linesTick, minutesAxis, placeOn } from './peer-scales';

describe('expectedWait', () => {
  it('is 10.9 minutes at 100,000 lines and never under 2', () => {
    expect(expectedWait(100_000)).toBeCloseTo(10.9);
    expect(expectedWait(10)).toBe(2);
  });
});

describe('minutesAxis', () => {
  it('runs from the round value under the least to the one over the most', () => {
    expect(minutesAxis([0.4, 3, 140])).toEqual({
      low: 0.2,
      high: 200,
      ticks: [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200],
    });
  });

  it('leaves out waits at or under zero', () => {
    expect(minutesAxis([0, -1, 4, 30]).low).toBe(2);
  });
});

describe('linesTick', () => {
  it('says lines as "k" and "M"', () => {
    expect([30_000, 300_000, 1_000_000, 3_000_000].map(linesTick)).toEqual([
      '30k',
      '300k',
      '1M',
      '3M',
    ]);
  });
});

describe('placeOn', () => {
  it('places a value on a log scale, held inside the axis', () => {
    const axis = { low: 1, high: 100, ticks: [] };

    expect(placeOn(axis, 10)).toBeCloseTo(0.5);
    expect(placeOn(axis, 0)).toBe(0);
    expect(placeOn(axis, 1000)).toBe(1);
  });
});
