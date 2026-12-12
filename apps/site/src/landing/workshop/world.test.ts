import type { Circuit } from './models/lamps-model';
import type { Face } from './kit/drawings';
import { inside, type Spot } from './kit/physics';
import { describe, expect, it } from 'vite-plus/test';

import {
  belt,
  bench,
  bin,
  bookSpot,
  danceFloor,
  hauler,
  pool,
  press,
  roam,
  robotRadius,
  shelf,
  switchSpot,
  workSpot,
} from './layout';
import { standBy } from './kit/paths';
import {
  begin,
  bookHeldOf,
  checkByHand,
  chargeLevel,
  chargerUser,
  requestCharge,
  fling,
  foamUp,
  grab,
  handTool,
  inSpray,
  loosen,
  mendByHand,
  nightfall,
  passByHand,
  plugOf,
  poke,
  snatch,
  stepWorkshop,
  switchLights,
} from './robots';
import {
  atGate,
  startCheck,
  stepBelt,
  byShelf,
  catching,
  emergingAt,
  possessing,
  confiding,
  circuits,
  type Crate,
  foamAt,
  foamed,
  foaming,
  heavyEvery,
  hoist,
  homeOf,
  merging,
  mergeNow,
  swimming,
  takingAt,
  replan,
  type Robot,
  shelfSpots,
  slick,
  spill,
  stackOf,
  stain,
  staining,
  upFront,
  type World,
  worldOf,
} from './world';

const names = [
  'ci-doctor',
  'ci-runners',
  'shard-tests',
  'speed-up-tests',
  'cache-ci',
  'optimize-graphs',
  'fix-flaky-test',
  'ci-workflows',
  'test-audit',
  'proof-tiers',
  'prove-it',
  'review-gate',
  'ci-merge-workflow',
  'agent-knowledge',
];

/** A seeded random, so a failing run can be run again. */
const randomOf = (seed: number) => {
  let state = seed;

  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;

    return state / 4294967296;
  };
};

/** Runs a workshop for a while at the scene's step, calling `look` after every step. */
const run = (seed: number, seconds: number, look: (world: ReturnType<typeof worldOf>) => void) => {
  const world = worldOf(names, { lively: true, random: randomOf(seed), opening: 'chaos' });

  for (let step = 0; step < seconds * 60; step++) {
    stepWorkshop(world, 1 / 60);
    look(world);
  }

  return world;
};

describe('the workshop, left alone', () => {
  it('never walks a robot into a station', () => {
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const inStations: Array<string> = [];
      run(seed, 120, (world) => {
        for (const robot of world.robots) {
          if (robot.mode !== 'active') continue;
          const station = world.stations.find((each) =>
            inside(each.station.block, robot.body.position, -0.05),
          );
          if (station !== undefined)
            inStations.push(`${seed}:${robot.id}@${world.time.toFixed(1)} in ${station.kind}`);
        }
      });

      expect(inStations.slice(0, 5)).toEqual([]);
    }
  });

  it('never leaves robots standing inside each other by the hopper', () => {
    for (const seed of [1, 2, 3]) {
      const inside = new Map<string, number>();
      const stuck: Array<string> = [];
      run(seed, 90, (world) => {
        const standing = world.robots.filter(
          (robot) => robot.mode === 'active' && robot.body.position.x < belt.from + 1,
        );
        standing.forEach((a, index) =>
          standing.slice(index + 1).forEach((b) => {
            const key = `${a.id}-${b.id}`;
            const apart = Math.hypot(
              a.body.position.x - b.body.position.x,
              a.body.position.z - b.body.position.z,
            );
            const since = apart < 0.45 ? (inside.get(key) ?? 0) + 1 / 60 : 0;
            inside.set(key, since);

            if (since > 1 && since < 1 + 1 / 60)
              stuck.push(`${seed}:${key}@${world.time.toFixed(1)}`);
          }),
        );
      });

      expect(stuck).toEqual([]);
    }
  });

  it('keeps every robot on the floor', () => {
    run(4, 120, (world) => {
      for (const robot of world.robots) {
        expect(Math.abs(robot.body.position.x)).toBeLessThan(roam.halfWidth);
        expect(Math.abs(robot.body.position.z)).toBeLessThan(bench.halfDepth);
      }
    });
  });

  it('checks builds on the belt and merges the ones that pass', () => {
    const world = run(5, 90, () => {});

    expect(world.merged).toBeGreaterThan(1284);
  });

  it('works every bench and the console in time', () => {
    const worked = new Set<number>();
    const world = run(6, 240, (each) => {
      for (const station of each.stations) if (station.busyBy !== null) worked.add(station.index);
    });

    expect(worked.size).toBe(world.stations.length);
  });
});

describe('the line’s machines', () => {
  it('lifts the oldest build off the top of the hopper onto the belt', () => {
    const world = worldOf(names, { lively: true, random: randomOf(7), opening: 'chaos' });
    const oldest = stackOf(world)[0];
    let lifted: Crate | null = null;

    for (let step = 0; step < 20 * 60 && lifted === null; step++) {
      stepWorkshop(world, 1 / 60);
      lifted = world.arms.loader.crate;
    }

    expect(lifted).toBe(oldest);

    for (let step = 0; step < 60 && oldest?.place !== 'belt'; step++) stepWorkshop(world, 1 / 60);

    expect(oldest?.place).toBe('belt');
    expect(oldest?.body.position.x).toBeLessThan(belt.from + 1);
  });

  it('lets the visitor start a waiting check without skipping time or rerolling a verdict', () => {
    const world = worldOf(names, { lively: true, random: randomOf(5), opening: 'fixed' });
    const crate = world.crates.find((each) => each.place === 'belt');
    if (crate === undefined) throw new Error('Missing test build');

    for (const each of world.crates) if (each !== crate) each.place = 'waiting';
    crate.check = 'new';
    crate.body.position.x = belt.gate - 0.01;
    startCheck(world, crate);
    expect(crate.check).toBe('new');
    expect(atGate(world)).toBeUndefined();
    crate.body.velocity.x = world.line.beltSpeed;
    world.gateBy = null;
    stepBelt(world, 1 / 60);
    expect(atGate(world)).toBe(crate);
    expect(crate.body.velocity.x).toBe(0);
    startCheck(world, crate);
    const duration = world.line.checkSeconds;
    stepBelt(world, duration * 0.42);
    expect(crate.check).toBe('checking');
    startCheck(world, crate);
    expect(crate.checking).toBeCloseTo(duration * 0.42);
    stepBelt(world, duration * 0.59);
    const verdict = crate.check;
    expect(['passed', 'failed']).toContain(verdict);
    startCheck(world, crate);
    expect(crate.check).toBe(verdict);
  });

  it('pushes a failed build off the line once the merge workflow works, and holds the line without it', () => {
    for (const merging of [true, false]) {
      const world = worldOf(names, { lively: true, random: randomOf(8), opening: 'fixed' });
      const workflow = world.upgrades.find((upgrade) => upgrade.skill === 'ci-merge-workflow');
      if (workflow !== undefined && !merging) workflow.broken = true;

      const failed = world.crates.find((crate) => crate.place === 'belt');
      if (failed === undefined) throw new Error('A fixed line opens with builds on its belt.');

      Object.assign(failed, { check: 'failed', flaky: false, checking: 0 });
      failed.body.position.x = belt.gate + 0.05;

      for (let step = 0; step < 4 * 60; step++) stepWorkshop(world, 1 / 60);

      expect(failed.place === 'belt').toBe(!merging);
      expect(failed.body.position.z > belt.z + belt.halfDepth).toBe(merging);
    }
  });
});

