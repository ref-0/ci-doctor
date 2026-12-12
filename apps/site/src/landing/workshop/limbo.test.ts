import { describe, expect, it } from 'vite-plus/test';

import { robotRadius } from './layout';
import {
  boardOf,
  darkAt,
  descend,
  giveUp,
  keeperDue,
  type Limbo,
  limboOf,
  catchUp,
  note,
  rail,
  sayingOf,
  stepLimbo,
  stop,
  stride,
  told,
} from './limbo';

/** A frame, in seconds. */
const tick = 1 / 60;

/** Runs the stop until `done`, for `most` seconds at most, calling `each` before every frame, and says whether it got there. */
const until = (limbo: Limbo, most: number, done: () => boolean, each?: () => void) => {
  for (let time = 0; time < most && !done(); time += tick) {
    each?.();
    stepLimbo(limbo, tick);
  }

  return done();
};

/** The stop's rider, which a test expects to be there. */
const riderOf = (limbo: Limbo) => {
  if (limbo.rider === null) throw new Error('No rider');

  return limbo.rider;
};

/** A stop, ready to be seen, with a rider dropped in and on its feet, led to wait for the first train, and no train due. */
const landed = (limbo = limboOf()) => {
  limbo.ready = true;
  descend(limbo, 11.6);
  until(limbo, 5, () => riderOf(limbo).act === 'led');
  limbo.train.due = 99;

  return limbo;
};

/** A stop whose rider the keeper has already held back, so it's the visitor's to walk, and no train due. */
const walking = (limbo = limboOf()) => {
  landed(limbo);
  limbo.heldBack = true;
  riderOf(limbo).act = 'free';

  return limbo;
};

describe('the chute down to the stop', () => {
  it('holds a rider part way, the chute going by, until the stop is ready, then lands it', () => {
    const limbo = limboOf();
    descend(limbo, 11.6);
    until(limbo, 3, () => false);
    const rider = riderOf(limbo);

    expect(rider.act).toBe('falling');
    expect(rider.position.y).toBeLessThanOrEqual(stop.chute.holds);
    expect(rider.position.y).toBeGreaterThan(stop.chute.holds - 0.3);
    expect(limbo.slipped).toBeGreaterThan(10);

    limbo.ready = true;

    expect(until(limbo, 3, () => rider.act === 'led')).toBe(true);
    expect(rider.position.y).toBeCloseTo(robotRadius, 5);
    expect(limbo.heard[0]).toBe('release');
    expect(limbo.heard.filter((sound) => sound === 'release')).toHaveLength(1);
    expect(limbo.heard.at(-1)).toBe('land');
  });

  it('sends a rider straight back up when the visitor gives up', () => {
    const limbo = landed();
    giveUp(limbo);

    expect(limbo.sent).toBe(true);
    expect(limbo.stamped).toBe(false);
  });
});

describe('the train to main', () => {
  it('takes the builds that ride, leaves the red ones on the platform, and goes', () => {
    const limbo = limboOf();
    limbo.batch = 1;
    note(limbo, 'build', 'a3f9c1e', false);
    note(limbo, 'build', 'c41a9f0', true);
    note(limbo, 'build', '7be2d04', false);
    note(limbo, 'robot', 'R-02', false);
    limbo.ready = true;
    descend(limbo, 11.6);

    expect(limbo.freight).toHaveLength(3);
    expect(until(limbo, 8, () => limbo.train.phase === 'boarding')).toBe(true);
    expect(boardOf(limbo).map((line) => line.state)).toEqual([
      'boarding',
      'held',
      'boarding',
      'held',
    ]);
    expect(until(limbo, 35, () => limbo.train.phase === 'away')).toBe(true);
    expect(limbo.freight.map((each) => each.state)).toEqual(['aboard', 'aboard', 'waiting']);
    expect(limbo.freight.at(-1)?.merge.red).toBe(true);
    expect(boardOf(limbo).map((line) => line.state)).toEqual([
      'departed',
      'held',
      'departed',
      'held',
    ]);
    expect(limbo.heard).toEqual(expect.arrayContaining(['rumble', 'doors', 'board', 'depart']));
  });

  it('shuts its doors on a rider that comes to board, once the keeper is back aboard', () => {
    const limbo = landed();
    limbo.train.due = 0;

    expect(until(limbo, 30, () => limbo.keeper.act === 'boarding')).toBe(true);

    const rider = riderOf(limbo);
    Object.assign(rider.position, { x: rail.rest + (rail.doors[0] ?? 0), z: stop.edge + 0.4 });

    expect(limbo.train.phase).toBe('boarding');
    expect(until(limbo, 4, () => limbo.train.phase === 'shut')).toBe(true);
    expect(limbo.keeper.act).toBe('aboard');
    expect(limbo.heard).toContain('slam');
    expect(rider.position.z).toBeGreaterThan(stop.edge);
  });
});

