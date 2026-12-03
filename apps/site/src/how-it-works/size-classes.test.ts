import { expect, it } from 'vite-plus/test';

import { sizeBounds, sizeWords } from './size-classes';

it("says each size class's PR traffic and lines of code, from its start to the next one's", () => {
  expect(sizeBounds).toEqual([
    { size: 'tiny', pushes: 'under 10', lines: 'under 20k' },
    { size: 'small', pushes: '10 to under 50', lines: '20k to under 200k' },
    { size: 'medium', pushes: '50 to under 250', lines: '200k to under 1M' },
    { size: 'large', pushes: '250 or more', lines: '1M or more' },
  ]);
});

it('says what puts a repo in a size class, under both bounds for tiny and either for the rest', () => {
  expect(sizeWords('tiny')).toBe(
    'Repos with under 20k lines of code and under 10 PR pushes per week.',
  );
  expect(sizeWords('large')).toBe(
    'Repos with 1M or more lines of code or 250 or more PR pushes per week.',
  );
});