describe('the opening’s chaos', () => {
  it('lets the workshop settle a few seconds before the money catches fire, races builds off the belt, has a robot put the fire out, and then slows the belt', () => {
    for (const seed of [1, 2, 3]) {
      const spilled = new Set<Crate>();
      let litAt: number | null = null;
      let outAt: number | null = null;
      const world = run(seed, 50, (each) => {
        each.crates.forEach((crate) => {
          if (crate.place === 'loose' && each.time > 0.1 && each.chaos) spilled.add(crate);
        });

        if (litAt === null && each.fire.level > 0) litAt = each.time;

        if (litAt !== null && outAt === null && each.fire.level === 0) outAt = each.time;
      });
      const extinguisher = world.tools.find((tool) => tool.tool === 'extinguisher');

      expect(spilled.size).toBeGreaterThan(2);
      expect(litAt ?? 0).toBeGreaterThanOrEqual(catching.from);
      expect(litAt ?? 99).toBeLessThan(catching.from + catching.spread + 0.1);
      expect((outAt ?? 99) - (litAt ?? 0)).toBeLessThan(10);
      expect(world.chaos).toBe(false);
      expect(world.line.beltSpeed).toBeLessThan(0.5);
      expect(world.fire.char).toBeGreaterThan(0.2);
      expect(extinguisher?.stowed).toBe(true);
    }
  });

  it('sends the worker nearest the extinguisher running for it the moment the money catches, and nothing flying about knocks it down', () => {
    for (const seed of [2, 3, 5]) {
      const world = worldOf(names, { lively: true, random: randomOf(seed), opening: 'chaos' });
      const extinguisher = world.tools.find((tool) => tool.tool === 'extinguisher');
      const fighters = new Set<Robot>();
      let ranAt: number | null = null;

      for (let step = 0; step < 30 * 60 && (world.fire.level > 0 || ranAt === null); step++) {
        stepWorkshop(world, 1 / 60);
        const fighter = extinguisher?.claimedBy ?? extinguisher?.holder ?? null;
        if (fighter === null || world.fire.level <= 0) continue;

        fighters.add(fighter);

        if (ranAt === null && fighter.motion === 'run') ranAt = world.time;
      }

      expect((ranAt ?? 99) - world.fire.catchesAt).toBeLessThan(0.6);
      expect(fighters.size).toBe(1);
      expect(world.fire.level).toBe(0);
    }
  });

  it('opens with a heavy box on the floor, clear of where the robots stand, and a worker runs to the hauler for it a few seconds in', () => {
    for (const seed of [1, 2, 3]) {
      const world = worldOf(names, { lively: true, random: randomOf(seed), opening: 'chaos' });
      const box = { x: world.heavy.x, z: world.heavy.z };
      let boardedAt: number | null = null;

      expect(world.heavy.state).toBe('waiting');
      expect(
        world.places.every((place) => Math.hypot(place.x - box.x, place.z - box.z) > 1.1),
      ).toBe(true);

      for (let step = 0; step < 60 * 60 && world.heavy.state !== 'none'; step++) {
        stepWorkshop(world, 1 / 60);

        if (boardedAt === null && world.hauler.phase === 'boarding') boardedAt = world.time;
      }

      expect(boardedAt ?? 0).toBeGreaterThan(heavyEvery.fetched);
      expect(boardedAt ?? 99).toBeLessThan(30);
      expect(world.heavy.state).toBe('none');
    }
  });

  it('keeps the heavy box waiting while the workshop waits for the visitor, and has it fetched once they come in', () => {
    const world = worldOf(names, {
      lively: true,
      random: randomOf(1),
      opening: 'chaos',
      prelude: true,
    });

    for (let step = 0; step < 20 * 60; step++) stepWorkshop(world, 1 / 60);

    expect(world.heavy.state).toBe('waiting');
    expect(world.hauler.phase).toBe('parked');
    expect(world.hauler.claimedBy).toBeNull();
    begin(world);

    for (let step = 0; step < 60 * 60 && world.heavy.state !== 'none'; step++)
      stepWorkshop(world, 1 / 60);

    expect(world.heavy.state).toBe('none');
  });

  it('opens differently each time: who walks in, where each robot starts, and when the money catches fire', () => {
    const openings = [1, 2, 3, 4, 5].map((seed) => {
      const world = worldOf(names, { lively: true, random: randomOf(seed), opening: 'chaos' });
      const entering = world.robots.filter((robot) => robot.job[0]?.do === 'enter');

      return {
        entering: entering.map((robot) => robot.id).join(),
        starts: world.robots.map((robot) => robot.body.position.z.toFixed(1)).join(),
        catches: world.fire.catchesAt,
        foreman: entering.some((robot) => robot.trade === 'foreman'),
      };
    });

    expect(new Set(openings.map((each) => each.entering)).size).toBeGreaterThan(1);
    expect(new Set(openings.map((each) => each.starts)).size).toBeGreaterThan(1);
    expect(new Set(openings.map((each) => each.catches)).size).toBe(openings.length);
    expect(openings.some((each) => each.foreman)).toBe(false);
  });

  it('never sets the money on fire in the fixed opening', () => {
    const world = worldOf(names, { lively: true, random: randomOf(1), opening: 'fixed' });

    for (let step = 0; step < 20 * 60; step++) stepWorkshop(world, 1 / 60);

    expect(world.fire.level).toBe(0);
    expect(world.fire.char).toBe(0);
  });
});

describe('the prelude', () => {
  it('keeps the line still and the money unlit however long the visitor waits, while two robots keep the shelf, one up front and one at the back at the other end, trading places, reading its books one at a time and fetching a torch', () => {
    for (const seed of [1, 2, 3]) {
      const world = worldOf(names, {
        lively: true,
        random: randomOf(seed),
        opening: 'chaos',
        prelude: true,
      });
      const cast = world.robots.filter((robot) => byShelf(robot.body.position));
      const crates = world.crates.map((crate) => crate.body.position.x).join();
      const fronts = new Set<Robot>();
      let mostReading = 0;
      let mostFront = 0;
      let torches = 0;
      let linedUp = 0;
      const spots = [...shelfSpots.front, ...shelfSpots.back];

      for (let step = 0; step < 90 * 60; step++) {
        stepWorkshop(world, 1 / 60);
        const reading = world.books.filter((book) => book.readBy !== null).length;
        const front = cast.filter(
          (robot) => robot.job[0]?.do !== 'go' && upFront(robot.body.position),
        );
        front.forEach((robot) => fronts.add(robot));
        mostReading = Math.max(mostReading, reading);
        mostFront = Math.max(mostFront, front.length);
        torches += cast.filter((robot) => robot.torch).length;
        const standing = cast.filter(
          (robot) =>
            robot.job[0]?.do !== 'go' &&
            spots.some(
              (spot) =>
                Math.hypot(spot.x - robot.body.position.x, spot.z - robot.body.position.z) < 0.3,
            ),
        );
        const ends = new Set(standing.map((robot) => robot.body.position.z < shelf.z));
        if (standing.length === 2 && ends.size === 1) linedUp += 1;
      }

      expect(cast).toHaveLength(2);
      expect(world.robots.filter((robot) => byShelf(robot.body.position))).toHaveLength(2);
      expect(world.prelude).toBe(true);
      expect(world.fire.catchesAt).toBe(Infinity);
      expect(world.fire.level).toBe(0);
      expect(world.crates.map((crate) => crate.body.position.x).join()).toBe(crates);
      expect(mostReading).toBe(1);
      expect(mostFront).toBe(1);
      expect(fronts.size).toBe(2);
      expect(torches).toBeGreaterThan(0);
      expect(linedUp).toBe(0);
    }
  });

  it('has a robot by the shelf fetch the fire extinguisher the visitor left lying and hang it back on its post', () => {
    for (const seed of [1, 2, 3]) {
      const world = worldOf(names, {
        lively: true,
        random: randomOf(seed),
        opening: 'chaos',
        prelude: true,
      });
      const extinguisher = world.tools.find((tool) => tool.tool === 'extinguisher');
      if (extinguisher === undefined) throw new Error('no extinguisher');

      for (let step = 0; step < 5 * 60; step++) stepWorkshop(world, 1 / 60);

      loosen(world, extinguisher);
      Object.assign(extinguisher.body.position, { x: shelf.x - 3, y: 1, z: shelf.z + 1.5 });
      let hungAt: number | null = null;
      const droppedAt = world.time;

      for (let step = 0; step < 40 * 60 && hungAt === null; step++) {
        stepWorkshop(world, 1 / 60);

        if (extinguisher.stowed) hungAt = world.time;
      }

      expect(hungAt).not.toBeNull();
      expect((hungAt ?? 99) - droppedAt).toBeLessThan(35);
      expect(world.prelude).toBe(true);
    }
  });

  it('turns every light on the moment night falls and off the moment day breaks, as nobody goes to the switch box', () => {
    const world = worldOf(names, {
      lively: true,
      random: randomOf(1),
      opening: 'chaos',
      prelude: true,
    });
    stepWorkshop(world, 1 / 60);
    nightfall(world, true);

    expect(circuits.every((circuit) => world.power.get(circuit)?.on === true)).toBe(true);

    nightfall(world, false);

    expect(circuits.some((circuit) => world.power.get(circuit)?.on === true)).toBe(false);
    expect(world.prelude).toBe(true);
  });

  it('opens into the chaos when the visitor comes in: the shelf’s robots hurry back, others walk in, and the money catches fire a few seconds on', () => {
    for (const seed of [1, 2, 3]) {
      const world = worldOf(names, {
        lively: true,
        random: randomOf(seed),
        opening: 'chaos',
        prelude: true,
      });

      for (let step = 0; step < 20 * 60; step++) stepWorkshop(world, 1 / 60);

      const browsing = world.robots.filter((robot) => byShelf(robot.body.position));
      const enteredAt = world.time;
      begin(world);
      const entering = world.robots.filter((robot) => robot.job[0]?.do === 'enter');
      const hurrying = browsing.filter((robot) => robot.job[0]?.do === 'go');
      let litAt: number | null = null;

      for (let step = 0; step < 15 * 60; step++) {
        stepWorkshop(world, 1 / 60);

        if (litAt === null && world.fire.level > 0) litAt = world.time;
      }

      expect(world.prelude).toBe(false);
      expect(hurrying).toEqual(browsing);
      expect(entering.length).toBeGreaterThanOrEqual(2);
      expect(entering.some((robot) => browsing.includes(robot))).toBe(false);
      expect((litAt ?? 0) - enteredAt).toBeGreaterThanOrEqual(catching.from);
      expect((litAt ?? 99) - enteredAt).toBeLessThan(catching.from + catching.spread + 0.1);
    }
  });
});

describe('the bin’s elevator', () => {
  it('takes a full load of merged builds down under its beacon, and comes back up empty', () => {
    const phases: Array<World['elevator']['phase']> = [];
    let shipped = 0;
    run(4, 180, (world) => {
      const { phase } = world.elevator;
      if (phases.at(-1) !== phase) phases.push(phase);

      if (phase === 'rising' && world.crates.every((crate) => crate.place !== 'bin')) shipped++;
    });

    expect(phases.join(' ')).toContain('filling alarm lowering rising filling');
    expect(shipped).toBeGreaterThan(0);
  });
});

describe('homage to the overlord', () => {
  it('sends a worker now and then to bow beside the hub, one at a time, till the overlord zaps it and it shakes it off', () => {
    const bowers = new Set<Robot>();
    const zapped = new Set<Robot>();
    let most = 0;
    let farthest = 0;
    let bows = 0;
    const was = new Map<Robot, string | undefined>();
    run(5, 300, (world) => {
      const hub = world.stations.find((each) => each.kind === 'hub')?.station.block;
      const bowing = world.robots.filter((robot) => robot.job[0]?.do === 'bow');
      most = Math.max(most, bowing.length);

      bowing.forEach((robot) => {
        bowers.add(robot);

        if (hub !== undefined)
          farthest = Math.max(
            farthest,
            Math.hypot(robot.body.position.x - hub.x, robot.body.position.z - hub.z),
          );
      });

      world.robots.forEach((robot) => {
        const now = robot.job[0]?.do;
        if (was.get(robot) !== 'bow' && now === 'bow') bows++;

        if (was.get(robot) === 'bow' && robot.job[0]?.do === 'react' && robot.face === 'dizzy')
          zapped.add(robot);
        was.set(robot, now);
      });
    });

    expect(bows).toBeGreaterThan(1);
    expect(most).toBe(1);
    expect([...bowers].every((robot) => robot.role === 'worker')).toBe(true);
    expect(farthest).toBeLessThan(2);
    expect(zapped.size).toBeGreaterThan(0);
  });
});

