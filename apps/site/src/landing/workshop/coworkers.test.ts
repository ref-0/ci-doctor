import { describe, expect, it } from 'vite-plus/test';

import { coworkersOf } from './coworkers';
import { earOf } from './hearing';
import { grab, handTool, snatch, stepWorkshop } from './robots';
import { worldOf } from './world';

const pair = (lively = true) => {
  let draws = 0;
  const random = () => {
    draws++;

    return 0.5;
  };

  const world = worldOf(['ci-doctor'], { lively, random, opening: 'fixed' });
  const [one, two, ...others] = world.robots;
  const [load] = world.crates;
  if (!one || !two || !load) throw new Error('Missing workers or build');

  for (const other of others) other.mode = 'held';
  Object.assign(one.body.position, { x: -3.8, z: 3.55 });
  Object.assign(two.body.position, { x: -2.2, z: 3.55 });
  one.heading = Math.PI / 2;
  two.heading = -Math.PI / 2;
  one.motion = 'walk';
  one.body.velocity.x = 1;
  const { step, reaction } = coworkersOf(world);
  const at = (time: number) => {
    world.time = time;
    step();

    return [reaction(one)?.aside.kind, reaction(two)?.aside.kind];
  };

  return { world, one, two, load, at, reaction, count: () => draws };
};

describe('workshop errands', () => {
  it('lets another worker visit the duck when the first never arrives', () => {
    const { world, one, two } = pair();
    const doctor = world.robots.find((each) => each.role === 'doctor');
    if (!doctor) throw new Error('Missing doctor');
    doctor.mode = 'active';
    doctor.idleFor = 30;
    world.gateBy = doctor;
    world.nextDuck = 0;
    one.idleFor = 0;
    two.idleFor = 5;
    stepWorkshop(world, 1 / 60);
    expect(one.job.some((step) => step.do === 'confide')).toBe(true);
    expect(world.nextDuck).toBe(0);
    grab(world, one);
    two.idleFor = 0;
    stepWorkshop(world, 1 / 60);
    expect(two.job.some((step) => step.do === 'confide')).toBe(true);

    for (let i = 0; i < 900 && world.nextDuck === 0; i++) stepWorkshop(world, 1 / 60);
    expect(two.job[0]?.do).toBe('confide');
    expect(world.nextDuck).toBeGreaterThan(world.time);
  });

  it('keeps the book visit when a visitor supplies the requested tool early', () => {
    const { world, two } = pair();
    const [book] = world.books;
    const [tool] = world.tools;
    if (!book || !tool) throw new Error('Missing tool or book');
    const read = {
      do: 'work',
      at: { on: 'book', book: book.index },
      motion: 'read',
      tool: null,
      makes: null,
      seconds: 4,
      words: 'reading',
    } as const;
    book.readBy = two;
    tool.claimedBy = two;
    two.job = [
      { do: 'go', target: { to: 'book', book: book.index }, words: 'going to read' },
      read,
      { do: 'go', target: { to: 'thing', thing: tool }, words: 'collecting a tool' },
      { do: 'take', thing: tool },
      { do: 'go', target: { to: 'station', station: 1 }, words: 'off to work' },
    ];
    expect(handTool(world, two, tool)).toBe(true);
    expect(two.job.map((step) => step.do)).toEqual(['react', 'go', 'work', 'go']);
    expect(two.job[2]).toBe(read);
    expect(book.readBy?.id).toBe(two.id);
    snatch(world, tool);
    expect(book.readBy).toBeNull();
    expect(two.carrying).toBeNull();
    two.job = [read];
    two.stepFor = 2;
    expect(handTool(world, two, tool)).toBe(false);
    expect(two.job[0]).toBe(read);
  });

  it('puts the repair tool down before picking up the build', () => {
    const { world, one, two, load } = pair();
    const [tool] = world.tools;
    if (!tool) throw new Error('Missing tool');
    one.idleFor = 20;
    expect(handTool(world, two, tool)).toBe(true);
    two.job = [{ do: 'take', thing: load }];
    load.place = 'loose';
    load.claimedBy = two;
    Object.assign(load.body.position, two.body.position);
    load.body.position.x -= 0.4;

    for (let i = 0; i < 24; i++) stepWorkshop(world, 1 / 60);
    expect(two.carrying?.id).toBe(load.id);
    expect(load.holder?.id).toBe(two.id);
    expect(tool.claimedBy).toBeNull();
    expect(tool.holder).toBeNull();
    expect(tool.body.free).toBe(true);
  });
});

