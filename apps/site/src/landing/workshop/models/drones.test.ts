import { Vector3 } from 'three';
import { describe, expect, it } from 'vite-plus/test';

import {
  type Course,
  type Flight,
  flightAt,
  type Outing,
  outingCourse,
  outings,
  readingOf,
} from './drones';

/** Where outings reach in these tests: peeks either side over the page, and the screen's edge. */
const reach = {
  peeks: [new Vector3(-6, 8, 2.5), new Vector3(6, 8, 2.5)] as const,
  edge: 13,
  perches: [new Vector3(-1.2, 6.5, 2.5), new Vector3(1.2, 6.5, 2.5)] as const,
  scan: [new Vector3(-4, 8.5, 2.5), new Vector3(4, 8.5, 2.5)] as const,
};

/** A drone's own course in these tests: a point over the floor. */
const course: Course = { at: new Vector3(2, 2.2, 0.5), face: null };

/** What a drone did on an outing, frame by frame, as `follow` saw it. */
interface Seen {
  readonly ended: number | null;
  readonly path: Array<{
    readonly x: number;
    readonly y: number;
    readonly face: number | null;
    readonly rotors: number;
    readonly reading: number | null;
  }>;
}

/** Flies a drone on an outing, straight at where it's sent at a drone's top speed, for up to 30 seconds or until it ends. */
const follow = (outing: Outing, flight: Flight): Seen => {
  const path: Array<{
    x: number;
    y: number;
    face: number | null;
    rotors: number;
    reading: number | null;
  }> = [];
  const step = 1 / 60;
  const way = new Vector3();

  for (let frame = 0; frame < 30 * 60; frame++) {
    outing.for += step;
    const to = outingCourse(outing, flight, reach, course, frame * step);
    if (to === null) return { ended: outing.for, path };

    way.subVectors(to.at, flight.position);
    flight.position.addScaledVector(way, Math.min(1, (3.4 * step) / Math.max(way.length(), 1e-6)));
    path.push({
      x: flight.position.x,
      y: flight.position.y,
      face: to.face,
      rotors: to.rotors ?? 1,
      reading: readingOf(outing),
    });
  }

  return { ended: null, path };
};

describe('a drone’s outing', () => {
  it('peeks up over the page on its side, turns to the visitor there, and comes back to its course', () => {
    const outing: Outing = {
      index: 0,
      kind: 'peek',
      side: 1,
      for: 0,
      round: false,
      leg: 'out',
      legAt: 0,
    };
    const { ended, path } = follow(outing, flightAt(course.at));
    const up = path.filter(({ y }) => y > 7.5);

    expect(up.length).toBeGreaterThan(60);
    expect(up.every(({ x }) => x > 5)).toBe(true);
    expect(up.some(({ face }) => face !== null && Math.abs(face) <= 0.6)).toBe(true);
    expect(ended).not.toBeNull();
    expect(ended ?? 0).toBeGreaterThan(outings.up + outings.hover);
  });

  it('goes out past the edge on its side and comes back round from the other', () => {
    const outing: Outing = {
      index: 0,
      kind: 'round',
      side: -1,
      for: 0,
      round: false,
      leg: 'out',
      legAt: 0,
    };
    const { ended, path } = follow(outing, flightAt(course.at));
    const left = path.findIndex(({ x }) => x < -reach.edge);
    const right = path.findIndex(({ x }, index) => index > left && x > reach.edge - 0.5);

    expect(left).toBeGreaterThan(-1);
    expect(right).toBeGreaterThan(left);
    expect(outing.round).toBe(true);
    expect(ended).not.toBeNull();
  });

  it('lands on the button on its side, rests there facing the visitor, its rotors slowed, and flies back', () => {
    const outing: Outing = {
      index: 1,
      kind: 'perch',
      side: -1,
      for: 0,
      round: false,
      leg: 'out',
      legAt: 0,
    };
    const { ended, path } = follow(outing, flightAt(course.at));
    const perch = reach.perches[0];
    const resting = path.filter(({ rotors }) => rotors < 1);

    expect(resting.length / 60).toBeGreaterThan(outings.rest);
    expect(
      resting.every(
        ({ x, y, face }) =>
          Math.abs(x - perch.x) < 0.05 && Math.abs(y - perch.y) < 0.05 && face === 0,
      ),
    ).toBe(true);
    expect(ended).not.toBeNull();
  });

  it('reads the headline left to right, its beam’s place going from 0 to 1, and flies back', () => {
    const outing: Outing = {
      index: 0,
      kind: 'scan',
      side: 1,
      for: 0,
      round: false,
      leg: 'out',
      legAt: 0,
    };
    const { ended, path } = follow(outing, flightAt(course.at));
    const read = path.filter(({ reading }) => reading !== null);
    const [first, last] = [read[0], read.at(-1)];

    expect(read.length / 60).toBeGreaterThan(outings.read - 0.1);
    expect(first?.x ?? 0).toBeLessThan(-3);
    expect(last?.x ?? 0).toBeGreaterThan(3);
    expect(last?.reading ?? 0).toBeGreaterThan(0.95);
    expect(read.every(({ y }) => Math.abs(y - reach.scan[0].y) < 0.3)).toBe(true);
    expect(ended).not.toBeNull();
  });
});
