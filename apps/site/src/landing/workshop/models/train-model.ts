import {
  Color,
  ExtrudeGeometry,
  MathUtils,
  type Material,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
} from 'three';

import * as three from 'three';

import { canvasOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import {
  ball,
  box,
  cylinder,
  groupOf,
  type Materials,
  onePass,
  part,
  ring,
  rounded,
} from '../kit/parts';
import type { Below, StopPlan } from './limbo-model';
import { card, drawnOf, fit, poolOf, type RailFinishes } from './rail-kit';

type Rail = StopPlan<Below>['rail'];

const quarter = Math.PI / 2;

const down = [-quarter, 0, 0] as const;

/** The floor is flush with the platform. Door leaves run on tracks outside the glazing. */
const car = { halfWidth: 0.75, door: 0.74, sill: 0.488, top: 1.048, header: 1.248 } as const;

/** A rolled rim around an actual opening. The brass highlights follow the curved corners. */
const surround = (width: number, height: number, inset: number, radius: number, depth = 0.018) => {
  const path = (outline: Path, edge: number) => {
    const a = width * 0.5 - edge;
    const b = height * 0.5 - edge;
    const r = radius - edge;
    outline.moveTo(-a + r, -b);
    outline.lineTo(a - r, -b);
    outline.quadraticCurveTo(a, -b, a, -b + r);
    outline.lineTo(a, b - r);
    outline.quadraticCurveTo(a, b, a - r, b);
    outline.lineTo(-a + r, b);
    outline.quadraticCurveTo(-a, b, -a, b - r);
    outline.lineTo(-a, -b + r);
    outline.quadraticCurveTo(-a, -b, -a + r, -b);
    outline.closePath();
  };

  const frame = new three.Shape();
  const hole = new Path();
  path(frame, 0);
  path(hole, inset);
  frame.holes.push(hole);
  const rim = new ExtrudeGeometry(frame, {
    depth,
    curveSegments: 5,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 1,
  });
  rim.translate(0, 0, -depth / 2);
  const position = rim.getAttribute('position');
  const uv = rim.getAttribute('uv');

  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, 0.5 + position.getX(i) / (width + 0.01), 0.5 + position.getY(i) / (height + 0.01));

  return rim;
};

