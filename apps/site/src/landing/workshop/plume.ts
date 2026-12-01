import { Color, NormalBlending, Object3D, Vector3 } from 'three';

import { canvasOf, textureOf } from './drawings';
import type { Page } from './hero';
import { type Frame, pointAt } from './ledges';
import { emit, owedOf, poolOf, type Puff, stepPool } from './sprites';

/**
 * The column of smoke the burning money sends up behind the page's headline, in the fire's own
 * units, so it stands on the fire and grows with it on screen: how many seconds it takes to grow
 * to full once the fire roars, and to clear once it's out; how high over the fire's floor its
 * puffs set off, out of the fire's own smoke, and how wide a patch they set off from; how many it
 * sends up a second at full; and how fast they climb, in units a second.
 */
export const plume = { grows: 1.2, clears: 4, base: 1.5, foot: 0.4, rate: 10, climb: 2.2 } as const;

/**
 * How the air moves the column, in the fire's units: it leans `lean` across and `back` toward the
 * wall for each unit it climbs, and the breeze swings that lean by up to `sway` more, slowly, so
 * the column bends rather than standing straight; each puff swirls on its own, by `swirl` units a
 * second each second, which curls the column's edge and breaks it into puffs as they climb.
 */
const air = { lean: 0.1, back: -0.05, sway: 0.35, swirl: 0.9 } as const;

/**
 * How a puff of the column looks as it climbs, by how far up its way it is, from 0 at its base to
 * 1 at the top, where it's gone: how wide it is there, in the fire's units, from `narrow` to
 * `wide`; and how solid, at most `solid`, thinning past `thins` of the way up. Each puff is up to
 * `varies` bigger or smaller, more or less solid, and lighter or darker than the next, so the
 * column breaks up into billows rather than reading as one even shape.
 */
const wisps = { narrow: 0.7, wide: 3.8, solid: 0.44, thins: 0.3, varies: 0.45 } as const;

/** How far over the top of the headline's capitals the column climbs before it's gone, in heights of those capitals. */
const over = 1.2;

/**
 * The smoke's tint by day and by night, low and high on the column, and the fire's light on it: by
 * day a warm sooty grey near the fire, paling as it climbs and thins; at night a dark grey that
 * dims further as it climbs, lit orange from below by the flames, most at the foot and none past
 * `lit` of the way up, `glow` strong by day and by night as the fire roars.
 */
const tints = {
  day: [new Color('#3d3833'), new Color('#8f8981')],
  night: [new Color('#7a6e66'), new Color('#3a3836')],
  fire: new Color('#ff6a24'),
  glow: { day: 0.04, night: 1.4 },
  lit: 0.32,
} as const;

/**
 * How thick the column is after `seconds`, from `was`: growing to full over `plume.grows` seconds
 * while the fire burns at all, its `level` over 0, since a fire being put out smokes as much as one
 * roaring; and once it's out, clearing over `plume.clears` seconds.
 */
export const plumeAfter = (was: number, level: number, seconds: number) =>
  level > 0 ? Math.min(1, was + seconds / plume.grows) : Math.max(0, was - seconds / plume.clears);

/**
 * How a puff `up` of its way up looks, for a column `thick`, 0 to 1: its width, how solid it is,
 * fading in over its first steps out of the fire's smoke and thinning to nothing at the top, and
 * how much of the fire's light falls on it, 1 at the foot to 0 past `tints.lit` of the way up.
 */
export const wispOf = (up: number, thick: number) => {
  const share = Math.max(0, Math.min(1, up));
  const born = Math.min(1, share * 7);
  const thinning = share < wisps.thins ? 1 : 1 - (share - wisps.thins) / (1 - wisps.thins);

  return {
    width: wisps.narrow + (wisps.wide - wisps.narrow) * share ** 0.75,
    solid: wisps.solid * thick * born * thinning ** 1.3,
    lit: Math.max(0, 1 - share / tints.lit) ** 2,
  };
};

/** The column as the scene works it: its pool's anchor, which goes in the fire's group, and its step. */
export interface PlumeModel {
  readonly anchor: Object3D;
  /**
   * Moves the column a frame: `level` is the fire's, `day` 1 by day to 0 at night, and `wide`
   * whether the camera stands back at its wide shot, where the column shows; it eases away in a
   * close-up. It climbs to over the headline `page` measures, as the canvas frames it by `frame`.
   */
  readonly step: (
    level: number,
    day: number,
    wide: boolean,
    page: Pick<Page, 'view' | 'boxes'>,
    frame: Frame,
    seconds: number,
  ) => void;
}

/**
 * A billow of smoke, white, for the column's puffs to tint: a lumpy cloud of soft round blobs,
 * denser at its middle and gone at its edge, laid out the same each time, so turned this way and
 * that the puffs never look alike.
 */
const billowOf = (anisotropy: number) => {
  const { canvas, context } = canvasOf(128, 128);
  const lumps = Array.from({ length: 16 }, (_, index) => {
    const angle = index * 2.39996;
    const out = 12 + ((index * 37) % 27);

    return [64 + Math.cos(angle) * out, 64 + Math.sin(angle) * out, 16 + ((index * 13) % 17)];
  });
  [[64, 64, 40], ...lumps].forEach(([x = 64, y = 64, radius = 20], index) => {
    const blob = context.createRadialGradient(x, y, 0, x, y, radius);
    const core = index % 3 === 0 ? 0.5 : 0.34;
    blob.addColorStop(0, `rgba(255,255,255,${core})`);
    blob.addColorStop(0.55, `rgba(255,255,255,${core * 0.45})`);
    blob.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = blob;
    context.fillRect(0, 0, 128, 128);
  });
  const edge = context.createRadialGradient(64, 64, 36, 64, 64, 64);
  edge.addColorStop(0, 'rgba(0,0,0,0)');
  edge.addColorStop(1, 'rgba(0,0,0,1)');
  context.globalCompositeOperation = 'destination-out';
  context.fillStyle = edge;
  context.fillRect(0, 0, 128, 128);

  return textureOf(canvas, anisotropy);
};

