import { describe, expect, it } from 'vite-plus/test';

import { flightFor } from './kit/coat-flight';
import { robotRadius } from './layout';
import { bringDown, grab, letGoOf, stepWorkshop } from './robots';
import { type Robot, type World, worldOf } from './world';

/** A frame of the workshop's time, in seconds. */
const tick = 1 / 60;

/** A workshop's coated robot, the workshop still unless `lively`. */
const coatedOf = (lively = false): readonly [World, Robot] => {
  const world = worldOf(['ci-doctor', 'cache-ci'], { lively, random: () => 0.5, opening: 'fixed' });
  const robot = world.robots.find((each) => each.role === 'worker');
  if (robot === undefined) throw new Error('No robot');

  robot.coat = true;

  return [world, robot];
};

/** Steps the workshop on a frame at a time for `seconds`. */
const run = (world: World, seconds: number) => {
  for (let time = 0; time < seconds; time += tick) stepWorkshop(world, tick);
};

describe('the coated robot’s flight in the workshop', () => {
  it('lands its flight on its feet, standing, and plans anew', () => {
    const [world, robot] = coatedOf();
    grab(world, robot);
    letGoOf(world, robot, { x: 9, y: 3, z: 0 }, false);

    expect(robot.mode).toBe('aloft');

    const flight = robot.aloft;
    if (flight === null) throw new Error('No flight');

    run(world, flightFor(flight) + 0.1);

    expect(robot.mode).toBe('active');
    expect(robot.aloft).toBeNull();
    expect(robot.body.position.y).toBeCloseTo(robotRadius, 6);
  });

  it('ends at once when the visitor catches it, held as any robot', () => {
    const [world, robot] = coatedOf();
    grab(world, robot);
    letGoOf(world, robot, { x: -9, y: 3, z: 0 }, false);
    run(world, 3);
    grab(world, robot);

    expect(robot.mode).toBe('held');
    expect(robot.aloft).toBeNull();
  });

  it('is set down on the floor at once when the workshop stops drawing, or under reduced motion', () => {
    const [world, robot] = coatedOf();
    grab(world, robot);
    letGoOf(world, robot, { x: 9, y: 3, z: 0 }, false);
    run(world, 4);
    bringDown(world);

    expect(robot.mode).toBe('active');
    expect(robot.body.position.y).toBeCloseTo(robotRadius, 6);

    grab(world, robot);
    letGoOf(world, robot, { x: 9, y: 3, z: 0 }, true);

    expect(robot.mode).toBe('active');
    expect(robot.body.position.y).toBeCloseTo(robotRadius, 6);
  });

  it('leaves every robot without a coat to fall, and the coated robot mid takeover alone', () => {
    const [world, robot] = coatedOf();
    const other = world.robots.find((each) => each !== robot);
    if (other === undefined) throw new Error('No other robot');

    grab(world, other);
    letGoOf(world, other, { x: 9, y: 3, z: 0 }, false);

    expect(other.mode).toBe('flying');

    const from = { x: 0, z: 0 };
    robot.job = [{ do: 'possess', from }];
    letGoOf(world, robot, { x: 9, y: 3, z: 0 }, false);

    expect(robot.mode).toBe('active');
    expect(robot.aloft).toBeNull();
  });

  it('goes for the overlord once it lands, if it still owes its takeover', () => {
    const [world, robot] = coatedOf(true);
    grab(world, robot);
    letGoOf(world, robot, { x: 0.5, y: 0, z: 0 }, false);
    const flight = robot.aloft;
    if (flight === null) throw new Error('No flight');

    run(world, flightFor(flight) + 2.5);

    expect(robot.job.some((step) => step.do === 'possess')).toBe(true);
  });
});
