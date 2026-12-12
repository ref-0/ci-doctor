import { describe, expect, it } from 'vite-plus/test';

import { crossing } from './paddle-duck';

const radius = 0.488;

describe('the wind-up duck', () => {
  it('paddles to a tap without overshooting, and stops inside the tube on a tap at the edge', () => {
    const duck = crossing(radius);
    duck.tap({ x: 0.3, z: -0.2 }, false);

    for (let i = 0; i < 120; i++) duck.advance(1 / 30, null);
    expect(duck.at.x).toBeCloseTo(0.3);
    expect(duck.at.y).toBeCloseTo(-0.2);
    expect(duck.speed()).toBeLessThan(0.001);
    expect(duck.wound()).toBe(0);
    duck.tap({ x: -0.7, z: -0.4 }, true);
    expect(duck.at.length()).toBeCloseTo(radius);
  });

  it('clears a jump aimed directly at it from any side, then swims around the float', () => {
    for (let i = 0; i < 12; i++) {
      const duck = crossing(radius);
      const angle = (i * Math.PI) / 6;
      const point = (a: number) => ({ x: Math.sin(a) * 0.22, z: Math.cos(a) * 0.22 });
      duck.tap(point(angle), true);
      let closest = Infinity;
      let farthest = 0;

      for (let j = 0; j < 288; j++) {
        const swimmer = point(angle + Math.max(0, j / 30 - 0.6) * 0.6);
        duck.advance(1 / 30, swimmer);

        if (j >= 17)
          closest = Math.min(closest, Math.hypot(duck.at.x - swimmer.x, duck.at.y - swimmer.z));
        farthest = Math.max(farthest, duck.at.length());
      }

      expect(farthest).toBeLessThanOrEqual(radius + 1e-6);
      expect(closest).toBeGreaterThan(0.47);
    }
  });
});