describe('the wait for the next train', () => {
  /** How many times the rider has come out of the tunnel's other end. */
  const trips = (limbo: Limbo) => limbo.heard.filter((heard) => heard === 'wrap').length;

  it('is a minute at most from when the rider is back on its feet', () => {
    const limbo = limboOf();
    limbo.ready = true;
    descend(limbo, 11.6);
    let time = 0;
    const timed = (done: () => boolean) =>
      until(limbo, 120, done, () => {
        time += tick;
      });

    expect(timed(() => riderOf(limbo).act === 'free')).toBe(true);

    const afoot = time;

    expect(timed(() => limbo.train.phase === 'arriving' && limbo.train.calls === 1)).toBe(true);
    expect(time - afoot).toBeLessThanOrEqual(60);
  });

  it('ends for a rider that goes twice round the tunnel, once it is out of it again', () => {
    const limbo = walking();
    const rider = riderOf(limbo);
    Object.assign(rider.position, { x: 4, z: stop.rails });
    limbo.steer.aside = 1;

    expect(until(limbo, 5, () => trips(limbo) === 1)).toBe(true);
    until(limbo, 3, () => false);
    expect(limbo.train.phase).toBe('away');
    expect(until(limbo, 8, () => trips(limbo) === 2)).toBe(true);

    limbo.steer.aside = 0;
    until(limbo, rail.soon + 1, () => false);

    expect(Math.abs(rider.position.x)).toBeGreaterThan(stop.halfLength);
    expect(limbo.train.phase).toBe('away');

    limbo.steer.aside = 1;

    expect(until(limbo, 5, () => Math.abs(rider.position.x) <= stop.halfLength)).toBe(true);
    expect(limbo.train.phase).toBe('away');
    expect(until(limbo, rail.soon + 0.1, () => limbo.train.phase === 'arriving')).toBe(true);
  });

  it('doesn’t end for a rider that turns back in the tunnel', () => {
    const limbo = walking();
    const rider = riderOf(limbo);
    Object.assign(rider.position, { x: 4, z: stop.rails });
    limbo.steer.aside = 1;
    until(limbo, 5, () => trips(limbo) === 1);
    limbo.steer.aside = -1;

    expect(until(limbo, 5, () => trips(limbo) === 2)).toBe(true);
    until(limbo, 3, () => false);
    expect(limbo.train.phase).toBe('away');
  });

  it('counts the time a slow frame lost, a second of it at most', () => {
    const limbo = walking();
    limbo.train.due = 10;
    catchUp(limbo, 0.4);

    expect(limbo.train.due).toBeCloseTo(9.6, 5);

    catchUp(limbo, 90);
    catchUp(limbo, -1);

    expect(limbo.train.due).toBeCloseTo(8.6, 5);
  });
});

describe('the tunnel', () => {
  it('brings a rider that walks into one end out of the other, in the dark between', () => {
    const limbo = walking();
    const rider = riderOf(limbo);
    let darkest = 0;
    Object.assign(rider.position, { x: 4, z: stop.rails });
    limbo.steer.aside = 1;

    expect(
      until(
        limbo,
        5,
        () => limbo.heard.includes('wrap'),
        () => {
          darkest = Math.max(darkest, darkAt(rider));
        },
      ),
    ).toBe(true);
    expect(darkest).toBe(1);
    expect(rider.position.x).toBeLessThan(-stop.halfLength);
    expect(rider.position.y).toBeCloseTo(stop.bed + robotRadius, 1);
  });

  it('can’t be walked into from the platform, only from the track', () => {
    const limbo = walking();
    const rider = riderOf(limbo);
    Object.assign(rider.position, { x: 4, z: 0 });
    limbo.steer.aside = 1;
    until(limbo, 2, () => false);

    expect(rider.position.x).toBeCloseTo(stop.halfLength - stride.reach, 5);
    expect(limbo.heard).not.toContain('wrap');
  });
});

