import { describe, expect, it } from 'vite-plus/test';

import { measured } from './bench/bench';
import { glanceOf } from './glance';
import { runners } from './runners';

describe('the glance', () => {
  const glance = glanceOf(5);

  it('counts every provider and every runner measured', () => {
    expect(glance.providers).toBe(runners.length);
    expect(glance.measured).toBe(measured.length);
  });

  it('spans the x64 Linux list prices, leaving out a price that is only arm64’s', () => {
    const x64 = runners.flatMap(({ usdAt4, armOnly }) =>
      usdAt4 === null || armOnly ? [] : [usdAt4],
    );

    expect(glance.cheapest).toBe(Math.min(...x64));
    expect(glance.dearest).toBe(Math.max(...x64));
    expect(glance.cheapest).toBeLessThan(glance.dearest);
  });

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
