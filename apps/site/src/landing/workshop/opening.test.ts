import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vite-plus/test';

import { robotRadius } from './layout';
import { keeperOf, liftKeeper, stepKeepers, throwKeeper } from './shelf-keepers';
import { frameShelf } from './shelf-view';

describe('the opening scene', () => {
  it('fits both workers, the ledges and the drone above the sign', () => {
    const camera = new PerspectiveCamera(26, 1, 0.1, 20);

    for (const [width, height] of [
      [768, 352],
      [1024, 451],
      [1440, 608],
      [1920, 608],
    ] as const) {
      frameShelf(camera, width, height);

      for (const side of [-1, 1]) {
        const points = [
          new Vector3(side * 2.37, 0.4, 0.44),
          new Vector3(side * 2, 0, 0.53),
          new Vector3(side * 1.5, 1.16, 0.31),
          new Vector3(side * 2, 1.94, 0.3),
        ];

        for (const point of points) {
          const { x, y, z } = point.project(camera);
          expect(Math.max(Math.abs(x), Math.abs(y), Math.abs(z))).toBeLessThan(1);
        }
      }
    }
  });

  it('takes turns reading and puts the book back as soon as the visitor browses', () => {
    const left = keeperOf(-1, 'welder');
    const right = keeperOf(1, 'mechanic');
    const keepers = [left, right];
    const readers = new Set<number>();

    for (let frame = 1; frame < 26 * 60; frame++) {
      stepKeepers(keepers, 1 / 60, frame / 60, false, false);
      const reading = keepers.filter((keeper) => keeper.reading > 0);
      expect(reading.length).toBeLessThan(2);

      for (const keeper of reading) {
        readers.add(keeper.id);
        expect(keeper.motion).toBe('read');
        expect(Math.abs(keeper.body.position.x)).toBeGreaterThan(1.93);
      }
    }

    expect([...readers]).toEqual([right.id, left.id]);
    stepKeepers(keepers, 1 / 60, 8, false, true);
    expect(keepers.some(({ reading }) => reading > 0)).toBe(false);
  });

  it.each([24, 30, 60, 120])('recovers from a throw at %i frames per second', (fps) => {
    const left = keeperOf(-1, 'welder');
    const right = keeperOf(1, 'mechanic');
    const keepers = [left, right];

    liftKeeper(left);
    Object.assign(left.body.position, { x: 0.5, y: 1.32 });
    stepKeepers(keepers, 1 / fps, 0, false, false);
    expect(left.motion).toBe('dangle');
    throwKeeper(left, 20, 14);
    expect(left.body.free).toBe(true);
    let landed = false;

    for (let frame = 1; frame <= fps * 7; frame++) {
      stepKeepers(keepers, 1 / fps, frame / fps, false, false);

      if (left.mode === 'down') landed = true;
    }

    expect(landed).toBe(true);
    expect(left.mode).toBe('active');
    expect(left.body.position.x).toBeLessThan(-1.8);
    expect(left.body.position.y).toBeCloseTo(robotRadius);
    expect(left.body.free).toBe(false);
  });
});
