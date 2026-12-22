import { longestPaths, reduced } from './graphs-dag';

/** A box to place: its id, its row where the caller knows it, and how much it matters (less first). */
export interface GridNode {
  readonly id: string;
  readonly row?: number;
  readonly rank: number;
  /** Never folded into a `more`, as the chain's and the flagged boxes are. */
  readonly pinned?: boolean;
}

/** A link from a box to one that needs it, and whether it's a link of the chain. */
export interface GridLink {
  readonly from: string;
  readonly to: string;
  readonly onChain?: boolean;
}

/** A place in the grid: a box, or the boxes a full row folds into one, `more`. */
export interface GridCell {
  readonly id: string;
  readonly row: number;
  readonly column: number;
  /** The boxes it holds: itself, or the ones folded. */
  readonly members: ReadonlyArray<string>;
  readonly more: boolean;
}

/** A link as drawn, square-cornered: its path across the grid, its ends, and whether it's the chain. */
export interface GridRoute {
  readonly key: string;
  readonly from: string;
  readonly to: string;
  readonly onChain: boolean;
  /** An SVG path, x in hundredths of a column, y in pixels. */
  readonly d: string;
}

/** The one arrowhead into a box: where its tip is, and whether it points up into the box's foot. */
export interface GridArrow {
  readonly to: string;
  readonly x: number;
  readonly y: number;
  readonly up: boolean;
  readonly onChain: boolean;
}

/** The laid-out grid: its columns, each row's top, its height, cells, routes and arrows. */
export interface Grid {
  readonly columns: number;
  readonly rowHeight: number;
  readonly rowTops: ReadonlyArray<number>;
  readonly height: number;
  readonly cells: ReadonlyArray<GridCell>;
  readonly routes: ReadonlyArray<GridRoute>;
  readonly arrows: ReadonlyArray<GridArrow>;
}

/** Where a route's point sits up and down: a row's top or foot, or a lane of the band under a row. */
type Y =
  | { readonly at: 'top' | 'foot'; readonly row: number }
  | { readonly at: 'lane'; readonly band: number; readonly key: string };

/** How far a band's first lane is from the row above, its last from the row below, and lane to lane. */
const laneTop = 12;

const laneBottom = 14;

const laneStep = 9;

/** A band's height with no lanes in it. */
const emptyBand = 28;

/** How hard the chain pulls its boxes into one column. */
const chainPull = 3;

/** Each way of picking `count` columns of `columns`, in order. */
const picks = (count: number, columns: number, from = 0): ReadonlyArray<ReadonlyArray<number>> => {
  if (count === 0) return [[]];

  return Array.from({ length: columns - from - count + 1 }, (_, i) => from + i).flatMap((column) =>
    picks(count - 1, columns, column + 1).map((rest) => [column, ...rest]),
  );
};

/** The rows: the caller's in order, gaps closed, or the longest paths, a source just above its first. */
const rowsOf = (nodes: ReadonlyArray<GridNode>, links: ReadonlyArray<GridLink>) => {
  const ids = nodes.map((node) => node.id);
  const given = nodes.every((node) => node.row !== undefined);
  const raw = given
    ? new Map(nodes.map((node) => [node.id, node.row ?? 0]))
    : longestPaths(ids, links);
  if (!given)
    for (const id of ids) {
      const children = links.flatMap((link) => (link.from === id ? [raw.get(link.to) ?? 0] : []));
      const fed = links.some((link) => link.to === id);
      if (!fed && children.length > 0) raw.set(id, Math.min(...children) - 1);
    }

  const order = [...new Set(raw.values())].toSorted((a, b) => a - b);

  return new Map(ids.map((id) => [id, order.indexOf(raw.get(id) ?? 0)]));
};

/**
 * Columns for a row's cells, each as near where it's pulled as the row's order lets it: every way
 * of placing them is tried, as a row holds at most a few.
 */
const columnsFor = (wants: ReadonlyArray<number>, columns: number) => {
  const order = wants
    .map((want, i) => ({ want, i }))
    .toSorted((a, b) => a.want - b.want || a.i - b.i);
  const cost = (pick: ReadonlyArray<number>) =>
    order.reduce((sum, { want }, k) => sum + ((pick[k] ?? 0) + 0.5 - want) ** 2, 0);
  const best = picks(order.length, columns).reduce<ReadonlyArray<number>>(
    (chosen, pick) => (chosen.length === 0 || cost(pick) < cost(chosen) ? pick : chosen),
    [],
  );
  const placed = new Map(order.map(({ i }, k) => [i, best[k] ?? 0]));

  return wants.map((_, i) => placed.get(i) ?? 0);
};

interface GridSize {
  readonly columns: number;
  readonly rowHeight: number;
}

interface WeightedEnd {
  id: string;
  weight: number;
}

