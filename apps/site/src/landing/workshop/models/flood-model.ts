import { CircleGeometry, MeshStandardMaterial, PlaneGeometry } from 'three';

import { canvasOf, printGrain, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import {
  apart,
  bake,
  box,
  cable,
  cylinder,
  groupOf,
  ledsOf,
  type Materials,
  part,
  ring,
  rounded,
  spring,
  ventOf,
} from '../kit/parts';

/** Concentric ridges, radial divisions and a faceted reflector beneath the Fresnel glass.
 * The same fluting modulates the reflected light by day and the lamp's own light at night. */
const fresnelOf = (anisotropy: number) => {
  const { canvas, context: c } = canvasOf(256, 256);
  c.translate(128, 128);
  const silver = c.createRadialGradient(-17, -21, 5, 0, 0, 128);
  silver.addColorStop(0, '#fffdf4');
  silver.addColorStop(0.27, '#ffe4b1');
  silver.addColorStop(0.38, '#92a4a9');
  silver.addColorStop(0.63, '#f8ecd0');
  silver.addColorStop(0.82, '#949ba0');
  silver.addColorStop(1, '#37414e');
  c.fillStyle = silver;
  c.fillRect(-128, -128, 256, 256);

  for (let i = 0; i < 48; i++) {
    c.rotate(Math.PI / 24);
    c.fillStyle = i % 2 === 0 ? '#fff9dd77' : '#262d4166';
    c.fillRect(-2, 29, 4, 103);
  }

  for (let r = 29; r <= 130; r += 9) {
    c.beginPath();
    c.arc(0, 0, r, 0, Math.PI * 2);
    c.strokeStyle = '#2c344e91';
    c.lineWidth = 3;
    c.stroke();
    c.beginPath();
    c.arc(-0.9, -1.6, r - 1.4, 0, Math.PI * 2);
    c.strokeStyle = '#ffffffe0';
    c.lineWidth = 1.8;
    c.stroke();
  }

  c.fillStyle = '#fff7df';
  c.fillRect(-16, -16, 32, 32);
  c.lineWidth = 10;
  c.strokeStyle = '#ffffffbe';
  c.beginPath();
  c.arc(0, 0, 105, 3.51, 4.65);
  c.stroke();

  return textureOf(canvas, anisotropy);
};

/** A little warm light bounces off the inside of each shutter. */
const spillOf = (anisotropy: number) => {
  const { canvas, context: c } = canvasOf(256, 64);
  c.fillStyle = '#000';
  c.fillRect(0, 0, 256, 64);

  for (const x of [61, 195]) {
    const beam = c.createRadialGradient(x, 0, 0, x, 0, 78);
    beam.addColorStop(0, '#ffdfa2');
    beam.addColorStop(0.5, '#cb9764');
    beam.addColorStop(1, '#00000000');
    c.fillStyle = beam;
    c.fillRect(0, 0, 256, 64);
  }

  return textureOf(canvas, anisotropy);
};

/** Two lamps share their glass, castings and paint. Each circuit can still light independently. */
export const floodFinishes = (m: Materials, anisotropy: number) => ({
  amber: new MeshStandardMaterial({
    ...m.surfaces.enamel,
    color: '#ffab2e',
    metalness: 0.24,
    roughness: 0.41,
  }),
  petrol: new MeshStandardMaterial({
    ...m.surfaces.enamel,
    color: '#225960',
    metalness: 0.31,
    roughness: 0.43,
  }),
  glass: fresnelOf(anisotropy),
  spill: spillOf(anisotropy),
});

type Finishes = ReturnType<typeof floodFinishes>;

const quarter = Math.PI / 2;

/** The trunnions are fixed to the fork. The light turns between them, with two protective
 * leaves that fold over the lenses on the way down, then shade them when it rises. */
export const floodHead = (m: Materials, { amber, petrol, glass, spill }: Finishes) => {
  const lens = new MeshStandardMaterial({
    map: glass,
    emissiveMap: glass,
    color: '#6d7379',
    emissive: '#ffdea7',
    emissiveIntensity: 0,
    roughness: 0.24,
    metalness: 0.21,
  });
  const reflection = new MeshStandardMaterial({
    ...m.surfaces.brushed,
    color: '#303537',
    emissive: '#ffefc8',
    emissiveMap: spill,
    emissiveIntensity: 0,
    roughness: 0.54,
    metalness: 0.44,
  });
  const leaf = (side: number) =>
    apart(
      bake(
        groupOf(
          [
            part(rounded(0.408, 0.012, 0.107, 0.005), m.graphite, [0, 0, 0.055]),
            part(
              new PlaneGeometry(0.393, 0.092),
              reflection,
              [0, -side * 0.0066, 0.054],
              [side * quarter, 0, side > 0 ? Math.PI : 0],
            ),
            part(box(0.377, 0.014, 0.008), m.aluminium, [0, 0, 0.104]),
            ...[-1, 1].map((s) =>
              part(box(0.024, 0.005, 0.076), petrol, [s * 0.165, side * 0.007, 0.054]),
            ),
          ],
          [0, side * 0.113, 0.124],
        ),
      ),
    );
  const [upper, lower] = [leaf(1), leaf(-1)];
  const face = bake(
    groupOf([
      part(rounded(0.43, 0.226, 0.168, 0.044), petrol, [0, 0, -0.007]),
      part(rounded(0.43, 0.218, 0.058, 0.027), m.rubber, [0, 0, 0.061]),
      part(rounded(0.416, 0.208, 0.041, 0.02), m.graphite, [0, 0, 0.076]),
      ...[-1, 1].flatMap((side) => [
        part(
          cylinder(0.101, 0.101, 0.024, 32),
          m.aluminium,
          [side * 0.105, 0, 0.094],
          [quarter, 0, 0],
        ),
        part(
          cylinder(0.093, 0.093, 0.012, 32),
          m.rubber,
          [side * 0.105, 0, 0.104],
          [quarter, 0, 0],
        ),
        part(ring(0.084, 0.006), m.copper, [side * 0.105, 0, 0.11]),
        part(new CircleGeometry(0.079, 40), lens, [side * 0.105, 0, 0.112]),
        part(cylinder(0.011, 0.011, 0.392, 12), m.steel, [0, side * 0.113, 0.124], [0, 0, quarter]),
        ...[-1, 1].map((x) =>
          part(rounded(0.042, 0.03, 0.071, 0.009), amber, [x * 0.148, side * 0.112, 0.099]),
        ),
        part(cylinder(0.061, 0.061, 0.03, 18), m.graphite, [side * 0.213, 0, 0], [0, 0, quarter]),
      ]),
      upper,
      lower,
      part(rounded(0.354, 0.166, 0.054, 0.024), m.graphite, [0, 0, -0.099]),
      ...Array.from({ length: 13 }, (_, i) =>
        part(box(0.013, 0.148, 0.024), m.steel, [(i - 6) * 0.025, 0, -0.128]),
      ),
      part(
        cable(
          [
            [-0.115, 0.069, -0.1],
            [-0.11, 0.119, -0.154],
            [-0.069, 0.125, -0.158],
            [0.069, 0.125, -0.158],
            [0.11, 0.119, -0.154],
            [0.115, 0.069, -0.1],
          ],
          0.012,
        ),
        amber,
      ),
    ]),
  );
  const open = (spread: number) => {
    upper.rotation.x = quarter - spread * (quarter + 0.278);
    lower.rotation.x = -upper.rotation.x;
  };

  return { face, lens, reflection, open };
};

/** Height of the axle over the crossbar. Both doors clear it when the casing tilts down. */
export const axle = 0.218;

const ballastPlate = (m: Materials, inks: Inks, anisotropy: number, index: number) => {
  const { canvas, context: c } = canvasOf(224, 112);
  c.fillStyle = '#172225';
  c.fillRect(0, 0, 224, 112);
  c.fillStyle = '#f5ad40';
  c.fillRect(4, 4, 216, 16);
  c.font = `900 66px ${inks.sans}`;
  c.fillStyle = '#fff5d7';
  c.textAlign = 'center';
  c.fillText('FL 0' + String(index + 1), 112, 89, 198);
  printGrain(c, m.surfaces.enamel.map);

  return new MeshStandardMaterial({
    ...m.surfaces.enamel,
    map: textureOf(canvas, anisotropy),
    roughness: 0.6,
    metalness: 0.23,
  });
};

/** A fork on the telescopic mast. Power enters at one axle so the cable never has to
 * pass through a moving shutter. A coil protects the lead above the control box. */
export const floodMount = (
  m: Materials,
  inks: Inks,
  anisotropy: number,
  index: number,
  { amber, petrol }: Finishes,
) =>
  groupOf([
    part(rounded(0.482, 0.038, 0.068, 0.015), amber),
    part(cylinder(0.061, 0.047, 0.054, 16), m.graphite, [0, -0.036, 0]),
    part(cylinder(0.05, 0.05, 0.013, 16), m.copper, [0, -0.063, 0]),
    ...[-1, 1].flatMap((s) => [
      part(rounded(0.031, axle + 0.053, 0.073, 0.014), amber, [s * 0.233, axle / 2 + 0.014, 0]),
      part(cylinder(0.05, 0.05, 0.02, 18), m.rubber, [s * 0.249, axle, 0], [0, 0, quarter]),
      part(cylinder(0.035, 0.035, 0.013, 14), m.aluminium, [s * 0.262, axle, 0], [0, 0, quarter]),
      part(cylinder(0.019, 0.019, 0.009, 6), m.rubber, [s * 0.27, axle, 0], [0, 0, quarter]),
      part(box(0.014, 0.092, 0.008), m.graphite, [s * 0.233, 0.092, 0.036]),
    ]),
    part(
      cable(
        [
          [-0.234, 0.212, -0.029],
          [-0.221, 0.118, -0.111],
          [-0.184, -0.035, -0.089],
          [-0.07, -0.088, -0.038],
          [-0.031, -0.212, -0.024],
        ],
        0.012,
      ),
      m.rubber,
    ),
    part(spring(0.036, 0.012, 0.139, 5), m.rubber, [0, -0.138, 0]),
    part(rounded(0.126, 0.169, 0.088, 0.018), petrol, [0, -0.287, 0]),
    part(rounded(0.137, 0.025, 0.102, 0.009), amber, [0, -0.361, 0]),
    part(
      new PlaneGeometry(0.096, 0.048),
      ballastPlate(m, inks, anisotropy, index),
      [0, -0.251, 0.045],
    ),
    groupOf([ledsOf(m, [m.ready, m.blue], 0.024, 0.006)], [0, -0.294, 0.045]),
    groupOf([ventOf(m, 0.088, 0.032, 3)], [0, -0.326, 0.045]),
    groupOf([ventOf(m, 0.085, 0.107, 6)], [0, -0.281, -0.045], [0, Math.PI, 0]),
  ]);
