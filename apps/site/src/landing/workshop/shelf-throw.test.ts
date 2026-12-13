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

  it.each([-1, 1] as const)(
    'carries a short flick toward side %i through a late release',
    (side) => {
      const trail = throwTrail();
      trail.record(0, new Vector3());
      trail.record(400, new Vector3(side * 0.36, 0, 0));
      trail.record(408, new Vector3(side * 0.38, 0, 0));
      expect(trail.speed(465).x * side).toBeGreaterThan(9);
      expect(trail.speed(650).length()).toBe(0);
      expect(trail.speed(650, side).x * side).toBeGreaterThan(9);
    },
  );

  it('follows a turn back in from the edge and ignores a few pixels of jitter', () => {
    const trail = throwTrail();
    trail.record(0, new Vector3());
    trail.record(50, new Vector3(2.4, 0, 0));
    trail.record(56, new Vector3(2.38, 0, 0));
    expect(trail.speed(60, 1).x).toBeGreaterThan(9);
    trail.record(75, new Vector3(2.33, 0, 0));
    trail.record(95, new Vector3(2.26, 0, 0));
    expect(trail.speed(100, 1).x).toBeLessThan(-3);
  });

  it('respects a gentle placement, an inward flick and a dive beside the edge', () => {
    const trail = throwTrail();
    trail.record(0, new Vector3(2, 1, 0));
    trail.record(90, new Vector3(2.09, 1, 0));
    expect(trail.speed(95).x).toBeCloseTo(1);
    trail.record(230, new Vector3(1.72, 1, 0));
    expect(trail.speed(235, 1).x).toBeLessThan(-9);
    trail.record(400, new Vector3(1.72, 0.6, 0));
    const dive = trail.speed(405, 1);
    expect(dive.x).toBe(0);
    expect(dive.y).toBeLessThan(-9);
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
    expect(trail.speed(450).x).toBeGreaterThan(9);
    expect(trail.speed(580).length()).toBe(0);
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
