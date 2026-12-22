import { CircleGeometry, MeshStandardMaterial, RingGeometry } from 'three';

import { canvasOf, printGrain, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import { box, cylinder, groupOf, type Materials, part, ring, rounded } from '../kit/parts';
import type { Spot } from '../kit/physics';
import { indicators } from './indicator-lights';

const turn = Math.PI * 2;

const cells = 24;

/** A replaceable rubber insert. The enamel bolt, copper windings and locating marks
 * are screened once, independent of the meter around them. */
const insertOf = (m: Materials, inks: Inks, anisotropy: number) => {
  const { canvas, context: pen } = canvasOf(512, 512);
  pen.save();
  pen.translate(256, 256);
  pen.fillStyle = '#202d39';
  pen.fillRect(-256, -256, 512, 512);

  const arc = (radius: number, width: number, colour: string, start = 0, end = turn) => {
    pen.beginPath();
    pen.arc(0, 0, radius, start, end);
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.stroke();
  };

  arc(245, 25, '#14212a');
  arc(226, 4, '#91abb7');
  arc(191, 49, '#101a21');
  arc(132, 3, '#6f97a2');
  arc(116, 5, '#10171e');

  for (let i = 0; i < 4; i++) {
    for (let r = 172; r < 214; r += 9) {
      arc(r, 6, '#c17543', -0.52, 0.52);
      arc(r - 2, 1.5, '#ffcb7c', -0.5, 0.5);
    }

    pen.fillStyle = '#4b6974';

    for (let j = -5; j <= 5; j++) {
      pen.save();
      pen.rotate((j * turn) / 64);
      pen.fillRect(143, -2, j === 0 ? 17 : 9, 4);
      pen.restore();
    }

    pen.rotate(turn / 4);
  }

  // Two-tone registration chevrons face the robot's feet.
  for (const side of [-1, 1]) {
    pen.save();
    pen.scale(side, 1);
    pen.fillStyle = '#89d8e2';

    for (const x of [148, 178]) {
      pen.beginPath();
      pen.moveTo(x, 0);
      pen.lineTo(x + 25, -25);
      pen.lineTo(x + 36, -25);
      pen.lineTo(x + 13, 0);
      pen.lineTo(x + 36, 25);
      pen.lineTo(x + 25, 25);
      pen.closePath();
      pen.fill();
    }

    pen.restore();
  }

  pen.beginPath();
  pen.moveTo(36, -102);
  pen.lineTo(-64, 14);
  pen.lineTo(-9, 14);
  pen.lineTo(-35, 101);
  pen.lineTo(66, -19);
  pen.lineTo(10, -19);
  pen.closePath();
  pen.strokeStyle = '#080f14';
  pen.lineJoin = 'round';
  pen.lineWidth = 11;
  pen.stroke();
  pen.fillStyle = '#ffc34c';
  pen.fill();
  pen.lineWidth = 3;
  pen.strokeStyle = '#fff1b5';
  pen.stroke();

  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.font = `bold 27px ${inks.mono}`;
  pen.fillStyle = '#111d25';
  pen.fillRect(-77, 161, 154, 47);
  pen.fillStyle = '#f4f8ed';
  pen.fillText('CHG  01', 0, 187);
  pen.restore();
  const rubber = m.surfaces.rubber;
  printGrain(pen, rubber.map);

  return new MeshStandardMaterial({
    map: textureOf(canvas, anisotropy),
    roughnessMap: rubber.roughnessMap,
    bumpMap: rubber.bumpMap,
    bumpScale: rubber.bumpScale,
    color: '#ffffff',
    metalness: 0.23,
    roughness: 0.64,
  });
};

interface PadPlace extends Spot {
  readonly radius: number;
}

/** A low induction pad with an armoured rim, sprung contacts, and a clockwise gauge.
 * The floor at the worker's feet stays just three centimetres high. */
export const chargePad = (m: Materials, inks: Inks, anisotropy: number, pad: PadPlace) => {
  const pitch = turn / cells;
  const gauge = indicators(
    Array.from(
      { length: cells },
      (_, i) =>
        new RingGeometry(0.362, 0.396, 5, 1, Math.PI / 2 - (i + 0.93) * pitch, 0.86 * pitch),
    ),
  );
  gauge.mesh.rotation.x = -Math.PI / 2;
  gauge.mesh.position.y = 0.031;
  const flat = [-Math.PI / 2, 0, 0] as const;
  const group = groupOf(
    [
      part(cylinder(0.454, 0.478, 0.017, 72), m.rubber, [0, 0.009, 0]),
      part(cylinder(0.434, 0.455, 0.015, 72), m.aluminium, [0, 0.019, 0]),
      part(cylinder(0.41, 0.414, 0.009, 72), m.graphite, [0, 0.025, 0]),
      part(ring(0.35, 0.006), m.steel, [0, 0.032, 0], flat),
      part(ring(0.322, 0.006), m.copper, [0, 0.032, 0], flat),
      part(new CircleGeometry(0.318, 72), insertOf(m, inks, anisotropy), [0, 0.032, 0], flat),
      gauge.mesh,
    ],
    [pad.x, 0, pad.z],
  );
  group.scale.setScalar(pad.radius / 0.46);

  for (let i = 0; i < 12; i++) {
    const angle = (i * turn) / 12;
    const seat = groupOf(
      [
        part(cylinder(0.016, 0.016, 0.004, 8), m.graphite, [0, 0.028, 0.422]),
        part(cylinder(0.01, 0.01, 0.005, 6), m.steel, [0, 0.031, 0.422]),
        part(box(0.013, 0.002, 0.003), m.graphite, [0, 0.034, 0.422]),
      ],
      [0, 0, 0],
      [0, angle, 0],
    );

    if (i % 3 === 0) {
      seat.add(
        part(rounded(0.172, 0.025, 0.058, 0.008), m.graphite, [0, 0.028, 0.439]),
        part(rounded(0.118, 0.013, 0.035, 0.005), m.copper, [0, 0.041, 0.443]),
      );

      for (let j = -2; j <= 2; j++)
        seat.add(part(box(0.008, 0.002, 0.024), m.rubber, [0.022 * j, 0.048, 0.443]));
    }

    group.add(seat);
  }

  const show = (level: number | null, waiting: boolean, test: number) => {
    const full = level === null ? 0 : Math.floor(level * cells);
    const wave = test * (cells + 4);
    gauge.lights.forEach((set, i) => {
      const trail = wave - i;
      if (test >= 1) set('#bbffed', 1.3);
      else if (test >= 0 && trail >= 0 && trail < 5) set('#a0fdff', 1.55 - trail * 0.25);
      else if (level !== null) {
        if (i < full) set('#61ffba', 1.12);
        else if (i === full) set('#edfffe');
        else set('#254353');
      } else if (waiting) set(i % 3 === 0 ? '#ffcc55' : '#58411c');
      else set(i % 6 === 0 || i % 6 === 5 ? '#90f8ff' : '#318498');
    });
  };

  return { group, show };
};