describe('the keeper', () => {
  it('steps off the first train once the builds are aboard, tells the rider why it is held, shoves it back from the door, warns it, and steps back on before the train goes', () => {
    const limbo = limboOf();
    limbo.batch = 1;
    note(limbo, 'build', 'a3f9c1e', false);
    note(limbo, 'build', '7be2d04', false);
    landed(limbo);
    const rider = riderOf(limbo);
    limbo.train.due = 0;

    expect(until(limbo, 6, () => limbo.train.doors >= 1)).toBe(true);
    expect(keeperDue(limbo)).toBe(true);
    expect(limbo.keeper.act).toBe('aboard');
    expect(until(limbo, 6, () => limbo.keeper.act === 'alighting')).toBe(true);
    expect(limbo.freight.every((each) => each.state === 'aboard')).toBe(true);
    expect(until(limbo, 3, () => limbo.keeper.act === 'telling')).toBe(true);
    expect(limbo.keeper.line).toBe(told.held);
    expect(limbo.keeper.position.z).toBeGreaterThan(stop.edge);
    expect(rider.act).toBe('led');
    expect(until(limbo, sayingOf(told.held) + 1, () => rider.act === 'charging')).toBe(true);
    expect(limbo.keeper.act).toBe('bracing');
    expect(until(limbo, 3, () => rider.act === 'flung')).toBe(true);
    expect(limbo.keeper.act).toBe('warning');
    expect(limbo.heard).toContain('shove');

    const from = { ...rider.position };

    expect(until(limbo, 3, () => rider.act === 'floored')).toBe(true);
    expect(Math.hypot(rider.position.x - from.x, rider.position.z - from.z)).toBeGreaterThan(2.5);
    expect(rider.prone).toBe(1);
    expect(until(limbo, 2, () => limbo.keeper.line === told.rules)).toBe(true);
    expect(limbo.heldBack).toBe(false);
    expect(limbo.train.phase).toBe('boarding');
    expect(until(limbo, sayingOf(told.rules) + 1, () => limbo.keeper.act === 'boarding')).toBe(
      true,
    );
    expect(limbo.heldBack).toBe(true);
    expect(rider.act).toBe('floored');
    expect(until(limbo, 2, () => rider.act === 'free')).toBe(true);
    expect(rider.prone).toBe(0);
    expect(limbo.stamped).toBe(false);
    expect(limbo.train.phase).toBe('boarding');
    expect(until(limbo, 4, () => limbo.keeper.act === 'aboard')).toBe(true);
    expect(limbo.keeper.line).toBeNull();
    expect(until(limbo, 8, () => limbo.train.phase === 'away')).toBe(true);
  });

  it('steps off the next train, comes over to the rider, stamps it, and the rider goes up at once from where it stands', () => {
    const limbo = walking();
    const rider = riderOf(limbo);
    limbo.train.due = 0;
    Object.assign(rider.position, { x: -3.5, z: 0.6 });

    expect(until(limbo, 8, () => limbo.keeper.act === 'coming')).toBe(true);
    expect(until(limbo, 8, () => limbo.keeper.act === 'stamping')).toBe(true);
    expect(rider.act).toBe('still');
    expect(until(limbo, 1, () => limbo.stamped)).toBe(true);
    expect(limbo.keeper.line).toBe(told.reverted);
    expect(until(limbo, 1.5, () => rider.act === 'rising')).toBe(true);
    expect(rider.position.x).toBeCloseTo(-3.5, 1);
    expect(until(limbo, 3, () => limbo.sent)).toBe(true);
    expect(limbo.heard).toEqual(expect.arrayContaining(['stamp', 'whoosh']));
    expect(until(limbo, 12, () => limbo.train.phase === 'away')).toBe(true);
    expect(limbo.keeper.act).toBe('aboard');
  });

  it('stamps a rider it can’t reach from where it stands, once it has tried long enough', () => {
    const limbo = walking();
    const rider = riderOf(limbo);
    limbo.train.due = 0;

    expect(until(limbo, 8, () => limbo.train.doors >= 1)).toBe(true);

    Object.assign(rider.position, { x: stop.halfLength + 1.5, z: stop.rails });

    expect(until(limbo, 12, () => limbo.stamped)).toBe(true);
    expect(until(limbo, 4, () => limbo.sent)).toBe(true);
  });

  it('goes back aboard when the visitor gives up while it speaks', () => {
    const limbo = landed();
    limbo.train.due = 0;

    expect(until(limbo, 10, () => limbo.keeper.act === 'telling')).toBe(true);

    giveUp(limbo);
    limbo.rider = null;

    expect(until(limbo, 6, () => limbo.keeper.act === 'aboard')).toBe(true);
    expect(until(limbo, 8, () => limbo.train.phase === 'away')).toBe(true);
  });
});

