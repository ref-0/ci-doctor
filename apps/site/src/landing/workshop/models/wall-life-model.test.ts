import { describe, expect, it } from 'vite-plus/test';

import { clockReading } from './wall-life-model';

describe('the workshop clock', () => {
  it('shows the same instant in both zones and advances in whole seconds for reduced motion', () => {
    const instant = new Date('2026-05-14T23:59:45.500Z');
    const swept = clockReading(instant, true, false);
    const tick = clockReading(instant, true, true);
    expect(swept.seconds).toBe(45.5);
    expect(swept.minutes).toBeCloseTo(59 + 45.5 / 60);
    expect(swept.hours).toBeCloseTo(11 + swept.minutes / 60);
    expect(tick.seconds).toBe(45);
    expect(tick.minutes).toBeCloseTo(59.75);
    const local = clockReading(instant, false, true);
    expect(local.minutes).toBeCloseTo(instant.getMinutes() + 0.75);
    expect(local.hours).toBeCloseTo((instant.getHours() % 12) + local.minutes / 60);
  });
});
