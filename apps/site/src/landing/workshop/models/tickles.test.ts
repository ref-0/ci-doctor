import { Color } from 'three';
import { describe, expect, it } from 'vite-plus/test';

import { ticklesOf } from './tickles';

describe('tickling the robots', () => {
  it('heats up at four, blows at seven, then loses the soot and restores the original paint', () => {
    const enamel = new Color('#7cc45a');
    const base = enamel.clone();
    const tickles = ticklesOf([enamel]);
    const presses = Array.from({ length: 6 }, (_, i) => tickles.press(0, i * 0.15));
    expect(presses).toEqual([0, 0, 0, 0.25, 0.5, 0.75]);
    tickles.step(0, 0.8, 0.05);
    expect(enamel.r).toBeGreaterThan(base.r);
    expect(tickles.press(0, 0.9)).toBe(1);
    tickles.step(0, 1, 0.1);
    expect(enamel.getHexString()).toBe('1b1a19');
    expect(tickles.press(0, 1.1)).toBe(0);
    tickles.step(0, 8, 7);
    expect(enamel).toEqual(base);
  });

  it('breaks the streak on a pause or a different robot and cools back down', () => {
    const left = new Color('#7cc45a');
    const right = new Color('#ffc343');
    const tickles = ticklesOf([left, right]);

    for (let i = 0; i < 5; i++) tickles.press(0, i * 0.2);
    expect(tickles.step(0, 1, 0.1)?.heat).toBe(0.5);
    expect(tickles.press(1, 1.1)).toBe(0);
    expect(tickles.press(0, 1.2)).toBe(0);
    tickles.press(0, 1.3);
    tickles.press(0, 1.4);
    expect(tickles.press(0, 2.4)).toBe(0);
    tickles.step(0, 5, 2);
    expect(left.getHexString()).toBe('7cc45a');
    expect(right.getHexString()).toBe('ffc343');
  });
});
