import { BoxGeometry, MeshStandardMaterial } from 'three';

import type { Inks } from '../kit/inks';
import {
  apart,
  bake,
  box,
  cylinder,
  groupOf,
  type Materials,
  part,
  rounded,
  ventOf,
} from '../kit/parts';
import type { Spot } from '../kit/physics';
import { hatchArt, plateOf } from './hatch-art';
import { between, eased } from './hatch-model';
import { indicators } from './indicator-lights';
import { terminalPanel } from './terminal-panel';

interface Bin extends Spot {
  readonly halfWidth: number;
  readonly halfDepth: number;
  readonly top: number;
}

interface Elevator {
  readonly phase: 'filling' | 'alarm' | 'lowering' | 'open' | 'rising';
  readonly for: number;
  readonly depth: number;
  readonly holds: number;
}

const wall = 0.07;

const signs = [-1, 1] as const;

/** Carry the opening just under the lining to avoid a seam around the shaft. */
export const elevatorBay = (bin: Bin) => ({
  x: bin.x,
  z: bin.z,
  turn: 0,
  wide: (bin.halfWidth - wall) * 2 + 0.018,
  deep: (bin.halfDepth - wall) * 2 + 0.018,
});

/** The two halves stay together for the load. At the lower landing they slide into
 * pockets behind the walls before a worker can fall past them. */
export const deckGap = (lift: Elevator, still: boolean) =>
  lift.phase !== 'open'
    ? 0
    : still
      ? 1
      : eased(between(Math.min(lift.for, lift.holds - lift.for), 0, 0.31));

