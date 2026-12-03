import { describe, expect, it } from 'vite-plus/test';

import { namesWords, ordinalWords, placesOf, rankWords } from './versus-bars';

describe('where an amount places', () => {
  const price = { best: 'cheapest', worst: 'priciest', lower: true } as const;

  it('counts the amounts better than it, and names the last its own way', () => {
    expect(rankWords(0.004, [0.012, 0.008], price)).toBe('Cheapest of 3');
    expect(rankWords(0.008, [0.004, 0.012, 0.016], price)).toBe('2nd cheapest of 4');
    expect(rankWords(0.012, [0.004, 0.008, 0.012], price)).toBe('Priciest of 4');
    expect(rankWords(30, [20, 60], { best: 'fastest', worst: 'slowest', lower: true })).toBe(
      '2nd fastest of 3',
    );
  });
});

it('lists names as a sentence does', () => {
  expect(namesWords(['GitHub'])).toBe('GitHub');
  expect(namesWords(['GitHub', 'Depot', 'Namespace'])).toBe('GitHub, Depot, and Namespace');
});

it('places amounts best first, ties sharing a place', () => {
  expect(placesOf([3, 4, 3, 12], 'lower')).toEqual([1, 3, 1, 4]);
  expect(placesOf([5332, 3299, 5645, 6833], 'higher')).toEqual([3, 4, 2, 1]);
});

it('says a place as an ordinal', () => {
  expect([1, 2, 3, 4, 11, 21].map(ordinalWords)).toEqual([
    '1st',
    '2nd',
    '3rd',
    '4th',
    '11th',
    '21st',
  ]);
});