/** Printed roller sign, route badge and maker's plate. */
const liveryOf = (inks: Inks, anisotropy: number, m: Materials) => {
  const label = (words: string, width: number, ink: string, paper: string, weight: number) => {
    const { canvas, context: c } = canvasOf(width, 120);
    c.fillStyle = paper;
    c.fillRect(0, 0, width, 120);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = weight + ' 88px ' + inks.sans;
    c.fillStyle = ink;
    c.fillText(words, width / 2, 64, width - 25);

    return drawnOf(canvas, anisotropy, 1.25, m.surfaces.paper);
  };

  const { canvas, context: c } = canvasOf(256, 256);
  c.fillStyle = '#fbc053';
  c.beginPath();
  c.arc(128, 128, 126, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#112b2e';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 171px ' + inks.sans;
  c.fillText('M', 128, 139, 188);
  const route = drawnOf(canvas, anisotropy, 1.23);
  route.alphaTest = 0.5;

  return {
    route,
    destination: label('MAIN', 434, '#fff2c9', '#0a171a', 800),
    number: label('07', 176, '#ffd898', '#153638', 700),
    restriction: label('REVIEWED BUILDS ONLY', 1160, '#fff6df', '#123738', 740),
  };
};

type Livery = ReturnType<typeof liveryOf>;

/** Dark lower panels, the fluted skirt and a waist stripe that continues across closed doors. */
const apron = (m: Materials, t: RailFinishes, width: number, at: number, side: number) => {
  const low = car.sill;

  return groupOf(
    [
      part(rounded(width, low - 0.018, 0.079, 0.016), t.jade, [0, low / 2, 0]),
      part(box(width, 0.081, 0.084), t.iron, [0, 0.053, 0]),
      ...[0.104, 0.137, 0.17].map((y) => part(box(width, 0.013, 0.023), m.steel, [0, y, 0.041])),
      part(box(width, 0.07, 0.019), t.vermilion, [0, 0.39, 0.04]),
      ...[0.337, 0.442].map((y) => part(box(width, 0.015, 0.018), t.brass, [0, y, 0.044])),
    ],
    [at, 0, side],
  );
};

/** Light through the centre of the window. The seal hides the corners of the square opening. */
const pane = (m: Materials, t: RailFinishes, glass: Material, width: number, height: number) => {
  return groupOf([
    part(surround(width, height, 0.041, 0.088, 0.079), t.ivory),
    part(surround(width - 0.065, height - 0.065, 0.02, 0.055, 0.063), m.rubber, [0, 0, 0.008]),
    part(surround(width - 0.067, height - 0.067, 0.007, 0.053, 0.008), m.steel, [0, 0, 0.041]),
    card(width - 0.072, height - 0.072, glass, [0, 0, 0]),
  ]);
};

/** The leaves ride just beyond the rub rail when open. Their rubber strips meet at the seam. */
const leafOf = (m: Materials, t: RailFinishes, glass: Material, way: number) => {
  const width = car.door / 2;
  const side = way * (width / 2 - 0.014);
  const window = pane(m, t, glass, width, 0.561);
  window.position.y = 0.767;

  return fit(
    groupOf([
      apron(m, t, width, 0, 0),
      window,
      part(box(0.018, car.top, 0.094), m.rubber, [-side, 0.524, 0]),
      part(box(0.018, car.top, 0.081), m.aluminium, [side, 0.524, 0]),
      part(box(width - 0.037, 0.07, 0.016), m.graphite, [0, 0.236, 0.043]),
      part(rounded(0.063, 0.136, 0.02, 0.009), m.steel, [-side * 0.51, 0.283, 0.049]),
      part(box(0.028, 0.087, 0.011), m.glass, [-side * 0.51, 0.287, 0.058]),
      ...[-1, 1].map((i) =>
        part(
          cylinder(0.007, 0.007, 0.006, 8),
          m.graphite,
          [-side * 0.51, 0.29 + i * 0.052, 0.06],
          [quarter, 0, 0],
        ),
      ),
      ...[0.037, 0.058, 0.079].map((y) =>
        part(box(width - 0.05, 0.01, 0.012), m.steel, [0, y, 0.048]),
      ),
    ]),
  );
};

/** Low pilot, twin round lamps, ribbed anti-climber and the diamond of the M line. */
const endOf = (
  m: Materials,
  t: RailFinishes,
  sign: Livery,
  glass: Material,
  head: Material,
  tail: Material,
  leading: boolean,
) => {
  const window = pane(m, t, glass, 1.346, 0.578);
  window.position.set(0, 0.776, -0.031);
  const body = groupOf([
    part(rounded(1.484, 0.518, 0.259, 0.105), t.jade, [0, 0.231, -0.124]),
    part(rounded(1.478, 0.217, 0.231, 0.096), t.ivory, [0, 1.134, -0.12]),
    part(rounded(1.336, 0.136, 0.123, 0.04), t.iron, [0, 0.015, -0.008]),
    part(box(1.364, 0.07, 0.012), t.vermilion, [0, 0.391, 0.01]),
    ...[0.338, 0.442].map((y) => part(box(1.35, 0.015, 0.013), t.brass, [0, y, 0.013])),
    part(rounded(0.674, 0.165, 0.054, 0.025), t.iron, [0, 1.142, 0.002]),
    card(0.552, 0.136, sign.destination, [0, 1.139, 0.031]),
    part(rounded(0.181, 0.117, 0.041, 0.016), t.iron, [0.492, 1.14, 0.003]),
    card(0.14, 0.087, sign.number, [0.492, 1.14, 0.025]),
    part(ring(0.142, 0.014), t.brass, [0, 0.297, 0.039]),
    part(cylinder(0.139, 0.139, 0.039, 36), m.graphite, [0, 0.297, 0.044], [quarter, 0, 0]),
    card(0.248, 0.248, sign.route, [0, 0.297, 0.065]),
    part(rounded(0.263, 0.129, 0.174, 0.033), m.rubber, [0, -0.049, 0.05]),
    part(box(0.149, 0.087, 0.038), m.steel, [0, -0.036, 0.139]),
    part(box(0.091, 0.048, 0.013), m.glass, [0, -0.038, 0.159]),
    window,
    part(box(0.042, 0.521, 0.043), m.graphite, [0, 0.777, 0.003]),
    ...[-1, 1].flatMap((side) => {
      const x = side * 0.484;

      return [
        part(rounded(0.112, 0.652, 0.126, 0.048), t.ivory, [side * 0.69, 0.772, -0.078]),
        part(cylinder(0.122, 0.14, 0.074, 24), t.iron, [x, 0.241, 0.032], [quarter, 0, 0]),
        part(ring(0.096, 0.015), t.brass, [x, 0.241, 0.077]),
        part(
          cylinder(0.081, 0.083, 0.034, 24),
          leading ? head : tail,
          [x, 0.241, 0.079],
          [quarter, 0, 0],
        ),
        part(
          cylinder(0.033, 0.038, 0.028, 12),
          leading ? m.amber : tail,
          [side * 0.503, 0.397, 0.022],
          [quarter, 0, 0],
        ),
        ...[0, 1, 2].map((i) =>
          part(box(0.39, 0.017, 0.079), m.steel, [side * 0.432, 0.047 - i * 0.039, 0.047]),
        ),
        ...[0, 1, 2, 3].map((i) =>
          part(box(0.128, 0.013, 0.012), t.iron, [side * 0.258, 0.283 - i * 0.031, 0.012]),
        ),
        part(
          cylinder(0.022, 0.024, 0.04, 10),
          m.graphite,
          [side * 0.179, 0.538, 0.019],
          [quarter, 0, 0],
        ),
        part(
          box(0.013, 0.286, 0.014),
          m.graphite,
          [side * 0.259, 0.656, 0.04],
          [0, 0, -side * 0.54],
        ),
        part(
          box(0.022, 0.275, 0.012),
          m.rubber,
          [side * 0.393, 0.795, 0.041],
          [0, 0, -side * 0.78],
        ),
      ];
    }),
  ]);

  return body;
};

/** A rear bench, scalloped overhead rack, brass loops and a driver's desk facing down the line. */
const saloonOf = (m: Materials, t: RailFinishes, { halfCar: half, cab }: Rail) => {
  const rear = -car.halfWidth + 0.04;
  const desk = groupOf(
    [
      part(rounded(0.16, 0.42, 0.699, 0.04), t.iron, [0, 0.23, 0]),
      part(rounded(0.195, 0.055, 0.74, 0.016), m.graphite, [-0.027, 0.485, 0], [0, 0, 0.15]),
      part(rounded(0.059, 0.112, 0.308, 0.016), m.rubber, [-0.008, 0.541, 0.076], [0, 0, 0.26]),
      ...[-0.084, 0.01, 0.104].map((dz) =>
        part(
          cylinder(0.029, 0.029, 0.019, 12),
          dz === 0.01 ? m.ready : t.opal,
          [-0.044, 0.55, 0.074 + dz],
          [0, 0, quarter],
        ),
      ),
      ...[-1, 1].flatMap((dir) => [
        part(cylinder(0.012, 0.012, 0.106, 9), m.steel, [-0.121, 0.513, dir * 0.192], [0, 0, 0.43]),
        part(ball(0.026), t.vermilion, [-0.144, 0.568, dir * 0.192]),
      ]),
    ],
    [half - 0.154, 0, cab.z],
  );

  return groupOf([
    part(rounded(2 * half - 0.136, 0.058, 1.465, 0.024), m.graphite, [0, -0.009, 0]),
    part(box(2 * half - 0.265, 0.022, 1.289), m.leather, [0, 0.021, 0]),
    part(box(2 * half - 0.129, 1.184, 0.068), t.ivory, [0, 0.629, rear]),
    part(rounded(2 * half - 0.413, 0.54, 0.06, 0.017), t.iron, [0, 0.762, rear + 0.045]),
    part(box(2 * half - 0.559, 0.46, 0.02), m.glass, [0, 0.765, rear + 0.082]),
    ...[-1.49, -0.724, 0, 0.724, 1.49].map((x) =>
      part(box(0.042, 0.5, 0.025), t.brass, [x, 0.765, rear + 0.098]),
    ),
    ...[-1.73, 1.49].flatMap((x, index) => [
      part(rounded(0.59, 0.248, 0.358, 0.047), t.jade, [x, 0.172, rear + 0.196]),
      part(rounded(0.59, 0.3, 0.069, 0.029), m.leather, [x, 0.427, rear + 0.102], [-0.094, 0, 0]),
      part(rounded(0.59, 0.067, 0.33, 0.031), m.leather, [x, 0.298, rear + 0.227]),
      part(box(0.646, 0.048, 0.022), index ? t.vermilion : t.brass, [x, 0.72, rear + 0.111]),
    ]),
    part(rounded(1.514, 0.164, 0.429, 0.023), t.iron, [0, 0.114, -0.439]),
    ...[-1, 1].map((side) =>
      part(box(0.022, 0.625, 0.021), t.brass, [side * 0.746, 0.392, -0.238]),
    ),
    ...[-1, 1].map((side) =>
      part(box(2 * half - 0.35, 0.028, 0.085), t.opal, [0, 1.083, side * 0.34]),
    ),
    part(
      cylinder(0.017, 0.017, 2 * half - 0.697, 10),
      t.brass,
      [0, 1.002, -0.117],
      [0, 0, quarter],
    ),
    ...[-1.691, -0.88, 0.874, 1.62].map((x) =>
      part(cylinder(0.017, 0.017, 0.98, 12), t.brass, [x, 0.514, -0.117]),
    ),
    ...[-1.387, -1.125, -0.542, -0.182, 0.181, 0.541, 1.149, 1.43].flatMap((x) => [
      part(box(0.017, 0.082, 0.024), m.leather, [x, 0.97, -0.118]),
      part(ring(0.044, 0.009), t.ivory, [x, 0.892, -0.118]),
    ]),
    part(rounded(0.428, 0.076, 0.553, 0.021), m.graphite, [cab.x, 0.055, cab.z]),
    desk,
  ]);
};

/** Wheel flanges meet the two rails. Each truck carries a suspension beam and axle caps. */
const trucksOf = (m: Materials, t: RailFinishes, half: number) =>
  groupOf([
    part(rounded(2 * half - 0.325, 0.092, 1.368, 0.038), m.rubber, [0, -0.072, 0]),
    part(rounded(1.581, 0.132, 1.156, 0.027), m.graphite, [0, -0.155, 0]),
    ...[-1, 1].flatMap((end) =>
      [-1, 1].flatMap((side) => {
        const at = end * (half - 0.851);

        return [
          part(rounded(0.908, 0.099, 0.076, 0.025), m.graphite, [at, -0.147, side * 0.592]),
          ...[-1, 1].flatMap((i) => [
            part(
              cylinder(0.109, 0.109, 0.089, 20),
              m.steel,
              [at + i * 0.31, -0.181, side * 0.5],
              [quarter, 0, 0],
            ),
            part(
              cylinder(0.114, 0.114, 0.019, 24),
              m.graphite,
              [at + i * 0.31, -0.181, side * 0.449],
              [quarter, 0, 0],
            ),
            part(
              cylinder(0.055, 0.055, 0.084, 10),
              t.iron,
              [at + i * 0.31, -0.171, side * 0.612],
              [quarter, 0, 0],
            ),
            part(
              cylinder(0.028, 0.028, 0.012, 8),
              t.brass,
              [at + i * 0.31, -0.171, side * 0.657],
              [quarter, 0, 0],
            ),
          ]),
        ];
      }),
    ),
  ]);

/** The train to main. Each end has a cab window. The doors travel outside the body. */
export const trainOf = (
  m: Materials,
  t: RailFinishes,
  inks: Inks,
  anisotropy: number,
  rail: Rail,
) => {
  const { halfCar: half, doors } = rail;
  const length = half * 2;
  const side = car.halfWidth - 0.046;
  const sign = liveryOf(inks, anisotropy, m);
  const glass = new MeshStandardMaterial({
    color: '#618c93',
    metalness: 0.26,
    roughness: 0.125,
    transparent: true,
    opacity: 0.163,
    depthWrite: false,
    ...onePass,
  });
  const lamp = new MeshBasicMaterial({ color: new Color('#fff1c5').multiplyScalar(4.6) });
  const tail = new MeshBasicMaterial({ color: new Color('#ff3520').multiplyScalar(2.15) });
  const signal = new MeshBasicMaterial();
  const spill = poolOf('#ffe193', 0.52);
  const nose = poolOf('#fff1c7', 0.36);
  const shell = groupOf([
    trucksOf(m, t, half),
    saloonOf(m, t, rail),
    part(rounded(length - 0.028, 0.229, 1.496, 0.107), t.iron, [0, car.header + 0.048, 0]),
    part(rounded(length - 0.272, 0.119, 1.182, 0.058), m.graphite, [0, car.header + 0.119, 0]),
    ...[-1, 1].flatMap((dir) => [
      part(rounded(0.68, 0.093, 0.619, 0.046), m.steel, [dir * 1.023, 1.428, 0]),
      ...Array.from({ length: 11 }, (_, i) =>
        part(box(0.021, 0.033, 0.421), m.graphite, [dir * 1.023 + (i - 5) * 0.044, 1.469, 0]),
      ),
      part(box(length - 0.211, 0.032, 0.019), t.brass, [0, 1.228, dir * 0.745]),
    ]),
    part(rounded(length - 0.18, 0.214, 0.083, 0.026), t.ivory, [0, 1.142, side]),
    part(box(length - 0.25, 0.015, 0.021), t.brass, [0, 1.069, side + 0.048]),
    ...[-1, 1].map((dir) => {
      const end = endOf(m, t, sign, glass, lamp, tail, dir > 0);
      end.position.x = dir * (half - 0.013);
      end.rotation.y = dir * quarter;

      return end;
    }),
  ]);
  let from = -half + 0.109;

  for (const at of [...doors, half - 0.109 + car.door / 2]) {
    const end = at - car.door / 2;
    const width = end - from;
    const x = (end + from) / 2;
    const window = pane(m, t, glass, width, car.top - car.sill + 0.012);
    window.position.set(x, 0.768, side);
    shell.add(apron(m, t, width, x, side), window);

    if (width > 1) {
      shell.add(
        part(box(0.039, 0.508, 0.047), t.ivory, [x, 0.771, side + 0.009]),
        part(box(0.821, 0.106, 0.022), t.brass, [x, 0.241, side + 0.055]),
        card(0.793, 0.087, sign.restriction, [x, 0.241, side + 0.068]),
      );
    }

    from = at + car.door / 2;
  }

  for (const x of doors) {
    shell.add(
      part(rounded(0.645, 0.146, 0.043, 0.02), t.iron, [x, 1.142, side + 0.041]),
      card(0.386, 0.102, sign.destination, [x + 0.046, 1.142, side + 0.065]),
      card(0.112, 0.112, sign.route, [x - 0.226, 1.142, side + 0.066]),
      part(box(car.door, 0.028, 0.053), signal, [x, 1.05, side + 0.035]),
      part(box(car.door + 0.04, 0.041, 0.184), m.steel, [x, 0.003, side + 0.061]),
      part(box(car.door, 0.012, 0.023), t.brass, [x, 0.026, side + 0.133]),
      ...[-1, 1].flatMap((dir) => [
        part(box(0.032, 1.039, 0.098), m.rubber, [x + (dir * car.door) / 2, 0.52, side - 0.019]),
        part(box(0.022, 1.014, 0.03), m.steel, [
          x + dir * (car.door / 2 - 0.031),
          0.52,
          side - 0.033,
        ]),
      ]),
    );
  }

  const leaves = doors.flatMap((x) =>
    [-1, 1].map((way) => ({ object: leafOf(m, t, glass, way), way, x })),
  );
  const pools = doors.map((x) => card(1.433, 1.588, spill, [x, 0.003, 1.455], down));
  const glow = card(2.44, 1.61, nose, [half + 0.835, 0.005, 1.009], down);
  const group = groupOf([fit(shell), ...leaves.map((leaf) => leaf.object), ...pools, glow]);
  const opened = new Color('#91ffbd').multiplyScalar(1.9);
  const closed = new Color('#ff843d').multiplyScalar(1.65);

  return {
    group,
    show: (train: Below['train']) => {
      group.position.x = train.x;
      group.visible = train.phase !== 'away';

      if (!group.visible) return;
      const open = MathUtils.smoothstep(train.doors, 0, 1);

      for (const { object, way, x } of leaves)
        object.position.set(
          x + way * (car.door / 4 + open * (car.door / 2 + 0.009)),
          0,
          side + 0.115,
        );
      signal.color.copy(closed).lerp(opened, open);
      spill.opacity = 0.43 * open;
      pools.forEach((pool) => {
        pool.visible = open > 0;
        pool.scale.x = 0.46 + 0.54 * open;
      });
      glow.visible = train.phase === 'arriving' || train.phase === 'leaving';
    },
  };
};
