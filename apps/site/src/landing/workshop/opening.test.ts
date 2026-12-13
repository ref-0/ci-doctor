import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vite-plus/test';

import { robotRadius } from './layout';
import type { BookModel } from './models/shelf-model';
import { keeperOf, liftKeeper, popKeeper, stepKeepers, throwKeeper } from './shelf-keepers';
import { dragDepth } from './shelf-throw';
import { framePage, frameShelf, readerOf } from './shelf-view';

describe('the opening scene', () => {
  it.each([
    [768, 352, 1040, 261],
    [1440, 608, 900, -165],
    [2560, 496, 820, 210],
  ])(
    'extends the picture above and below a %i px shelf without moving it',
    (width, height, screen, top) => {
      const camera = new PerspectiveCamera(26, 1, 0.1, 20);
      const view = camera.clone();
      const left = -7.5;
      frameShelf(camera, width, height);
      framePage(view, camera, { width, height, top, left }, width, screen);

      for (const x of [0, width / 2, width]) {
        for (const y of [0, top + height / 2, screen]) {
          const ray = new Vector3((2 * (x - left)) / width - 1, 1 - (2 * (y - top)) / height, 0)
            .unproject(camera)
            .sub(camera.position);
          const point = ray
            .multiplyScalar((dragDepth - camera.position.z) / ray.z)
            .add(camera.position);
          point.project(view);
          expect(((point.x + 1) * width) / 2).toBeCloseTo(x);
          expect(((1 - point.y) * screen) / 2).toBeCloseTo(y);
        }
      }

      expect(camera.view).toBeNull();
    },
  );

  it.each([24, 60, 120])('returns from a wide or low drop without teleporting at %i fps', (fps) => {
    for (const height of [3.8, -1.9, -10]) {
      const keeper = keeperOf(1, 'mechanic');
      liftKeeper(keeper);
      Object.assign(keeper.body.position, { x: -4.2, y: height });
      throwKeeper(keeper, 0, 0);
      const step = (frame: number) => stepKeepers([keeper], 1 / fps, frame / fps, false, false);
      step(1);
      expect(keeper.body.position.x).toBeCloseTo(-4.2);
      expect(Math.abs(keeper.body.position.y - height)).toBeLessThan(23 / fps);

      for (let frame = 2; frame < 13 * fps; frame++) step(frame);

      expect(keeper.mode).toBe('active');
      expect(keeper.body.position.x).toBeCloseTo(1.91);
      expect(keeper.body.position.y).toBeCloseTo(robotRadius);
    }
  });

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

  it('keeps the book up on a quick change, taking the latest choice as the cover turns', () => {
    const frames: number[] = [];
    const books = Array.from({ length: 14 }, (_, index): Pick<BookModel, 'hold'> => ({
      hold: (_, share) => {
        expect(share).toBe(1);
        frames.push(index);
      },
    }));
    const show = readerOf(new Scene(), new PerspectiveCamera(), books, false);
    show(13, 0.6);
    show(0, 0.04);
    show(1, 0.04);
    show(2, 0.04);
    show(2, 0.12);
    expect(frames).toEqual([13, 13, 13, 2, 2]);
  });

  it('changes books immediately when motion is reduced, even with the clock stopped', () => {
    const seen: number[] = [];
    const books = [0, 1].map((index) => ({
      hold: () => {
        seen.push(index);
      },
    }));
    const show = readerOf(new Scene(), new PerspectiveCamera(), books, true);
    show(1, 0);
    show(0, 0);
    show(null, 0);
    expect(seen).toEqual([1, 0]);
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

  it('lets a visitor cross gaps between covers without reaching over them', () => {
    const keeper = keeperOf(1, 'mechanic');
    const step = (frame: number, browsing: boolean) =>
      stepKeepers([keeper], 1 / 60, frame / 60, false, browsing);

    for (let frame = 360; frame < 420; frame++) step(frame, false);
    expect(keeper.reading).toBe(1);

    // A pointer crosses a book every 12 frames, then stops over a gap.
    for (let frame = 420; frame < 540; frame++) {
      step(frame, frame < 490 && frame % 12 === 0);
      expect(keeper.reading).toBe(0);
      expect(keeper.face).toBe('curious');
    }

    step(565, false);
    expect(keeper.reading).toBe(1);
    step(568, true);
    step(650, false);
    expect(keeper.reading).toBe(0);
    expect(keeper.face).toBe('calm');
  });

  it.each([false, true])('launches and recovers a tickled keeper (held %s)', (held) => {
    const keeper = keeperOf(-1, 'welder');

    if (held) {
      liftKeeper(keeper);
      keeper.body.position.y = 1.38;
    }

    keeper.tickled = 0.75;
    popKeeper(keeper);
    expect(keeper.body.free).toBe(true);
    expect(keeper.body.grounded).toBe(false);
    expect(keeper.body.velocity.y).toBeGreaterThan(0);
    expect(keeper.tickled).toBe(0);
    const motions = new Set<string>();

    for (let frame = 0; frame < 360; frame++) {
      stepKeepers([keeper], 1 / 60, frame / 60, false, false);
      motions.add(keeper.motion);
      expect(keeper.body.position.y).toBeLessThanOrEqual(1.54);
    }

    expect(motions).toContain('tumble');
    expect(motions).toContain('lie');
    expect(motions).toContain('rise');
    expect(keeper.mode).toBe('active');
    expect(keeper.body.position.x).toBeCloseTo(-1.91);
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
