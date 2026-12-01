import { describe, expect, it } from 'vite-plus/test';

import { plume, plumeAfter, wispOf } from './plume';

/** How thick the column is after following the fire's `level` for `seconds`, a frame at a time, from `was`. */
const after = (was: number, level: number, seconds: number) => {
  let thick = was;

  for (let frame = 0; frame < Math.round(seconds * 60); frame++)
    thick = plumeAfter(thick, level, 1 / 60);

  return thick;
};

describe('plumeAfter', () => {
  it('grows to full within its growing time once the fire catches, and no further', () => {
    expect(after(0, 1, plume.grows / 2)).toBeCloseTo(0.5, 1);
    expect(after(0, 1, plume.grows + 0.1)).toBe(1);
  });

  it('clears over about four seconds once the fire is out, slower than it grew', () => {
    expect(plume.clears).toBe(4);
    expect(plume.clears).toBeGreaterThan(plume.grows);
    expect(after(1, 0, 2)).toBeCloseTo(0.5, 1);
    expect(after(1, 0, 3.8)).toBeGreaterThan(0);
    expect(after(1, 0, 4.1)).toBe(0);
  });

  it('stays full while the fire burns, however low it has been put out to', () => {
    expect(after(1, 0.05, plume.clears)).toBe(1);
  });

  it('never grows while time stands still, as it does where motion is reduced', () => {
    let thick = 0;

    for (let frame = 0; frame < 600; frame++) thick = plumeAfter(thick, 1, 0);

    expect(thick).toBe(0);
  });
});

describe('wispOf', () => {
  it('widens as a puff climbs', () => {
    const widths = [0, 0.25, 0.5, 0.75, 1].map((up) => wispOf(up, 1).width);

    expect(widths).toEqual([...widths].sort((a, b) => a - b));
  });

  it('fades in out of the fire, thins to nothing at the top, and stays well short of solid', () => {
    const solids = Array.from({ length: 101 }, (_, step) => wispOf(step / 100, 1).solid);

    expect(solids[0]).toBe(0);
    expect(solids[100]).toBe(0);
    expect(Math.max(...solids)).toBeLessThanOrEqual(0.5);
    expect(solids[25]).toBeGreaterThan(0.1);
    expect(solids[5]).toBeLessThan(solids[25] ?? 0);
    expect(solids[90]).toBeLessThan(solids[50] ?? 0);
    expect(solids[90]).toBeGreaterThan(0);
  });

  it("takes the fire's light only near its foot", () => {
    expect(wispOf(0, 1).lit).toBe(1);
    expect(wispOf(0.15, 1).lit).toBeGreaterThan(0);
    expect(wispOf(0.4, 1).lit).toBe(0);
  });

  it('shows nothing once the column has cleared', () => {
    expect([0.1, 0.5, 0.9].map((up) => wispOf(up, 0).solid)).toEqual([0, 0, 0]);
  });
});
