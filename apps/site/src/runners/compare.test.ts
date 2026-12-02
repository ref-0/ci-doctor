import { expect, it } from 'vite-plus/test';

import { bestOf } from './compare';

it('names the best of a row’s numbers, by which way is better', () => {
  expect(bestOf([3, 1, 2], 'lower')).toBe(1);
  expect(bestOf([3, 1, 2], 'higher')).toBe(0);
  expect(bestOf([null, 4, 2], 'higher')).toBe(1);
});

it('names none where there’s nothing to be the best of, or two tie', () => {
  expect(bestOf([null, 4], 'lower')).toBeUndefined();
  expect(bestOf([], 'lower')).toBeUndefined();
  expect(bestOf([2, 2, 5], 'lower')).toBeUndefined();
});