describe('strolls off the screen', () => {
  it('walks a worker out of the frame every half minute or so, one at a time, some coming back round from the other side', () => {
    const outside = new Map<Robot, number>();
    const leaves: Array<number> = [];
    let most = 0;
    let rounds = 0;
    run(2, 240, (world) => {
      const out = world.robots.filter(
        (robot) =>
          world.time > 20 &&
          robot !== world.hauler.driver &&
          Math.abs(robot.body.position.x) > world.offstage,
      );
      most = Math.max(most, out.length);

      world.robots.forEach((robot) => {
        const side = Math.sign(robot.body.position.x);
        const was = outside.get(robot);
        const now = out.includes(robot);
        if (now && was === undefined) leaves.push(world.time);

        if (now && was !== undefined && was !== side) rounds++;

        if (now) outside.set(robot, side);
        else outside.delete(robot);
      });
    });
    const gaps = leaves.slice(1).map((at, index) => at - (leaves[index] ?? at));

    expect(leaves.length).toBeGreaterThan(6);
    expect(Math.max(...gaps)).toBeLessThan(50);
    expect(most).toBe(1);
    expect(rounds).toBeGreaterThan(0);
  });
});

describe('the skills’ books', () => {
  it('has a worker read a skill’s book before it builds that skill’s upgrade', () => {
    const readers = new Map<string, Set<number>>();
    const unread: Array<string> = [];
    let built = 0;
    run(2, 150, (world) => {
      world.books.forEach((book) => {
        if (book.readBy === null) return;

        const seen = readers.get(book.skill) ?? new Set<number>();
        seen.add(book.readBy.id);
        readers.set(book.skill, seen);
      });
      world.upgrades.forEach((upgrade) => {
        const maker = upgrade.holder;
        if (upgrade.state !== 'carried' || maker === null || world.time - upgrade.madeAt > 0.02)
          return;

        const broughtIn = Math.abs(maker.body.position.x) > bench.halfWidth;
        if (broughtIn) return;

        built++;

        if (readers.get(upgrade.skill)?.has(maker.id) !== true) unread.push(upgrade.skill);
      });
    });

    expect(built).toBeGreaterThan(3);
    expect(unread).toEqual([]);
  });

  it('has a robot stand in front of a book, take it into its hands to read, and put it back', () => {
    const reads: Array<{ book: number; off: number; back: boolean }> = [];
    const open = new Map<number, { book: number; off: number }>();
    run(2, 120, (world) => {
      world.robots.forEach((robot) => {
        const step = robot.job[0];
        const book = step?.do === 'work' && step.at.on === 'book' ? step.at.book : null;
        const read = open.get(robot.id);

        if (book !== null && bookHeldOf(robot) === 1 && read === undefined) {
          const spot = bookSpot(book);
          const off = Math.hypot(robot.body.position.x - spot.x, robot.body.position.z - spot.z);
          open.set(robot.id, { book, off });
        } else if (book === null && read !== undefined) {
          open.delete(robot.id);
          reads.push({ ...read, back: world.books[read.book]?.readBy === null });
        }
      });
    });

    expect(reads.length).toBeGreaterThan(2);
    reads.forEach((read) => {
      expect(read.off).toBeLessThan(0.35);
      expect(read.back).toBe(true);
    });
  });
});

describe('the cache press and the retry loop', () => {
  /** A belt's build of a fixed line, every upgrade working, set where the test needs it. */
  const buildOn = (world: World, x: number, set: Partial<Crate>) => {
    const crate = world.crates.find((each) => each.place === 'belt');
    if (crate === undefined) throw new Error('A fixed line opens with builds on its belt.');

    Object.assign(crate, set);
    crate.body.position.x = x;

    return crate;
  };

  it('stamps a build the cache already passed, which then rides through the gate unchecked', () => {
    const world = worldOf(names, { lively: true, random: () => 0.2, opening: 'fixed' });
    const crate = buildOn(world, press.x - 0.4, { check: 'new' });
    let stamped = false;
    let checked = false;

    for (let step = 0; step < 12 * 60 && crate.body.position.x < belt.gate + 0.6; step++) {
      stepWorkshop(world, 1 / 60);
      stamped ||= world.press.crate === crate;
      checked ||= crate.check === 'checking';
    }

    expect(stamped).toBe(true);
    expect(crate.cached).toBe(true);
    expect(checked).toBe(false);
    expect(crate.body.position.x).toBeGreaterThan(belt.gate + 0.5);
  });

  it('sends a flaky build round the retry loop, and the loader puts it back on the belt to be checked again', () => {
    const world = worldOf(names, { lively: true, random: randomOf(9), opening: 'fixed' });
    const crate = buildOn(world, belt.gate + 0.05, { check: 'failed', flaky: true });
    const places = new Set<string>();

    for (let step = 0; step < 20 * 60; step++) {
      stepWorkshop(world, 1 / 60);
      places.add(crate.place);

      if (places.has('looped') && crate.place === 'belt') break;
    }

    expect(places.has('looped')).toBe(true);
    expect(crate.place).toBe('belt');
    expect(crate.retried).toBe(true);
    expect(crate.body.position.x).toBeLessThan(belt.from + 1);
  });
});

describe('the lights', () => {
  /** Steps a world until `done` holds or `seconds` pass, and says how long it took, or null. */
  const until = (world: World, seconds: number, done: () => boolean) => {
    const from = world.time;

    for (let step = 0; step < seconds * 60; step++) {
      stepWorkshop(world, 1 / 60);

      if (done()) return world.time - from;
    }

    return null;
  };

  const on = (world: World, circuit: Circuit) => world.power.get(circuit)?.on === true;

  it('starts every light on at night and off by day', () => {
    const night = worldOf(names, {
      lively: true,
      random: randomOf(3),
      opening: 'fixed',
      night: true,
    });
    const day = worldOf(names, { lively: true, random: randomOf(3), opening: 'fixed' });

    expect(circuits.every((circuit) => on(night, circuit))).toBe(true);
    expect(circuits.some((circuit) => on(day, circuit))).toBe(false);
  });

  it('has the foreman turn the lamps over the line back on a while after the visitor turns them off at night', () => {
    const world = worldOf(names, {
      lively: true,
      random: randomOf(4),
      opening: 'fixed',
      night: true,
    });
    until(world, 2, () => false);
    switchLights(world, 'ceiling', false, true);

    const took = until(world, 45, () => on(world, 'ceiling'));
    const foreman = world.robots.find((robot) => robot.trade === 'foreman');

    expect(took).not.toBeNull();
    expect(took).toBeGreaterThan(14);
    expect(foreman).toBeDefined();
    expect(
      Math.hypot(
        (foreman?.body.position.x ?? 0) - switchSpot.x,
        (foreman?.body.position.z ?? 0) - switchSpot.z,
      ),
    ).toBeLessThan(0.7);
  });

  it('has the foreman turn every light on soon after night falls, and off soon after day breaks', () => {
    const world = worldOf(names, { lively: true, random: randomOf(5), opening: 'fixed' });
    until(world, 1, () => false);
    nightfall(world, true);

    expect(until(world, 30, () => circuits.every((circuit) => on(world, circuit)))).not.toBeNull();

    nightfall(world, false);

    expect(until(world, 30, () => !circuits.some((circuit) => on(world, circuit)))).not.toBeNull();
  });

  it('gathers every worker on the dance floor while the radio plays its dance track, ci-doctor floating in the paddling pool the while, and sends them all back to work after', () => {
    const world = worldOf(names, { lively: true, random: randomOf(7), opening: 'fixed' });
    until(world, 3, () => false);
    world.dancing = true;
    const near = (robot: World['robots'][number]) =>
      Math.hypot(robot.body.position.x - danceFloor.x, robot.body.position.z - danceFloor.z) <
      danceFloor.across + 0.6;

    const workers = world.robots.filter((robot) => robot.role === 'worker');
    const doctor = world.robots.find((robot) => robot.role === 'doctor');
    const dancing = () => workers.filter((robot) => robot.motion !== 'walk').length > 3;

    expect(until(world, 30, () => workers.every(near) && dancing())).not.toBeNull();
    expect(doctor?.motion).toBe('float');

    until(world, swimming.floats + 6, () => false);

    expect(doctor?.motion).toBe('float');

    world.dancing = false;

    expect(until(world, 20, () => workers.filter(near).length < 3)).not.toBeNull();
    expect(doctor?.swamFor).toBe(0);
    expect(
      Math.hypot((doctor?.body.position.x ?? 0) - pool.x, (doctor?.body.position.z ?? 0) - pool.z),
    ).toBeGreaterThan(pool.half);
  });
});

