import {
  DoubleSide,
  LatheGeometry,
  type Material,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Vector2,
} from 'three';

import { canvasOf, printGrain, textureOf } from '../kit/drawings';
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
import { lensOf } from './visor';

const sides = [-1, 1] as const;

const half = Math.PI / 2;

/** A deep green filter behind two rolled lips. The pivot passes through the ear caps. */
export const shieldOf = (materials: Materials) => {
  const { aluminium, steel, graphite, copper, rubber } = materials;
  const filter = new MeshPhysicalMaterial({
    color: '#063938',
    metalness: 0.18,
    roughness: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
    emissive: '#31cdee',
    emissiveIntensity: 0.06,
  });
  const shell = part(lensOf(0.536, 0.384, 0.294), graphite, [0, -0.008, 0]);
  const mask = groupOf(
    [
      shell,
      part(rounded(0.385, 0.155, 0.045, 0.022), rubber, [0, 0.034, 0.289]),
      part(rounded(0.358, 0.132, 0.019, 0.009), copper, [0, 0.034, 0.308]),
      part(rounded(0.345, 0.119, 0.017, 0.008), graphite, [0, 0.034, 0.314]),
      part(lensOf(0.311, 0.095, 0.012, 0.18), filter, [0, 0.034, 0.32]),
      ...Array.from({ length: 4 }, (_, i) =>
        part(
          rounded(0.012, 0.05, 0.009, 0.004),
          rubber,
          [0.035 + i * 0.029, -0.093, 0.289 - i * 0.002],
          [0, 0.08, -0.47],
        ),
      ),
      ...sides.flatMap((side) => [
        part(rounded(0.038, 0.192, 0.237, 0.018), graphite, [side * 0.253, 0, 0.133]),
        part(rounded(0.015, 0.08, 0.21, 0.007), rubber, [side * 0.275, 0, 0.103]),
        part(rounded(0.01, 0.018, 0.11, 0.005), copper, [side * 0.284, 0, 0.133]),
        part(cylinder(0.075, 0.075, 0.035, 24), steel, [side * 0.284, 0, 0], [0, 0, half]),
        part(ring(0.055, 0.008), copper, [side * 0.305, 0, 0], [0, half, 0]),
        part(cylinder(0.034, 0.034, 0.017, 6), graphite, [side * 0.308, 0, 0], [0, 0, half]),
        part(
          cylinder(0.009, 0.009, 0.008, 8),
          aluminium,
          [side * 0.207, 0.025, 0.271],
          [half, 0, 0],
        ),
      ]),
    ],
    [0, 0.2, -0.01],
    [-1.3, 0, 0],
  );

  return { shell, mask, filter };
};

/** Wrap the bib over the chest and let the hem hang clear of the hips. */
const bib = new PlaneGeometry(0.298, 0.224, 20, 6);

const seams = bib.getAttribute('position');

for (let index = 0; index < seams.count; index++) {
  const y = seams.getY(index);
  const x = seams.getX(index) * (1 - Math.max(0, y + 0.015) * 1.32);
  const across = x / 0.149;
  seams.setXYZ(index, x, y - 0.038, 0.159 - 0.018 * across ** 2 - 0.035 * across ** 4);
}

bib.computeVertexNormals();

/** A strap over a rounded shoulder, from the small of the back to the fastener on the bib. */
const shoulder = () => {
  const profile = [
    [-0.038, -0.135],
    [0.05, -0.136],
    [0.094, -0.12],
    [0.122, -0.093],
    [0.138, -0.056],
    [0.141, 0],
    [0.139, 0.056],
    [0.124, 0.097],
    [0.102, 0.125],
    [0.075, 0.144],
    [0.052, 0.153],
  ] as const;
  const strip = new PlaneGeometry(0.034, 0.48, 1, profile.length - 1);
  const positions = strip.getAttribute('position');
  profile.forEach(([y, z], index) => {
    positions.setXYZ(index * 2, -0.017, y, z);
    positions.setXYZ(index * 2 + 1, 0.017, y, z);
  });
  strip.computeVertexNormals();

  return strip;
};

const strap = shoulder();

