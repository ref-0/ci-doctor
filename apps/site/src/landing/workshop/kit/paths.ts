import { type Block, type Floor, inside, type Spot } from './physics';

/**
 * The floor robots roam, as squares a robot can stand in or not: how many across and deep, each
 * one's size, the first one's middle, across and back to front, how wide a robot is, and which are
 * taken.
 */
export interface Grid {
  readonly across: number;
  readonly deep: number;
  readonly size: number;
  readonly left: number;
  readonly back: number;
  readonly radius: number;
  readonly taken: Uint8Array;
}

/** A square's size, in the scene's units. */
const square = 0.2;

/** The square holding a point, clamped to the floor robots roam, as its column and row. */
const squareOf = (grid: Grid, point: Spot) =>
  [
    Math.min(grid.across - 1, Math.max(0, Math.round((point.x - grid.left) / grid.size))),
    Math.min(grid.deep - 1, Math.max(0, Math.round((point.z - grid.back) / grid.size))),
  ] as const;

/** A square's middle on the floor. */
const middleOf = (grid: Grid, column: number, row: number): Spot => ({
  x: grid.left + column * grid.size,
  z: grid.back + row * grid.size,
});

/** The whole squares from one coordinate to another along a way of the grid that starts at `first` and holds `count`, a square wider each end. */
const squaresBetween = (from: number, to: number, first: number, count: number) =>
  [
    Math.max(0, Math.floor((from - first) / square) - 1),
    Math.min(count - 1, Math.ceil((to - first) / square) + 1),
  ] as const;

/**
 * The floor robots roam as a grid for them to plan on, a robot `radius` wide, its middle kept that
 * far inside the floor's rim: a square is taken when a robot standing in it would touch a block,
 * each block grown by a robot's width and a little more, or by `margin` for something wider, as
 * the hauler. Each block is tried only against the squares its own reach covers, so planning again
 * costs by the blocks' floor space, not the whole floor times the blocks.
 */
export const gridOf = (
  floor: Floor,
  radius: number,
  blocks: ReadonlyArray<Block>,
  margin = radius + 0.04,
): Grid => {
  const edge = floor.rim + radius;
  const [left, back] = [-floor.halfWidth + edge, -floor.halfDepth + edge];
  const across = Math.floor(((floor.halfWidth - edge) * 2) / square) + 1;
  const deep = Math.floor(((floor.halfDepth - edge) * 2) / square) + 1;
  const taken = new Uint8Array(across * deep);
  const grid = { across, deep, size: square, left, back, radius, taken };

  blocks.forEach((block) => {
    const [cos, sin] = [Math.abs(Math.cos(block.turn)), Math.abs(Math.sin(block.turn))];
    const [wide, long] = [block.halfWidth + margin, block.halfDepth + margin];
    const reach = { x: wide * cos + long * sin, z: wide * sin + long * cos };
    const [west, east] = squaresBetween(block.x - reach.x, block.x + reach.x, left, across);
    const [north, south] = squaresBetween(block.z - reach.z, block.z + reach.z, back, deep);

    for (let row = north; row <= south; row++)
      for (let column = west; column <= east; column++)
        if (inside(block, middleOf(grid, column, row), margin)) taken[row * across + column] = 1;
  });

  return grid;
};

/** Whether the square holding a point is taken, or the point is off the squares, past the rim. */
export const takenAt = (grid: Grid, point: Spot) => {
  const past = grid.size / 2;
  const off =
    point.x < grid.left - past ||
    point.z < grid.back - past ||
    point.x > grid.left + (grid.across - 1) * grid.size + past ||
    point.z > grid.back + (grid.deep - 1) * grid.size + past;
  if (off) return true;

  const [column, row] = squareOf(grid, point);

  return grid.taken[row * grid.across + column] === 1;
};

/** The free square nearest a point, searched outward ring by ring, as its index; the point's own when it's free. */
const nearestFree = (grid: Grid, point: Spot) => {
  const [column, row] = squareOf(grid, point);

  for (let ring = 0; ring < Math.max(grid.across, grid.deep); ring++)
    for (let dr = -ring; dr <= ring; dr++)
      for (let dc = -ring; dc <= ring; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== ring) continue;

        const [c, r] = [column + dc, row + dr];
        if (
          c >= 0 &&
          r >= 0 &&
          c < grid.across &&
          r < grid.deep &&
          grid.taken[r * grid.across + c] !== 1
        )
          return r * grid.across + c;
      }

  return row * grid.across + column;
};

/** Whether a robot can walk straight from one point to another without its middle entering a taken square. */
export const clearBetween = (grid: Grid, from: Spot, to: Spot) => {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const steps = Math.ceil(length / (grid.size * 0.5));

  for (let step = 1; step < steps; step++) {
    const share = step / steps;
    if (takenAt(grid, { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share }))
      return false;
  }

  return true;
};