describe('the charger', () => {
  it('queues a top-up for the next available worker without interrupting a job or double-booking the pad', () => {
    const world = worldOf(names, { lively: true, random: randomOf(11), opening: 'fixed' });
    const jobs = world.robots.map((robot) => robot.job);
    requestCharge(world);
    expect(world.nextCharge).toBe(world.time);
    world.robots.forEach((robot, i) => expect(robot.job).toBe(jobs[i]));
    until(world, 40, () => chargerUser(world) !== undefined);
    const worker = chargerUser(world);
    if (!worker) throw new Error('No worker accepted the top-up');
    const scheduled = world.nextCharge;
    expect(scheduled).toBeGreaterThan(world.time);
    expect(chargeLevel(worker)).toBeNull();
    requestCharge(world);
    expect(world.nextCharge).toBe(scheduled);
    until(world, 30, () => plugOf(worker) === 1);
    const step = worker.job[0];
    if (step?.do !== 'charge') throw new Error('Worker did not arrive');

    for (const [time, level] of [
      [0.45, 0],
      [0.9, 0],
      [step.seconds / 2 + 0.1, 0.5],
      [step.seconds - 0.5, 1],
    ] as const) {
      worker.stepFor = time;
      expect(chargeLevel(worker)).toBeCloseTo(level);
    }

    requestCharge(world);
    expect(world.nextCharge).toBe(scheduled);
  });

  it('leaves a still workshop parked when its pad lights are tested', () => {
    const world = still();
    const next = world.nextCharge;
    requestCharge(world);
    expect(world.nextCharge).toBe(next);
    expect(chargerUser(world)).toBeUndefined();
  });

  it('sends a worker to the pad for a top-up about a minute after the line opens, and another every half minute or so, one at a time, never in the opening’s chaos', () => {
    for (const seed of [1, 2, 3]) {
      const starts: Array<number> = [];
      const inChaos: Array<number> = [];
      let [charging, most] = [0, 0];
      run(seed, 200, (world) => {
        const now = world.robots.filter(
          (robot) => robot.role === 'worker' && robot.job[0]?.do === 'charge',
        ).length;
        if (now > charging) starts.push(world.time);

        if (now > 0 && world.chaos) inChaos.push(world.time);

        charging = now;
        most = Math.max(most, now);
      });

      expect(starts.length).toBeGreaterThanOrEqual(4);
      expect(starts[0]).toBeLessThan(70);
      expect(most).toBe(1);
      expect(inChaos).toEqual([]);
    }
  });

  it('plugs into a robot resting on the pad, which shows a flat battery on the way, jolts and wiggles as it plugs in, charges with thunderbolt eyes, and is unplugged', () => {
    const charges: Array<{ faces: Set<Face>; most: number; left: number }> = [];
    const open = new Map<number, { faces: Set<Face>; most: number; left: number }>();

    for (let seed = 1; seed <= 3 && !charges.some((charge) => charge.most === 1); seed++) {
      const world = worldOf(names, { lively: true, random: randomOf(seed), opening: 'fixed' });

      for (let step = 0; step < 300 * 60 && !charges.some((charge) => charge.most === 1); step++) {
        stepWorkshop(world, 1 / 60);
        world.robots.forEach((robot) => {
          const step = robot.job[0];
          const heading = step?.do === 'go' && step.words === 'heading to charge';
          const charging = step?.do === 'charge';
          const seen = open.get(robot.id);

          if (heading || charging) {
            const charge = seen ?? { faces: new Set<Face>(), most: 0, left: 1 };
            charge.faces.add(robot.face);
            charge.most = Math.max(charge.most, plugOf(robot));
            open.set(robot.id, charge);
          } else if (seen !== undefined) {
            open.delete(robot.id);

            if (seen.most > 0) charges.push({ ...seen, left: plugOf(robot) });
          }
        });
      }
    }

    const full = charges.find((charge) => charge.most === 1);

    expect(full).toBeDefined();
    expect([...(full?.faces ?? [])]).toEqual(
      expect.arrayContaining(['lowBattery', 'surprised', 'happy', 'charging']),
    );
    expect(full?.left).toBe(0);
  });
});

describe('past the screen’s edges', () => {
  it('has robots stroll off past the screen’s edge on either side, and come back', () => {
    const trips = new Set<number>();

    for (let seed = 1; seed <= 6 && trips.size < 2; seed++) {
      const world = worldOf(names, { lively: true, random: randomOf(seed), opening: 'fixed' });
      const out = new Map<number, number>();

      for (let step = 0; step < 240 * 60 && trips.size < 2; step++) {
        stepWorkshop(world, 1 / 60);
        world.robots.forEach((robot) => {
          const { x } = robot.body.position;
          const side = out.get(robot.id);
          if (Math.abs(x) > world.offstage + 0.3) out.set(robot.id, Math.sign(x));

          if (side !== undefined && Math.abs(x) < bench.halfWidth - 1) {
            trips.add(side);
            out.delete(robot.id);
          }
        });
      }
    }

    expect([...trips].sort((a, b) => a - b)).toEqual([-1, 1]);
  });

  it('has a robot fetch a build thrown off the screen, and put it back', () => {
    const world = worldOf(names, { lively: true, random: randomOf(3), opening: 'fixed' });
    const riding = () => world.crates.find((each) => each.place === 'belt' && each.holder === null);

    for (let step = 0; step < 30 * 60 && riding() === undefined; step++)
      stepWorkshop(world, 1 / 60);

    const crate = riding();
    if (crate === undefined) throw new Error('No build on the belt to throw');

    loosen(world, crate);
    crate.body.free = true;
    Object.assign(crate.body.position, { x: world.offstage + 6, y: 0.6, z: 1 });
    Object.assign(crate.body.velocity, { x: 0, y: 0, z: 0 });
    const away = () => crate.place === 'loose' || crate.place === 'carried';
    let takenAt: number | null = null;

    for (let step = 0; step < 120 * 60 && (takenAt === null || away()); step++) {
      stepWorkshop(world, 1 / 60);
      const carrier = world.robots.find((robot) => robot.carrying === crate);
      takenAt = takenAt ?? carrier?.body.position.x ?? null;
    }

    expect(takenAt).toBeGreaterThan(world.offstage);
    expect(crate.place).toBe('queued');
  });
});

/** A still workshop, opened fixed, where only the robots given a job move. */
const still = () => worldOf(names, { lively: false, random: randomOf(7), opening: 'fixed' });

/** Steps a workshop on until `done` says so or the seconds run out, calling `look` after every step. */
const until = (world: World, seconds: number, done: () => boolean, look: () => void = () => {}) => {
  for (let step = 0; step < seconds * 60 && !done(); step++) {
    stepWorkshop(world, 1 / 60);
    look();
  }
};

/** The robot with the given number. */
const robotOf = (world: World, id: number): Robot => {
  const robot = world.robots[id];
  if (robot === undefined) throw new Error(`No robot ${id}`);

  return robot;
};

/** Sends a robot to a point, from where it stands. */
const walk = (robot: Robot, to: Spot) => {
  robot.job = [{ do: 'go', target: { to: 'spot', spot: to }, words: 'walking' }];
  robot.stepFor = 0;
};

describe('comings and goings', () => {
  it("walks robots in from past the screen's edge on both sides at the opening's chaos, each to its place", () => {
    for (const seed of [1, 2, 3]) {
      const world = worldOf(names, { lively: true, random: randomOf(seed), opening: 'chaos' });
      world.offstage = 9;
      stepWorkshop(world, 1 / 60);
      const entering = world.robots.filter((robot) => Math.abs(robot.body.position.x) > 9);
      const sides = new Set(entering.map((robot) => Math.sign(robot.body.position.x)));

      expect(entering.length).toBeGreaterThanOrEqual(2);
      expect(entering.length).toBeLessThanOrEqual(3);
      expect([...sides].sort((a, b) => a - b)).toEqual([-1, 1]);
      expect(world.robots).toHaveLength(6);

      until(world, 12, () => entering.every((robot) => Math.abs(robot.body.position.x) < 6));

      expect(entering.map((robot) => Math.abs(robot.body.position.x) < 6)).toEqual(
        entering.map(() => true),
      );
    }
  });

  it('starts every robot on the floor in the fixed opening', () => {
    const world = worldOf(names, { lively: true, random: randomOf(1), opening: 'fixed' });

    expect(world.robots.every((robot) => Math.abs(robot.body.position.x) < bench.halfWidth)).toBe(
      true,
    );
  });

  it('has a robot coming back from offstage bring a new build in, and put it under the hopper’s stack', () => {
    const world = worldOf(names, { lively: true, random: randomOf(5), opening: 'fixed' });
    const porter = robotOf(world, 2);
    Object.assign(porter.body.position, { x: world.offstage + 1.5, z: 1 });
    porter.job = [{ do: 'bring', what: 'build' }];
    porter.stepFor = 0;
    stepWorkshop(world, 1 / 60);
    const crate = porter.carrying;
    if (crate === null || crate.kind !== 'crate') throw new Error('The porter brought no build');

    expect(crate.place).toBe('carried');

    let lowest = false;
    until(
      world,
      40,
      () => crate.place !== 'carried',
      () => {
        if (crate.place === 'queued') lowest = stackOf(world).at(-1) === crate;
      },
    );

    expect(crate.place).toBe('queued');
    expect(lowest).toBe(true);
    expect(porter.carrying).toBeNull();
    expect(world.robots).toHaveLength(6);
  });

  it('has a robot coming back from offstage bring a part for an upgrade not made yet, and fit it', () => {
    const world = worldOf(names, { lively: true, random: randomOf(5), opening: 'fixed' });
    const upgrade = world.upgrades.find((each) => each.skill === 'cache-ci');
    if (upgrade === undefined) throw new Error('No cache-ci upgrade');

    upgrade.state = 'unmade';
    world.upgrades.forEach((each) => {
      if (each !== upgrade) each.claimedBy = robotOf(world, 0);
    });
    const porter = robotOf(world, 2);
    Object.assign(porter.body.position, { x: -world.offstage - 1.5, z: 1 });
    porter.job = [{ do: 'bring', what: 'part' }];
    porter.stepFor = 0;
    stepWorkshop(world, 1 / 60);

    expect(porter.carrying).toBe(upgrade);

    until(world, 40, () => upgrade.state === 'fitted');

    expect(upgrade.state).toBe('fitted');
  });
});