describe('the M line', () => {
  it.each([-3.7, 3.7])(
    'walks from the cab to the nearer door for a rider at %s, without jumping or crossing the side of the car',
    (x) => {
      const stopBelow = walking();
      const { keeper, train } = stopBelow;
      train.due = 0;
      Object.assign(riderOf(stopBelow).position, { x, z: 0 });
      expect(until(stopBelow, 6, () => train.phase === 'boarding')).toBe(true);
      expect(keeper.position.x - train.x).toBeCloseTo(rail.cab.x);
      expect(keeper.position.z - stop.rails).toBeCloseTo(rail.cab.z);
      const crossings = [];

      for (let i = 0; i < 360 && keeper.act !== 'coming'; i++) {
        const before = { ...keeper.position };
        stepLimbo(stopBelow, tick);
        const now = keeper.position;
        expect(Math.hypot(now.x - before.x, now.z - before.z)).toBeLessThan(0.04);

        if (before.z < stop.edge && now.z >= stop.edge)
          crossings.push({
            open: train.doors,
            side: Math.sign(keeper.door),
            gap: Math.abs(now.x - train.x - keeper.door),
          });
      }

      expect(crossings).toEqual([{ open: 1, side: Math.sign(x), gap: expect.closeTo(0) }]);
      expect(keeper.act).toBe('coming');
    },
  );

  it('keeps the first train in view as the visitor steps away from the mouth of the chute', () => {
    const below = landed();
    below.train.due = 0.9;
    let closest = 1;
    until(
      below,
      5,
      () => below.train.phase === 'boarding',
      () => {
        const rider = riderOf(below);
        const { x, z } = rider.position;
        const dx = Math.max(-stop.halfLength, below.train.x + rail.cab.x) - x;
        const dz = stop.rails - z;
        const dot =
          (dx * Math.sin(rider.heading) + dz * Math.cos(rider.heading)) / Math.hypot(dx, dz);
        if (rider.for > 0.7) closest = Math.min(closest, dot);
      },
    );
    expect(closest).toBeGreaterThan(0.95);
  });

  it('centres the freight in a doorway before moving it through to individual places on the rack', () => {
    const station = limboOf();

    for (let i = 0; i < 6; i++) note(station, 'build', 'c0ffee' + String(i), false);
    note(station, 'build', 'b04d0ff', true);
    landed(station);
    station.train.due = 0;
    const seen = new Set<string>();
    const arrived = until(
      station,
      10,
      () => station.keeper.act === 'alighting',
      () => {
        for (const freight of station.freight) {
          if (freight.state !== 'boarding' || Math.abs(freight.at.z - (stop.rails + 0.75)) >= 0.178)
            continue;
          const nearest = Math.min(
            ...rail.doors.map((door) => Math.abs(freight.at.x - station.train.x - door)),
          );
          expect(nearest).toBeLessThan(0.036);
          seen.add(freight.merge.name);
        }
      },
    );
    expect(arrived).toBe(true);
    expect(seen.size).toBe(6);
    const rack = station.freight.filter((f) => f.state === 'aboard');
    expect(rack).toHaveLength(6);
    expect(new Set(rack.map(({ at }) => at.x.toFixed(2) + '/' + at.y.toFixed(2))).size).toBe(6);
    expect(station.freight.at(-1)?.state).toBe('waiting');
  });
});