/** The stitches follow the bib as it bends. The tools poke out over a rolled pocket lip. */
export const apronOf = (materials: Materials, serial: string, mono: string) => {
  const { leather, copper, steel, rubber } = materials;
  const hide = materials.surfaces.leather;
  const { canvas, context: c } = canvasOf(320, 240);
  c.fillStyle = '#b9693a';
  c.fillRect(0, 0, 320, 240);
  printGrain(c, hide.map);
  c.fillStyle = '#331b116e';
  c.beginPath();
  c.roundRect(54, 136, 207, 81, 13);
  c.fill();
  c.lineWidth = 3;
  c.strokeStyle = '#efb775';
  c.setLineDash([6, 5]);
  c.strokeRect(8, 9, 304, 222);
  c.strokeRect(62, 140, 191, 69);
  c.fillStyle = '#ffd297';
  c.font = `bold 40px ${mono}`;
  c.fillText(serial, 71, 65);
  const front = new MeshStandardMaterial({
    ...hide,
    map: textureOf(canvas, hide.map.anisotropy),
    roughness: 0.79,
  });

  return [
    part(bib, front),
    part(rounded(0.345, 0.036, 0.23, 0.018), leather, [0, -0.036, 0]),
    part(rounded(0.186, 0.013, 0.013, 0.006), leather, [0, -0.051, 0.16]),
    part(cylinder(0.012, 0.012, 0.054, 10), steel, [-0.061, -0.022, 0.154], [0, 0, 0.18]),
    part(cylinder(0.009, 0.009, 0.038, 8), copper, [-0.031, -0.031, 0.16]),
    part(ring(0.024, 0.005), steel, [0.05, 0.02, 0.159]),
    ...sides.flatMap((side) => [
      part(strap, leather, [side * 0.094, 0, 0]),
      part(rounded(0.036, 0.052, 0.01, 0.005), leather, [side * 0.094, 0.05, 0.152]),
      part(cylinder(0.013, 0.013, 0.009, 12), copper, [side * 0.094, 0.04, 0.157], [half, 0, 0]),
      part(rounded(0.047, 0.013, 0.021, 0.005), steel, [side * 0.094, 0.067, 0.145]),
      part(cylinder(0.074, 0.074, 0.022, 18), rubber, [0.06, 0.028 + side * 0.105, -0.2]),
    ]),
  ];
};

/** The socket wrench rides in the left pouch. Two spare bits fit the shorter one on the right. */
export const beltOf = (materials: Materials) => {
  const { steel, graphite, aluminium, rubber, leather, copper } = materials;
  const wrench = groupOf(
    [
      part(rounded(0.022, 0.103, 0.013, 0.006), steel, [0, -0.064, 0]),
      part(ring(0.022, 0.008), aluminium),
      part(rounded(0.006, 0.053, 0.003, 0.001), graphite, [0, -0.058, 0.007]),
    ],
    [-0.128, 0.053, 0.13],
    [-0.07, -0.3, 0.28],
  );

  return [
    part(rounded(0.366, 0.059, 0.294, 0.028), rubber, [0, -0.089, 0]),
    part(rounded(0.085, 0.045, 0.016, 0.008), steel, [0, -0.089, 0.151]),
    part(rounded(0.059, 0.024, 0.008, 0.004), graphite, [0, -0.089, 0.16]),
    part(box(0.026, 0.008, 0.006), copper, [-0.015, -0.089, 0.162]),
    wrench,
    ...sides.flatMap((side) => [
      part(
        rounded(0.091, 0.103, 0.06, 0.013),
        leather,
        [side * 0.121, -0.096, 0.124],
        [0, side * 0.32, 0],
      ),
      part(
        rounded(0.094, 0.033, 0.013, 0.006),
        leather,
        [side * 0.132, -0.069, 0.154],
        [0, side * 0.32, 0],
      ),
      part(
        cylinder(0.009, 0.009, 0.007, 12),
        copper,
        [side * 0.136, -0.072, 0.161],
        [half, 0, -side * 0.32],
      ),
      part(
        cylinder(0.012, 0.012, 0.071, 8),
        side > 0 ? copper : steel,
        [0.131 + side * 0.014, -0.02, 0.134],
        [0, 0, side * -0.1],
      ),
    ]),
  ];
};

