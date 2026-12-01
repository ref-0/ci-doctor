import { describe, expect, it } from 'vite-plus/test';

import {
  aloftAt,
  type CoatFlight,
  type Grounds,
  flightFor,
  flightOf,
  floating,
  flying,
  type Phase,
} from './coat-flight';
import type { Spot, Vec } from './physics';

/** A frame of the workshop's time, in seconds. */
const tick = 1 / 60;

/** A bench 16 wide and 9.6 deep, flat, and a robot 0.68 wide. */
const grounds: Grounds = { halfWidth: 8, halfDepth: 4.8, groundAt: () => 0, radius: 0.34 };

/** How far either way of the middle the view's edge falls, as on a wide screen. */
const edge = 12.5;

/** A floor free everywhere but a block in its middle, where nothing may land. */
const freeButMiddle = (spot: Spot) => Math.hypot(spot.x, spot.z - 1) > 1.2;

const held: Vec = { x: 1, y: 1.6, z: 0.5 };

const flightFrom = (velocity: Vec, from: Vec = held, free = freeButMiddle) =>
  flightOf({ grounds, from, velocity, heading: 0.3, edge, free });

/** Each leg's phase, in order. */
const phasesOf = (flight: CoatFlight) => flight.legs.map((leg) => leg.phase);

/** Where the flight is each frame, start to end. */
const framesOf = (flight: CoatFlight) => {
  const lasts = flightFor(flight);
  const frames = [];

  for (let time = 0; time <= lasts + tick; time += tick) frames.push(aloftAt(flight, time));

  return frames;
};

/** Throws every way and at every strength the visitor can, from where they may hold it. */
const throws: ReadonlyArray<readonly [Vec, Vec]> = [
  [held, { x: 12, y: 2, z: 0 }],
  [held, { x: -12, y: 2, z: 0 }],
  [held, { x: 0, y: 13, z: 0 }],
  [held, { x: 0, y: 1, z: 12 }],
  [held, { x: 0, y: 1, z: -12 }],
  [held, { x: 5, y: 0.5, z: 0 }],
  [
    { x: 20, y: 9, z: 4 },
    { x: 9, y: 9, z: 3 },
  ],
  [
    { x: -7.5, y: 1.4, z: -4 },
    { x: -9, y: 1, z: -8 },
  ],
];

