import type { Matrix4 } from 'three';

import type { Perch, Vec } from './physics';

/**
 * A box on the page, in pixels from the stage's top left corner: its left, right, top and bottom
 * edges. A box over the stage has its top above zero's line, below zero.
 */
export interface Box {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
}

/**
 * How the canvas frames the camera's picture: the stage's width and height, in pixels, and how far
 * the canvas reaches up over the page above the stage and down over the page below it.
 */
export interface Frame {
  readonly width: number;
  readonly height: number;
  readonly above: number;
  readonly below: number;
}

/** The camera's picture's height for a pixel row on the stage, from -1 at the canvas's foot to 1 at its top. */
const rowOf = (frame: Frame, y: number) =>
  1 - (2 * (y + frame.above)) / (frame.height + frame.above + frame.below);

/** The camera's picture's width for a pixel column on the stage, from -1 at its left to 1 at its right. */
const columnOf = (frame: Frame, x: number) => (2 * x) / frame.width - 1;

/** A ledge found under a body, as `ledgeUnder` fills it in. */
interface Found {
  height: number;
  off: -1 | 1;
}

/** What `ledgeUnder` found, kept so looking for a ledge makes nothing. */
const found: Found = { height: 0, off: 1 };

/** How far, in units, a body's foot may sit below a ledge's top and still rest on it, as the camera moves under it. */
const slack = 0.12;

/**
 * The ledge a body at (`x`, `z`) comes down on this step, if any: a box on the page whose top edge
 * its picture's foot reaches as the foot goes from height `from` down to `to`, the camera seeing
 * through `view`, its projection times its inverse world matrix, framed by `frame`. A box is solid
 * only from above, so something rising through it passes. Of the boxes it meets, the highest. Says
 * the height of that box's top edge there, and which way across is the shorter way off its end:
 * -1 left, 1 right.
 */
export const ledgeUnder = (
  view: Matrix4,
  frame: Frame,
  boxes: ReadonlyArray<Box>,
  x: number,
  z: number,
  from: number,
  to: number,
): Perch | null => {
  const e = view.elements;
  let any = false;

  for (const box of boxes) {
    const row = rowOf(frame, box.top);
    const [b, d] = [
      (e[1] ?? 0) * x + (e[9] ?? 0) * z + (e[13] ?? 0),
      (e[3] ?? 0) * x + (e[11] ?? 0) * z + (e[15] ?? 0),
    ];
    const under = (e[5] ?? 0) - row * (e[7] ?? 0);
    if (Math.abs(under) < 1e-9) continue;

    const height = (row * d - b) / under;
    const w = (e[7] ?? 0) * height + d;
    const outside = height > from + slack || height < to || w <= 0;
    if (outside || (any && height <= found.height)) continue;

    const across = ((e[0] ?? 0) * x + (e[4] ?? 0) * height + (e[8] ?? 0) * z + (e[12] ?? 0)) / w;
    const pixel = (across + 1) * 0.5 * frame.width;
    if (pixel < box.left || pixel > box.right) continue;

    any = true;
    found.height = height;
    found.off = pixel - box.left < box.right - pixel ? -1 : 1;
  }

  return any ? found : null;
};

/**
 * Finds the point in the scene whose picture falls at pixel (`x`, `y`) on the stage, with one of
 * its coordinates, `fixed`, held at `value`, the camera seeing through `view` framed by `frame`.
 * Each pixel's column and row sets a line through the scene, the scene's x, y and z weighed and
 * summed to zero; this solves the two for the coordinates not fixed. Writes the point to `out` and
 * says whether there is one in front of the camera.
 */