/** Twin inspection lenses, on cranked arms that swing clear of the visor's widest point. */
export const gogglesOf = (materials: Materials) => {
  const { steel, copper, graphite, rubber } = materials;
  const tint = new MeshPhysicalMaterial({
    color: '#289fb6',
    metalness: 0.1,
    roughness: 0.16,
    clearcoat: 0.75,
    transparent: true,
    opacity: 0.27,
    depthWrite: false,
  });

  return groupOf(
    [
      part(rounded(0.065, 0.019, 0.022, 0.009), copper, [0, 0.013, 0.26]),
      ...sides.flatMap((side) => [
        part(cylinder(0.044, 0.044, 0.016, 16), copper, [side * 0.303, 0, 0], [0, 0, half]),
        part(cylinder(0.024, 0.024, 0.012, 6), graphite, [side * 0.312, 0, 0], [0, 0, half]),
        part(rounded(0.02, 0.03, 0.126, 0.009), graphite, [side * 0.301, 0, 0.061]),
        part(
          rounded(0.019, 0.027, 0.175, 0.009),
          rubber,
          [side * 0.256, 0, 0.185],
          [0, -side * 0.57, 0],
        ),
        part(rounded(0.087, 0.025, 0.021, 0.01), steel, [side * 0.174, 0, 0.257]),
        part(rounded(0.031, 0.037, 0.029, 0.013), graphite, [side * 0.155, 0, 0.258]),
        part(ring(0.068, 0.011), rubber, [side * 0.083, 0, 0.251]),
        part(ring(0.068, 0.009), copper, [side * 0.083, 0, 0.264]),
        part(ring(0.06, 0.005), graphite, [side * 0.083, 0, 0.268]),
        part(cylinder(0.059, 0.059, 0.004, 28), tint, [side * 0.083, 0, 0.268], [half, 0, 0]),
      ]),
    ],
    [0, 0.198, -0.006],
    [-0.67, 0, 0],
  );
};

/** A hi-vis vest with reflective tape over the shoulders and a loop for a carpenter's pencil. */
export const vestOf = (materials: Materials, safety: string) => {
  const { graphite, aluminium, copper, steel } = materials;
  const vest = new MeshStandardMaterial({
    ...materials.surfaces.linen,
    color: safety,
    roughness: 0.84,
  });
  const reflector = new MeshStandardMaterial({
    color: '#edf0db',
    metalness: 0.38,
    roughness: 0.48,
    emissive: '#b9d3bd',
    emissiveIntensity: 0.18,
  });

  return [
    part(rounded(0.35, 0.214, 0.3, 0.075), vest, [0, -0.006, 0]),
    part(rounded(0.354, 0.03, 0.303, 0.012), reflector, [0, -0.058, 0]),
    part(rounded(0.341, 0.018, 0.279, 0.008), graphite, [0, -0.105, 0]),
    part(rounded(0.014, 0.165, 0.009, 0.004), graphite, [0, -0.024, 0.151]),
    part(box(0.005, 0.16, 0.004), steel, [0, -0.024, 0.155]),
    part(rounded(0.014, 0.031, 0.008, 0.004), copper, [0, 0.038, 0.158]),
    part(cylinder(0.009, 0.009, 0.092, 6), graphite, [-0.067, 0.02, 0.154], [0, 0, -0.15]),
    part(cylinder(0.003, 0.009, 0.02, 6), copper, [-0.059, 0.074, 0.154], [0, 0, -0.15]),
    part(rounded(0.081, 0.021, 0.018, 0.007), vest, [-0.071, -0.005, 0.158]),
    part(ring(0.025, 0.005), aluminium, [0.05, 0.02, 0.153]),
    ...sides.flatMap((side) => {
      const at = side * 0.098;
      const sleeve = part(strap, vest, [at, 0, 0]);
      sleeve.scale.set(1.87, 1.03, 1.03);
      const tape = part(strap, reflector, [at, 0, 0]);
      tape.scale.set(0.72, 1.06, 1.05);

      return [
        sleeve,
        tape,
        part(rounded(0.064, 0.109, 0.017, 0.008), vest, [at, 0.01, 0.149]),
        part(box(0.025, 0.11, 0.008), reflector, [at, 0.012, 0.157]),
      ];
    }),
  ];
};

/** The head mirror has a shallow polished dish with the night lamp in its centre. */
export const mirrorOf = (materials: Materials, lens: Material) => {
  const { graphite, aluminium, steel, rubber } = materials;
  const dish = new LatheGeometry(
    [
      new Vector2(0.018, 0),
      new Vector2(0.037, 0.001),
      new Vector2(0.055, 0.005),
      new Vector2(0.076, 0.014),
      new Vector2(0.081, 0.014),
    ].reverse(),
    32,
  );

  return groupOf(
    [
      part(rounded(0.037, 0.063, 0.09, 0.018), graphite, [0, 0.009, -0.058]),
      part(cylinder(0.084, 0.062, 0.03, 32), graphite, [0, 0, -0.011], [half, 0, 0]),
      part(dish, aluminium, [0, 0, 0.006], [half, 0, 0]),
      part(ring(0.082, 0.008), steel, [0, 0, 0.014]),
      part(ring(0.075, 0.003), rubber, [0, 0, 0.019]),
      part(ring(0.022, 0.007), graphite, [0, 0, 0.01]),
      part(cylinder(0.017, 0.017, 0.01, 20), lens, [0, 0, 0.013], [half, 0, 0]),
    ],
    [0.094, 0.381, 0.192],
    [-0.29, 0.16, 0],
  );
};