/** A small binary heap of square indices, least cost first. */
const heapOf = (cost: Float64Array) => {
  const items: Array<number> = [];
  const swap = (a: number, b: number) => {
    const held = items[a] ?? 0;
    items[a] = items[b] ?? 0;
    items[b] = held;
  };

  const less = (a: number, b: number) => (cost[items[a] ?? 0] ?? 0) < (cost[items[b] ?? 0] ?? 0);

  return {
    size: () => items.length,
    push: (item: number) => {
      items.push(item);

      for (let at = items.length - 1; at > 0;) {
        const parent = (at - 1) >> 1;
        if (!less(at, parent)) break;

        swap(at, parent);
        at = parent;
      }
    },
    pop: () => {
      const top = items[0] ?? 0;
      const last = items.pop() ?? 0;
      if (items.length === 0) return top;

      items[0] = last;

      for (let at = 0; ;) {
        const [a, b] = [at * 2 + 1, at * 2 + 2];
        let least = at;
        if (a < items.length && less(a, least)) least = a;

        if (b < items.length && less(b, least)) least = b;

        if (least === at) break;

        swap(at, least);
        at = least;
      }

      return top;
    },
  };
};

/** The eight neighbours of a square, as column and row steps, and each step's length. */
const steps: ReadonlyArray<readonly [number, number, number]> = [
  [1, 0, 1],
  [-1, 0, 1],
  [0, 1, 1],
  [0, -1, 1],
  [1, 1, Math.SQRT2],
  [1, -1, Math.SQRT2],
  [-1, 1, Math.SQRT2],
  [-1, -1, Math.SQRT2],
];

/**
 * The way a robot walks from one point to another, as the points it turns at, ending at the goal,
 * or at the free point nearest it when a block stands on it. A* over the grid, never cutting a
 * taken square's corner, then pulled straight wherever the way is clear. Empty when no way exists.
 */
export const pathBetween = (grid: Grid, from: Spot, to: Spot): ReadonlyArray<Spot> => {
  const [start, goal] = [nearestFree(grid, from), nearestFree(grid, to)];
  const count = grid.across * grid.deep;
  const walked = new Float64Array(count).fill(Infinity);
  const guess = new Float64Array(count).fill(Infinity);
  const cameFrom = new Int32Array(count).fill(-1);
  const open = heapOf(guess);
  const [goalColumn, goalRow] = [goal % grid.across, Math.floor(goal / grid.across)];
  const estimate = (index: number) => {
    const [dc, dr] = [
      Math.abs((index % grid.across) - goalColumn),
      Math.abs(Math.floor(index / grid.across) - goalRow),
    ];

    return Math.max(dc, dr) + (Math.SQRT2 - 1) * Math.min(dc, dr);
  };

  walked[start] = 0;
  guess[start] = estimate(start);
  open.push(start);

  while (open.size() > 0) {
    const at = open.pop();
    if (at === goal) break;

    const [column, row] = [at % grid.across, Math.floor(at / grid.across)];

    for (const [dc, dr, length] of steps) {
      const [c, r] = [column + dc, row + dr];
      if (c < 0 || r < 0 || c >= grid.across || r >= grid.deep) continue;

      const next = r * grid.across + c;
      const cutsCorner =
        dc !== 0 &&
        dr !== 0 &&
        (grid.taken[row * grid.across + c] === 1 || grid.taken[r * grid.across + column] === 1);
      if (grid.taken[next] === 1 || cutsCorner) continue;

      const cost = (walked[at] ?? Infinity) + length;
      if (cost >= (walked[next] ?? Infinity)) continue;

      walked[next] = cost;
      cameFrom[next] = at;
      guess[next] = cost + estimate(next);
      open.push(next);
    }
  }

  if (start !== goal && cameFrom[goal] === -1) return [];

  const squares: Array<Spot> = [];

  for (let at = goal; at !== -1; at = at === start ? -1 : (cameFrom[at] ?? -1))
    squares.unshift(middleOf(grid, at % grid.across, Math.floor(at / grid.across)));

  const end = takenAt(grid, to) ? squares.at(-1) : to;
  const corners: Array<Spot> = [];
  let reached = from;

  for (let index = 0; index < squares.length;) {
    let far = index;

    while (far + 1 < squares.length && clearBetween(grid, reached, squares[far + 1] ?? reached))
      far++;

    const corner = squares[far] ?? reached;
    corners.push(corner);
    reached = corner;
    index = far + 1;
  }

  corners.pop();

  if (end !== undefined) corners.push(end);

  return corners;
};

/**
 * Where a robot stands to work at a block, wherever the block lies: at the spot it was given when
 * that's free, else the free spot nearest it round the block, behind, in front or at either side,
 * a little farther out each round, as when a station stands against the floor's edge or was
 * thrown out onto the page. With none free, the spot it was given.
 */
export const standBy = (grid: Grid, block: Block, spot: Spot): Spot => {
  if (!takenAt(grid, spot)) return spot;

  const [cos, sin] = [Math.cos(block.turn), Math.sin(block.turn)];

  for (const out of [0.16, 0.36, 0.6, 0.9]) {
    const deep = block.halfDepth + grid.radius + out;
    const wide = block.halfWidth + grid.radius + out;
    const free = [
      { x: block.x - sin * deep, z: block.z - cos * deep },
      { x: block.x + sin * deep, z: block.z + cos * deep },
      { x: block.x + cos * wide, z: block.z - sin * wide },
      { x: block.x - cos * wide, z: block.z + sin * wide },
    ]
      .filter((each) => !takenAt(grid, each))
      .sort(
        (a, b) => Math.hypot(a.x - spot.x, a.z - spot.z) - Math.hypot(b.x - spot.x, b.z - spot.z),
      );
    const [nearest] = free;
    if (nearest !== undefined) return nearest;
  }

  return spot;
};
