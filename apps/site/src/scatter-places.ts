/**
 * The points that nothing beats on both amounts, where less of each is better: no other point is
 * as low on both and lower on one. The ones a reader weighs first, so their names show.
 */
export const frontOf = <T extends { readonly x: number; readonly y: number }>(
  points: ReadonlyArray<T>,
): ReadonlySet<T> =>
  new Set(
    points.filter(
      (point) =>
        !points.some(
          (other) =>
            other !== point &&
            other.x <= point.x &&
            other.y <= point.y &&
            (other.x < point.x || other.y < point.y),
        ),
    ),
  );

/**
 * Where a name sits by its dot: on its right or left, level with it; above or below it, reading on
 * from just left of it; or none where each would cover another name or dot.
 */
export type Side = 'right' | 'left' | 'above' | 'below' | 'none';

/** A side a name can sit on. */
type Placed = Exclude<Side, 'none'>;

/** A dot's centre in the plot, in pixels from its top left, and its name's width where it has one. */
export interface Spot {
  readonly key: string;
  readonly cx: number;
  readonly cy: number;
  /** The name's width in pixels, or undefined for a dot whose name doesn't show unpointed. */
  readonly width: number | undefined;
  /** The side it reads best on: left near the right edge, else right. */
  readonly prefers: 'right' | 'left';
}

/** From a dot's centre to its name's near edge, in pixels: across beside it, up or down over or under it. */
const NAME_GAP = 13;

const NAME_LIFT = 8;

/** How far left of its dot's centre a name over or under it starts, in pixels. */
const NAME_LEAD = 6;

/** A name's height, and a dot's reach from its centre, that nothing else may cover, in pixels. */
const NAME_HEIGHT = 16;

const DOT_REACH = 6;

interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

const overlaps = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

const nameBox = ({ cx, cy }: Spot, width: number, side: Placed): Box => {
  const level = { top: cy - NAME_HEIGHT / 2, bottom: cy + NAME_HEIGHT / 2 };
  const over = { left: cx - NAME_LEAD, right: cx - NAME_LEAD + width };
  if (side === 'right') return { ...level, left: cx + NAME_GAP, right: cx + NAME_GAP + width };

  if (side === 'left') return { ...level, left: cx - NAME_GAP - width, right: cx - NAME_GAP };

  if (side === 'above')
    return { ...over, top: cy - NAME_LIFT - NAME_HEIGHT, bottom: cy - NAME_LIFT };

  return { ...over, top: cy + NAME_LIFT, bottom: cy + NAME_LIFT + NAME_HEIGHT };
};

/**
 * Where each shown name goes, in `spots`' order, the first placed first: on the side it prefers,
 * else the other, else below or above it, so long as it stays inside the plot's `width` and
 * `height` and covers no dot and no name already placed; else none, and pointing at its dot still
 * names it.
 */
export const placeNames = (
  spots: ReadonlyArray<Spot>,
  width: number,
  height: number,
): ReadonlyMap<string, Side> => {
  const dots = spots.map((spot): Box & { readonly key: string } => ({
    key: spot.key,
    left: spot.cx - DOT_REACH,
    right: spot.cx + DOT_REACH,
    top: spot.cy - DOT_REACH,
    bottom: spot.cy + DOT_REACH,
  }));
  const placed: Array<Box> = [];
  const sides = new Map<string, Side>();

  for (const spot of spots) {
    const { width: named } = spot;
    if (named === undefined) continue;

    const other = spot.prefers === 'right' ? 'left' : 'right';
    const side = ([spot.prefers, other, 'below', 'above'] as const).find((each) => {
      const box = nameBox(spot, named, each);

      return (
        box.left >= 0 &&
        box.right <= width &&
        box.top >= 0 &&
        box.bottom <= height &&
        !dots.some((dot) => dot.key !== spot.key && overlaps(dot, box)) &&
        !placed.some((name) => overlaps(name, box))
      );
    });
    if (side !== undefined) placed.push(nameBox(spot, named, side));
    sides.set(spot.key, side ?? 'none');
  }

  return sides;
};