/** How a puff in the pool differs from the others, set as it sets off: its size, how solid and how light it is, how it's squashed, how it swirls and turns. */
interface Quirk {
  size: number;
  solid: number;
  shade: number;
  squash: number;
  phase: number;
  spin: number;
}

/** A random number between `-1` and 1. */
const either = () => Math.random() * 2 - 1;

/**
 * Builds the column's puffs, a pool of billows, all hidden until the fire burns. They live in the
 * anchor's space, so put in the fire's group they rise from where the fire is and grow with it.
 */
export const plumeModel = (anisotropy: number): PlumeModel => {
  const pool = poolOf(40, billowOf(anisotropy), NormalBlending, tints.day[0].clone(), {
    foot: [0.5, 0.5],
    order: 5,
  });
  const quirks = new Map<Puff, Quirk>(
    pool.puffs.map((puff) => [puff, { size: 1, solid: 1, shade: 1, squash: 1, phase: 0, spin: 0 }]),
  );
  const [from, velocity, at] = [new Vector3(), new Vector3(), new Vector3()];
  const [low, high, glow, lit] = [new Color(), new Color(), new Color(), new Color()];
  let [thick, seen, top, time] = [0, 0, 9, 0];

  /** Sets how high the column climbs, in the anchor's units, from where the headline is on the page, while the camera stands back. */
  const aim = (page: Pick<Page, 'view' | 'boxes'>, frame: Frame) => {
    const { headline } = page.boxes();
    if (headline === null) return;

    pool.anchor.getWorldPosition(at);
    const caps = headline.bottom - headline.top;
    const x = (headline.left + headline.right) / 2;
    if (!pointAt(page.view, frame, x, headline.top - caps * over, 'z', at.z, at)) return;

    top = pool.anchor.worldToLocal(at).y;
  };

  /** Sends a puff up from the fire, leaning with the breeze as it blows now, to live until it reaches the top. */
  const puffUp = () => {
    const puff = pool.puffs[pool.next];
    const quirk = puff === undefined ? undefined : quirks.get(puff);
    const breeze =
      air.lean + air.sway * (0.6 * Math.sin(time * 0.31) + 0.4 * Math.sin(time * 0.77 + 2));
    const climb = plume.climb * (0.88 + Math.random() * 0.24);
    from.set(either() * plume.foot, plume.base, either() * plume.foot * 0.6);
    velocity.set(breeze * climb + either() * 0.08, climb, air.back * climb);
    emit(pool, from, velocity, Math.max(1, top - plume.base) / climb);

    if (puff === undefined || quirk === undefined) return;

    quirk.size = 1 + either() * wisps.varies;
    quirk.solid = 1 - Math.random() * wisps.varies;
    quirk.shade = 1 + either() * wisps.varies * 0.5;
    quirk.squash = 1 + either() * 0.2;
    quirk.phase = Math.random() * Math.PI * 2;
    quirk.spin = either() * 0.35;
    puff.turn = quirk.phase;
  };

  return {
    anchor: pool.anchor,
    step: (level, day, wide, page, frame, seconds) => {
      time += seconds;
      thick = plumeAfter(thick, level, seconds);
      seen += ((wide ? 1 : 0) - seen) * Math.min(1, seconds * 3);

      if (wide) aim(page, frame);

      low.lerpColors(tints.night[0], tints.day[0], day);
      high.lerpColors(tints.night[1], tints.day[1], day);
      const flicker = 0.8 + 0.12 * Math.sin(time * 17) + 0.08 * Math.sin(time * 41 + 1.3);
      glow
        .copy(tints.fire)
        .multiplyScalar(
          level * flicker * (tints.glow.night + (tints.glow.day - tints.glow.night) * day),
        );

      for (let count = owedOf(pool, thick * plume.rate, seconds); count > 0; count--) puffUp();

      pool.puffs.forEach((puff, index) => {
        const quirk = quirks.get(puff);
        if (!puff.shown || quirk === undefined) return;

        const swirl = air.swirl * seconds;
        const [across, back] = [index * 3, index * 3 + 2];
        pool.speed[across] = (pool.speed[across] ?? 0) + Math.cos(time * 1.3 + quirk.phase) * swirl;
        pool.speed[back] =
          (pool.speed[back] ?? 0) + Math.sin(time * 0.9 + quirk.phase) * swirl * 0.5;
      });

      stepPool(pool, seconds, 0, 0, (wisp, gone) => {
        const quirk = quirks.get(wisp);
        const look = wispOf(gone, thick);
        const { width, solid } = look;
        const size = width * (quirk?.size ?? 1);
        wisp.scale.set(size * (quirk?.squash ?? 1), size / (quirk?.squash ?? 1));
        wisp.opacity = solid * seen * (quirk?.solid ?? 1);
        wisp.color
          .lerpColors(low, high, gone ** 0.85)
          .multiplyScalar(quirk?.shade ?? 1)
          .add(lit.copy(glow).multiplyScalar(look.lit));
        wisp.turn += seconds * (quirk?.spin ?? 0);
      });
    },
  };
};
