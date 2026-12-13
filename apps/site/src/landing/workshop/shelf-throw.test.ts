import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vite-plus/test';

import { keeperOf, liftKeeper, stepKeepers, throwKeeper } from './shelf-keepers';
import { dragDepth, throwRoom, throwTrail } from './shelf-throw';
import { framePage, frameShelf } from './shelf-view';

describe('throwing toys off the shelf', () => {
  it('still throws on a single large move after a pause and settles after a slow correction', () => {
    const trail = throwTrail();
    trail.record(0, new Vector3());
    trail.record(600, new Vector3(1.1, 0, 0));
    expect(trail.speed(610).x).toBeGreaterThan(10);
    trail.record(810, new Vector3(1.11, 0, 0));
    expect(trail.speed(820).length()).toBeLessThan(0.2);
    expect(trail.speed(950).length()).toBe(0);
  });

  it.each([30, 60, 120])('keeps the flick through the last small movement at %i Hz', (rate) => {
    const trail = throwTrail();
    const at = new Vector3(0, 1, dragDepth);

    for (let i = 0; i <= rate / 3; i++) {
      at.x = (i / rate) * 10;
      trail.record((i * 1000) / rate, at);
    }

    at.x += 0.001;
    trail.record(336, at);
    trail.record(340, at);
    const velocity = trail.speed(348);
    expect(velocity.x).toBeGreaterThan(9);
    expect(velocity.y).toBeGreaterThan(0);
    expect(trail.speed(450).length()).toBe(0);
    trail.reset();
    expect(trail.speed(350).length()).toBe(0);
  });

  it.each([24, 60, 120])('lets a keeper clear each edge and come home at %i fps', (fps) => {
    const camera = new PerspectiveCamera(26, 1, 0.1, 20);
    const view = camera.clone();
    frameShelf(camera, 1500, 608);
    framePage(view, camera, { width: 1500, height: 608, top: 270, left: 0 }, 1500, 1050);
    const room = throwRoom(view);

    for (const [x, y] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const keeper = keeperOf(-1, 'welder');
      liftKeeper(keeper);
      Object.assign(keeper.body.position, { x: 0, y: 1.1 });
      throwKeeper(keeper, x * 13, y * 13 + Math.abs(x) * 2);
      let furthest = 0;
      let outside = 0;
      const point = new Vector3();

      for (let frame = 1; frame <= 10 * fps; frame++) {
        stepKeepers([keeper], 1 / fps, frame / fps, false, false, room);
        point.copy(keeper.body.position).project(view);
        const distance = point.x * x + point.y * y;
        furthest = Math.max(furthest, distance);

        if (distance > 1.25) outside += 1 / fps;
      }

      expect(furthest).toBeGreaterThan(1.25);
      expect(outside).toBeGreaterThan(0.3);
      expect(keeper.mode).toBe('active');
      expect(keeper.body.position.x).toBeCloseTo(-1.91);
      expect(keeper.returnIn).toBe(0);
    }
  });
});
