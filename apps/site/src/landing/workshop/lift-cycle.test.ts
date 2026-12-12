import { Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vite-plus/test';

import { bench, bin, floodlights, stations } from './layout';
import { liftTest, loadAt, testLength } from './lift-cycle';
import { deckGap, elevatorBay } from './models/elevator-model';
import { hatchTravel } from './models/hatch-model';
import { type Bay, slabOf } from './models/lift-bay';
import { floodBay } from './models/lamps-model';
import { hoist, worldOf } from './world';

const lifts = stations.slice(1).map(({ station: { block } }): Bay => ({
  ...block,
  wide: 2 * block.halfWidth + 0.12,
  deep: 2 * block.halfDepth + 0.12,
  slot: 0.16,
}));

describe('the openings in the workshop slab', () => {
  it('leaves a clear rotated opening under each lift, preserving the continuous floor UVs at its lip', () => {
    const bays = [...lifts, ...floodlights.map(floodBay), elevatorBay(bin)];
    const slab = new Mesh(slabOf(bench, bays), new MeshBasicMaterial());
    const ray = new Raycaster();

    for (const bay of bays) {
      for (const sign of [-1, 1]) {
        const cast = (distance: number) => {
          const x = bay.x + sign * distance * Math.cos(bay.turn);
          const z = bay.z - sign * distance * Math.sin(bay.turn);
          ray.set(new Vector3(x, -z, 1), new Vector3(0, 0, -1));

          return ray.intersectObject(slab)[0];
        };

        expect(cast(bay.wide / 2 - 0.001)).toBeUndefined();
        const hit = cast(bay.wide / 2 + 0.001);
        if (!hit?.uv) throw new Error('The sill needs concrete underneath it');
        expect(hit.uv.x).toBeCloseTo(0.5 + hit.point.x / (2 * bench.halfWidth), 5);
        expect(hit.uv.y).toBeCloseTo(0.5 + hit.point.y / (2 * bench.halfDepth), 5);
      }
    }

    slab.geometry.dispose();
    slab.material.dispose();
  });
});

describe('the two sliding leaves at the bottom of the merge shaft', () => {
  it('supports the moving load and retracts only during the open interval', () => {
    const lift = { phase: 'open', depth: hoist.depth, holds: hoist.open, for: 0.42 } as const;

    for (const phase of ['filling', 'alarm', 'lowering', 'rising'] as const)
      expect(deckGap({ ...lift, phase }, false)).toBe(0);

    expect(deckGap({ ...lift, for: 0 }, false)).toBe(0);
    expect(deckGap(lift, false)).toBe(1);
    expect(deckGap({ ...lift, for: lift.holds }, false)).toBe(0);
    expect(deckGap({ ...lift, for: 0 }, true)).toBe(1);

    for (const t of [0.04, 0.11, 0.25]) {
      const width = deckGap({ ...lift, for: t }, false);
      expect(width).toBeGreaterThan(0);
      expect(width).toBeLessThan(1);
      expect(deckGap({ ...lift, for: lift.holds - t }, false)).toBeCloseTo(width);
    }
  });
});

describe('a visitor testing a lift', () => {
  it('retracts the lock first, clears the load and runs back along the same path', () => {
    for (let i = 0; i <= 120; i++) {
      const time = (i * testLength) / 120;
      const loaded = liftTest('docked', time, false);
      const bare = liftTest('empty', time, false);
      const back = liftTest('docked', testLength - time, false);
      expect(loaded.opening).toBeCloseTo(back.opening);
      expect(loaded.ram).toBeCloseTo(back.ram ?? 0);
      expect(loaded.lift).toBe(loaded.ram);
      expect(bare.lift).toBeNull();

      expect(loaded.opening === 0 || (loaded.lift ?? 0) > 0.5).toBe(true);

      expect((bare.ram ?? 0) <= -0.14 || bare.opening === 1).toBe(true);
      const { unlock, swing } = hatchTravel(loaded.opening);
      expect(swing === 0 || unlock === 1).toBe(true);
    }

    expect(liftTest('docked', 1.6, false).opening).toBe(1);
    expect(liftTest('empty', 1.6, false).ram).toBeGreaterThan(0.2);
    expect(liftTest('docked', testLength, false)).toMatchObject({
      complete: true,
      opening: 0,
      lift: 0,
    });
  });

  it('recognises a seated, misaligned or moved bench and a worker entering its empty bay', () => {
    const world = worldOf([], { lively: false, opening: 'fixed', random: () => 0.42 });
    const [bay] = lifts;
    const station = world.stations[1];
    const [worker] = world.robots;
    if (!station || !bay || !worker) throw new Error('Missing workshop parts');

    for (const robot of world.robots) robot.body.position.x = -8;
    const status = () => loadAt(world, 1, bay);
    expect(status()).toBe('docked');
    const move = (x: number) => {
      station.station = { ...station.station, block: { ...station.station.block, x } };
    };

    move(bay.x + 0.2);
    expect(status()).toBe('blocked');
    move(bay.x - 3);
    expect(status()).toBe('empty');
    Object.assign(worker.body.position, { x: bay.x, z: bay.z, y: 0.34 });
    expect(status()).toBe('blocked');
    worker.body.position.y = -6;
    expect(status()).toBe('empty');
  });

  it('only signals when blocked or in reduced motion', () => {
    for (const test of [
      liftTest('blocked', 0.72, false),
      liftTest('docked', 0.72, true),
      liftTest('empty', 0.72, true),
    ])
      expect(test).toMatchObject({ complete: false, opening: 0, lift: null, ram: null });
  });
});
