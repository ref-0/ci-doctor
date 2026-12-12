import { Group, Vector3 } from 'three';
import { describe, expect, it } from 'vite-plus/test';

import {
  carry,
  type Course,
  courseOn,
  type Flight,
  flightAt,
  type Outing,
  outingCourse,
  outings,
  readingOf,
  tumbleIn,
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

describe('a drone in hand', () => {
  it('turns the short way toward the visitor while its fans counter-rotate', () => {
    const [left, right] = [new Group(), new Group()];
    const model = { group: new Group(), rotors: [left, right] };
    const flight = flightAt(new Vector3(0, 2, 0));
    flight.heading = Math.PI - 0.1;
    const viewer = new Vector3(-1, 2, -10);
    const hand = flight.position.clone();

    for (let i = 0; i < 60; i += 1) carry(model, flight, hand, i / 60, 1 / 60, viewer);

    expect(flight.heading).toBeCloseTo(Math.PI + Math.atan(0.1), 3);
    expect(left.rotation.y).not.toBeCloseTo(0);
    expect(left.rotation.y).toBeCloseTo(-right.rotation.y);
    expect(flight.position.equals(hand)).toBe(true);
  });
});

describe('the drones’ places', () => {
  /** A belt and a pile far from the workshop's own, so a course read from anywhere else would miss them. */
  const beat = { belt: { from: 10, to: 20, z: -7, gate: 13 }, pile: { x: 40, z: 50 } } as const;
  const courseOf = courseOn(beat);
  const clocks = Array.from({ length: 120 }, (_, index) => index * 0.5);

  it('sends the scanner over the belt it is given, and to its gate to read a build', () => {
    const patrol = clocks.map(
      (clock) => courseOf('scanner', clock, { reading: false, burning: false }).at,
    );
    const reading = clocks.map(
      (clock) => courseOf('scanner', clock, { reading: true, burning: false }).at,
    );

    expect(
      patrol.every(({ x, z }) => x >= 11.4 && x <= 18.6 && Math.abs(z - -6.6) <= 0.12 + 1e-9),
    ).toBe(true);
    expect(
      reading.every(
        ({ x, z }) => Math.abs(x - 13) <= 0.05 + 1e-9 && Math.abs(z - -6.92) <= 0.04 + 1e-9,
      ),
    ).toBe(true);
  });

  it('circles the camera round the pile it is given while it burns, facing it', () => {
    clocks.forEach((clock) => {
      const { at, face } = courseOf('camera', clock, { reading: false, burning: true });

      expect(Math.abs(at.x - 40)).toBeLessThanOrEqual(1.5);
      expect(Math.abs(at.z - 50)).toBeLessThanOrEqual(1.15);
      expect(face).toBeCloseTo(Math.atan2(40 - at.x, 50 - at.z));
    });
  });

  it('keeps a thrown drone in the room it is given: over its ground, inside its reach and walls', () => {
    const room = {
      groundAt: () => 2,
      roam: { halfWidth: 3 },
      wall: { z: -10 },
      bench: { halfDepth: 4 },
    };
    const tumble = tumbleIn(room);
    const model = { group: new Group(), rotors: [] };
    const throws = [
      new Vector3(20, 4, 0),
      new Vector3(-20, 0, 0),
      new Vector3(0, 2, 20),
      new Vector3(0, 2, -20),
    ];

    throws.forEach((speed) => {
      const flight = {
        ...flightAt(new Vector3(0, 5, 0)),
        mode: 'thrown' as const,
        velocity: speed.clone(),
      };
      const seen: Array<Vector3> = [];

      for (let frame = 0; frame < 8 * 60; frame++) {
        tumble(model, flight, 1 / 60);
        seen.push(flight.position.clone());
      }

      expect(seen.every(({ x }) => Math.abs(x) <= 3)).toBe(true);
      expect(seen.every(({ z }) => z >= -9.75 && z <= 4)).toBe(true);
      expect(seen.every(({ y }) => y >= 2.18 - 1e-9)).toBe(true);
      expect(seen.at(-1)?.y).toBeCloseTo(2.18, 1);
      expect(model.group.position.equals(flight.position)).toBe(true);
    });
  });
});