describe('the coated robot let go', () => {
  it('floats down when dropped and flies when thrown, a throw being as fast as `throwsFrom`', () => {
    expect(flightFrom({ x: 0, y: 0, z: 0 }).lift).toBe('dropped');
    expect(flightFrom({ x: floating.throwsFrom * 0.9, y: 0, z: 0 }).lift).toBe('dropped');
    expect(flightFrom({ x: floating.throwsFrom, y: 0, z: 0 }).lift).toBe('thrown');
  });

  it('rights itself, hangs, sinks and touches down when dropped', () => {
    expect(phasesOf(flightFrom({ x: 1, y: 0, z: 0 }))).toEqual([
      'righting',
      'hanging',
      'sinking',
      'touching',
      'landed',
    ]);
  });

  it('brakes, hovers, tips, flies off and makes each pass, the last pulling up, before it lands', () => {
    const passes = flying.passes.flatMap((_, index): ReadonlyArray<Phase> =>
      index === flying.passes.length - 1 ? ['away', 'passing', 'pulling'] : ['away', 'passing'],
    );

    expect(phasesOf(flightFrom({ x: 9, y: 2, z: 0 }))).toEqual([
      'braking',
      'poised',
      'tipping',
      'leaving',
      ...passes,
      'hanging',
      'sinking',
      'touching',
      'landed',
    ]);
  });

  it('makes each pass faster than the last, left to right, out past the view’s edges', () => {
    const flight = flightFrom({ x: -9, y: 2, z: 0 });
    const crossings = flight.legs.filter((leg) => leg.phase === 'passing');

    expect(crossings).toHaveLength(flying.passes.length);
    crossings.forEach((leg, index) => {
      expect(leg.from.x).toBeLessThan(-edge);
      expect(leg.to.x).toBeGreaterThan(leg.from.x);
      expect(leg.speed).toBeGreaterThan(crossings[index - 1]?.speed ?? flying.leaves);
    });
  });

  it('leaves at the speed it was let go at, and never jumps but out of sight', () => {
    for (const [from, velocity] of [...throws, [held, { x: 2, y: -1, z: 1 }] as const]) {
      const flight = flightFrom(velocity, from);
      const frames = framesOf(flight);
      const [first, soon] = [aloftAt(flight, 0), aloftAt(flight, 1e-4)];

      expect((soon.position.x - first.position.x) / 1e-4).toBeCloseTo(velocity.x, 1);
      expect((soon.position.y - first.position.y) / 1e-4).toBeCloseTo(velocity.y, 1);

      const seenSteps = frames.slice(1).flatMap((frame, index) => {
        const before = frames[index];
        const outOfSight =
          before === undefined ||
          (Math.abs(frame.position.x) > edge && Math.abs(before.position.x) > edge);

        return outOfSight
          ? []
          : [
              Math.hypot(
                frame.position.x - before.position.x,
                frame.position.y - before.position.y,
                frame.position.z - before.position.z,
              ),
            ];
      });

      expect(Math.max(...seenSteps)).toBeLessThan(30 * tick);
    }
  });

  it('always ends on its feet, upright, on free floor inside the room, never under it', () => {
    for (const [from, velocity] of [...throws, [held, { x: 0.5, y: 0, z: 0 }] as const]) {
      const flight = flightFrom(velocity, from);
      const frames = framesOf(flight);
      const last = frames[frames.length - 1];

      expect(last?.phase).toBe('landed');
      expect(last?.position.y).toBeCloseTo(grounds.radius, 6);
      expect(last?.pitch).toBe(0);
      expect(last?.bank).toBe(0);
      expect(last?.upright).toBe(1);
      expect(Math.abs(last?.position.x ?? Infinity)).toBeLessThan(grounds.halfWidth);
      expect(Math.abs(last?.position.z ?? Infinity)).toBeLessThan(grounds.halfDepth);
      expect(freeButMiddle(flight.landing)).toBe(true);
      frames.forEach((frame) => {
        expect(frame.position.y).toBeGreaterThanOrEqual(grounds.radius - 1e-6);
      });
    }
  });

  it('touches down gently, with no bounce', () => {
    const frames = framesOf(flightFrom({ x: 0, y: 0, z: 0 }, { x: 1, y: 6, z: 0 }));
    const sinking = frames.filter((frame) => frame.phase === 'sinking');
    const [beforeLast, last] = sinking.slice(-2);

    expect(Math.abs(((last?.position.y ?? 0) - (beforeLast?.position.y ?? 0)) / tick)).toBeLessThan(
      0.1,
    );
    frames.slice(1).forEach((frame, index) => {
      expect(frame.position.y).toBeLessThanOrEqual((frames[index]?.position.y ?? 0) + 0.06);
    });
  });

  it('shouts as it flies, on every pass while in view, from its first, and never when dropped', () => {
    const frames = framesOf(flightFrom({ x: 9, y: 2, z: 0 }));
    const shouting = frames.filter((frame) => frame.shout !== null);
    const [first] = shouting;

    expect(first?.pass).toBe(1);
    expect(new Set(shouting.map((frame) => frame.pass))).toEqual(
      new Set(flying.passes.map((_, index) => index + 1)),
    );
    shouting.forEach((frame) => {
      expect(frame.phase).toBe('passing');
      expect(Math.abs(frame.position.x)).toBeLessThanOrEqual(edge);
    });
    shouting.slice(1).forEach((frame, index) => {
      expect(frame.shout).toBeGreaterThan(shouting[index]?.shout ?? Infinity);
    });
    expect(framesOf(flightFrom({ x: 1, y: 0, z: 0 })).some((frame) => frame.shout !== null)).toBe(
      false,
    );
  });
});
