import { describe, expect, it } from 'vite-plus/test';

import {
  alarm,
  type Block,
  bench,
  bookSpot,
  danceFloor,
  extinguisher,
  fixtures,
  gateSpot,
  inside,
  lookouts,
  pad,
  roam,
  robotRadius,
  shelf,
  slotSpot,
  sprayFrom,
  stations,
  switchSpot,
} from '../layout';
import { clearBetween, gridOf, pathBetween, takenAt } from './paths';
import { homeOf, worldOf } from '../world';

const wall: Block = { x: 0, z: 0, halfWidth: 0.4, halfDepth: 2.5, turn: 0, top: 0.4 };

describe('paths on the bench', () => {
  it('takes exactly the squares a robot would touch a block from, turned blocks and ones past the rim too', () => {
    const turned: Block = { x: 3.1, z: -1.3, halfWidth: 1.2, halfDepth: 0.3, turn: 0.7, top: 1 };
    const past: Block = {
      x: -roam.halfWidth,
      z: 4.6,
      halfWidth: 0.9,
      halfDepth: 0.9,
      turn: 2,
      top: 1,
    };
    const blocks = [...fixtures, turned, past];
    const margin = robotRadius + 0.04;
    const grid = gridOf(blocks, margin);
    const edge = bench.rim + robotRadius;
    const first = { x: -roam.halfWidth + edge, z: -bench.halfDepth + edge };
    const wrong = Array.from(grid.taken.keys()).filter((index) => {
      const middle = {
        x: first.x + (index % grid.across) * grid.size,
        z: first.z + Math.floor(index / grid.across) * grid.size,
      };

      return (grid.taken[index] === 1) !== blocks.some((block) => inside(block, middle, margin));
    });

    expect(grid.taken.includes(1)).toBe(true);
    expect(wrong).toEqual([]);
  });

  it('walks round a block, never through it', () => {
    const grid = gridOf([wall]);
    const path = pathBetween(grid, { x: -2, z: 0 }, { x: 2, z: 0 });

    expect(clearBetween(grid, { x: -2, z: 0 }, { x: 2, z: 0 })).toBe(false);
    expect(path.at(-1)).toEqual({ x: 2, z: 0 });

    for (const [from, to] of path
      .slice(1)
      .map((point, index) => [path[index] ?? point, point] as const))
      for (let share = 0; share <= 1; share += 0.05) {
        const point = { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share };
        expect(inside(wall, point)).toBe(false);
      }
  });

  it('ends at the nearest free square when the goal is inside a block', () => {
    const grid = gridOf([wall]);
    const end = pathBetween(grid, { x: -2, z: 0 }, { x: 0, z: 0 }).at(-1);

    expect(end).toBeDefined();
    expect(end === undefined ? true : takenAt(grid, end)).toBe(false);
  });

  it('finds no way to a spot walled off on every side', () => {
    const box: ReadonlyArray<Block> = [
      { x: 0, z: -1.2, halfWidth: 1.6, halfDepth: 0.2, turn: 0, top: 0.4 },
      { x: 0, z: 1.2, halfWidth: 1.6, halfDepth: 0.2, turn: 0, top: 0.4 },
      { x: -1.4, z: 0, halfWidth: 0.2, halfDepth: 1.4, turn: 0, top: 0.4 },
      { x: 1.4, z: 0, halfWidth: 0.2, halfDepth: 1.4, turn: 0, top: 0.4 },
    ];

    expect(pathBetween(gridOf(box), { x: -4, z: 0 }, { x: 0, z: 0 })).toEqual([]);
  });

  it('counts past the rim as taken', () => {
    const grid = gridOf([]);

    expect(takenAt(grid, { x: 0, z: 0 })).toBe(false);
    expect(takenAt(grid, { x: roam.halfWidth + 0.5, z: 0 })).toBe(true);
    expect(takenAt(grid, { x: 0, z: -bench.halfDepth })).toBe(true);
  });

  it("reaches every spot a robot works at on the floor, from the floor's middle", () => {
    const grid = gridOf([...fixtures, ...stations.map(({ station }) => station.block)]);
    const from = { x: -2, z: 0.5 };
    const world = worldOf([], { lively: false, random: () => 0.5, opening: 'fixed' });
    const restSpots = world.tools.map((tool) => homeOf(world, tool).stand);
    const spots = [
      ...stations.map(({ station }) => station.spot),
      ...Array.from({ length: 14 }, (_, book) => bookSpot(book)),
      ...restSpots,
      ...Array.from({ length: 13 }, (_, slot) => slotSpot(slot)),
      ...[...lookouts.values()].map(({ stand }) => stand),
      ...Array.from({ length: 6 }, (_, place) => ({
        x: danceFloor.x + Math.sin((place / 6) * Math.PI * 2 + 0.4) * danceFloor.across,
        z: danceFloor.z + Math.cos((place / 6) * Math.PI * 2 + 0.4) * danceFloor.deep,
      })),
      switchSpot,
      extinguisher.spot,
      gateSpot,
      sprayFrom,
      pad,
    ];

    expect(takenAt(grid, from)).toBe(false);

    const missed = spots.filter((spot) => {
      const end = pathBetween(grid, from, spot).at(-1);
      const short = end === undefined ? Infinity : Math.hypot(end.x - spot.x, end.z - spot.z);

      return takenAt(grid, spot) || short >= 0.2;
    });

    expect(missed).toEqual([]);
  });

  it("stands the skills' shelf flush against the floor's right edge, facing the middle, well clear of the alarm", () => {
    expect(shelf.x + shelf.halfDepth).toBeGreaterThan(bench.halfWidth - 0.3);
    expect(Math.sin(shelf.turn)).toBeCloseTo(-1);
    expect(shelf.z - shelf.halfWidth - alarm.z).toBeGreaterThan(2);
  });
});