describe('foam', () => {
  it('piles a spill into the patch near it, no deeper than the deepest, keeps the most patches, and settles away in a minute', () => {
    const world = still();
    spill(world, { x: 0, z: 1.6 }, 0.7);
    spill(world, { x: 0.3, z: 1.6 }, 0.7);

    expect(world.foam).toHaveLength(1);
    expect(world.foam[0]?.depth).toBe(foaming.deepest);
    expect(foamAt(world, { x: 0, z: 1.6 })).toBe(1);
    expect(foamAt(world, { x: 3, z: 1.6 })).toBe(0);

    for (let index = 0; index < 40; index++) spill(world, { x: index - 20, z: -2 }, 0.2);

    expect(world.foam).toHaveLength(foaming.most);

    until(world, 61, () => world.foam.length === 0);

    expect(world.foam).toHaveLength(0);
  });

  it('slows a robot wading through shallow foam', () => {
    const timed = (depth: number) => {
      const world = still();
      const robot = robotOf(world, 0);
      Object.assign(robot.body.position, { x: 10, z: 0 });
      robot.heading = Math.PI / 2;
      spill(world, { x: 12, z: 0 }, depth);
      walk(robot, { x: 14, z: 0 });
      let stuck = false;
      until(
        world,
        30,
        () => robot.job.length === 0,
        () => {
          stuck ||= robot.stuck > 0;
        },
      );

      return { time: world.time, stuck };
    };

    const dry = timed(0);
    const wet = timed(0.55);

    expect(wet.stuck).toBe(false);
    expect(wet.time).toBeGreaterThan(dry.time + 0.15);
  });

  it('sticks a robot in deep foam a few seconds, struggling and cross, before it wades on out', () => {
    const world = still();
    const robot = robotOf(world, 0);
    Object.assign(robot.body.position, { x: 10, z: 0 });
    robot.heading = Math.PI / 2;
    spill(world, { x: 12, z: 0 }, 1);
    walk(robot, { x: 14, z: 0 });
    let stuckFor = 0;
    const said = new Set<string>();
    const faces = new Set<Face>();
    until(
      world,
      30,
      () => robot.job.length === 0,
      () => {
        if (robot.stuck <= 0) return;

        stuckFor += 1 / 60;
        said.add(robot.say ?? '');
        faces.add(robot.face);

        expect(robot.motion).toBe('flail');
      },
    );

    expect(stuckFor).toBeGreaterThan(2);
    expect(stuckFor).toBeLessThan(4.5);
    expect(said.has('!')).toBe(true);
    expect([...faces]).toEqual(['annoyed']);
    expect(robot.body.position.x).toBeGreaterThan(13.8);
  });
});

describe('foam sprayed on a robot', () => {
  /** Sprays a robot, frame by frame, until it sticks fast, and returns how long that took, in seconds. */
  const cake = (world: World, robot: Robot) => {
    let sprayedFor = 0;

    while (!robot.caked && sprayedFor < 5) {
      foamUp(world, robot, 1 / 60);
      stepWorkshop(world, 1 / 60);
      sprayedFor += 1 / 60;
    }

    return sprayedFor;
  };

  /** How far apart two robots stand on the floor. */
  const between = (a: Robot, b: Robot) =>
    Math.hypot(a.body.position.x - b.body.position.x, a.body.position.z - b.body.position.z);

  it('falls on the robots its path passes, the nearest first, and on none out of its reach', () => {
    const world = still();
    const [near, far] = [robotOf(world, 1), robotOf(world, 2)];
    world.robots.forEach((robot, index) => {
      Object.assign(robot.body.position, { x: -40 - index * 3, z: 30 });
    });
    Object.assign(near.body.position, { x: 10.1, z: 0.6 });
    Object.assign(far.body.position, { x: 9.6, z: 1 });

    expect(inSpray(world, { x: 10, z: 0 }, { x: 10, z: 1.2 })).toEqual([near, far]);
    expect(inSpray(world, { x: 12, z: 0 }, { x: 12, z: 1.2 })).toEqual([]);
  });

  it('melts off a robot sprayed only a moment, which never sticks', () => {
    const world = still();
    const robot = robotOf(world, 1);
    foamUp(world, robot, 0.4);

    expect(robot.foam).toBeGreaterThan(0.3);
    expect(robot.caked).toBe(false);

    until(world, foamed.melts, () => robot.foam === 0);

    expect(robot.foam).toBe(0);
    expect(robot.caked).toBe(false);
  });

  it('sticks a robot sprayed under a second fast where it stands, flailing and cross, till the nearest worker runs over and wipes it clean', () => {
    const world = still();
    const robot = robotOf(world, 1);

    expect(cake(world, robot)).toBeLessThan(1);

    const helper = robot.helper;
    const stood = { ...robot.body.position };
    if (helper === null) throw new Error('Nobody came');

    const [nearest] = world.robots
      .filter((each) => each !== robot && each.role === 'worker')
      .toSorted((a, b) => between(a, robot) - between(b, robot));
    const motions = new Set<string>();
    const faces = new Set<Face>();
    until(
      world,
      foamed.lasts - 1,
      () => !robot.caked,
      () => {
        if (!robot.caked) return;

        motions.add(robot.motion);
        faces.add(robot.face);
      },
    );

    expect(helper).toBe(nearest);
    expect(robot.caked).toBe(false);
    expect(robot.foam).toBe(0);
    expect(robot.helper).toBe(null);
    expect([...motions]).toEqual(['flail']);
    expect([...faces]).toEqual(['annoyed']);
    expect(
      Math.hypot(robot.body.position.x - stood.x, robot.body.position.z - stood.z),
    ).toBeLessThan(0.2);
    expect(between(helper, robot)).toBeLessThan(1.6);

    until(world, 5, () => !helper.job.some((step) => step.do === 'free'));

    expect(helper.job.some((step) => step.do === 'free')).toBe(false);
  });

  it('gives way by itself after half a minute when no robot can come', () => {
    const world = still();
    world.robots.forEach((robot) => {
      foamUp(world, robot, 1);
    });

    expect(world.robots.every((robot) => robot.caked)).toBe(true);

    until(world, foamed.lasts + 5, () => world.robots.every((robot) => !robot.caked));

    expect(world.robots.every((robot) => !robot.caked && robot.foam === 0)).toBe(true);
    expect(world.time).toBeGreaterThan(foamed.lasts);
  });
});

describe('the paddling pool', () => {
  /** ci-doctor, the robot that wears the duck floaty. */
  const doctorOf = (world: World) => {
    const doctor = world.robots.find((robot) => robot.role === 'doctor');
    if (doctor === undefined) throw new Error('No ci-doctor');

    return doctor;
  };

  /** How far a robot is from the pool's middle, across the floor. */
  const fromMiddle = (robot: Robot) =>
    Math.hypot(robot.body.position.x - pool.x, robot.body.position.z - pool.z);

  it('has ci-doctor take a dip under a minute after the line opens, and again every minute or so, each time back out on the floor', () => {
    for (const seed of [1, 2, 3]) {
      const dips: Array<number> = [];
      const landed: Array<number> = [];
      let was = 0;
      run(seed, 200, (now) => {
        const doctor = doctorOf(now);
        if (was === 0 && doctor.swamFor > 0) dips.push(now.time);

        if (was > 0 && doctor.swamFor === 0) landed.push(doctor.body.position.y);

        was = doctor.swamFor;

        expect(now.robots.filter((robot) => robot.swamFor > 0).length).toBeLessThanOrEqual(1);
        expect(doctor.swamFor === 0 || now.fire.level === 0).toBe(true);
      });

      expect(dips.length).toBeGreaterThanOrEqual(2);
      expect(dips[0]).toBeLessThan(60);
      expect((dips[1] ?? 0) - (dips[0] ?? 0)).toBeGreaterThan(swimming.least);
      expect(landed.every((y) => Math.abs(y - 0.34) < 0.01)).toBe(true);
    }
  });

  it('hops ci-doctor in over the wall, floats it round the pool’s middle on the water, clear of the wall, and hops it back out where it got in', () => {
    const world = still();
    const doctor = doctorOf(world);
    const from = { x: pool.x + pool.half + 0.5, z: pool.z };
    Object.assign(doctor.body.position, { x: from.x, z: from.z });
    doctor.job = [{ do: 'swim', from, floats: swimming.floats }];
    doctor.stepFor = 0;
    const floor = doctor.body.position.y;
    const places = new Set<string>();
    let [highest, floated, furthest] = [0, 0, 0];
    until(
      world,
      30,
      () => doctor.job.length === 0,
      () => {
        highest = Math.max(highest, doctor.body.position.y);

        if (doctor.motion !== 'float') return;

        floated += 1 / 60;
        furthest = Math.max(furthest, fromMiddle(doctor));
        places.add(`${doctor.body.position.x > pool.x}:${doctor.body.position.z > pool.z}`);

        expect(doctor.body.position.y).toBeCloseTo(pool.water + swimming.rides, 1);
        expect(doctor.face).toBe('happy');
      },
    );

    expect(highest).toBeGreaterThan(pool.wall + 0.34);
    expect(floated).toBeCloseTo(swimming.floats, 0);
    expect(furthest).toBeLessThan(pool.radius - pool.tube - 0.36);
    expect(places.size).toBe(4);
    expect(doctor.swamFor).toBe(0);
    expect(doctor.body.position.x).toBeCloseTo(from.x);
    expect(doctor.body.position.z).toBeCloseTo(from.z);
    expect(doctor.body.position.y).toBeCloseTo(floor);
  });

  it('stands ci-doctor back on the floor beside the pool when its dip is cut short', () => {
    const world = still();
    const doctor = doctorOf(world);
    const from = { x: pool.x + pool.half + 0.5, z: pool.z };
    Object.assign(doctor.body.position, { x: from.x, z: from.z });
    doctor.job = [{ do: 'swim', from, floats: swimming.floats }];
    doctor.stepFor = 0;
    until(world, 5, () => doctor.motion === 'float');

    expect(fromMiddle(doctor)).toBeLessThan(pool.radius);

    walk(doctor, { x: 2, z: 1 });
    until(world, 0.1, () => false);

    expect(doctor.swamFor).toBe(0);
    expect(fromMiddle(doctor)).toBeGreaterThan(pool.half);
    expect(doctor.body.position.y).toBeCloseTo(0.34);

    until(world, 20, () => doctor.job.length === 0);

    expect(doctor.body.position.x).toBeCloseTo(2, 0);
  });

  it('keeps ci-doctor in the pool, when the dance track comes on in the middle of its dip, until the track stops', () => {
    const world = still();
    const doctor = doctorOf(world);
    const from = { x: pool.x + pool.half + 0.5, z: pool.z };
    Object.assign(doctor.body.position, { x: from.x, z: from.z });
    doctor.job = [{ do: 'swim', from, floats: swimming.floats }];
    doctor.stepFor = 0;
    until(world, 5, () => doctor.motion === 'float');
    world.dancing = true;
    until(world, swimming.floats * 3, () => false);

    expect(doctor.motion).toBe('float');
    expect(fromMiddle(doctor)).toBeLessThan(pool.radius - pool.tube - 0.36);

    world.dancing = false;
    until(world, swimming.hop + 0.2, () => doctor.job.length === 0);

    expect(doctor.swamFor).toBe(0);
    expect(doctor.body.position.x).toBeCloseTo(from.x);
    expect(doctor.body.position.z).toBeCloseTo(from.z);
  });

  it('keeps every other robot out of the pool', () => {
    run(4, 120, (world) => {
      for (const robot of world.robots) {
        if (robot.swamFor > 0 || robot.mode !== 'active') continue;

        expect(fromMiddle(robot)).toBeGreaterThan(pool.radius);
      }
    });
  });

  /** Throws a robot up over the pool's middle, to fall into it. */
  const dunk = (world: World, robot: Robot) => {
    Object.assign(robot.body.position, { x: pool.x, y: 1.6, z: pool.z });
    fling(world, robot, { x: 0, y: 0.5, z: 0 });
  };

  it('plunges a worker thrown in: the water washes its foam off, it splutters, scrambles out and shakes itself dry', () => {
    const world = still();
    const worker = robotOf(world, 1);
    worker.foam = 1;
    worker.caked = true;
    dunk(world, worker);

    const seen = new Set<string>();
    until(
      world,
      8,
      () => worker.dunkedAt > 0 && worker.swamFor === 0 && worker.job.length === 0,
      () => {
        if (worker.swamFor > 0) seen.add(worker.motion);
      },
    );

    expect(worker.dunkedAt).toBeGreaterThan(0);
    expect(worker.dunkedAt).toBeLessThan(1.5);
    expect([...seen]).toEqual(expect.arrayContaining(['flail', 'hop']));
    expect(seen.has('float')).toBe(false);
    expect([worker.foam, worker.caked, worker.mode]).toEqual([0, false, 'active']);
    expect(fromMiddle(worker)).toBeGreaterThan(pool.radius);
    expect(worker.body.position.y).toBeCloseTo(0.34, 2);
    expect(world.time - worker.dunkedAt).toBeLessThan(swimming.splutters + 3);
  });

  it('gives ci-doctor a float on its duck when it’s thrown in', () => {
    const world = still();
    const doctor = doctorOf(world);
    dunk(world, doctor);

    until(world, 3, () => doctor.motion === 'float');

    expect(doctor.motion).toBe('float');
    expect(doctor.face).toBe('happy');
    expect(doctor.job[0]).toMatchObject({ do: 'swim', floats: swimming.floats });
  });
});

