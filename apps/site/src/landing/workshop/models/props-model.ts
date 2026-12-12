import {
  AdditiveBlending,
  Color,
  CylinderGeometry,
  DoubleSide,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  Vector3,
} from 'three';

import { cylinder, groupOf, type Materials, part, ring } from '../kit/parts';
import { plant, type Pool, poolOf, puffOf } from '../kit/sprites';

/** A prop on a station's top: its parts, how it moves each frame, and, for a toy, what happens when it's poked. */
export interface Prop {
  readonly parts: ReadonlyArray<Object3D>;
  readonly animate: (time: number, seconds: number) => void;
  readonly toy: {
    readonly object: Object3D;
    readonly words: string;
    readonly poke: () => void;
  } | null;
}

/** What a prop is built with: the materials, the type faces, and how sharp a canvas stays at a slant. */
export interface PropKit {
  readonly materials: Materials;
  readonly sans: string;
  readonly anisotropy: number;
}

/**
 * How solid a wisp of steam or smoke is, against the shared glow at the same opacity: a wisp's
 * glow fades from 0.55 at its middle, where the shared one fades from 1, alike all the way out.
 */
const wispy = 0.55;

/** A pool of `count` wisps of steam or smoke, glowing white, on the workshop's one draw of puffs. */
export const wispsOf = (count: number, anisotropy: number) =>
  poolOf(count, puffOf(anisotropy), AdditiveBlending, new Color('#ffffff'));

const wispAt = new Vector3();

/** Shows a pool's wisp at a point from its anchor, `size` across, and `opacity` solid, as a wisp is. */
export const blow = (
  pool: Pool,
  index: number,
  [x, y, z]: readonly [number, number, number],
  size: number,
  opacity: number,
) => {
  const puff = pool.puffs[index];
  if (puff === undefined) return;

  plant(pool, index, wispAt.set(x, y, z));
  puff.shown = true;
  puff.scale.setScalar(size);
  puff.opacity = opacity * wispy;
};

/** A mug of coffee by ci-doctor's deck on a heated coaster with an edge-lit rim, steam curling off it. */
export const mugOf = (kit: PropKit): Prop => {
  const { materials } = kit;
  const glaze = new MeshPhysicalMaterial({
    ...materials.surfaces.enamel,
    color: '#2f6bff',
    side: DoubleSide,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
  });
  const coffee = new MeshStandardMaterial({ color: '#422010', roughness: 0.15 });
  const crema = new MeshStandardMaterial({ color: '#d3934b', roughness: 0.7 });
  const steam = wispsOf(4, kit.anisotropy);
  glaze.color.set(materials.blue.color);

  return {
    parts: [
      groupOf(
        [
          part(cylinder(0.082, 0.086, 0.01, 28), materials.graphite, [0, 0.005, 0]),
          part(ring(0.08, 0.003), materials.trim, [0, 0.0105, 0], [Math.PI / 2, 0, 0]),
          part(new CylinderGeometry(0.062, 0.056, 0.13, 32, 1, true), glaze, [0, 0.075, 0]),
          part(ring(0.059, 0.004), materials.shell, [0, 0.139, 0], [Math.PI / 2, 0, 0]),
          part(cylinder(0.061, 0.061, 0.005, 32), coffee, [0, 0.126, 0]),
          part(ring(0.056, 0.004), crema, [0, 0.127, 0], [Math.PI / 2, 0, 0]),
          part(
            ring(0.044, 0.0015, Math.PI * 1.3),
            crema,
            [0.006, 0.128, 0.003],
            [-Math.PI / 2, 0, 0.45],
          ),
          part(ring(0.035, 0.011, Math.PI * 1.2), glaze, [0.065, 0.078, 0], [0, 0, -Math.PI * 0.6]),
          steam.anchor,
        ],
        [0.72, 0, 0.3],
      ),
    ],
    animate: (time) => {
      steam.puffs.forEach((_, index) => {
        const share = (time * 0.35 + index / steam.puffs.length) % 1;
        blow(
          steam,
          index,
          [
            Math.sin(time * 1.3 + index * 2) * 0.025 * share,
            0.14 + share * 0.32,
            Math.cos(time + index) * 0.015,
          ],
          0.05 + share * 0.12,
          Math.sin(share * Math.PI) * 0.4,
        );
      });
    },
    toy: null,
  };
};
