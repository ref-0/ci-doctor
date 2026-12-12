import { Group, Vector3 } from 'three';
import { describe, expect, it } from 'vite-plus/test';

import { deliveriesOf } from './delivery';
import { earOf } from './hearing';
import { flightAt, fly } from './models/drones';
import { grab, poke, snatch, stepWorkshop } from './robots';
import { worldOf } from './world';

/** Two available hands on a quiet aisle. Use the real flight controller, job planner and hopper. */
const setup = (lively = true, fps = 30) => {
  const world = worldOf(['ci-doctor'], { lively, random: () => 0.47, opening: 'fixed' });
  const [first, , second] = world.robots;
  if (first === undefined || second === undefined) throw new Error('Missing workers');

  for (const robot of world.robots) {
    robot.idleFor = 25;

    if (robot !== first && robot !== second) robot.mode = 'held';
  }

  Object.assign(first.body.position, { x: -2.43, z: 3.6 });
  Object.assign(second.body.position, { x: -3.45, z: 3.6 });
  const deliveries = deliveriesOf(world);
  const flight = flightAt(new Vector3(-1.9, 8, 2));
  const drone = { group: new Group(), rotors: [] };
  const listen = earOf(world);
  let catches = 0;

  const frame = () => {
    for (let half = 0; half < 2; half++) {
      stepWorkshop(world, 0.5 / fps);
      deliveries.step(flight, 0.5 / fps, true);
    }

    const { course, active } = deliveries;
    if (course !== null)
      fly(drone, flight, { at: course, face: active?.yaw ?? null }, world.time, 1 / fps);

    for (const event of listen())
      if (event.cue === 'set' && active?.phase === 'caught' && event.x > -3.4) catches++;
  };

  const until = (done: () => boolean, seconds = 12) => {
    for (let i = 0; i < fps * seconds && !done(); i++) frame();
    expect(done()).toBe(true);
  };

  const ready = () => {
    until(() => deliveries.active?.phase === 'ready');
    const job = deliveries.active;
    if (!job?.crate || !job.second) throw new Error('Zip missed the meeting');

    return { job, crate: job.crate, a: job.first.robot, b: job.second.robot };
  };

  return { world, first, second, flight, deliveries, until, frame, ready, catches: () => catches };
};

