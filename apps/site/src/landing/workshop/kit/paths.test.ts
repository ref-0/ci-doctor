import { describe, expect, it } from 'vite-plus/test';

import { clearBetween, gridOf as gridOn, pathBetween, takenAt } from './paths';
import { type Block, type Floor, inside } from './physics';

/** A floor 52 across and 9.6 deep, its rim 0.14 wide, for robots 0.68 wide. */
const floor: Floor = { halfWidth: 26, halfDepth: 4.8, rim: 0.14, groundAt: () => 0 };

const radius = 0.34;

const gridOf = (blocks: ReadonlyArray<Block>, margin?: number) =>
  gridOn(floor, radius, blocks, margin);

const wall: Block = { x: 0, z: 0, halfWidth: 0.4, halfDepth: 2.5, turn: 0, top: 0.4 };

describe('paths on the bench', () => {
  it('takes exactly the squares a robot would touch a block from, turned blocks and ones past the rim too', () => {
    const turned: Block = { x: 3.1, z: -1.3, halfWidth: 1.2, halfDepth: 0.3, turn: 0.7, top: 1 };
    const past: Block = {
      x: -floor.halfWidth,
      z: 4.6,
      halfWidth: 0.9,
      halfDepth: 0.9,
      turn: 2,
      top: 1,
    };
    const benches: ReadonlyArray<Block> = [
      { x: -5, z: -2, halfWidth: 2, halfDepth: 0.8, turn: 0, top: 0.9 },
      { x: 6, z: 1.5, halfWidth: 0.6, halfDepth: 1.4, turn: -0.4, top: 1.2 },
      { x: 0, z: 4.2, halfWidth: 1.1, halfDepth: 0.5, turn: 0, top: 0.5 },
    ];
    const blocks = [...benches, turned, past];
    const margin = radius + 0.04;
    const grid = gridOf(blocks, margin);
    const edge = floor.rim + radius;
    const first = { x: -floor.halfWidth + edge, z: -floor.halfDepth + edge };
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
    expect(takenAt(grid, { x: floor.halfWidth + 0.5, z: 0 })).toBe(true);
    expect(takenAt(grid, { x: 0, z: -floor.halfDepth })).toBe(true);
  });
});