describe('coworkers passing in the aisle', () => {
  it('waves, gets a nod a beat later and leaves both jobs and the random stream alone', () => {
    const { one, two, at, reaction, count } = pair();
    const job = {
      do: 'go',
      target: { to: 'spot', spot: { x: -1, z: 3.55 } },
      words: 'on my way',
    } as const;
    one.job = [job];
    const before = count();
    expect(at(0)).toEqual(['hello', undefined]);
    expect(reaction(one)?.toward).toBe(two.body.position);
    expect(at(0.18)).toEqual(['hello', undefined]);
    expect(at(0.21)).toEqual(['hello', 'nod']);
    expect(reaction(two)?.aside.time).toBeCloseTo(0.02);
    expect(at(0.9)).toEqual([undefined, 'nod']);
    expect(at(1.1)).toEqual([undefined, undefined]);
    expect(at(3)).toEqual([undefined, undefined]);
    expect(at(7)).toEqual(['hello', undefined]);
    expect(one.job[0]).toBe(job);
    expect(one.motion).toBe('walk');
    expect(two.job).toHaveLength(0);
    expect(count()).toBe(before);
  });

  it('uses the free hand and nods without disturbing cargo', () => {
    const { one, load, at } = pair();
    one.carrying = load;
    expect(at(0)).toEqual([undefined, 'hello']);
    expect(at(0.24)).toEqual(['nod', 'hello']);
    expect(one.carrying).toBe(load);
  });

  it('looks up at a nearby tumble and gives way to a visitor', () => {
    const { two, at } = pair();
    two.mode = 'flying';
    expect(at(0)).toEqual(['startle', undefined]);
    two.mode = 'held';
    expect(at(0.2)).toEqual([undefined, undefined]);
  });

  it('stops when a partner gets busy or moves out of sight', () => {
    const { one, two, at, reaction } = pair();
    expect(at(0.1)).toEqual(['hello', undefined]);
    one.body.position.x = two.body.position.x + 0.56;
    at(0.25);
    expect(reaction(one)?.watch).toBe(false);
    two.motion = 'weld';
    expect(at(0.29)).toEqual([undefined, undefined]);
  });

  it('does not greet through a workbench, on the way to a catch, or outside play', () => {
    const { world, one, two, at } = pair();
    Object.assign(one.body.position, { x: 2.3, z: 2.3 });
    Object.assign(two.body.position, { x: 4.5, z: 2.3 });
    expect(at(0)).toEqual([undefined, undefined]);
    one.body.position.z = 3.55;
    two.body.position.z = 3.55;
    one.job = [
      { do: 'go', target: { to: 'spot', spot: two.body.position }, words: 'meeting Zip' },
      { do: 'delivery', facing: two.body.position, face: 'curious', words: 'ready' },
    ];
    expect(at(1)).toEqual([undefined, undefined]);
    one.job = [];
    world.prelude = true;
    expect(at(2)).toEqual([undefined, undefined]);
    world.prelude = false;
    expect(at(3)).toEqual(['hello', undefined]);
    world.dancing = true;
    expect(at(3.1)).toEqual([undefined, undefined]);
    expect(pair(false).at(1)).toEqual([undefined, undefined]);
  });

  it.each([
    ['near', 'highFive'],
    ['far', 'wave'],
    ['loaded', 'wave'],
  ])('chooses the joint celebration when the partner is %s', (kind, motion) => {
    const { world, one, two, load } = pair();
    if (kind !== 'far') two.body.position.x = one.body.position.x + 0.9;
    one.job = [{ do: 'highFive', partner: two }];
    two.job = [{ do: 'highFive', partner: one }];

    if (kind === 'loaded') {
      one.carrying = load;
      load.holder = one;
      load.place = 'carried';
    }

    stepWorkshop(world, 1 / 60);
    expect(one.motion).toBe(motion);
    expect(two.motion).toBe(motion);
  });

  it('does not high-five empty air when a partner has moved on', () => {
    const { world, one, two } = pair();
    one.job = [{ do: 'highFive', partner: two }];
    stepWorkshop(world, 1 / 60);
    expect(one.job).toHaveLength(0);
    expect(one.motion).not.toBe('highFive');
  });

  it('hears one clap at contact, even across a slow frame, and none for a wave', () => {
    for (const gap of [0.94, 1.52]) {
      const { world, one, two } = pair();
      const listen = earOf(world);
      two.body.position.x = one.body.position.x + gap;
      one.job = [{ do: 'highFive', partner: two }];
      two.job = [{ do: 'highFive', partner: one }];
      const claps = [];

      for (let i = 0; i < 60; i++) {
        stepWorkshop(world, 1 / 60);

        if (i % 5 === 0) claps.push(...listen().filter((sound) => sound.cue === 'clap'));
      }

      expect(claps).toHaveLength(gap < 1 ? 1 : 0);
      expect(listen()).toEqual([]);
    }
  });
});
