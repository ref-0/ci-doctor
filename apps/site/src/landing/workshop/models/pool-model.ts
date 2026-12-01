import type { Spot } from '../kit/physics';
import {
  CircleGeometry,
  type Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RingGeometry,
  TorusGeometry,
} from 'three';

import { bake, cylinder, groupOf, part } from '../kit/parts';

/**
 * The paddling pool's model. `step` moves its water at the clock's `now`, sending ripples out from
 * whoever floats in it, at `floater`, or leaving it calm for null; `splash` sends a big ripple out
 * from where something hit the water.
 */
export interface PoolModel {
  readonly group: Group;
  readonly step: (now: number, floater: Spot | null) => void;
  readonly splash: (at: Spot, now: number) => void;
}

/** Where the pool stands on the floor and its sizes: its rings' radius and thickness, and its water's height. */
export interface Pool {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly tube: number;
  readonly water: number;
}

/** The colours of the pool's three rings, the lowest first: blue, cream and coral. */
const rings = ['#2f8fe6', '#f6f3ea', '#ff7a5c'] as const;

/** How far up each ring sits on the one under it, in rings' thicknesses: a little squashed together. */
const stacked = 1.68;

/** A ripple on the water: how long it lives, in seconds, how wide it starts and how fast it spreads, and how long between one off a floater and the next. */
const rippling = { lasts: 1.7, starts: 0.24, spreads: 0.2, every: 0.75, most: 5 } as const;

/** Blown-up vinyl in a colour: smooth, with a soft shine. */
const vinylOf = (color: string) =>
  new MeshPhysicalMaterial({ color, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.25 });

/** One ripple: its ring on the water, when it began, by the clock, and how strong it began, 0 to 1. */
interface Ripple {
  readonly mesh: Mesh<RingGeometry, MeshStandardMaterial>;
  born: number;
  strength: number;
}

/**
 * Builds the paddling pool at `pool`: three blown-up rings stacked into a wall, a
 * valve on the top one, a pale floor, and water that bobs a little and carries ripples. The wall
 * and floor are baked into one unit.
 */
export const poolModel = (pool: Pool): PoolModel => {
  const inner = pool.radius - pool.tube;
  const [top, valveAt] = [pool.tube * (1 + stacked * 2), -0.9];
  const white = vinylOf('#f6f3ea');
  const water = new Mesh(
    new CircleGeometry(inner + 0.02, 48).rotateX(-Math.PI / 2),
    new MeshPhysicalMaterial({
      color: '#39b6ec',
      roughness: 0.12,
      transparent: true,
      opacity: 0.8,
    }),
  );
  water.receiveShadow = true;
  const ripples: ReadonlyArray<Ripple> = Array.from({ length: rippling.most }, () => {
    const mesh = new Mesh(
      new RingGeometry(0.93, 1, 40).rotateX(-Math.PI / 2),
      new MeshStandardMaterial({
        color: '#ffffff',
        roughness: 0.4,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    mesh.visible = false;
    mesh.renderOrder = 2;

    return { mesh, born: -10, strength: 0 };
  });
  const wall = bake(
    groupOf([
      part(cylinder(inner + 0.03, inner + 0.03, 0.012, 48), vinylOf('#d7f1fb'), [0, 0.006, 0]),
      ...rings.map((color, index) =>
        part(
          new TorusGeometry(pool.radius, pool.tube, 14, 56),
          vinylOf(color),
          [0, pool.tube * (1 + stacked * index), 0],
          [Math.PI / 2, 0, 0],
        ),
      ),
      part(
        cylinder(0.016, 0.02, 0.05, 12),
        white,
        [
          Math.sin(valveAt) * (pool.radius + pool.tube),
          top,
          Math.cos(valveAt) * (pool.radius + pool.tube),
        ],
        [0, valveAt + Math.PI / 2, Math.PI / 2],
      ),
    ]),
  );
  const group = groupOf([wall, water, ...ripples.map(({ mesh }) => mesh)], [pool.x, 0, pool.z]);
  let [next, rippledAt] = [0, -10];

  /** Starts the next ripple at a spot on the water, as strong as given. */
  const ripple = (at: Spot, now: number, strength: number) => {
    const made = ripples[next];
    next = (next + 1) % ripples.length;

    if (made === undefined) return;

    made.born = now;
    made.strength = strength;
    made.mesh.position.set(at.x - pool.x, pool.water + 0.004, at.z - pool.z);
  };

  return {
    group,
    step: (now, floater) => {
      water.position.y = pool.water + Math.sin(now * 1.7) * 0.003;

      if (floater !== null && now - rippledAt >= rippling.every) {
        rippledAt = now;
        ripple(floater, now, 0.45);
      }

      for (const { mesh, born, strength } of ripples) {
        const age = (now - born) / rippling.lasts;
        mesh.visible = age >= 0 && age < 1;

        if (!mesh.visible) continue;

        const wide = rippling.starts + age * rippling.lasts * rippling.spreads;
        const room = inner - Math.hypot(mesh.position.x, mesh.position.z) - wide;
        mesh.scale.set(wide, 1, wide);
        mesh.material.opacity = strength * (1 - age) * Math.min(1, Math.max(0, room / 0.08 + 1));
      }
    },
    splash: (at, now) => {
      ripple(at, now, 0.7);
      rippledAt = now;
    },
  };
};
