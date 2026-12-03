import { describe, expect, it } from 'vite-plus/test';

import { namesWords, rankWords } from './versus-bars';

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