/** The stethoscope loops behind the neck, with a diaphragm on one end and two ear tips on the other. */
export const stethoscopeOf = (materials: Materials) => {
  const { aluminium, graphite, steel, rubber, blue, shell } = materials;
  const tube = cable(
    [
      [-0.093, -0.016, 0.17],
      [-0.125, 0.065, 0.13],
      [-0.116, 0.128, 0.065],
      [-0.095, 0.146, -0.029],
      [0, 0.138, -0.095],
      [0.095, 0.146, -0.029],
      [0.122, 0.123, 0.068],
      [0.13, 0.062, 0.129],
      [0.117, 0.005, 0.151],
    ],
    0.011,
  );
  const diaphragm = groupOf(
    [
      part(cylinder(0.043, 0.036, 0.022, 22), steel, [0, 0, 0], [half, 0, 0]),
      part(cylinder(0.033, 0.033, 0.01, 20), shell, [0, 0, 0.012], [half, 0, 0]),
      part(ring(0.036, 0.005), graphite, [0, 0, 0.015]),
      part(box(0.037, 0.012, 0.002), blue, [0, 0, 0.018]),
      part(box(0.012, 0.037, 0.002), blue, [0, 0, 0.019]),
    ],
    [-0.084, -0.038, 0.17],
    [-0.11, -0.18, 0.16],
  );

  return [
    part(tube, rubber),
    part(cylinder(0.015, 0.015, 0.03, 14), aluminium, [-0.102, 0.002, 0.164], [-0.33, 0, 0.34]),
    part(ring(0.025, 0.004), aluminium, [0.05, 0.02, 0.151]),
    diaphragm,
    part(ball(0.014), aluminium, [0.117, 0.005, 0.151]),
    ...sides.flatMap((side) => {
      const x = 0.113 + side * 0.03;
      const fork = cable(
        [
          [0.117, 0.005, 0.151],
          [x, -0.029, 0.151],
          [x - 0.007, -0.058, 0.148],
          [x - 0.009 - side * 0.012, -0.066, 0.15],
        ],
        0.006,
      );

      return [
        part(fork, steel),
        part(ball(0.011), rubber, [x - 0.009 - side * 0.012, -0.066, 0.15]),
      ];
    }),
  ];
};

const coats = new WeakMap<Materials, MeshStandardMaterial>();

/** Paint the plackets, brass fasteners and welt pockets on the leather so they follow every fold. */
export const coatOf = (materials: Materials) => {
  const known = coats.get(materials);
  if (known !== undefined) return known;

  const leather = materials.surfaces.leather;
  const { canvas, context: c } = canvasOf(768, 256);
  c.fillStyle = '#383746';
  c.fillRect(0, 0, 768, 256);
  c.fillStyle = '#242530';
  c.fillRect(0, 75, 768, 24);
  c.fillRect(0, 244, 768, 12);

  for (const side of sides) {
    c.save();

    if (side === -1) {
      c.translate(768, 0);
      c.scale(-1, 1);
    }

    c.fillStyle = '#21222b';
    c.fillRect(0, 0, 36, 256);
    c.fillStyle = '#57596a';
    c.fillRect(1, 0, 4, 256);
    c.fillRect(36, 0, 2, 256);
    c.strokeStyle = '#aa937b';
    c.lineWidth = 1.4;
    c.setLineDash([4, 4]);
    c.strokeRect(9, -4, 375, 251);
    c.strokeRect(33, -8, 492, 251);
    c.strokeStyle = '#756d70';
    c.strokeRect(44, 80, 340, 14);

    for (const y of [29, 84, 139, 194]) {
      c.fillStyle = '#13161c';
      c.beginPath();
      c.arc(21, y, 7.5, 0, 2 * Math.PI);
      c.fill();
      c.fillStyle = '#c89853';
      c.beginPath();
      c.arc(21, y - 1, 5.5, 0, 2 * Math.PI);
      c.fill();
      c.fillStyle = '#ffe9bc';
      c.fillRect(18, y - 5, 5, 2);
    }

    c.translate(82, 117);
    c.rotate(0.54);
    c.fillStyle = '#161621';
    c.fillRect(-29, 0, 65, 8);
    c.fillStyle = '#5b5b6b';
    c.fillRect(-29, -3, 65, 3);
    c.restore();
  }

  printGrain(c, leather.map);

  const coat = new MeshStandardMaterial({
    ...leather,
    map: textureOf(canvas, leather.map.anisotropy),
    side: DoubleSide,
    roughness: 0.5,
    metalness: 0.1,
  });
  coats.set(materials, coat);

  return coat;
};
