import * as three from 'three';
import { Path, Vector2 } from 'three';

import type { Spot } from '../kit/physics';

/** The same footprint locates the cut in the concrete, the well and its two hinges. */
export interface Bay extends Spot {
  readonly turn: number;
  readonly wide: number;
  readonly deep: number;
  readonly slot: number;
}

interface SlabSize {
  readonly halfWidth: number;
  readonly halfDepth: number;
}

/** Lay the slab flat in XY before the floor turns it onto XZ. Keep the drawing continuous
 * across the cutouts so every stain and every joint meets the lip in the same place. */
export const slabOf = (
  { halfWidth: w, halfDepth: d }: SlabSize,
  bays: ReadonlyArray<Omit<Bay, 'slot'>>,
) => {
  const outline = new three.Shape([
    new Vector2(-w, -d),
    new Vector2(-w, d),
    new Vector2(w, d),
    new Vector2(w, -d),
  ]);
  const origin = new Vector2();

  for (const { x, z, turn, wide, deep } of bays) {
    const corners = [
      new Vector2(-wide / 2, -deep / 2),
      new Vector2(wide / 2, -deep / 2),
      new Vector2(wide / 2, deep / 2),
      new Vector2(-wide / 2, deep / 2),
    ];

    const center = new Vector2(x, -z);

    for (const corner of corners) corner.rotateAround(origin, turn).add(center);
    outline.holes.push(new Path(corners));
  }

  const slab = new three.ShapeGeometry(outline);
  const uv = slab.getAttribute('uv');

  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, 0.5 + uv.getX(i) / (2 * w), 0.5 + uv.getY(i) / (2 * d));

  return slab;
};