describe('a tool handed to a robot', () => {
  it('has a mechanic take a screwdriver, glad of it, tune the electronics bench with it, and put it back', () => {
    const world = still();
    const mechanic = robotOf(world, 1);
    const tool = world.tools.find((each) => each.tool === 'screwdriver');
    const electronics = world.stations.find((each) => each.kind === 'electronics');
    if (tool === undefined || electronics === undefined) throw new Error('No screwdriver or bench');

    tool.stowed = false;
    tool.body.free = true;
    Object.assign(tool.body.position, mechanic.body.position);

    expect(handTool(world, mechanic, tool)).toBe(true);
    expect(mechanic.carrying).toBe(tool);

    stepWorkshop(world, 1 / 60);

    expect(mechanic.say).toBe('♪');

    until(world, 60, () => tool.stowed);

    expect(electronics.done).toBe(1);
    expect(tool.stowed).toBe(true);
    expect(mechanic.carrying).toBeNull();
  });

  it('has a welder, who welds by hand, take a wrench and put it straight back', () => {
    const world = still();
    const welder = robotOf(world, 0);
    const tool = world.tools.find((each) => each.tool === 'wrench');
    if (tool === undefined) throw new Error('No wrench');

    tool.stowed = false;

    expect(handTool(world, welder, tool)).toBe(true);
    expect(welder.job.some((step) => step.do === 'work')).toBe(false);

    until(world, 40, () => tool.stowed);

    expect(tool.stowed).toBe(true);
    expect(world.stations.every((each) => each.done === 0)).toBe(true);
  });

  it('leaves a tool with a robot whose hands are full, or that the visitor holds', () => {
    const world = still();
    const [wrench, hammer] = world.tools;
    const robot = robotOf(world, 1);
    if (wrench === undefined || hammer === undefined) throw new Error('No tools');

    expect(handTool(world, robot, wrench)).toBe(true);
    expect(handTool(world, robot, hammer)).toBe(false);

    const held = robotOf(world, 2);
    held.mode = 'held';

    expect(handTool(world, held, hammer)).toBe(false);
    expect(handTool(world, robotOf(world, 3), wrench)).toBe(false);
  });
});

describe('a thing the visitor takes from a robot', () => {
  it('ends the job of a worker carrying its tool to build an upgrade, freeing its station, book, upgrade and tool', () => {
    const world = worldOf(names, { lively: true, random: randomOf(2), opening: 'chaos' });
    begin(world);
    const building = () =>
      world.robots.find(
        (robot) =>
          robot.carrying?.kind === 'tool' &&
          world.stations.some((station) => station.busyBy === robot) &&
          world.books.some((book) => book.readBy === robot) &&
          world.upgrades.some((upgrade) => upgrade.claimedBy === robot),
      );
    until(world, 240, () => building() !== undefined);
    const worker = building();
    const tool = worker?.carrying;
    if (worker === undefined || tool === undefined || tool === null)
      throw new Error('No worker building');

    snatch(world, tool);

    expect(worker.carrying).toBeNull();
    expect(worker.job).toEqual([]);
    expect(world.stations.filter((station) => station.busyBy === worker)).toEqual([]);
    expect(world.books.filter((book) => book.readBy === worker)).toEqual([]);
    expect(world.upgrades.filter((upgrade) => upgrade.claimedBy === worker)).toEqual([]);
    expect(tool).toMatchObject({ holder: null, claimedBy: null, grabbed: true });
  });
});

describe('the merge button', () => {
  it('opens on request in reduced motion, then resets without starting the conveyor', () => {
    const world = still();
    const before = world.limbo.batch;
    const arrival = world.nextArrival;
    expect(mergeNow(world)).toBe(true);
    expect(world.elevator).toMatchObject({ phase: 'open', depth: hoist.depth });
    expect(mergeNow(world)).toBe(false);
    expect(world.limbo.batch).toBe(before + 1);
    stepBelt(world, hoist.open - 0.1);
    expect(world.elevator.phase).toBe('open');
    stepBelt(world, 0.11);
    expect(world.elevator).toMatchObject({ phase: 'filling', depth: 0, holds: 0 });
    expect(world.nextArrival).toBe(arrival);
    expect(mergeNow(world)).toBe(true);
  });

  it('takes the bin’s builds down to main now and holds the elevator open a while, even with none, only while it’s filling', () => {
    const world = worldOf(names, { lively: true, random: randomOf(2), opening: 'fixed' });
    const phases: Array<World['elevator']['phase']> = [];
    const binned = () => world.crates.filter((crate) => crate.place === 'bin');
    let open = 0;

    expect(binned().length).toBeGreaterThan(0);
    expect(mergeNow(world)).toBe(true);
    expect(mergeNow(world)).toBe(false);
    expect(merging).toContain(world.elevator.phase);

    until(
      world,
      14,
      () => phases.at(-1) === 'filling',
      () => {
        if (phases.at(-1) !== world.elevator.phase) phases.push(world.elevator.phase);

        if (world.elevator.phase === 'open') open += 1 / 60;
      },
    );

    expect(phases).toEqual(['alarm', 'lowering', 'open', 'rising', 'filling']);
    expect(open).toBeCloseTo(hoist.open, 1);
    expect(binned()).toHaveLength(0);
    expect(world.arms.unloader.crate).toBeNull();
    expect(mergeNow(world)).toBe(true);
  });
});

