import { describe, expect, it } from 'vite-plus/test';

import { armAt, rateAt, slowing, slowOn, slowsTime } from './slow-time';
import { type Robot, worldOf } from './world';

/** A frame of the visitor's time, in seconds. */
const tick = 1 / 60;

/** A robot of a still workshop's, to dress and send about. */
const robotOf = (): Robot => {
  const world = worldOf(['ci-doctor', 'cache-ci'], {
    lively: false,
    random: () => 0.5,
    opening: 'fixed',
  });
  const [robot] = world.robots;
  if (robot === undefined) throw new Error('No robot');

  return robot;
};

/** The share after holding F, or not, for `seconds`, from `share`, a frame at a time. */
const after = (share: number, holding: boolean, seconds: number) => {
  let now = share;

  for (let time = 0; time < seconds - 1e-9; time += tick) now = slowOn(now, holding, tick);

  return now;
};

describe('slowing time with the coated robot', () => {
  it('is what F does with a robot in its coat, and never with one without, mid takeover, or under reduced motion', () => {
    const robot = robotOf();

    expect(slowsTime(robot, false)).toBe(false);

    robot.coat = true;

    expect(slowsTime(robot, false)).toBe(true);
    expect(slowsTime(robot, true)).toBe(false);

    const from = { x: 0, z: 0 };
    robot.job = [{ do: 'possess', from }];

    expect(slowsTime(robot, false)).toBe(false);
  });

  it('slows all the way while F is held, stays there, and comes back once it’s let go', () => {
    const slowed = after(0, true, slowing.into);

    expect(slowed).toBeCloseTo(1, 6);
    expect(rateAt(slowed)).toBeCloseTo(slowing.slowest, 6);
    const held = after(slowed, true, 5);

    expect(held).toBe(1);

    const back = after(held, false, slowing.back + 2 * tick);

    expect(back).toBe(0);
    expect(rateAt(back)).toBe(1);
  });

  it('turns back from where it is when F is let go partway, never jumping', () => {
    const partway = after(0, true, slowing.into / 2);
    const turned = slowOn(partway, false, tick);

    expect(turned).toBeLessThan(partway);
    expect(Math.abs(rateAt(turned) - rateAt(partway))).toBeLessThan(0.05);

    for (let share = 0; share < 1; share += 0.001) {
      expect(Math.abs(rateAt(share + 0.001) - rateAt(share))).toBeLessThan(0.01);
      expect(rateAt(share + 0.001)).toBeLessThanOrEqual(rateAt(share));
    }
  });

  it('leads with the arm: out as time starts to slow, and all the way out before it’s slowest', () => {
    expect(armAt(0)).toBe(0);
    expect(armAt(slowing.armOut)).toBe(1);
    expect(rateAt(slowing.armOut)).toBeGreaterThan(slowing.slowest);

    for (let share = 0.05; share < slowing.armOut; share += 0.05) {
      const slowed = (1 - rateAt(share)) / (1 - slowing.slowest);

      expect(armAt(share)).toBeGreaterThan(slowed);
    }
  });
});
