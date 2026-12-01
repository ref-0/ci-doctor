import { describe, expect, it } from 'vite-plus/test';

import { scoreColour } from './landing/score-colour';

describe('scoreColour', () => {
  // The score site's colour.ts draws these for the home card's example scores.
  it('matches the score site’s colours on each ground', () => {
    expect([31, 92].map((score) => scoreColour(score, 'dark'))).toEqual(['#f85e4e', '#2fc563']);
    expect([31, 92].map((score) => scoreColour(score, 'light'))).toEqual(['#b61c15', '#177236']);
  });
});