describe('passing a build', () => {
  it.each([30, 60, 120])(
    'catches one build, shares the grip, then feeds that build at %i fps',
    (fps) => {
      const { world, deliveries, ready, frame, until, catches } = setup(true, fps);
      const { job, crate, a, b } = ready();
      const hash = crate.hash;

      expect(crate.place).toBe('courier');
      expect(crate.body.free).toBe(false);
      expect(crate.holder).toBeNull();
      until(() => job.phase === 'fall');

      const start = crate.body.position.y;
      expect(deliveries.course).toBeNull();
      expect(deliveries.pose(a)?.weight).toBe(1);
      until(() => job.phase === 'caught');
      expect(crate.body.position.y).toBeLessThan(start);
      expect(crate.holder?.id).toBe(a.id);
      expect(a.carrying?.id).toBe(crate.id);

      let peak = 0;
      let changes = 0;

      while (deliveries.active !== null && world.time < 18) {
        const before = new Vector3().copy(crate.body.position);
        const holder = crate.holder;
        frame();
        peak = Math.max(peak, before.distanceTo(crate.body.position));

        if (crate.holder === holder) continue;

        changes++;
        expect(deliveries.pose(a)).toMatchObject({ weight: 1, spread: 0 });
        expect(deliveries.pose(b)).toMatchObject({ weight: 1, spread: 0 });
        expect(a.carrying).toBeNull();
        expect(b.carrying?.id).toBe(crate.id);
        expect(crate.holder?.id).toBe(b.id);
        expect(crate.claimedBy?.id).toBe(b.id);
      }

      expect(peak).toBeLessThan(2 / fps);
      expect(changes).toBe(1);
      expect(catches()).toBe(1);
      expect(crate.hash).toBe(hash);
      expect(b.job.map((step) => step.do)).toEqual(['go', 'feed']);
      until(() => crate.holder === null);
      expect(['queued', 'waiting']).toContain(crate.place);
      expect(crate.claimedBy).toBeNull();
      expect(b.carrying).toBeNull();
    },
  );

  it('waits if the hauler pushed a worker aside and lets them walk back before release', () => {
    const { ready, frame, until } = setup();
    const { b, crate, job } = ready();
    b.body.position.x -= 0.27;
    frame();
    expect(b.job[0]?.do).toBe('go');
    expect(job.phase).toBe('approach');
    expect(crate.place).toBe('courier');
    until(() => crate.holder === b);
  });

  it('lets a visitor keep the crate when taken from either set of hands or in the air', () => {
    for (const which of ['flying', 'first', 'second']) {
      const { world, ready, deliveries, until, frame } = setup();
      const { a, b, crate } = ready();
      if (which !== 'flying') until(() => crate.holder === (which === 'first' ? a : b));
      snatch(world, crate);
      frame();
      expect(deliveries.active).toBeNull();
      expect(crate.grabbed).toBe(true);
      expect(crate.body.free).toBe(false);
      expect(crate.place).toBe('loose');
      expect(crate.holder).toBeNull();
      expect(crate.claimedBy).toBeNull();

      for (const robot of [a, b]) {
        expect(robot.carrying).toBeNull();
        expect(robot.job.some((step) => step.do === 'delivery')).toBe(false);
      }
    }
  });

  it('keeps a visitor reaction and sends the original carrier on when a partner is interrupted', () => {
    const { world, ready, deliveries, until, frame } = setup();
    const { a, b, crate, job } = ready();
    until(() => job.phase === 'pass');
    poke(world, b);
    frame();

    expect(deliveries.active).toBeNull();
    expect(crate.holder?.id).toBe(a.id);
    expect(a.job.map((step) => step.do)).toEqual(['go', 'feed']);
    expect(b.job.map((step) => step.do)).toEqual(['react']);
    expect(b.motion).toBe('wave');
  });

  it.each([0.56, 0.67])(
    'keeps the build in the remaining pair of hands at %s seconds into the pass',
    (time) => {
      const { world, ready, frame, deliveries, until } = setup(true, 120);
      const { a, b, crate, job } = ready();
      until(() => job.phase === 'pass' && job.time >= time);
      const here = new Vector3().copy(crate.body.position);
      const interrupted = time < 0.66 ? a : b;
      const helper = interrupted === a ? b : a;
      expect(crate.holder?.id).toBe(interrupted.id);
      grab(world, interrupted);
      frame();
      expect(deliveries.active?.phase).toBe('saved');
      expect(deliveries.pose(helper)?.spread).toBe(0);
      expect(here.distanceTo(crate.body.position)).toBeLessThan(0.01);
      expect(crate.holder?.id).toBe(helper.id);
      expect(crate.body.free).toBe(false);
      expect(interrupted.carrying).toBeNull();
      until(() => deliveries.active === null);
      expect(helper.job.map((step) => step.do)).toEqual(['go', 'feed']);
    },
  );

  it('leaves a shared build in a visitor’s hand and stops the transfer', () => {
    const { world, ready, until, deliveries, frame } = setup();
    const { crate, job, a, b } = ready();
    until(() => job.phase === 'pass' && job.time >= 0.57);
    snatch(world, crate);
    frame();
    expect(deliveries.active).toBeNull();
    expect(crate.grabbed).toBe(true);
    expect(crate.holder).toBeNull();
    expect(a.carrying).toBeNull();
    expect(b.carrying).toBeNull();
  });

  it('drops a loose build if Zip or the catcher is grabbed, with neither worker left waiting', () => {
    for (const which of ['zip', 'worker']) {
      const { world, ready, deliveries, flight, frame } = setup();
      const { a, b, crate } = ready();
      if (which === 'zip') flight.mode = 'held';
      else grab(world, a);
      frame();

      expect(deliveries.active).toBeNull();
      expect(crate.place).toBe('loose');
      expect(crate.body.free).toBe(true);
      expect(crate.claimedBy).toBeNull();
      expect(a.job).toHaveLength(0);
      expect(b.job).toHaveLength(0);
    }
  });

  it('tells a held courier which worker can catch a drop, then lets an off-target drop fall', () => {
    const { first, flight, frame, deliveries, until } = setup();
    flight.mode = 'held';
    const at = new Vector3().copy(first.body.position).setY(1.82);
    at.z += 0.42;
    expect(deliveries.receiver(at)?.id).toBe(first.id);

    const crate = deliveries.drop(at);
    if (crate === null) throw new Error('No build available');

    until(() => crate.holder === first);
    until(() => deliveries.active === null);
    expect(first.job.map((step) => step.do)).toEqual(['go', 'feed']);
    expect(deliveries.receiver(at)).toBeNull();
    const loose = deliveries.drop(new Vector3(4.5, 2.1, 3.4));
    frame();

    expect(loose?.place).toBe('loose');
    expect(loose?.body.free).toBe(true);
    expect(deliveries.active).toBeNull();
  });

  it('leaves reduced motion and the shelf prelude alone', () => {
    for (const still of [false, true]) {
      const { world, deliveries, frame } = setup(!still);
      world.prelude = !still;

      for (let i = 0; i < 90; i++) frame();
      expect(deliveries.active).toBeNull();
      expect(world.crates.some((crate) => crate.place === 'courier')).toBe(false);
    }
  });
});