describe('dropping things down the elevator', () => {
  /** Lets a robot go over the bin's middle, from a little above its walls. */
  const dropOver = (world: World, robot: Robot) => {
    grab(world, robot);
    Object.assign(robot.body.position, { x: bin.x, y: bin.top + 1.2, z: bin.z });
    fling(world, robot, { x: 0, y: 0, z: 0 });
  };

  it('keeps a robot thrown on the bin while the elevator is shut on top of it', () => {
    const world = worldOf(names, { lively: true, random: randomOf(3), opening: 'fixed' });
    const robot = robotOf(world, 1);
    const modes = new Set<Robot['mode']>();
    dropOver(world, robot);

    until(
      world,
      4,
      () => robot.mode === 'active',
      () => modes.add(robot.mode),
    );

    expect(modes.has('sinking')).toBe(false);
    expect(modes.has('down')).toBe(true);
  });

  it('takes a robot dropped in while it’s open down to main, and the robot walks back in from offstage, dizzy', () => {
    const world = worldOf(names, { lively: true, random: randomOf(3), opening: 'fixed' });
    const robot = robotOf(world, 1);
    const modes: Array<Robot['mode']> = [];
    let lowest = Number.POSITIVE_INFINITY;

    expect(mergeNow(world)).toBe(true);
    until(world, 5, () => world.elevator.phase === 'open');
    dropOver(world, robot);

    until(
      world,
      5,
      () => robot.mode === 'active',
      () => {
        if (modes.at(-1) !== robot.mode) modes.push(robot.mode);

        lowest = Math.min(lowest, robot.body.position.y);
      },
    );

    expect(modes).toEqual(['flying', 'sinking', 'active']);
    expect(lowest).toBeLessThan(-0.5);
    expect(robot.body.position.x).toBeGreaterThan(world.offstage);
    expect(robot.job[0]).toMatchObject({ do: 'go', words: 'back up from main' });

    until(world, 12, () => robot.job[0]?.do !== 'go');

    expect(robot.body.position.x).toBeLessThan(world.offstage);
    expect(robot.job[0]).toMatchObject({ do: 'react', motion: 'shake', face: 'dizzy' });
  });

  it('takes a robot the visitor follows down to the stop below, and brings it back in a coat once the keeper has stamped it', () => {
    const world = worldOf(names, { lively: true, random: randomOf(3), opening: 'fixed' });
    const robot = robotOf(world, 1);
    world.limbo.ready = true;

    expect(mergeNow(world)).toBe(true);
    until(world, 5, () => world.elevator.phase === 'open');
    dropOver(world, robot);
    until(world, 5, () => robot.mode === 'sinking');
    world.followed = robot;
    until(world, 5, () => robot.mode === 'below');

    expect(world.below).toBe(robot);
    expect(world.followed).toBeNull();
    expect(world.limbo.log.at(-1)).toMatchObject({ what: 'robot', name: 'R-02', reverted: false });

    const rider = world.limbo.rider;
    if (rider === null) throw new Error('No rider');

    until(world, 5, () => rider.act === 'free');
    until(world, 45, () => world.limbo.heldBack);

    expect(world.limbo.stamped).toBe(false);

    until(world, 110, () => world.limbo.stamped);
    until(world, 8, () => robot.mode === 'active');

    expect(robot.coat).toBe(true);
    expect(world.below).toBeNull();
    expect(world.limbo.rider).toBeNull();
    expect(robot.body.position.x).toBeGreaterThan(world.offstage);
    expect(robot.job[0]).toMatchObject({ do: 'go', words: 'back up from main' });
    expect(robot.job[1]).toMatchObject({ do: 'possess' });
    expect(world.limbo.log.filter((merge) => merge.what === 'robot')).toMatchObject([
      { name: 'R-02', reverted: true },
    ]);
  });

  it('has a robot back in its coat leap into the overlord, blow it apart and stand on the hub while the others cheer', () => {
    const world = still();
    const robot = robotOf(world, 1);
    const hub = world.stations.find((each) => each.kind === 'hub');
    if (hub === undefined) throw new Error('No hub');

    const { block } = hub.station;
    const from = { x: block.x + 2.5, z: block.z - 0.9 };
    Object.assign(robot.body.position, { x: from.x + 1, z: from.z });
    robot.coat = true;
    robot.job = [
      { do: 'go', target: { to: 'spot', spot: from }, words: 'back up from main' },
      { do: 'possess', from },
      { do: 'emerge', from },
    ];
    robot.stepFor = 0;
    let highest = 0;

    until(world, 6, () => robot.job[0]?.do === 'possess');
    until(
      world,
      12,
      () => robot.job[0]?.do === 'emerge',
      () => {
        highest = Math.max(highest, robot.body.position.y);
      },
    );

    expect(robot.job[0]).toMatchObject({ do: 'emerge' });
    expect(highest).toBeGreaterThan(block.top + 1);
    expect(robot.body.position.x).toBeCloseTo(block.x, 1);

    stepWorkshop(world, 1 / 60);
    const cheering = world.robots.filter(
      (each) => each.role === 'worker' && each.job.some((step) => step.do === 'hail'),
    );
    const doctor = world.robots.find((each) => each.role === 'doctor');

    expect(cheering.length).toBeGreaterThan(1);
    expect(cheering).not.toContain(robot);
    expect(doctor?.job[0]).toMatchObject({ do: 'react', motion: 'handsUp' });
    expect(world.overlordGone).toBe(true);

    until(world, 4, () => emergingAt(robot.stepFor).leg === 'standing');

    expect(robot.body.position.y).toBeCloseTo(block.top + possessing.deck + robotRadius, 2);

    until(world, 2, () => false);

    expect(cheering.map((each) => each.motion)).toEqual(cheering.map(() => 'run'));

    until(world, possessing.cheers, () => cheering.every((each) => each.motion === 'bow'));

    expect(cheering.map((each) => each.motion)).toEqual(cheering.map(() => 'bow'));
    expect(doctor?.motion).toBe('bow');
    expect(emergingAt(robot.stepFor).leg).toBe('standing');

    until(world, 12, () => robot.job.length === 0);

    expect(robot.body.position.x).toBeCloseTo(from.x, 1);
    expect(robot.body.position.y).toBeCloseTo(robotRadius, 1);
    expect(cheering.every((each) => each.mode === 'active' && each.job.length === 0)).toBe(true);
  });

  it('sends no more robots to bow to the overlord, or into it, once one has blown it apart', () => {
    const world = worldOf(names, { lively: true, random: randomOf(5), opening: 'fixed' });
    world.overlordGone = true;
    world.nextBow = 0;

    until(world, 20, () => false);

    expect(world.robots.some((each) => each.job.some((step) => step.do === 'bow'))).toBe(false);
  });

  it('has a robot in its coat that was kept from the overlord go for it when it’s next free', () => {
    const world = worldOf(names, { lively: true, random: randomOf(5), opening: 'fixed' });
    const robot = robotOf(world, 1);
    robot.coat = true;
    grab(world, robot);
    fling(world, robot, { x: 0, y: 1, z: 0 });

    until(world, 30, () => robot.job.some((step) => step.do === 'possess'));

    expect(robot.job.map((step) => step.do).slice(0, 3)).toEqual(['go', 'possess', 'emerge']);

    world.overlordGone = true;
    grab(world, robot);
    fling(world, robot, { x: 0, y: 1, z: 0 });
    until(world, 15, () => robot.mode === 'active' && robot.job.length > 0);

    expect(robot.job.some((step) => step.do === 'possess')).toBe(false);
  });

  it('keeps a robot inside the overlord out of the visitor’s reach, and drops it out, the overlord whole, when the hub leaves the floor', () => {
    const world = still();
    const robot = robotOf(world, 1);
    const hub = world.stations.find((each) => each.kind === 'hub');
    if (hub === undefined) throw new Error('No hub');

    const from = { x: hub.station.block.x + 2.5, z: hub.station.block.z - 0.9 };
    Object.assign(robot.body.position, { x: from.x, z: from.z });
    robot.job = [
      { do: 'possess', from },
      { do: 'emerge', from },
    ];
    robot.stepFor = 0;

    until(world, 6, () => takingAt(robot.stepFor).leg === 'inside');
    const inside = robot.stepFor;
    poke(world, robot);
    grab(world, robot);
    fling(world, robot, { x: 3, y: 2, z: 0 });

    expect(robot.mode).toBe('active');
    expect(robot.job[0]).toMatchObject({ do: 'possess' });
    expect(robot.stepFor).toBe(inside);

    hub.lifted = true;
    stepWorkshop(world, 1 / 60);

    expect(robot.mode).toBe('flying');
    expect(robot.job).toHaveLength(0);
    expect(world.overlordGone).toBe(false);

    until(world, 8, () => robot.mode === 'active');

    expect(robot.body.position.y).toBeCloseTo(robotRadius, 1);
    expect(world.robots.some((each) => each.job.some((step) => step.do === 'hail'))).toBe(false);
  });

  it('notes each build the elevator ships, for the stop below', () => {
    const world = worldOf(names, { lively: true, random: randomOf(2), opening: 'fixed' });
    const hashes = world.crates.filter((crate) => crate.place === 'bin').map((crate) => crate.hash);

    expect(mergeNow(world)).toBe(true);
    until(world, 5, () => world.elevator.phase === 'open');

    expect(world.limbo.batch).toBe(1);
    expect(world.limbo.log.map((merge) => merge.name)).toEqual(hashes);
    expect(world.limbo.log.every((merge) => merge.what === 'build' && !merge.red)).toBe(true);
  });

  it('sends a tool dropped in while it’s open back where it rests', () => {
    const world = worldOf(names, { lively: true, random: randomOf(3), opening: 'fixed' });
    const tool = world.tools.find((each) => each.tool === 'wrench');
    if (tool === undefined) throw new Error('No wrench');

    expect(mergeNow(world)).toBe(true);
    until(world, 5, () => world.elevator.phase === 'open');
    tool.stowed = false;
    tool.body.free = true;
    Object.assign(tool.body.position, { x: bin.x, y: bin.top + 1, z: bin.z });

    let lowest = Number.POSITIVE_INFINITY;
    until(
      world,
      3,
      () => tool.stowed,
      () => (lowest = Math.min(lowest, tool.body.position.y)),
    );

    expect(tool.stowed).toBe(true);
    expect(lowest).toBeLessThan(0);
    expect(tool.body.position).toEqual(homeOf(world, tool).at);
  });
});

describe('a station off the floor', () => {
  it('has a robot walk to a workbench thrown out onto the page, even with its work spot past the floor’s back, and work at it', () => {
    for (const z of [0, -(bench.halfDepth - 0.5)]) {
      const world = still();
      const station = world.stations.find((each) => each.kind === 'assembly');
      if (station === undefined) throw new Error('No assembly bench');

      const block = { ...station.station.block, x: 13, z, turn: 0 };
      station.station = { block, spot: workSpot(block, 'behind') };
      replan(world);
      const mechanic = robotOf(world, 1);
      mechanic.job = [
        { do: 'go', target: { to: 'station', station: station.index }, words: 'heading out' },
        {
          do: 'work',
          at: { on: 'station', station: station.index },
          motion: 'wrench',
          seconds: 1,
          tool: null,
          makes: null,
          words: 'working',
        },
      ];
      until(world, 30, () => station.done === 1);
      const stand = standBy(world.grid, block, station.station.spot);
      const { position } = mechanic.body;

      expect(station.done).toBe(1);
      expect(Math.hypot(position.x - stand.x, position.z - stand.z)).toBeLessThan(0.35);
    }
  });
});