export const pointAt = (
  view: Matrix4,
  frame: Frame,
  x: number,
  y: number,
  fixed: 'y' | 'z',
  value: number,
  out: Vec,
): boolean => {
  const e = view.elements;
  const at = (index: number) => e[index] ?? 0;
  const [across, up] = [columnOf(frame, x), rowOf(frame, y)];
  const weigh = (index: number, by: number) => at(index) - by * at(index + 3 - (index % 4));
  const other = fixed === 'y' ? 8 : 4;
  const held = fixed === 'y' ? 4 : 8;
  const [a1, b1] = [weigh(0, across), weigh(other, across)];
  const c1 = -(weigh(held, across) * value + weigh(12, across));
  const [a2, b2] = [weigh(1, up), weigh(other + 1, up)];
  const c2 = -(weigh(held + 1, up) * value + weigh(13, up));
  const det = a1 * b2 - a2 * b1;
  if (Math.abs(det) < 1e-12) return false;

  const [first, second] = [(c1 * b2 - c2 * b1) / det, (a1 * c2 - a2 * c1) / det];
  out.x = first;
  out.y = fixed === 'y' ? value : second;
  out.z = fixed === 'z' ? value : second;

  return at(3) * out.x + at(7) * out.y + at(11) * out.z + at(15) > 0;
};

/**
 * A robot's hop down off the front of the stage to sit on a card on the page below, and back, in
 * seconds: how long it takes to hop down, the longest it sits there, how long it takes to hop
 * back up, and how high over a straight line between the two its hop rises; and how long the
 * workshop waits between one hop and the next, at least and at most more.
 */
export const hop = { down: 0.85, sit: 12, up: 0.95, rise: 0.9, wait: 22, more: 26 } as const;

/** Where a robot is on its hop down to the page and back: hopping down, sitting there, hopping back up, or back. */
export type HopLeg = 'down' | 'sit' | 'up' | 'done';

/** A leg of a robot's hop, and how far through it the robot is, from 0 to 1. */
export interface HopAt {
  readonly leg: HopLeg;
  readonly share: number;
}

/**
 * Where a robot is on its hop, `since` seconds into it: down, then sitting until `upAt`, when it
 * was called back, or until it has sat its longest, then back up, then done.
 */
export const hopAt = (since: number, upAt: number | null): HopAt => {
  const up = Math.max(hop.down, upAt ?? hop.down + hop.sit);
  if (since < hop.down) return { leg: 'down', share: since / hop.down };

  if (since < up) return { leg: 'sit', share: (since - hop.down) / (up - hop.down) };

  if (since < up + hop.up) return { leg: 'up', share: (since - up) / hop.up };

  return { leg: 'done', share: 1 };
};

/**
 * Where a hop from `from` to `to` has its jumper, `share` of the way through it: straight across
 * and along, eased in and out, rising over the straight line between them in an arch `rise` high.
 * Writes it to `out`.
 */
export const arcAt = (from: Vec, to: Vec, share: number, out: Vec, rise: number = hop.rise) => {
  const s = Math.min(1, Math.max(0, share));
  const eased = s * s * (3 - 2 * s);
  out.x = from.x + (to.x - from.x) * eased;
  out.z = from.z + (to.z - from.z) * eased;
  out.y = from.y + (to.y - from.y) * s + rise * 4 * s * (1 - s);
};

/**
 * The card on the page below the stage that a robot hops down to sit on: where it sits there, its
 * body's middle, set as the camera frames the stage; whether a robot may go now, the card and the
 * stage both in view and the camera back at its wide shot; whether the visitor has scrolled back
 * up, calling it back; which robot is down there or on its way, by number; when that robot was
 * called back, in seconds into its hop; and the workshop's time from which the next may go.
 */
export interface Sill {
  readonly at: Vec;
  open: boolean;
  recall: boolean;
  by: number | null;
  upAt: number | null;
  next: number;
}

/** A card on the page below, nobody on it, the first hop a while off. */
export const sillOf = (): Sill => ({
  at: { x: 0, y: 0, z: 0 },
  open: false,
  recall: false,
  by: null,
  upAt: null,
  next: hop.wait,
});
