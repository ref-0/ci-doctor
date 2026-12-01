import { describe, expect, it } from 'vite-plus/test';

import { type Grid, gridOf } from './graphs-grid';

const room = { columns: 4, rowHeight: 80 };

/** A cell by id. */
const cellOf = (grid: Grid, id: string) => grid.cells.find((cell) => cell.id === id);

/** The points of a route's path, as [x, y] pairs. */
const pointsOf = (d: string) =>
  [...d.matchAll(/[ML] (-?[\d.]+) (-?[\d.]+)/g)].map((match) => [
    Number(match[1]),
    Number(match[2]),
  ]);

describe('gridOf', () => {
  it('puts each box a row under what it needs, and a source just above what first needs it', () => {
    const grid = gridOf(
      ['setup', 'build', 'test', 'lint'].map((id, rank) => ({ id, rank })),
      [
        { from: 'setup', to: 'build' },
        { from: 'build', to: 'test' },
        { from: 'lint', to: 'test' },
      ],
      room,
    );

    expect(['setup', 'build', 'test', 'lint'].map((id) => cellOf(grid, id)?.row)).toEqual([
      0, 1, 2, 1,
    ]);
  });

  it('folds a row past its columns into one more, keeping the boxes that matter most', () => {
    const grid = gridOf(
      [
        { id: 'root', rank: 0 },
        ...['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => ({ id, rank: i + 1 })),
      ],
      ['a', 'b', 'c', 'd', 'e', 'f'].map((to) => ({ from: 'root', to })),
      room,
    );
    const more = grid.cells.find((cell) => cell.more);

    expect(grid.cells.filter((cell) => cell.row === 1)).toHaveLength(4);
    expect(more?.members).toEqual(['d', 'e', 'f']);
    expect(grid.routes.filter((route) => route.to === more?.id)).toHaveLength(1);
  });

  it('draws the chain straight down one column', () => {
    const grid = gridOf(
      ['a', 'x', 'b', 'y', 'c'].map((id, rank) => ({ id, rank })),
      [
        { from: 'a', to: 'b', onChain: true },
        { from: 'b', to: 'c', onChain: true },
        { from: 'a', to: 'x' },
        { from: 'a', to: 'y' },
      ],
      room,
    );

    expect(new Set(['a', 'b', 'c'].map((id) => cellOf(grid, id)?.column)).size).toBe(1);
  });

  it('runs links square-cornered, those into one box sharing a lane and one arrowhead', () => {
    const grid = gridOf(
      ['a', 'b', 'c', 'end'].map((id, rank) => ({ id, rank })),
      ['a', 'b', 'c'].map((from) => ({ from, to: 'end' })),
      room,
    );
    const lanes = new Set(grid.routes.map((route) => pointsOf(route.d)[1]?.[1]));

    for (const route of grid.routes) {
      const points = pointsOf(route.d);
      const square = points
        .slice(1)
        .every(([x = 0, y = 0], i) => x === points[i]?.[0] || y === points[i]?.[1]);

      expect(square).toBe(true);
    }

    expect(lanes.size).toBe(1);
    expect(grid.arrows).toHaveLength(1);
  });

  it('runs a link past a row down a gutter between columns, clear of the boxes', () => {
    const grid = gridOf(
      [
        { id: 'a', row: 0, rank: 0 },
        { id: 'b', row: 1, rank: 1 },
        { id: 'c', row: 2, rank: 2 },
      ],
      [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
        { from: 'a', to: 'c', onChain: true },
      ],
      room,
    );
    const long = grid.routes.find((route) => route.from === 'a' && route.to === 'c');
    const xs = pointsOf(long?.d ?? '').map(([x = 0]) => x);

    expect(xs.some((x) => x % 100 === 0)).toBe(true);
  });

  it('brings a link back up into a box’s foot, as a cycle has', () => {
    const grid = gridOf(
      [
        { id: 'glaze', row: 0, rank: 0 },
        { id: 'clay', row: 0, rank: 1 },
      ],
      [{ from: 'glaze', to: 'clay' }],
      room,
    );

    expect(grid.arrows).toEqual([expect.objectContaining({ to: 'clay', up: true, y: 80 })]);
    expect(grid.height).toBeGreaterThan(80);
  });

  it('folds a box alone in its row under a fold into it, unless it’s pinned', () => {
    const nodes = [
      { id: 'root', rank: 0 },
      ...['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => ({ id, rank: i + 1 })),
    ];
    const links = [
      ...['a', 'b', 'c', 'd', 'e', 'f'].map((to) => ({ from: 'root', to })),
      { from: 'f', to: 'g' },
    ];
    const grid = gridOf([...nodes, { id: 'g', rank: 7 }], links, room);
    const pinned = gridOf([...nodes, { id: 'g', rank: 7, pinned: true }], links, room);

    expect(grid.cells.find((cell) => cell.more)?.members).toEqual(['d', 'e', 'f', 'g']);
    expect(grid.rowTops).toHaveLength(2);
    expect(cellOf(pinned, 'g')?.row).toBe(2);
  });

  it('runs a pair linked both ways in one row through one lane, an arrowhead up into each', () => {
    const grid = gridOf(
      [
        { id: 'glaze', row: 0, rank: 0 },
        { id: 'clay', row: 0, rank: 1 },
      ],
      [
        { from: 'glaze', to: 'clay' },
        { from: 'clay', to: 'glaze' },
      ],
      room,
    );
    const lanes = new Set(grid.routes.map((route) => pointsOf(route.d)[1]?.[1]));

    expect(lanes.size).toBe(1);
    expect(grid.arrows.map((arrow) => arrow.up)).toEqual([true, true]);
  });
});
