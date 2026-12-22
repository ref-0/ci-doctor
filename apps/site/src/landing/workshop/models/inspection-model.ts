import {
  AdditiveBlending,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
} from 'three';

import { canvasOf, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import {
  apart,
  bake,
  box,
  crisp,
  cylinder,
  groupOf,
  lampOf,
  light,
  type Materials,
  onePass,
  part,
  rounded,
  ventOf,
} from '../kit/parts';
import { crateSize } from './things-model';

export type Inspection = 'idle' | 'new' | 'checking' | 'passed' | 'failed';

/** A small phosphor readout on the nose of the gantry. Refresh only at whole percentages. */
const meterOf = (inks: Inks, anisotropy: number) => {
  const { canvas, context: c } = canvasOf(320, 104);
  const map = textureOf(canvas, anisotropy);
  const glass = crisp(
    new MeshStandardMaterial({
      map,
      emissiveMap: map,
      emissive: '#ffffff',
      emissiveIntensity: 0.94,
      metalness: 0.22,
      roughness: 0.21,
    }),
  );
  let last = '';
  const write = (word: string, colour: string, fill: number) => {
    if (last === word) return;
    last = word;
    c.fillStyle = '#07151d';
    c.fillRect(0, 0, 320, 104);
    c.fillStyle = colour;
    c.font = `700 55px ${inks.mono}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(word, 181, 43, 209);

    for (let i = 0; i < 5; i++) {
      const h = [18, 37, 51, 37, 18][i] ?? 0;
      c.fillRect(18 + i * 9, 42 - h / 2, 5, h);
    }

    for (let i = 0; i < 24; i++) {
      c.fillStyle = i < fill * 24 ? colour : '#283740';
      c.fillRect(17 + i * 12, 82, 9, 8);
    }

    map.needsUpdate = true;
  };

  return { glass, write };
};

/** A moving sheet of light. Narrow index lines at the sides and a bright leading edge make
 * its travel visible even when the operator stands between the display and the camera. */
const scanOf = (across: number, anisotropy: number) => {
  const { canvas, context: c } = canvasOf(256, 192);
  const wash = c.createLinearGradient(0, 0, 0, 192);
  wash.addColorStop(0, '#ffffffdb');
  wash.addColorStop(0.23, '#ffffff40');
  wash.addColorStop(0.88, '#ffffff11');
  wash.addColorStop(1, '#ffffff8a');
  c.fillStyle = wash;
  c.fillRect(0, 0, 256, 192);
  c.fillStyle = '#ffffff57';

  for (let x = 0; x < 256; x += 8) c.fillRect(x, 0, 1, 192);
  c.fillStyle = '#ffffffbd';

  for (let y = 0; y < 192; y += 12) {
    c.fillRect(0, y, 9, 2);
    c.fillRect(247, y, 9, 2);
  }

  const curtain = new Mesh(
    new PlaneGeometry(across - 0.032, 0.6),
    new MeshBasicMaterial({
      map: textureOf(canvas, anisotropy),
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: DoubleSide,
      ...onePass,
      blending: AdditiveBlending,
    }),
  );
  curtain.rotation.y = Math.PI / 2;
  curtain.position.y = 0.646;
  curtain.raycast = () => undefined;

  return curtain;
};

interface BeltPlace {
  readonly z: number;
  readonly halfDepth: number;
  readonly gate: number;
  readonly top: number;
}

/** A bridge over the check station, with an optical carriage travelling along its two rails. */
export const inspectionModel = (m: Materials, inks: Inks, anisotropy: number, belt: BeltPlace) => {
  const front = belt.halfDepth + 0.101;
  const span = front * 2;
  const edge = lampOf();
  const meter = meterOf(inks, anisotropy);
  const porcelain = new MeshStandardMaterial({
    ...m.surfaces.enamel,
    color: '#daddd7',
    metalness: 0.32,
    roughness: 0.55,
  });
  const stripe = new MeshStandardMaterial({
    ...m.surfaces.enamel,
    color: '#e29228',
    metalness: 0.36,
    roughness: 0.48,
  });
  const scan = scanOf(belt.halfDepth * 2, anisotropy);
  const sweep = apart(
    bake(
      groupOf([
        part(rounded(0.069, 0.044, span - 0.165, 0.009), m.steel, [0, 0.976, 0]),
        part(rounded(0.046, 0.012, span - 0.235, 0.005), edge, [0, 0.951, 0]),
        part(box(0.008, 0.004, span - 0.225), edge, [0, belt.top + 0.004, 0]),
        scan,
      ]),
    ),
  );
  const trace = apart(
    groupOf([
      part(box(0.009, 0.004, crateSize - 0.049), edge, [0, belt.top + crateSize + 0.003, 0]),
      ...[-1, 1].map((s) =>
        part(box(0.009, crateSize - 0.035, 0.003), edge, [
          0,
          belt.top + crateSize / 2,
          s * (crateSize / 2 + 0.003),
        ]),
      ),
    ]),
  );
  trace.visible = false;
  const parts = [
    part(rounded(0.54, 0.112, span + 0.12, 0.026), m.graphite, [0, 1.056, 0]),
    part(rounded(0.448, 0.063, span + 0.086, 0.017), porcelain, [0, 1.126, 0]),
    part(rounded(0.242, 0.021, span - 0.25, 0.007), m.graphite, [0, 1.158, 0]),
    part(rounded(0.071, 0.01, span - 0.27, 0.004), edge, [0, 1.17, 0]),
    sweep,
    trace,
  ];

  for (const sign of [-1, 1]) {
    const z = sign * front;
    parts.push(
      part(rounded(0.232, 1.03, 0.136, 0.024), m.graphite, [0, 0.516, z]),
      part(rounded(0.263, 0.081, 0.176, 0.012), m.steel, [0, 0.041, z]),
      part(rounded(0.202, 0.641, 0.079, 0.021), porcelain, [0, 0.653, z + sign * 0.048]),
      part(rounded(0.127, 0.436, 0.024, 0.011), m.rubber, [0, 0.643, z + sign * 0.083]),
      part(rounded(0.061, 0.36, 0.015, 0.007), edge, [0, 0.655, z + sign * 0.097]),
      part(rounded(0.126, 0.56, 0.029, 0.009), m.steel, [0, 0.673, z - sign * 0.074]),
      part(rounded(0.032, 0.512, 0.023, 0.006), edge, [0, 0.666, z - sign * 0.093]),
      part(rounded(0.25, 0.04, 0.155, 0.007), stripe, [0, 0.317, z + sign * 0.008]),
      part(rounded(0.477, 0.184, 0.212, 0.036), porcelain, [0, 1.035, z]),
      part(
        cylinder(0.017, 0.017, 0.476, 12),
        m.steel,
        [0, 0.977, z - sign * 0.122],
        [0, 0, Math.PI / 2],
      ),
      part(rounded(0.014, 0.046, span - 0.28, 0.006), stripe, [sign * 0.27, 1.062, 0]),
    );

    for (const side of [-1, 1])
      parts.push(
        part(rounded(0.056, 0.218, 0.226, 0.012), m.graphite, [side * 0.236, 1.023, z]),
        part(
          cylinder(0.033, 0.033, 0.013, 12),
          m.steel,
          [side * 0.267, 1.019, z],
          [0, 0, Math.PI / 2],
        ),
        part(
          cylinder(0.018, 0.018, 0.016, 8),
          m.rubber,
          [side * 0.27, 1.019, z],
          [0, 0, Math.PI / 2],
        ),
      );
  }

  parts.push(
    groupOf([ventOf(m, 0.166, 0.118, 5)], [0, 0.19, front + 0.071]),
    part(rounded(0.473, 0.176, 0.075, 0.019), m.graphite, [0, 1.102, front + 0.107], [-0.24, 0, 0]),
    part(new PlaneGeometry(0.427, 0.139), meter.glass, [0, 1.112, front + 0.146], [-0.24, 0, 0]),
  );
  const group = apart(bake(groupOf(parts, [belt.gate, 0, belt.z])));
  let hash: string | undefined;
  let response = 0;
  let passed = 0;
  let previous: Inspection = 'idle';

  return {
    group,
    poke: (reading?: string) => {
      hash = reading;
      response = 1.17;
    },
    show: (state: Inspection, progress: number, time: number, seconds: number, still: boolean) => {
      if (state === 'passed' && previous !== state) passed = 0.83;
      previous = state;
      const reading = state === 'checking';
      const wait = state === 'new';
      const failed = state === 'failed';
      const ok = state === 'passed' || (state === 'idle' && passed > 0);
      const sampling = response > 0 && !reading && !ok && !failed;
      const lit = reading || sampling;
      const ink = failed ? inks.conflict : ok ? inks.done : wait ? inks.attention : inks.primary;
      const bright = response > 0 ? 1 : lit ? 0.72 : failed || ok || wait ? 0.52 : 0.13;
      light(edge, ink, bright);
      const pct = Math.min(99, Math.floor(progress * 100));
      const readout = () => {
        if (failed) return 'FAIL';

        if (ok) return 'PASS';

        if (wait) return 'WAIT';

        if (reading) return hash !== undefined && response > 0 ? hash : String(pct) + '%';

        return sampling ? 'TEST' : 'READY';
      };

      meter.write(
        readout(),
        failed || ok || wait ? ink : '#95eaff',
        reading ? progress : failed || ok || sampling ? 1 : 0,
      );
      const phase = sampling ? ((1.17 - response) / 1.17) * Math.PI * 2 : time * 4.4;
      sweep.position.x = !still && lit ? -0.176 * Math.sin(phase) : 0;
      scan.material.color.set(ink);
      scan.material.opacity = lit ? 0.72 : ok || failed ? 0.16 : 0;
      scan.visible = scan.material.opacity > 0;
      trace.position.x = sweep.position.x;
      trace.visible = reading;
      response = Math.max(0, response - seconds);
      passed = Math.max(0, passed - seconds);
    },
  };
};