/**
 * A graph laid out on a grid of `columns`, top down: each box a row under what it needs, a row of
 * more boxes than columns keeping the ones that matter most and folding the rest into one, and a
 * box alone in its row under such a fold, linked to nothing else, folded into it too, each placed
 * under what it needs. Links run square-cornered: down from a box's foot to a lane of the
 * band under its row, along it, and down into the top of the box that needs it, each box's links
 * in sharing one lane, so they meet in one bus and one arrowhead, and the boxes only one box feeds
 * sharing that box's lane. A link past a row runs down the gutter between columns; one back up, as
 * a cycle has, comes up into the box's foot, a pair each way sharing one lane.
 */
export const gridOf = (
  nodes: ReadonlyArray<GridNode>,
  links: ReadonlyArray<GridLink>,
  { columns, rowHeight }: GridSize,
): Grid => {
  const ids = new Set(nodes.map((node) => node.id));
  const real = links.filter(
    (link) => link.from !== link.to && ids.has(link.from) && ids.has(link.to),
  );
  const row = rowsOf(nodes, real);
  const laid = Math.max(0, ...row.values()) + 1;
  const alias = new Map<string, string>();
  const placed: Array<{ id: string; row: number; members: Array<string>; more: boolean }> = [];

  for (let r = 0; r < laid; r += 1) {
    const here = nodes.filter((node) => row.get(node.id) === r).toSorted((a, b) => a.rank - b.rank);
    const kept = here.length > columns ? here.slice(0, columns - 1) : here;
    const rest = here.slice(kept.length);

    for (const node of kept) {
      alias.set(node.id, node.id);
      placed.push({ id: node.id, row: r, members: [node.id], more: false });
    }

    if (rest.length > 0) {
      const id = `more\u0000${r}`;

      for (const node of rest) alias.set(node.id, id);

      placed.push({ id, row: r, members: rest.map((node) => node.id), more: true });
    }
  }

  const pinned = new Set(nodes.flatMap((node) => (node.pinned === true ? [node.id] : [])));

  for (const cell of placed) {
    const ends = new Set(
      real.flatMap((link) => {
        if (link.from === cell.id) return [alias.get(link.to) ?? link.to];

        return link.to === cell.id ? [alias.get(link.from) ?? link.from] : [];
      }),
    );
    const [only] = ends;
    const into = placed.find((each) => each.more && each.id === only && each.row < cell.row);
    const alone = placed.filter((each) => each.row === cell.row).length === 1;
    if (cell.more || pinned.has(cell.id) || ends.size !== 1 || !alone || into === undefined)
      continue;

    alias.set(cell.id, into.id);
    into.members.push(cell.id);
    cell.members = [];
  }

  const used = [
    ...new Set(placed.flatMap((cell) => (cell.members.length > 0 ? [cell.row] : []))),
  ].toSorted((a, b) => a - b);
  const folded: ReadonlyArray<Omit<GridCell, 'column'>> = placed.flatMap((cell) =>
    cell.members.length > 0 ? [{ ...cell, row: used.indexOf(cell.row) }] : [],
  );
  const rows = used.length;

  const rowOf = new Map(folded.map((cell) => [cell.id, cell.row]));
  const seen = new Map<string, GridLink>();

  for (const link of real) {
    const from = alias.get(link.from) ?? link.from;
    const to = alias.get(link.to) ?? link.to;
    const key = `${from}\u0000${to}`;
    if (from === to) continue;

    seen.set(key, { from, to, onChain: link.onChain === true || seen.get(key)?.onChain === true });
  }

  const all = [...seen.values()];
  const down = reduced(
    all.flatMap((link) =>
      (rowOf.get(link.from) ?? 0) < (rowOf.get(link.to) ?? 0)
        ? [{ ...link, keep: link.onChain === true }]
        : [],
    ),
  );
  const back = all.filter((link) => (rowOf.get(link.from) ?? 0) >= (rowOf.get(link.to) ?? 0));
  const drawn = [...down, ...back];

  const column = new Map<string, number>();
  const place = (r: number, toward: (id: string) => ReadonlyArray<WeightedEnd>) => {
    const here = folded.filter((cell) => cell.row === r);
    const wants = here.map((cell) => {
      const ends = toward(cell.id).flatMap(({ id, weight }) => {
        const at = column.get(id);

        return at === undefined ? [] : [{ at: at + 0.5, weight }];
      });
      const weight = ends.reduce((sum, end) => sum + end.weight, 0);

      return weight === 0
        ? (column.get(cell.id) ?? columns / 2) + (column.has(cell.id) ? 0.5 : 0)
        : ends.reduce((sum, end) => sum + end.at * end.weight, 0) / weight;
    });

    columnsFor(wants, columns).forEach((at, i) => column.set(here[i]?.id ?? '', at));
  };

  const parents = (id: string) =>
    down.flatMap((link) =>
      link.to === id ? [{ id: link.from, weight: link.onChain === true ? chainPull : 1 }] : [],
    );
  const children = (id: string) =>
    down.flatMap((link) =>
      link.from === id ? [{ id: link.to, weight: link.onChain === true ? chainPull : 1 }] : [],
    );

  for (let r = 0; r < rows; r += 1) place(r, parents);

  for (let r = rows - 2; r >= 0; r -= 1) place(r, children);

  for (let r = 1; r < rows; r += 1) place(r, parents);

  const cells = folded.map((cell) => ({ ...cell, column: column.get(cell.id) ?? 0 }));
  const xOf = (id: string) => ((column.get(id) ?? 0) + 0.5) * 100;
  const gutterNear = (x: number, toward: number) => {
    const gutters = Array.from({ length: columns - 1 }, (_, i) => (i + 1) * 100);

    return gutters.reduce((best, g) => {
      const score = Math.abs(g - x) + Math.abs(g - toward) / 1000;
      const was = Math.abs(best - x) + Math.abs(best - toward) / 1000;

      return score < was ? g : best;
    }, gutters[0] ?? 0);
  };

  const lanes = new Map<number, Map<string, number>>();
  const lane = (band: number, key: string, x: number) => {
    const band_ = lanes.get(band) ?? new Map<string, number>();

    band_.set(key, Math.min(band_.get(key) ?? Number.POSITIVE_INFINITY, x));
    lanes.set(band, band_);

    return { band, key };
  };

  const parentCount = new Map<string, number>();

  for (const link of down) parentCount.set(link.to, (parentCount.get(link.to) ?? 0) + 1);

  const only = new Set([...parentCount].flatMap(([to, count]) => (count === 1 ? [to] : [])));

  const plans = drawn.map((link) => {
    const a = rowOf.get(link.from) ?? 0;
    const b = rowOf.get(link.to) ?? 0;
    const xs = xOf(link.from);
    const xt = xOf(link.to);
    const foot = (r: number): Y => ({ at: 'foot', row: r });
    const top = (r: number): Y => ({ at: 'top', row: r });
    const at = (band: number, key: string, x: number): Y => ({ at: 'lane', ...lane(band, key, x) });
    const points: ReadonlyArray<readonly [number, Y]> = (() => {
      if (b === a + 1) {
        const into = at(a, only.has(link.to) ? `from\u0000${link.from}` : `to\u0000${link.to}`, xt);

        return [
          [xs, foot(a)],
          [xs, into],
          [xt, into],
          [xt, top(b)],
        ];
      }

      if (b > a + 1) {
        const g = gutterNear(xs, xt);
        const out = at(a, `gutter\u0000${g}\u0000${link.from}`, g);
        const into = at(b - 1, `to\u0000${link.to}`, xt);

        return [
          [xs, foot(a)],
          [xs, out],
          [g, out],
          [g, into],
          [xt, into],
          [xt, top(b)],
        ];
      }

      if (a === b) {
        const under = at(a, `back\u0000${[link.from, link.to].toSorted().join('\u0000')}`, xt);

        return [
          [xs, foot(a)],
          [xs, under],
          [xt, under],
          [xt, foot(b)],
        ];
      }

      const g = gutterNear(xs, xt);
      const out = at(a, `gutter\u0000${g}\u0000${link.from}`, g);
      const into = at(b, `back\u0000${link.to}`, xt);

      return [
        [xs, foot(a)],
        [xs, out],
        [g, out],
        [g, into],
        [xt, into],
        [xt, foot(b)],
      ];
    })();

    return { link, points, up: b <= a };
  });

  const bands = Math.max(rows - 1, ...[...lanes.keys()].map((band) => band + 1));
  const order = new Map(
    [...lanes].map(([band, keys]) => [
      band,
      [...keys].toSorted((p, q) => p[1] - q[1]).map(([key]) => key),
    ]),
  );
  const bandHeight = (band: number) => {
    const count = order.get(band)?.length ?? 0;

    return count === 0 ? emptyBand : laneTop + laneBottom + (count - 1) * laneStep;
  };

  const rowTops = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: r }, (__, i) => rowHeight + bandHeight(i)).reduce((sum, h) => sum + h, 0),
  );
  const yOf = (y: Y) => {
    if (y.at === 'lane')
      return (
        (rowTops[y.band] ?? 0) +
        rowHeight +
        laneTop +
        (order.get(y.band)?.indexOf(y.key) ?? 0) * laneStep
      );

    return (rowTops[y.row] ?? 0) + (y.at === 'foot' ? rowHeight : 0);
  };

  const last = rowTops.at(-1) ?? 0;

  const routes = plans.map(({ link, points }) => ({
    key: `${link.from}\u0000${link.to}`,
    from: link.from,
    to: link.to,
    onChain: link.onChain === true,
    d: points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${x} ${yOf(y)}`).join(' '),
  }));
  const arrows = new Map<string, GridArrow>();

  for (const { link, up } of plans) {
    const key = `${link.to}\u0000${up}`;
    const r = rowOf.get(link.to) ?? 0;
    const known = arrows.get(key);

    arrows.set(key, {
      to: link.to,
      x: xOf(link.to),
      y: up ? (rowTops[r] ?? 0) + rowHeight : (rowTops[r] ?? 0),
      up,
      onChain: link.onChain === true || known?.onChain === true,
    });
  }

  return {
    columns,
    rowHeight,
    rowTops,
    height: last + rowHeight + (bands >= rows ? bandHeight(rows - 1) : 0),
    cells,
    routes,
    arrows: [...arrows.values()],
  };
};