export const elevatorModel = (m: Materials, inks: Inks, anisotropy: number, bin: Bin) => {
  const { halfWidth: w, halfDepth: d } = bin;
  const rim = bin.top + 0.24;
  const reach = w - wall - 0.009;
  const deep = 2 * (d - wall - 0.012);
  const art = hatchArt(m, inks, anisotropy);
  const enamel = new MeshStandardMaterial({
    ...m.surfaces.enamel,
    color: '#23616b',
    roughness: 0.41,
    metalness: 0.35,
  });
  const leaves = signs.map((sign) =>
    apart(
      bake(
        groupOf(
          [
            part(rounded(reach - 0.004, 0.063, deep, 0.011), m.steel, [0, -0.035, 0]),
            part(plateOf(reach - 0.024, deep - 0.023, 'tread'), art, [0, -0.002, 0]),
            part(box(0.016, 0.016, deep - 0.03), m.amber, [-sign * (reach / 2 - 0.013), -0.007, 0]),
            ...signs.map((z) =>
              part(plateOf(reach - 0.064, 0.042, 'band'), art, [0, 0, z * (deep / 2 - 0.044)]),
            ),
          ],
          [(sign * reach) / 2, bin.top, 0],
        ),
      ),
    ),
  );
  const panel = terminalPanel(m, inks, anisotropy, 0.643, 0.189);
  panel.group.position.set(0, 0.372, d + 0.038);
  const depth = 1.86;
  const group = groupOf(
    [
      ...leaves,
      part(box(w * 2, 0.05, d * 2), m.rubber, [0, -depth, 0]),
      part(rounded(2 * w - 0.08, rim - 0.12, 0.036, 0.016), enamel, [0, rim / 2, d]),
      part(rounded(0.774, 0.297, 0.048, 0.018), m.graphite, [0, 0.372, d + 0.015]),
      panel.group,
      part(rounded(0.625, 0.094, 0.018, 0.007), m.steel, [0, 0.127, d + 0.021]),
      groupOf([ventOf(m, 0.59, 0.087, 4)], [0, 0.127, d + 0.031]),
      part(plateOf(0.768, 0.044, 'band'), art, [0, 0.568, d + 0.02], [Math.PI / 2, 0, 0]),
    ],
    [bin.x, 0, bin.z],
  );

  // Recessed guides are continuous down to the dark landing. Keep the cargo clear on all sides.
  for (const sign of signs) {
    group.add(
      part(box(w * 2, rim + depth, wall), m.graphite, [
        0,
        (rim - depth) / 2,
        sign * (d - wall / 2),
      ]),
      part(box(wall, rim + depth, 2 * (d - wall)), m.graphite, [
        sign * (w - wall / 2),
        (rim - depth) / 2,
        0,
      ]),
      part(rounded(w * 2 + 0.041, 0.046, 0.084, 0.012), m.aluminium, [0, rim, sign * (d - 0.024)]),
      part(rounded(0.078, 0.046, 2 * d - 0.153, 0.011), m.aluminium, [sign * (w - 0.027), rim, 0]),
      part(
        plateOf(2 * d - 0.238, 0.053, 'band'),
        art,
        [sign * (w - 0.026), rim + 0.024, 0],
        [0, Math.PI / 2, 0],
      ),
      part(rounded(0.036, rim - 0.156, d * 2 - 0.19, 0.016), enamel, [sign * w, rim / 2, 0]),
      part(rounded(0.03, 0.314, 0.602, 0.011), m.steel, [sign * (w + 0.018), 0.336, 0]),
      groupOf(
        [ventOf(m, 0.54, 0.241, 8)],
        [sign * (w + 0.034), 0.336, 0],
        [0, (sign * Math.PI) / 2, 0],
      ),
      part(rounded(0.117, 0.499, 0.034, 0.014), m.graphite, [sign * 0.458, 0.333, d + 0.028]),
    );

    for (const end of signs) {
      const x = sign * (w - 0.028);
      const z = end * (d - 0.026);
      group.add(
        part(rounded(0.109, 0.64, 0.108, 0.011), m.steel, [x, 0.333, z]),
        part(rounded(0.134, 0.089, 0.134, 0.013), m.rubber, [x, 0.051, z]),
        part(rounded(0.118, 0.077, 0.121, 0.01), m.graphite, [x, rim - 0.009, z]),
        part(cylinder(0.022, 0.026, 0.009, 6), m.aluminium, [x, rim + 0.035, z]),
        part(box(0.027, 0.01, 0.006), m.rubber, [x, rim + 0.037, z]),
        part(box(0.012, 2.482, 0.039), m.chrome, [sign * (w - wall - 0.001), -0.617, end * 0.302]),
      );
    }

    for (let row = 0; row < 6; row++) {
      const y = 0.248 - row * 0.339;
      group.add(
        part(box(0.91, 0.03, 0.014), m.steel, [0, y, sign * (d - wall)]),
        part(box(0.482, 0.014, 0.016), row % 2 ? m.amber : m.trim, [
          0,
          y - 0.028,
          sign * (d - wall),
        ]),
        part(box(0.014, 0.024, 0.283), m.trim, [sign * (w - wall), y, 0]),
      );
    }
  }

  const rows = 8;
  const ticks = 6;
  const height = indicators([
    ...signs.flatMap((sign) =>
      Array.from({ length: rows }, (_, i) =>
        new BoxGeometry(0.064, 0.024, 0.012).translate(sign * 0.457, 0.529 - i * 0.056, d + 0.045),
      ),
    ),
    ...signs.flatMap((sign) =>
      Array.from({ length: ticks }, (_, i) =>
        new BoxGeometry(0.12, 0.01, 0.035).translate(
          (i - 2.5) * 0.143,
          rim + 0.028,
          sign * (d - 0.024),
        ),
      ),
    ),
  ]);

  for (const sign of signs) {
    group.add(
      part(rounded(0.887, 0.012, 0.053, 0.005), m.graphite, [0, rim + 0.023, sign * (d - 0.024)]),
    );
  }

  group.add(height.mesh);
  let inspect = 0;
  const show = (
    lift: Elevator,
    down: number,
    load: number,
    capacity: number,
    latest: string | undefined,
    seconds: number,
    still: boolean,
  ) => {
    inspect = Math.max(0, inspect - seconds);
    const spread = deckGap(lift, still);
    leaves.forEach((leaf, i) => {
      leaf.position.x = (i === 0 ? -1 : 1) * reach * (0.5 + spread);
      leaf.position.y = bin.top - lift.depth;
    });
    const { phase } = lift;
    const at = Math.round(down * (rows - 1));
    const peek = inspect > 0;
    const active = phase !== 'filling';
    const tint = phase === 'open' ? '#69f3d7' : active || peek ? '#ffb84e' : '#7ddafa';
    const above = phase === 'filling' ? load / capacity : 0;
    height.lights.forEach((set, i) => {
      // From directly above the fascia disappears. Both lips count down together.
      if (i >= rows * 2) {
        const tick = (i - rows * 2) % ticks;
        if (phase === 'open') set(tick < Math.ceil(lift.holds - lift.for) ? tint : '#112a37');
        else if (phase === 'alarm' || peek) set(tint);
        else if (active) set(tick < down * ticks ? '#ffb94d' : '#183847');
        else set(tick < above * ticks ? tint : '#284357');

        return;
      }

      const row = i % rows;
      if (phase === 'alarm' || peek) set(tint, 1.1);
      else if (active) set(row === at ? '#fffaee' : row < at ? tint : '#213944');
      else set(row >= rows - Math.round(above * rows) ? tint : '#263c49');
    });

    switch (phase) {
      case 'filling':
        if (peek) panel.write('LAST', latest ?? 'EMPTY', tint, above);
        else panel.write('MAIN', `${load} / ${capacity}`, tint, above);
        break;
      case 'alarm':
        panel.write('MAIN', 'STAND BY', tint, 1);
        break;
      case 'lowering':
        panel.write('MAIN', 'DOWN', tint, down);
        break;
      case 'open': {
        const left = Math.max(0, lift.holds - lift.for);
        panel.write('OPEN', `${Math.ceil(left)} s`, tint, left / lift.holds);
        break;
      }

      case 'rising':
        panel.write('MAIN', 'UP', tint, 1 - down);
        break;
    }
  };

  return {
    group,
    show,
    poke: () => {
      inspect = 2.8;
    },
  };
};
