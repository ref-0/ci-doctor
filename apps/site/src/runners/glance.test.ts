import { describe, expect, it } from 'vite-plus/test';

import { glanceOf } from './glance';

describe('the glance', () => {
  const glance = glanceOf(5);

  it('lists the fastest Redis builds on x64 Linux, fastest first', () => {
    const seconds = glance.fastest.map((each) => each.seconds);

    expect(glance.fastest).toHaveLength(5);
    expect(seconds).toEqual(seconds.toSorted((a, b) => a - b));
    expect(glance.fastest.every(({ row }) => row.measured.system === 'linux')).toBe(true);
  });

  it('finds GitHub’s own x64 runner, slower than the fastest', () => {
    expect(glance.github?.row.runner.id).toBe('github');
    expect(glance.github?.seconds).toBeGreaterThan(glance.fastest[0]?.seconds ?? Infinity);
  });
});
