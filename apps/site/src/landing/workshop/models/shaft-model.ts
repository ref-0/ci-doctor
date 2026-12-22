import {
  Color,
  CylinderGeometry,
  type Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  type Material,
} from 'three';

import { canvasOf, printGrain, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import type { Vec } from '../kit/physics';
import {
  bake,
  box,
  cylinder,
  groupOf,
  type Materials,
  onePass,
  part,
  ring,
  rounded,
} from '../kit/parts';
import { tiled } from '../kit/surfaces';
import type { RiderAct } from './limbo-model';

export interface Fall {
  readonly rider: { readonly position: Vec; readonly act: RiderAct; readonly for: number } | null;
  readonly fallen: number;
  readonly slipped: number;
}

export interface ShaftModel {
  readonly group: Group;
  readonly show: (limbo: Fall, loaded: number, still: boolean, entry?: number) => void;
}

const quarter = Math.PI / 2;

const sides = [-1, 1] as const;

const radius = 0.52;

/** The carriage carries an amber line disc, a mechanical depth counter and the real loading bar. */
const drawPad = (c: CanvasRenderingContext2D, inks: Inks, floor: number, loaded: number) => {
  const { width, height } = c.canvas;
  c.fillStyle = '#071518';
  c.fillRect(0, 0, width, height);
  c.fillStyle = '#ffbf49';
  c.beginPath();
  c.arc(53, 53, 32, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = '#10262b';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '800 43px ' + inks.sans;
  c.fillText('M', 53, 56);
  c.textAlign = 'left';
  c.font = '800 42px ' + inks.sans;
  c.fillStyle = '#ffe8b6';
  c.fillText('MAIN', 99, 56, 144);
  c.fillStyle = '#ffbe59';
  c.font = 'bold 61px ' + inks.mono;
  c.fillText('↓', 253, 47);
  c.fillStyle = '#1a3134';
  c.fillRect(18, 92, width - 36, 115);
  c.font = '700 117px ' + inks.mono;
  c.textAlign = 'center';
  c.fillStyle = '#fff4d3';
  c.fillText('B' + String(floor).padStart(2, '0'), width / 2, 157, width - 45);
  c.fillStyle = '#09151b89';
  c.fillRect(18, 145, width - 36, 4);

  for (let i = 0; i < 18; i++) {
    c.fillStyle = i < Math.round(loaded * 18) ? (loaded < 1 ? '#ffc169' : '#6affe0') : '#213739';
    c.fillRect(18 + i * 16, 222, 12, 13);
  }

  c.fillStyle = loaded < 1 ? '#ffcc77' : '#80f5d7';
  c.font = '600 26px ' + inks.mono;
  c.fillText(loaded < 1 ? 'LOADING' : 'NAIM AVE', width / 2, 264);
};

/** A seamless service bay. A second pair of pipes and the cage run in front of this wall. */
const casingOf = (m: Materials, anisotropy: number, length: number, floor: number) => {
  const { canvas, context: c } = canvasOf(1560, 440);
  const fade = c.createLinearGradient(0, 0, 1560, 0);

  for (const [at, color] of [
    [0, '#050a13'],
    [0.26, '#101c2c'],
    [0.41, '#152d3c'],
    [0.5, '#07111d'],
    [0.59, '#152d3c'],
    [0.74, '#101c2c'],
    [1, '#050a13'],
  ] as const)
    fade.addColorStop(at, color);
  c.fillStyle = fade;
  c.fillRect(0, 0, 1560, 440);

  for (const side of sides) {
    c.save();
    c.translate(780, 0);
    c.scale(side, 1);

    for (const x of [31, 102, 266, 486, 746]) {
      c.fillStyle = '#030c13';
      c.fillRect(x, 0, 21, 440);
      c.fillStyle = '#35606b';
      c.fillRect(x + 3, 0, 3, 440);
      c.fillStyle = '#182430';
      c.fillRect(x + 12, 0, 4, 440);
    }

    c.fillStyle = '#325565';
    c.fillRect(104, 53, 560, 303);
    c.fillStyle = '#1a3141';
    c.fillRect(106, 56, 558, 300);

    for (let i = 0; i < 5; i++) {
      const x = 132 + i * 97;
      c.fillStyle = '#081721';
      c.fillRect(x, 86, 86, 240);
      c.fillStyle = '#203544';
      c.fillRect(x + 3, 89, 80, 235);

      for (let j = 0; j < 14; j++) {
        c.fillStyle = '#0f1920';
        c.fillRect(x + 10, 106 + j * 15, 62, 7);
        c.fillStyle = '#45606c';
        c.fillRect(x + 10, 106 + j * 15, 62, 2);
      }
    }

    for (const y of [68, 342]) {
      c.fillStyle = '#6c786f';

      for (let x = 124; x < 655; x += 42) c.fillRect(x, y, 5, 5);
    }

    c.fillStyle = '#03141b';
    c.fillRect(0, 386, 780, 48);
    c.fillStyle = '#395061';
    c.fillRect(0, 387, 780, 4);
    c.fillStyle = '#b4742f';

    for (let i = 0; i < 15; i++) {
      const x = i * 28 + 111;
      c.beginPath();
      c.moveTo(x, 373);
      c.lineTo(x + 12, 373);
      c.lineTo(x + 19, 384);
      c.lineTo(x + 7, 384);
      c.fill();
    }

    c.restore();
  }

  printGrain(c, tiled(m.surfaces.brushed, 6, 2).map);
  const map = textureOf(canvas, anisotropy);
  map.wrapT = RepeatWrapping;
  map.repeat.y = length / floor;
  const wall = new MeshBasicMaterial({ map, color: new Color(1.4, 1.4, 1.4) });
  const backing = part(new PlaneGeometry(7.8, length), wall, [0, length / 2, -1.025]);

  return { backing, map, edge: new MeshBasicMaterial({ color: '#050c14' }) };
};

/** The open side of each hoop faces the follow camera. No metal sweeps across the rider's eyes. */
const hoopOf = (m: Materials, index: number, guide: Material, warm: Material) => {
  const r = radius;
  const level = index % 2 === 0;

  return bake(
    groupOf([
      part(ring(r, 0.037, Math.PI), m.graphite, [0, 0, 0], [-quarter, 0, 0]),
      part(ring(r - 0.02, 0.016, Math.PI), guide, [0, 0.023, 0], [-quarter, 0, 0]),
      ...sides.flatMap((side) => [
        part(rounded(0.123, 0.137, 0.19, 0.023), m.graphite, [side * (r + 0.022), 0, 0.024]),
        part(box(0.107, 0.019, 0.018), m.steel, [side * (r + 0.022), -0.04, 0.116]),
        part(box(0.072, 0.037, 0.023), level ? warm : guide, [side * (r + 0.022), 0.017, 0.116]),
        part(box(0.47, 0.073, 0.11), m.graphite, [side * 0.794, 0, -0.119]),
        part(box(0.438, 0.017, 0.014), m.steel, [side * 0.79, 0.025, -0.06]),
        part(box(0.173, 0.147, 0.163), m.graphite, [side * 0.908, 0, -0.094]),
        part(cylinder(0.04, 0.04, 0.033, 6), m.chrome, [side * 0.91, 0, 0.001], [quarter, 0, 0]),
        part(box(0.382, 0.061, 0.116), m.graphite, [side * 1.496, 0, -0.653]),
        part(box(0.38, 0.069, 0.217), m.graphite, [side * 1.983, 0, -0.303]),
        ...(level
          ? [
              part(box(1.44, 0.09, 0.2), m.rubber, [side * 1.91, 0, -0.441]),
              part(box(1.24, 0.034, 0.023), m.steel, [side * 1.907, 0.034, -0.334]),
              part(rounded(0.123, 0.44, 0.109, 0.015), m.graphite, [side * 1.432, 0.346, -0.222]),
              part(box(0.079, 0.367, 0.029), warm, [side * 1.432, 0.346, -0.159]),
              part(
                box(0.252, 0.038, 0.047),
                guide,
                [side * 0.106, 0.216, -0.447],
                [0, 0, side * 0.492],
              ),
            ]
          : []),
      ]),
    ]),
  );
};

/** Long fixed guides and pipework, a glass edge on either side and a dark service recess behind. */
const guidesOf = (m: Materials, length: number, edge: Material) => {
  const middle = length / 2;
  const glass = new MeshStandardMaterial({
    color: '#9de6ee',
    roughness: 0.14,
    metalness: 0.36,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    ...onePass,
  });
  const fixed = groupOf([
    part(box(32, length, 0.016), edge, [0, middle, -1.056]),
    ...sides.flatMap((side) => [
      part(cylinder(0.033, 0.033, length, 12), m.steel, [side * 0.553, middle, 0.066]),
      part(cylinder(0.049, 0.049, length, 12), m.graphite, [side * 0.612, middle, -0.046]),
      part(cylinder(0.067, 0.067, length, 14), m.copper, [side * 0.901, middle, -0.096]),
      part(cylinder(0.021, 0.021, length, 10), m.steel, [side * 0.797, middle, -0.231]),
      part(box(0.091, length, 0.188), m.graphite, [side * 1.134, middle, -0.354]),
      part(box(0.033, length, 0.013), m.trim, [side * 1.134, middle, -0.255]),
      part(cylinder(0.128, 0.128, length, 16), m.graphite, [side * 1.928, middle, -0.28]),
      part(cylinder(0.055, 0.055, length, 12), m.steel, [side * 2.167, middle, -0.377]),
      part(cylinder(0.091, 0.091, length, 12), m.rubber, [side * 2.317, middle, -0.636]),
      part(
        new CylinderGeometry(radius, radius, length, 12, 1, true, side * 0.994 - 0.335, 0.67),
        glass,
        [0, middle, 0],
      ),
    ]),
  ]);

  return bake(fixed);
};

/** Bolted to the right guide, independent of the falling robot. */
const meterOf = (m: Materials, light: Material, anisotropy: number) => {
  const sheet = canvasOf(320, 294);
  const map = textureOf(sheet.canvas, anisotropy);
  const face = new MeshBasicMaterial({ map, color: new Color(1.55, 1.55, 1.55) });
  const meter = bake(
    groupOf([
      part(rounded(0.723, 0.668, 0.098, 0.046), m.steel),
      part(rounded(0.691, 0.64, 0.099, 0.044), m.graphite, [0, 0, 0.019]),
      part(new PlaneGeometry(0.602, 0.554), face, [0, 0, 0.07]),
      part(box(0.22, 0.077, 0.096), m.graphite, [-0.379, 0.108, -0.079]),
      part(box(0.22, 0.077, 0.096), m.graphite, [-0.379, -0.108, -0.079]),
      part(box(0.372, 0.016, 0.039), light, [0, 0.312, 0.047]),
      ...sides.flatMap((side) =>
        sides.map((dir) =>
          part(
            cylinder(0.013, 0.013, 0.007, 8),
            m.steel,
            [side * 0.323, dir * 0.269, 0.071],
            [quarter, 0, 0],
          ),
        ),
      ),
    ]),
  );

  return { meter, map, context: sheet.context };
};

/** An inlaid landing circle and a brief ring of air chasing the impact across the tiles. */
const landingOf = (inks: Inks, anisotropy: number) => {
  const { canvas, context: c } = canvasOf(448, 448);
  c.translate(224, 224);
  c.strokeStyle = '#204846';
  c.lineWidth = 32;
  c.beginPath();
  c.arc(0, 0, 194, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = '#ecc46f';
  c.lineWidth = 4;

  for (const r of [181, 207]) {
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.stroke();
  }

  for (let j = 0; j < 32; j++) {
    c.rotate(Math.PI / 16);

    if (j % 16 < 3 || j % 16 > 13) continue;
    c.fillStyle = j % 4 === 0 ? '#ffeac0' : '#51ad94';
    c.fillRect(-5, -201, 10, 14);
  }

  c.font = '700 20px ' + inks.mono;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#ffeec3';
  c.fillText('STAND CLEAR', 0, 191);
  c.rotate(Math.PI);
  c.fillText('STAND CLEAR', 0, 191);
  const paint = new MeshBasicMaterial({
    map: textureOf(canvas, anisotropy),
    transparent: true,
    opacity: 0.89,
    depthWrite: false,
    ...onePass,
  });
  const dial = part(new PlaneGeometry(1.196, 1.196), paint, [0, 0.002, 0], [-quarter, 0, 0]);
  const air = new MeshBasicMaterial({
    color: new Color('#a8f3ff').multiplyScalar(2.4),
    transparent: true,
    depthWrite: false,
    ...onePass,
  });
  const wake = part(ring(1, 0.019), air, [0, 0.014, 0], [quarter, 0, 0]);
  const dust = new InstancedMesh(box(0.04, 0.016, 0.017), air, 21);
  const matrix = new Matrix4();

  for (let i = 0; i < dust.count; i++) {
    const angle = i * 2.4;
    matrix.makeRotationY(-angle);
    matrix.setPosition(Math.cos(angle), 0, Math.sin(angle));
    dust.setMatrixAt(i, matrix);
  }

  const group = groupOf([dial, wake, dust]);

  return {
    group,
    show: (time: number) => {
      wake.visible = time >= 0 && time < 0.48;
      dust.visible = wake.visible;

      if (!wake.visible) return;
      const u = time / 0.48;
      air.opacity = (1 - u) ** 2 * 0.81;
      wake.scale.setScalar(0.16 + 0.773 * (1 - (1 - u) ** 3));
      dust.scale.setScalar(0.191 + 0.73 * u);
      dust.position.y = 0.034 + 0.793 * u * (1 - u);
    },
  };
};

/** A two-piece elevator deck. Once the locks release, both halves swing down around
 * the outer hinge pins, staying at the release height while the robot falls away. */
const trapOf = (m: Materials, warm: MeshBasicMaterial) => {
  const doors = sides.map((side) =>
    bake(
      groupOf(
        [
          part(rounded(0.478, 0.072, 0.703, 0.018), m.graphite, [-side * 0.24, -0.04, 0]),
          part(box(0.442, 0.009, 0.629), m.steel, [-side * 0.24, -0.004, 0]),
          ...Array.from({ length: 6 }, (_, i) =>
            part(box(0.395, 0.006, 0.024), m.rubber, [-side * 0.242, 0.002, -0.257 + i * 0.101]),
          ),
          part(box(0.418, 0.034, 0.015), warm, [-side * 0.237, -0.036, 0.352]),
          ...Array.from({ length: 7 }, (_, i) =>
            part(
              box(0.026, 0.044, 0.009),
              m.rubber,
              [-side * (0.056 + i * 0.059), -0.036, 0.361],
              [0, 0, -side * 0.48],
            ),
          ),
          part(cylinder(0.04, 0.04, 0.762, 16), m.steel, [0, -0.034, 0], [quarter, 0, 0]),
          part(cylinder(0.025, 0.025, 0.012, 6), m.rubber, [0, -0.034, 0.382], [quarter, 0, 0]),
        ],
        [side * 0.482, 0, 0],
      ),
    ),
  );
  const group = groupOf(doors);
  const swing = (above: number, elapsed: number) => {
    group.visible = elapsed < 0.46;
    group.position.y = above;
    const turn = (1 - (1 - Math.min(1, elapsed / 0.135)) ** 3) * quarter;
    doors.forEach((door) => {
      door.rotation.z = Math.sign(door.position.x) * turn;
    });
  };

  return { group, swing };
};

interface ShaftStop {
  readonly at: Vec;
  readonly ceiling: number;
  readonly chute: { readonly x: number; readonly z: number; readonly floor: number };
}

/** The stamped bulkheads pass at the same rate even if streaming pauses the rider part way down. */
export const shaftModel = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  stop: ShaftStop,
  feet: number,
): ShaftModel => {
  // Continue the guides above floor level for the cutaway inside the lift.
  const length = -stop.at.y - stop.ceiling + 3.2;
  const { floor: interval } = stop.chute;
  const apart = interval / 2;
  const { backing, map: tiles, edge } = casingOf(materials, anisotropy, length, interval);
  const mint = new MeshBasicMaterial({ color: new Color('#57e6de').multiplyScalar(2.24) });
  const warm = new MeshBasicMaterial({ color: new Color('#ffc372').multiplyScalar(2.68) });
  const guides = guidesOf(materials, length, edge);
  const { meter, map, context } = meterOf(materials, mint, anisotropy);
  const bands = Array.from({ length: Math.ceil(length / apart) + 2 }, (_, i) =>
    hoopOf(materials, i, mint, warm),
  );
  const draught = new MeshBasicMaterial({
    color: new Color('#acfcff').multiplyScalar(1.8),
    transparent: true,
    opacity: 0.66,
    depthWrite: false,
    ...onePass,
  });
  const streaks = new InstancedMesh(new PlaneGeometry(1, 1), draught, 34);
  streaks.frustumCulled = false;
  const step = new Matrix4();
  const lip = bake(
    groupOf([
      part(
        new CylinderGeometry(0.498, 0.459, 0.184, 28, 1, true, quarter, Math.PI),
        materials.graphite,
        [0, -0.079, 0],
      ),
      part(ring(0.474, 0.029, Math.PI), materials.copper, [0, -0.177, 0], [-quarter, 0, 0]),
      part(box(8, 0.11, 0.33), materials.graphite, [0, 0.021, -0.895]),
      part(box(8, 0.069, 0.59), materials.rubber, [0, length - 0.013, -0.809]),
    ]),
  );
  const trap = trapOf(materials, warm);
  const casing = groupOf([backing, guides, lip, ...bands, meter, streaks, trap.group]);
  casing.traverse((child) => {
    child.castShadow = false;
    child.receiveShadow = false;
  });
  const landing = landingOf(inks, anisotropy);
  landing.group.position.y = -stop.ceiling;
  const group = groupOf(
    [casing, landing.group],
    [stop.at.x + stop.chute.x, stop.at.y + stop.ceiling, stop.at.z + stop.chute.z],
  );
  let drawn = '';

  return {
    group,
    show: ({ rider, fallen, slipped }, loaded, still, entry) => {
      const falling = rider?.act === 'falling';
      const above = rider
        ? rider.position.y - stop.ceiling
        : (entry ?? 0) - stop.at.y - stop.ceiling;
      casing.visible = (falling || entry !== undefined) && above > -1.96;
      landing.group.visible = rider !== null;
      landing.show(!still && rider?.act === 'down' ? rider.for : -1);

      if (!casing.visible) return;
      trap.swing(above - feet + (falling ? fallen - slipped : 0), falling ? rider.for : 0);
      const sliding = slipped % interval;
      tiles.offset.y = -sliding / interval;
      bands.forEach((band, i) => {
        band.position.y = 0.18 + (i - 2) * apart + sliding;
        band.visible =
          band.position.y < length &&
          band.position.y > 0.06 &&
          Math.abs(band.position.y - above) < 3.1;
      });
      meter.visible = above > -1.34;
      meter.position.set(1.054, Math.min(length - 0.376, Math.max(0.647, above + 0.115)), 0.161);
      meter.rotation.y = -0.134;
      streaks.visible = !still && falling && above > 0.58;

      if (streaks.visible) {
        for (let i = 0; i < streaks.count; i++) {
          const x = (i % 2 ? 1 : -1) * (0.36 + 0.414 * ((i * 0.382) % 1));
          const y = above + ((i * 0.3367 + fallen * (1.111 + (i % 4) * 0.075)) % 3.18) - 1.59;
          const size = y > 0.08 && y < length ? 0.004 + (i % 3) * 0.0015 : 0;
          step.makeScale(size, 0.062 + (i % 7) * 0.023, 1);
          step.setPosition(x, y, i % 3 === 0 ? 0.47 : -0.304);
          streaks.setMatrixAt(i, step);
        }

        streaks.instanceMatrix.needsUpdate = true;
      }

      const floor = 1 + Math.floor(fallen / interval);
      const told = floor + '/' + Math.round(loaded * 18);
      if (told === drawn || !meter.visible) return;
      drawn = told;
      drawPad(context, inks, floor, loaded);
      map.needsUpdate = true;
    },
  };
};