describe('stains on the floor', () => {
  it('joins a stain into one of its kind nearby, stronger and a little wider, but keeps other kinds apart', () => {
    const world = worldOf(names, { lively: true, random: randomOf(4), opening: 'fixed' });

    stain(world, 'oil', { x: 1, z: 1 }, { size: 0.3, strength: 0.4 });
    stain(world, 'oil', { x: 1.1, z: 1 }, { size: 0.3, strength: 0.4 });
    stain(world, 'scuff', { x: 1, z: 1 }, { size: 0.5, strength: 0.6 });

    const [oil, scuff] = [world.stains[0], world.stains[1]];
    expect(world.stains).toHaveLength(2);
    expect(oil?.strength).toBeCloseTo(0.8);
    expect(oil?.size ?? 0).toBeGreaterThan(0.3);
    expect(scuff?.kind).toBe('scuff');
  });

  it('leaves no stain off the bench, and keeps the strongest when the floor is full', () => {
    const world = worldOf(names, { lively: true, random: randomOf(4), opening: 'fixed' });

    stain(world, 'scorch', { x: bench.halfWidth + 1, z: 0 }, { size: 1, strength: 1 });
    expect(world.stains).toHaveLength(0);

    for (let index = 0; index <= staining.most; index++)
      stain(
        world,
        'scuff',
        { x: -6 + (index % 12), z: -2 + Math.floor(index / 12) * 2 },
        { size: 0.4, strength: index === 0 ? 0.1 : 0.9 },
      );

    expect(world.stains).toHaveLength(staining.most);
    expect(world.stains.every((each) => each.strength > 0.5)).toBe(true);
  });

  it('has a robot sweep up a stain left lying a while, until it’s gone', () => {
    const world = worldOf(names, { lively: true, random: randomOf(6), opening: 'fixed' });
    stain(world, 'oil', { x: 1.5, z: 1.5 }, { size: 0.4, strength: 1 });
    const left = world.stains[0];
    if (left === undefined) throw new Error('no stain');

    left.at = world.time - staining.waits - 1;
    let swept = false;

    for (let step = 0; step < 150 * 60 && world.stains.length > 0; step++) {
      stepWorkshop(world, 1 / 60);
      swept ||= world.robots.some((robot) => robot.motion === 'sweep');
    }

    expect(world.stains).toHaveLength(0);
    expect(swept).toBe(true);
  });

  it('throws a robot that walks through spilled oil off its feet, the way it was going, once', () => {
    const world = still();
    const worker = robotOf(world, 1);
    Object.assign(worker.body.position, { x: -1, z: 3 });
    stain(world, 'oil', { x: 0.3, z: 2.5 }, { size: 0.5, strength: 0.8 });
    walk(worker, { x: 3, z: 3 });

    until(world, 6, () => worker.mode === 'flying');
    const [thrownAt, going] = [worker.body.position.x, worker.body.velocity.x];
    until(world, 12, () => worker.mode === 'active' && worker.job.length === 0);
    Object.assign(worker.body.position, { x: -1, z: 3 });
    walk(worker, { x: 3, z: 3 });
    until(world, 3, () => worker.body.position.x > 1);

    expect(Math.abs(thrownAt - 0.3)).toBeLessThan(0.25 + slick.reach + 0.1);
    expect(going).toBeGreaterThan(2);
    expect(worker.mode).toBe('active');
    expect(worker.body.position.x).toBeGreaterThan(1);
  });

  it('lets the robot that sweeps a slick up walk onto it', () => {
    const world = worldOf(names, { lively: true, random: randomOf(6), opening: 'fixed' });
    stain(world, 'oil', { x: 1.5, z: 1.5 }, { size: 0.4, strength: 1 });
    const left = world.stains[0];
    if (left === undefined) throw new Error('no stain');

    left.at = world.time - staining.waits - 1;
    const slipped = new Set<Robot>();
    let sweeper: Robot | null = null;

    for (let step = 0; step < 150 * 60 && world.stains.length > 0; step++) {
      stepWorkshop(world, 1 / 60);
      sweeper ??= world.robots.find((robot) => robot.motion === 'sweep') ?? null;
      world.robots.filter((robot) => robot.slippedAt > 0).forEach((robot) => slipped.add(robot));
    }

    expect(sweeper).not.toBeNull();
    expect(sweeper !== null && slipped.has(sweeper)).toBe(false);
  });
});

describe('ci-doctor’s rubber duck', () => {
  it('has a worker walk over now and then, tell the duck its bug while ci-doctor listens, and see the answer itself', () => {
    for (const seed of [1, 3, 5]) {
      const marks = new Set<string>();
      const visits: Array<number> = [];
      let listened = false;
      let was = false;
      run(seed, 200, (world) => {
        const teller = world.robots.find(
          (robot) => robot.job[0]?.do === 'confide' && robot.stepFor > 0,
        );
        if (teller !== undefined && !was) visits.push(world.time);

        was = teller !== undefined;

        if (teller === undefined) return;

        const doctor = world.robots.find((robot) => robot.role === 'doctor');
        if (teller.say !== null) marks.add(teller.say);

        listened ||= doctor?.job[0]?.do === 'react' && doctor.face === 'curious';
      });

      expect(visits.length).toBeGreaterThanOrEqual(2);
      expect(visits[0]).toBeGreaterThan(confiding.first);
      expect([...marks]).toEqual(expect.arrayContaining(['?', '…', 'bulb']));
      expect(listened).toBe(true);
    }
  });
});

describe('the visitor’s tools on the line', () => {
  it('passes a failed build knocked right by hand, as fixed, and leaves a passed one alone', () => {
    const world = still();
    const [failed, fine] = world.crates;
    if (failed === undefined || fine === undefined) throw new Error('No builds');

    Object.assign(failed, { check: 'failed', flaky: true });
    fine.check = 'passed';

    expect(passByHand(world, failed)).toBe(true);
    expect([failed.check, failed.fixed, failed.flaky]).toEqual(['passed', true, false]);
    expect(passByHand(world, fine)).toBe(false);
    expect(fine.fixed).toBe(false);
  });

  it('checks an unchecked build on the spot, once', () => {
    const world = still();
    const crate = world.crates.find((each) => each.check === 'new');
    if (crate === undefined) throw new Error('No unchecked build');

    expect(checkByHand(world, crate)).toBe(true);
    expect(['passed', 'failed']).toContain(crate.check);
    expect(checkByHand(world, crate)).toBe(false);
  });

  it('mends a broken upgrade in its socket, and nothing that isn’t broken', () => {
    const world = still();
    const upgrade = world.upgrades.find((each) => each.state === 'fitted');
    if (upgrade === undefined) throw new Error('No fitted upgrade');

    expect(mendByHand(world, upgrade)).toBe(false);

    upgrade.broken = true;

    expect(mendByHand(world, upgrade)).toBe(true);
    expect([upgrade.broken, upgrade.checked]).toEqual([false, false]);
  });
});

describe('the hauler', () => {
  it('drops a heavy box now and then; the porter runs to the hauler, drives it over, lifts the box in its beam, takes it off past the screen’s edge, and parks back in its bay', () => {
    const world = worldOf(names, { lively: true, random: randomOf(3), opening: 'fixed' });
    const phases: Array<string> = [];
    let driver: Robot | null = null;
    let [ran, away] = [false, 0];

    for (let step = 0; step < 150 * 60; step++) {
      stepWorkshop(world, 1 / 60);
      const { hauler } = world;
      if (phases.at(-1) !== hauler.phase) phases.push(hauler.phase);

      driver ??= hauler.driver;
      ran ||= world.robots.some((robot) => robot.motion === 'run');
      away = Math.min(away, hauler.x);

      if (phases.includes('away') && hauler.phase === 'parked') break;
    }

    expect(phases).toEqual([
      'parked',
      'boarding',
      'fetching',
      'lifting',
      'away',
      'back',
      'alighting',
      'parked',
    ]);
    expect(driver?.trade).toBe('porter');
    expect(ran).toBe(true);
    expect(away).toBeLessThan(-world.offstage);
    expect(world.heavy.state).toBe('none');
    expect(world.hauler.driver).toBeNull();
    expect(world.hauler.heading).toBeCloseTo(hauler.heading);
    expect(world.hauler.x).toBeCloseTo(hauler.park.x);
  });

  it('stands where it is, the box still in its beam, when the visitor plucks its driver off, and another driver takes it on from there', () => {
    const world = worldOf(names, { lively: true, random: randomOf(5), opening: 'fixed' });
    let plucked: Robot | null = null;

    for (let step = 0; step < 150 * 60 && plucked === null; step++) {
      stepWorkshop(world, 1 / 60);
      const { driver, phase, x } = world.hauler;
      if (phase !== 'away' || driver === null || x > hauler.park.x + 2) continue;

      plucked = driver;
      grab(world, driver);
    }

    if (plucked === null) throw new Error('nobody drove the box away');

    const stranded = { x: world.hauler.x, z: world.hauler.z };
    expect(world.hauler.phase).toBe('stranded');
    expect(world.heavy.state).toBe('held');

    for (let step = 0; step < 30; step++) stepWorkshop(world, 1 / 60);

    expect(world.hauler.x).toBeCloseTo(stranded.x);
    expect(world.hauler.z).toBeCloseTo(stranded.z);
    fling(world, plucked, { x: 0, y: 0, z: 0 });
    let next: Robot | null = null;

    for (let step = 0; step < 90 * 60 && world.hauler.phase !== 'parked'; step++) {
      stepWorkshop(world, 1 / 60);
      next ??= world.hauler.driver;
    }

    expect(next).not.toBeNull();
    expect(world.heavy.state).toBe('none');
    expect(world.hauler.phase).toBe('parked');
  });
});
