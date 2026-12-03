import { expect, it } from 'vite-plus/test';

import { report } from './report.fixture';
import { measuredLine, repoLine, sampleLine, standingWords } from './report-words';

it('says a repo is faster than the share that waits longer, or slower than the rest', () => {
  expect(standingWords({ slower: 47, of: 50 }, 'large')).toBe('faster than 94% of large repos');
  expect(standingWords({ slower: 15, of: 50 }, 'large')).toBe('slower than 70% of large repos');
});

it('says nothing of a standing among fewer than 5 repos', () => {
  expect(standingWords({ slower: 4, of: 4 }, 'tiny')).toBeUndefined();
});

it('writes the repo and where its numbers came from, each count held to its noun, a window under a day in hours', () => {
  expect(repoLine(report)).toBe(
    '2.7M lines · 140 npm packages, 3 crates · 1,982\u00a0PRs merged per week',
  );
  expect(measuredLine(report)).toBe('Measured 19 Nov 2026 from 994\u00a0PR runs over 2\u00a0hours');
  expect(sampleLine(report)).toBe('Based on 994\u00a0PR runs over 2\u00a0hours');
});
