import { Color, CylinderGeometry, type Material, MeshBasicMaterial } from 'three';

import { canvasOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import {
  ball,
  box,
  cable,
  cylinder,
  groupOf,
  type Materials,
  part,
  ring,
  rounded,
} from '../kit/parts';
import type { Vec } from '../kit/physics';
import { tiled } from '../kit/surfaces';
import type { Below, StopPlan } from './limbo-model';
import { ballastOf, nameplateOf, posterOf, terrazzoOf, tileWorks } from './platform-art';
import { card, drawnOf, fit, poolOf, type RailFinishes } from './rail-kit';

type Station = StopPlan<Below>['stop'];

const quarter = Math.PI / 2;

const horizontal = [-quarter, 0, 0] as const;

/** Signal lights along a steel-lined bore. The centre stays clear of the car on both tracks. */
const boreOf = (m: Materials, trim: RailFinishes, stop: Station, end: number) => {
  const { bed, arch, tunnel, halfLength, wall, edge, rails } = stop;
  const top = bed + arch;
  const x = end * halfLength;
  const dark = new MeshBasicMaterial({ color: '#04090c' });
  const liner = new MeshBasicMaterial({ color: '#0b151b' });
  const stopLight = new MeshBasicMaterial({ color: new Color('#ff3a16').multiplyScalar(3.7) });
  const width = edge - wall;
  const tunnelAt = (depth: number) => x + end * depth;
  const group = groupOf([
    card(tunnel, arch, liner, [tunnelAt(tunnel / 2), bed + arch / 2, wall]),
    card(tunnel, arch, liner, [tunnelAt(tunnel / 2), bed + arch / 2, edge], [0, Math.PI, 0]),
    card(tunnel, width, liner, [tunnelAt(tunnel / 2), top, rails], [quarter, 0, 0]),
    card(width, arch, dark, [tunnelAt(tunnel), bed + arch / 2, rails], [0, -end * quarter, 0]),
    ...[0.08, 0.76, 1.46, 2.16, 2.86].flatMap((deep, i) => {
      const at = tunnelAt(deep);
      const steel = i === 0 ? trim.iron : m.rubber;

      return [
        part(box(0.12, 0.08, width), steel, [at, top - 0.036, rails]),
        ...[-1, 1].flatMap((side) => [
          part(box(0.12, arch, 0.075), steel, [at, bed + arch / 2, rails + side * 0.858]),
          part(
            box(0.12, 0.062, 0.35),
            steel,
            [at, top - 0.15, rails + side * 0.746],
            [-side * 0.78, 0, 0],
          ),
          part(box(0.054, 0.048, 0.024), m.amber, [at - end * 0.063, 0.23, rails + side * 0.838]),
        ]),
      ];
    }),
    ...[-1, 1].flatMap((side) => [
      part(box(0.108, arch, 0.14), trim.iron, [x, bed + arch / 2, rails + side * 0.885]),
      part(box(0.116, arch, 0.024), trim.brass, [x, bed + arch / 2, rails + side * 0.843]),
      ...[0.12, 0.68, 1.15, 1.53].map((y) =>
        part(
          cylinder(0.027, 0.027, 0.015, 6),
          m.steel,
          [x - end * 0.058, y, rails + side * 0.902],
          [0, 0, quarter],
        ),
      ),
    ]),
    part(box(0.18, 0.21, width + 0.07), trim.iron, [x, top + 0.053, rails]),
    ...[-0.02, 0.117].map((y) =>
      part(box(0.183, 0.015, width + 0.09), trim.brass, [x, top + y, rails]),
    ),
    part(rounded(0.25, 0.29, 0.153, 0.032), m.graphite, [x - end * 0.102, 1.962, rails]),
    ...[-1, 1].map((side) =>
      part(
        cylinder(0.041, 0.041, 0.03, 12),
        side === 1 ? stopLight : m.glass,
        [x - end * 0.247, 1.962 + 0.06 * side, rails],
        [0, 0, quarter],
      ),
    ),
  ]);

  return { group, stopLight };
};

/** The rails have a head, a web, a foot and tie plates. Conduits turn away into the wall. */
const railwayOf = (m: Materials, trim: RailFinishes, stop: Station, anisotropy: number) => {
  const { halfLength, edge, wall, bed, tunnel, rails } = stop;
  const long = 2 * (halfLength + tunnel);
  const ballast = drawnOf(
    ballastOf(long, edge - wall),
    anisotropy,
    0.63,
    tiled(m.surfaces.concrete, long, 1),
  );
  const group = groupOf([
    card(long, edge - wall, ballast, [0, bed, rails], horizontal),
    part(box(long, 0.4, 0.03), trim.iron, [0, bed / 2, edge + 0.01]),
    ...[-1, 1].flatMap((side) => {
      const z = rails + side * 0.5;

      return [
        part(box(long, 0.024, 0.094), m.graphite, [0, bed + 0.046, z]),
        part(box(long, 0.051, 0.042), m.steel, [0, bed + 0.08, z]),
        part(box(long, 0.026, 0.066), m.steel, [0, bed + 0.115, z]),
        part(box(long, 0.005, 0.035), m.aluminium, [0, bed + 0.128, z]),
      ];
    }),
    ...Array.from({ length: 43 }, (_, i) => {
      const x = (i - 21) * 0.38;

      return groupOf([
        part(box(0.157, 0.035, 1.43), m.leather, [x, bed + 0.018, rails]),
        ...[-1, 1].map((side) =>
          part(box(0.119, 0.032, 0.209), m.graphite, [x, bed + 0.05, rails + side * 0.5]),
        ),
      ]);
    }),
    ...[0.06, 0.13, 0.2].map((y, index) =>
      part(
        cylinder(0.022, 0.022, long, 8),
        index === 1 ? m.copper : m.graphite,
        [0, bed + y, wall + 0.057],
        [0, 0, quarter],
      ),
    ),
    ...Array.from({ length: 19 }, (_, i) =>
      part(box(0.032, 0.242, 0.1), m.steel, [(i - 9) * 0.8, bed + 0.131, wall + 0.04]),
    ),
  ]);
  const signals = [-1, 1].map((end) => boreOf(m, trim, stop, end));
  signals.forEach(({ group: mouth }) => group.add(mouth));

  return { group, signals };
};

/** Fluted stanchions with a turned brass collar and an opal sconce. */
const sconceOf = (m: Materials, t: RailFinishes, x: number, base: number) => {
  const top = 2.45;
  const cap = part(ball(0.108), t.opal, [0, 1.8, 0.193]);
  cap.scale.y = 1.27;

  return groupOf(
    [
      part(box(0.136, top - base, 0.089), t.iron, [0, (base + top) / 2, 0.042]),
      ...[-1, 1].map((side) =>
        part(box(0.015, top - base, 0.02), t.jade, [side * 0.051, (base + top) / 2, 0.097]),
      ),
      ...[base + 0.075, 0.677, 1.48, 2.252, 2.354].map((at, i) =>
        part(box(0.184, i === 0 ? 0.15 : 0.045, 0.123), i === 0 ? t.iron : t.brass, [0, at, 0.062]),
      ),
      part(cylinder(0.084, 0.084, 0.181, 16), t.iron, [0, 1.613, 0.148], [quarter, 0, 0]),
      part(cylinder(0.084, 0.039, 0.08, 18), t.brass, [0, 1.66, 0.193]),
      cap,
      part(cylinder(0.063, 0.103, 0.047, 16), t.brass, [0, 1.926, 0.193]),
      part(cylinder(0.025, 0.036, 0.028, 12), m.graphite, [0, 1.962, 0.193]),
    ],
    [x, 0, 0],
  );
};

/** The oak slats float over cast feet. The brass rails turn back into the seat. */
const seatOf = (m: Materials, t: RailFinishes) =>
  groupOf([
    ...[0, 1, 2, 3, 4].flatMap((i) => [
      part(
        rounded(1.78, 0.043, 0.083, 0.013),
        t.oak,
        [0, 0.305 + 0.014 * Math.cos(i * 1.42), 0.138 + i * 0.09],
        [-0.086 + i * 0.047, 0, 0],
      ),
      part(
        rounded(1.78, 0.067, 0.04, 0.012),
        t.oak,
        [0, 0.411 + i * 0.081, 0.128 - i * 0.011],
        [-0.12, 0, 0],
      ),
    ]),
    ...[-0.73, 0, 0.73].flatMap((x) => [
      part(box(0.065, 0.29, 0.251), t.iron, [x, 0.142, 0.327]),
      part(rounded(0.099, 0.05, 0.465, 0.011), t.iron, [x, 0.26, 0.32]),
      part(box(0.11, 0.05, 0.35), t.iron, [x, 0.026, 0.331]),
      part(box(0.052, 0.56, 0.053), t.iron, [x, 0.494, 0.057], [-0.128, 0, 0]),
      part(
        cable(
          [
            [x, 0.545, 0.12],
            [x, 0.537, 0.4],
            [x, 0.51, 0.491],
            [x, 0.321, 0.48],
          ],
          0.018,
        ),
        t.brass,
      ),
      ...[0, 2, 4].map((i) =>
        part(
          cylinder(0.012, 0.012, 0.009, 8),
          m.steel,
          [x, 0.41 + i * 0.081, 0.15 - i * 0.011],
          [quarter, 0, 0],
        ),
      ),
    ]),
  ]);

/** A hanging round clock with an enamel dial. One real minute takes one turn of its seconds hand. */
const clockOf = (t: RailFinishes, inks: Inks, anisotropy: number) => {
  const { canvas, context: c } = canvasOf(384, 384);
  c.translate(192, 192);
  c.fillStyle = '#fff0c9';
  c.beginPath();
  c.arc(0, 0, 192, 0, 2 * Math.PI);
  c.fill();
  c.fillStyle = '#142421';
  c.font = '700 38px ' + inks.sans;
  c.textAlign = 'center';
  c.textBaseline = 'middle';

  for (let i = 0; i < 60; i++) {
    const mark = i % 5 === 0;
    c.fillRect(mark ? -4 : -2, -182, mark ? 8 : 4, mark ? 23 : 11);
    c.rotate(Math.PI / 30);
  }

  for (let i = 1; i <= 12; i++)
    c.fillText(String(i), Math.sin((i * Math.PI) / 6) * 131, 2 - Math.cos((i * Math.PI) / 6) * 131);
  c.rotate(1.08);
  c.fillRect(-6, -116, 12, 137);
  c.rotate(-2.2);
  c.fillRect(-8, -84, 16, 102);
  c.resetTransform();
  const dial = drawnOf(canvas, anisotropy, 1.16);
  dial.alphaTest = 0.5;
  const second = groupOf([part(box(0.009, 0.18, 0.006), t.vermilion, [0, 0.058, 0.069])]);
  const rim = groupOf([
    part(cylinder(0.197, 0.197, 0.11, 42), t.iron, [0, 0, 0], [quarter, 0, 0]),
    part(ring(0.187, 0.012), t.brass, [0, 0, 0.052]),
    card(0.36, 0.36, dial, [0, 0, 0.056]),
    part(cylinder(0.013, 0.013, 0.028, 12), t.brass, [0, 0, 0.074], [quarter, 0, 0]),
    part(box(0.036, 0.26, 0.033), t.iron, [0, 0.309, 0]),
  ]);

  return { rim, second };
};

const roofOf = (m: Materials, t: RailFinishes, stop: Station) => {
  const { ceiling, front, wall, halfLength } = stop;
  const deep = front - wall;
  const mid = (front + wall) / 2;

  return groupOf([
    card(
      halfLength * 2,
      deep,
      new MeshBasicMaterial({ color: '#839891' }),
      [0, ceiling, mid],
      [quarter, 0, 0],
    ),
    ...Array.from({ length: 11 }, (_, i) =>
      part(box(0.049, 0.076, deep), t.iron, [(i - 5) * 0.987, ceiling - 0.035, mid]),
    ),
    ...[front - 0.2, wall + 0.29, -1.22].flatMap((z) => [
      part(box(halfLength * 2, 0.115, 0.154), t.iron, [0, ceiling - 0.081, z]),
      part(box(halfLength * 2, 0.015, 0.165), t.brass, [0, ceiling - 0.135, z]),
    ]),
    ...[-4, -2, 0, 2, 4].flatMap((x) =>
      [-2.25, 0.381].flatMap((z) => [
        part(box(1.81, 0.107, 0.312), t.iron, [x, ceiling - 0.113, z]),
        part(box(1.72, 0.043, 0.259), t.brass, [x, ceiling - 0.171, z]),
        part(rounded(1.67, 0.052, 0.208, 0.017), t.opal, [x, ceiling - 0.203, z]),
        ...[-0.635, 0, 0.635].map((dx) =>
          part(box(0.022, 0.048, 0.264), t.iron, [x + dx, ceiling - 0.21, z]),
        ),
      ]),
    ),
    ...[-1, 1].map((side) =>
      part(
        cylinder(0.034, 0.034, halfLength * 2, 12),
        m.steel,
        [0, ceiling - 0.12, -1.22 + side * 0.135],
        [0, 0, quarter],
      ),
    ),
  ]);
};

/** A cutaway while descending. The near wall and its furniture close in behind the camera. */
export const platformOf = async (
  m: Materials,
  t: RailFinishes,
  inks: Inks,
  anisotropy: number,
  { stop, rail }: Pick<StopPlan<Below>, 'stop' | 'rail'>,
  boardInk: Material,
  wayOut: Material,
  pause: () => Promise<void>,
) => {
  const { halfLength, front, edge, wall, bed, ceiling, arch, chute, at } = stop;
  const [long, deep, track] = [2 * halfLength, front - edge, edge - wall];
  const top = bed + arch;
  const tile = tileWorks(m.surfaces, anisotropy);
  const ends = tile(deep, ceiling, 0);
  const caps = tile(track, ceiling - top, top);
  const backPiers = [-4.57, -0.68, 3.44, 4.83];
  const frontPiers = [-4.52, -1.22, 1.22, 4.52];
  const behind = tile(long, ceiling - bed, bed, backPiers);
  await pause();
  const before = tile(long, ceiling, 0, frontPiers);
  const flags = terrazzoOf(
    long,
    deep,
    rail.doors.map((x) => x + rail.rest),
    m.surfaces,
    inks,
    anisotropy,
  );
  await pause();
  const { group: railway, signals } = railwayOf(m, t, stop, anisotropy);
  const plate = drawnOf(nameplateOf(inks), anisotropy, 1.06, m.surfaces.enamel);
  const plateAt = (x: number) =>
    groupOf([
      part(box(1.403, 0.342, 0.064), t.iron, [x, 1.1, 0.033]),
      card(1.38, 0.307, plate, [x, 1.1, 0.067]),
    ]);
  const printAt = (x: number, y: number, original: boolean) =>
    groupOf([
      part(box(0.805, 1.071, 0.051), t.iron, [x, y, 0.027]),
      part(box(0.776, 1.05, 0.054), t.brass, [x, y, 0.032]),
      card(0.753, 1.026, drawnOf(posterOf(inks, original), anisotropy, 0.99, m.surfaces.paper), [
        x,
        y,
        0.061,
      ]),
    ]);
  const bay = (piers: readonly number[], base: number) => [
    ...piers.map((x) => sconceOf(m, t, x, base)),
    ...[0.104, 0.689, 2.343].map((y) => part(box(long, 0.029, 0.031), t.iron, [0, y, 0.016])),
  ];
  const back = groupOf(
    [
      card(long, ceiling - bed, behind, [0, (bed + ceiling) / 2, 0]),
      ...bay(backPiers, bed),
      ...[-3.57, -1.57, 4.13].map(plateAt),
      printAt(-2.56, 1.824, true),
      part(rounded(3.564, 1.246, 0.123, 0.028), t.iron, [1.393, 1.021, 0.066]),
      part(box(3.443, 1.172, 0.042), t.brass, [1.393, 1.021, 0.119]),
      part(box(3.422, 1.151, 0.04), m.graphite, [1.393, 1.021, 0.133]),
      card(3.38, 1.11, boardInk, [1.393, 1.021, 0.154]),
      part(box(3.52, 0.061, 0.187), t.iron, [1.393, 1.651, 0.099]),
      part(box(3.33, 0.019, 0.035), t.opal, [1.393, 1.619, 0.157]),
    ],
    [0, 0, wall],
  );
  const room = groupOf([
    railway,
    back,
    card(long, deep, flags, [0, 0, (front + edge) / 2], horizontal),
    ...[-1, 1].flatMap((end) => [
      card(
        deep,
        ceiling,
        ends,
        [end * halfLength, ceiling / 2, (edge + front) / 2],
        [0, -end * quarter, 0],
      ),
      card(
        track,
        ceiling - top,
        caps,
        [end * halfLength, (ceiling + top) / 2, (edge + wall) / 2],
        [0, -end * quarter, 0],
      ),
      groupOf(
        [plateAt(0), sconceOf(m, t, -1.1, 0), sconceOf(m, t, 1.1, 0)],
        [end * halfLength, 0, (edge + front) / 2],
        [0, -end * quarter, 0],
      ),
    ]),
  ]);
  fit(room);
  await pause();
  const bench = seatOf(m, t);
  bench.position.x = 2.6;
  const near = fit(
    groupOf(
      [
        card(long, ceiling, before, [0, ceiling / 2, 0]),
        ...bay(frontPiers, 0),
        ...[-2.6, 2.6].map(plateAt),
        printAt(0, 1.38, false),
        bench,
      ],
      [0, 0, front],
      [0, Math.PI, 0],
    ),
  );
  const roof = fit(roofOf(m, t, stop));
  const { rim, second } = clockOf(t, inks, anisotropy);
  const clock = groupOf([fit(rim), second], [-0.1, 2.073, -1.095]);
  const mouth = fit(
    groupOf(
      [
        part(new CylinderGeometry(0.487, 0.436, 0.22, 28, 1, true), m.steel, [0, -0.112, 0]),
        ...[-0.062, -0.202].map((y) =>
          part(ring(0.452, 0.026), t.brass, [0, y, 0], [quarter, 0, 0]),
        ),
        part(cylinder(0.44, 0.44, 0.02, 32), m.glass, [0, -0.007, 0]),
        part(rounded(1.124, 0.246, 0.069, 0.021), t.iron, [0, -0.445, -0.512]),
        card(1.035, 0.2, wayOut, [0, -0.445, -0.476]),
        ...[-1, 1].map((dir) =>
          part(box(0.023, 0.36, 0.023), m.steel, [dir * 0.43, -0.187, -0.512]),
        ),
      ],
      [chute.x, ceiling, chute.z],
    ),
  );
  const shade = poolOf('#17140e', 0.55);
  const shadow = card(0.83, 0.48, shade, [0, 0.004, 0], horizontal);
  const fittings = groupOf([near, roof, clock, mouth, shadow]);
  const go = new Color('#72ffba').multiplyScalar(2.8);
  const wait = new Color('#ff3a16').multiplyScalar(3.7);

  return {
    room,
    fittings,
    show: (limbo: Below, time: number, eye: Vec) => {
      near.visible = eye.z < at.z + front - 0.09;
      roof.visible = near.visible && eye.y < at.y + ceiling - 0.13;
      mouth.visible = near.visible;
      clock.visible = roof.visible;
      second.rotation.z = (-time * Math.PI) / 30;
      const { train, rider } = limbo;
      signals.forEach(({ stopLight }, i) => {
        const cleared = i === 0 ? train.phase === 'arriving' : train.phase === 'leaving';
        stopLight.color.copy(cleared ? go : wait);
      });
      shadow.visible = rider !== null && rider.position.y < 2 && !near.visible;

      if (rider !== null && shadow.visible) {
        shadow.position.set(rider.position.x, 0.004, rider.position.z);
        shade.opacity = Math.max(0, Math.min(0.54, (1.96 - rider.position.y) * 0.34));
      }
    },
  };
};
