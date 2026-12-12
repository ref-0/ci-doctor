import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  InstancedMesh,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';

import { canvasOf, printGrain, textureOf } from '../kit/drawings';
import { tiled } from '../kit/surfaces';
import type { Inks } from '../kit/inks';
import {
  apart,
  ball,
  box,
  cable,
  cylinder,
  groupOf,
  light,
  type Materials,
  onePass,
  part,
  pistonBetween,
  ring,
  rounded,
  spring,
} from '../kit/parts';
import {
  butcherBlock,
  matSurface,
  pegboard,
  printBed,
  scorchedPlate,
  surfaceOf,
} from './bench-art';
import { blow, type Prop, wispsOf } from './props-model';

/** The workbenches the robots build upgrades at, each fitted out for its own trade. */
export type BenchKind = 'welding' | 'electronics' | 'assembly' | 'printing';

/** Every kind of bench, in the order the workshop sets them out. */
export const benchKinds: ReadonlyArray<BenchKind> = [
  'welding',
  'electronics',
  'assembly',
  'printing',
];

/**
 * What a bench is built with: the materials and inks, how sharp a canvas stays at a slant, its
 * half width and depth, how high its top stands, and its status lamp, which the scene lights.
 */
export interface BenchKit {
  readonly materials: Materials;
  readonly inks: Inks;
  readonly anisotropy: number;
  readonly halfWidth: number;
  readonly halfDepth: number;
  readonly top: number;
  readonly lamp: MeshStandardMaterial;
}

/**
 * A bench as built, about its middle on the floor, its front toward +z: its parts, how they move
 * each frame from the clock, how hard a robot works at it, 0 to 1, and the step's length, and the
 * toy on it the visitor can poke.
 */
export interface Bench {
  readonly parts: ReadonlyArray<Object3D>;
  readonly animate: (time: number, working: number, seconds: number) => void;
  readonly toy: Prop['toy'];
}

/** A bench as the station shows it: as built, with a light that chases along its front when the visitor pokes it. */
export interface PokedBench extends Bench {
  readonly poke: () => void;
}

/** A point in a bench's own space. */
type At = readonly [number, number, number];

/** A painted or plain material of the bench's own. */
const paintWith =
  ({ surfaces }: Materials) =>
  (color: string, roughness = 0.5, metalness = 0.25) =>
    new MeshStandardMaterial({
      ...(metalness > 0.6 ? surfaces.brushed : surfaces.enamel),
      color,
      roughness,
      metalness,
    });

/** A glowing material: dark until lit, then its colour at `strength`. */
const glowOf = (color: string, strength: number, base = '#1a1410') =>
  new MeshStandardMaterial({
    color: base,
    emissive: color,
    emissiveIntensity: strength,
    roughness: 0.4,
    metalness: 0.2,
  });

/** A cable or hose through points, round in section, smoothed between them. */
const cableOf = (points: ReadonlyArray<At>, radius: number, material: Material) => {
  const curve = new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z)));
  const mesh = part(new TubeGeometry(curve, points.length * 12, radius, 8, false), material);
  mesh.castShadow = false;

  return mesh;
};

/** A flat canvas-faced card lying face up, `width` by `depth`. */
const decalOf = (
  material: Material,
  [width, depth]: readonly [number, number],
  at: At,
  turn = 0,
) => {
  const mesh = part(new PlaneGeometry(width, depth), material, at, [-Math.PI / 2, 0, turn]);
  mesh.castShadow = false;

  return mesh;
};

/** A canvas as a material, lit by the room or glowing on its own. */
const canvasMaterial = (canvas: HTMLCanvasElement, anisotropy: number, glow = 0) => {
  const map = textureOf(canvas, anisotropy);

  return new MeshStandardMaterial({
    map,
    emissiveMap: glow > 0 ? map : null,
    emissive: glow > 0 ? '#ffffff' : '#000000',
    emissiveIntensity: glow,
    roughness: 0.6,
    metalness: 0.05,
  });
};

/** The status beacon on a bench's tallest part: a short dark post with the lamp in a dome on top. */
const beaconOf = (materials: Materials, lamp: MeshStandardMaterial, at: At) =>
  groupOf(
    [
      part(cylinder(0.04, 0.045, 0.03, 18), materials.graphite, [0, 0.015, 0]),
      part(cylinder(0.03, 0.03, 0.045, 18), lamp, [0, 0.052, 0]),
      part(new SphereGeometry(0.03, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), lamp, [0, 0.074, 0]),
    ],
    at,
  );

/** A hex nut, lying flat. */
const nutOf = (materials: Materials, [x, y, z]: At, turn: number) =>
  groupOf(
    [
      part(cylinder(0.024, 0.024, 0.018, 6), materials.steel),
      part(cylinder(0.011, 0.011, 0.02, 12), materials.rubber),
    ],
    [x, y + 0.009, z],
    [0, turn, 0],
  );

/**
 * The frame every bench shares, as a robot's workstation: four hydraulic legs, each a dark
 * anodised sleeve on a rubber-padded foot with a chrome rod out of a lit collar, sprung like a
 * coilover under the top; a gas strut braced across each end; the bench's top on them in its own
 * material; an apron front and back under the top with the status strip along the front and a
 * blue edge-lit line under it; a shelf low down for stock, edge-lit along its front; and a power
 * strip on it with a lit switch, its cable running up a back leg into the apron. Nothing on it
 * moves, so its station bakes it with the rest of what stays still.
 */
const frameOf = (kit: BenchKit, slab: Material) => {
  const { materials, halfWidth, halfDepth, top, lamp } = kit;
  const paintOf = paintWith(materials);
  const [legX, legZ] = [halfWidth - 0.08, halfDepth - 0.08];
  const strip = paintOf('#d9d6ce', 0.55, 0.05);
  const sleeve = (top - 0.07) * 0.5;
  const legs = [-1, 1].flatMap((sx) =>
    [-1, 1].map((sz) =>
      groupOf(
        [
          part(cylinder(0.044, 0.05, 0.02, 14), materials.rubber, [0, 0.01, 0]),
          part(rounded(0.08, 0.016, 0.08, 0.006), materials.steel, [0, 0.026, 0]),
          part(rounded(0.056, sleeve, 0.056, 0.012), materials.graphite, [
            0,
            0.034 + sleeve / 2,
            0,
          ]),
          part(cylinder(0.032, 0.032, 0.014, 14), materials.trim, [0, 0.034 + sleeve + 0.007, 0]),
          part(cylinder(0.016, 0.016, top - sleeve - 0.1, 12), materials.chrome, [
            0,
            0.034 + sleeve + (top - sleeve - 0.1) / 2,
            0,
          ]),
          part(spring(0.03, 0.007, (top - sleeve - 0.12) * 0.7, 5), materials.steel, [
            0,
            top - 0.07 - (top - sleeve - 0.12) * 0.35,
            0,
          ]),
          part(rounded(0.07, 0.02, 0.07, 0.006), materials.graphite, [0, top - 0.07, 0]),
        ],
        [sx * legX, 0, sz * legZ],
      ),
    ),
  );
  const struts = [-1, 1].map((sx) =>
    pistonBetween(
      materials,
      [sx * legX, 0.1, -legZ + 0.04],
      [sx * legX, top - 0.12, legZ - 0.06],
      0.014,
    ),
  );

  return [
    groupOf([
      ...legs,
      ...struts,
      part(rounded(halfWidth * 2 - 0.02, 0.06, halfDepth * 2 - 0.02, 0.018), slab, [
        0,
        top - 0.03,
        0,
      ]),
      part(box(halfWidth * 2 - 0.2, 0.07, 0.03), materials.graphite, [0, top - 0.095, legZ]),
      part(box(halfWidth * 2 - 0.2, 0.07, 0.03), materials.graphite, [0, top - 0.095, -legZ]),
      part(rounded(halfWidth * 2 - 0.36, 0.016, 0.012, 0.005), lamp, [
        0,
        top - 0.095,
        legZ + 0.019,
      ]),
      part(box(halfWidth * 2 - 0.22, 0.012, 0.008), materials.trim, [0, top - 0.128, legZ + 0.016]),
      part(
        rounded(halfWidth * 2 - 0.12, 0.02, halfDepth * 2 - 0.12, 0.008),
        materials.graphite,
        [0, 0.13, 0],
      ),
      part(box(halfWidth * 2 - 0.16, 0.01, 0.008), materials.trim, [0, 0.13, halfDepth - 0.058]),
      part(rounded(0.3, 0.03, 0.06, 0.012), strip, [-halfWidth + 0.3, 0.155, -halfDepth + 0.16]),
      part(box(0.03, 0.012, 0.02), glowOf('#ff5a3a', 1.6), [
        -halfWidth + 0.2,
        0.172,
        -halfDepth + 0.16,
      ]),
      part(
        cable(
          [
            [-halfWidth + 0.45, 0.155, -halfDepth + 0.16],
            [-halfWidth + 0.5, 0.2, -legZ - 0.03],
            [-legX + 0.04, 0.3, -legZ - 0.035],
            [-legX + 0.06, top - 0.13, -legZ - 0.03],
          ],
          0.01,
        ),
        materials.rubber,
      ),
    ]),
  ];
};

/** Numbering follows the row of hatch controls. The same colour is baked into the corner guards. */
const department = {
  welding: { name: 'WELDING', colour: '#ff9834' },
  electronics: { name: 'ELECTRONICS', colour: '#55d4c1' },
  assembly: { name: 'ASSEMBLY', colour: '#6daafd' },
  printing: { name: '3D PRINT', colour: '#ff6749' },
} as const;

/** The enamel drawer front and the graduated rule on the leading edge share one printed sheet. */
const benchTrim = (kind: BenchKind, kit: BenchKit) => {
  const { materials: m, inks, anisotropy, top, halfDepth, halfWidth } = kit;
  const { name, colour } = department[kind];
  const serial = '0' + String(benchKinds.indexOf(kind) + 1);
  const accent = paintWith(m)(colour, 0.47, 0.23);
  const dark = '#15232c';
  const { canvas, context: c } = canvasOf(896, 192);
  c.fillStyle = dark;
  c.fillRect(0, 0, 896, 192);
  c.fillStyle = colour;
  c.fillRect(0, 0, 198, 128);
  c.fillRect(860, 0, 36, 128);
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = dark;
  c.font = `900 109px ${inks.sans}`;
  c.fillText(serial, 98, 74);
  c.fillStyle = '#fff5de';
  c.font = `800 79px ${inks.sans}`;
  c.fillText(name, 528, 70, 586);
  c.fillStyle = colour;
  c.fillRect(0, 132, 896, 7);
  c.font = `700 18px ${inks.mono}`;

  for (let i = 0; i <= 100; i++) {
    const x = 27 + i * 8.42;
    const major = i % 10 === 0;
    c.fillStyle = major ? colour : '#f1eee7';
    c.fillRect(x, 140, major ? 3 : 1.5, major ? 24 : i % 5 === 0 ? 19 : 11);

    if (major) c.fillText(String(i), x, 178);
  }

  printGrain(c, m.surfaces.enamel.map);
  const markings = new MeshStandardMaterial({
    ...m.surfaces.enamel,
    map: textureOf(canvas, anisotropy),
    roughness: 0.54,
    metalness: 0.12,
  });
  const patch = (width: number, height: number, lo: number, hi: number) => {
    const plane = new PlaneGeometry(width, height);
    const uv = plane.getAttribute('uv');

    for (let i = 0; i < uv.count; i++) uv.setY(i, lo + (hi - lo) * uv.getY(i));

    return plane;
  };

  const front = halfDepth - 0.041;
  const edge = top + (kind === 'printing' ? 0.015 : 0.001);
  const width = halfWidth * 2;
  const rule = part(
    patch(width - 0.201, 0.046, 0, 0.315),
    markings,
    [0, edge, halfDepth - 0.038],
    [-Math.PI / 2, 0, 0],
  );
  rule.castShadow = false;
  const drawer = groupOf(
    [
      part(rounded(0.731, 0.15, 0.535, 0.014), m.graphite, [0, 0, -0.269]),
      part(rounded(0.715, 0.14, 0.033, 0.009), m.rubber),
      part(patch(0.668, 0.1, 0.341, 0.998), markings, [0, 0, 0.018]),
      part(box(0.65, 0.012, 0.031), m.aluminium, [0, 0.061, 0.024]),
      ...[-1, 1].map((s) =>
        part(
          cylinder(0.008, 0.008, 0.009, 6),
          m.steel,
          [s * 0.345, -0.04, 0.017],
          [Math.PI / 2, 0, 0],
        ),
      ),
    ],
    [-0.288, 0.215, front],
  );

  return groupOf([
    drawer,
    rule,
    part(box(width - 0.035, 0.016, 0.031), m.rubber, [0, top - 0.054, halfDepth - 0.026]),
    part(box(width - 0.135, 0.012, 0.006), accent, [0, top - 0.039, halfDepth - 0.009]),
    ...[-1, 1].flatMap((s) => [
      part(rounded(0.089, 0.078, 0.116, 0.015), accent, [
        s * (halfWidth - 0.048),
        top - 0.034,
        halfDepth - 0.054,
      ]),
      part(cylinder(0.015, 0.015, 0.009, 8), m.steel, [
        s * (halfWidth - 0.046),
        top + 0.006,
        halfDepth - 0.05,
      ]),
      part(box(0.032, 0.023, halfDepth * 2 - 0.168), m.graphite, [
        s * (halfWidth - 0.011),
        top - 0.044,
        0,
      ]),
      part(rounded(0.095, 0.065, 0.088, 0.012), accent, [
        s * (halfWidth - 0.08),
        0.105,
        halfDepth - 0.08,
      ]),
      part(box(0.05, 0.011, 0.005), m.rubber, [s * (halfWidth - 0.08), 0.1, halfDepth - 0.034]),
    ]),
  ]);
};

/**
 * Sparks thrown off hot metal: small glowing beads that fly out, fall, bounce once on the bench's
 * top and die out. `burst` throws a handful from a point.
 */
const sparksOf = (top: number) => {
  const material = new MeshStandardMaterial({
    color: '#ffcf7a',
    emissive: '#ffb347',
    emissiveIntensity: 6,
  });
  const geometry = ball(0.007);
  const beads = Array.from({ length: 22 }, () => {
    const mesh = new Mesh(geometry, material);
    mesh.visible = false;

    return { mesh, velocity: new Vector3(), life: 0 };
  });
  let next = 0;

  const burst = (from: At, count: number, speed: number) => {
    for (let index = 0; index < count; index++) {
      const bead = beads[next];
      next = (next + 1) % beads.length;

      if (bead === undefined) continue;

      const angle = Math.random() * Math.PI * 2;
      const out = speed * (0.4 + Math.random() * 0.6);
      bead.mesh.position.set(...from);
      bead.velocity.set(
        Math.cos(angle) * out,
        speed * (0.6 + Math.random()),
        Math.sin(angle) * out,
      );
      bead.life = 0.5 + Math.random() * 0.5;
      bead.mesh.visible = true;
    }
  };

  const step = (seconds: number) => {
    beads.forEach((bead) => {
      if (bead.life <= 0) return;

      bead.life -= seconds;
      bead.velocity.y -= 9 * seconds;
      bead.mesh.position.addScaledVector(bead.velocity, seconds);

      if (bead.mesh.position.y < top && bead.velocity.y < 0) {
        bead.mesh.position.y = top;
        bead.velocity.set(bead.velocity.x * 0.4, -bead.velocity.y * 0.3, bead.velocity.z * 0.4);
      }

      bead.mesh.visible = bead.life > 0;
      bead.mesh.scale.setScalar(Math.max(0.3, bead.life * 1.6));
    });
  };

  return { meshes: beads.map((bead) => bead.mesh), burst, step };
};

/**
 * The welding bench: a dark steel top with a heat-tinted plate on it and two plates clamped
 * together on that, their seam half welded and glowing while a robot welds it; amber welding
 * curtains on a frame at its left end, lit from behind by the arc; red and green gas bottles
 * chained to a post at its right end, their hoses running to a torch on the top; a welding helmet
 * at the front corner and a box of rods on the shelf below. Poked, the seam throws sparks.
 */
const welding = (kit: BenchKit): Bench => {
  const { materials, halfWidth, halfDepth, top, lamp } = kit;
  const paintOf = paintWith(materials);
  const steelTop = paintOf('#626970', 0.47, 0.8);
  const plate = surfaceOf(materials.surfaces.brushed, [616, 400], scorchedPlate, {
    roughness: 0.5,
    metalness: 0.7,
  });
  const seam = glowOf('#ff8a3a', 0.3, '#2a1c14');
  const hot = glowOf('#fff1c8', 0, '#3a2a1a');
  const curtain = new MeshStandardMaterial({
    ...materials.surfaces.enamel,
    color: '#e08a2c',
    emissive: '#ff7a1a',
    emissiveIntensity: 0.06,
    transparent: true,
    opacity: 0.62,
    roughness: 0.55,
    side: DoubleSide,
    ...onePass,
    depthWrite: false,
  });
  const [red, green] = [paintOf('#b3261f', 0.4, 0.35), paintOf('#2f7a3a', 0.4, 0.35)];
  const clampPaint = paintOf('#c23a24', 0.45, 0.3);
  const sparks = sparksOf(0.012);
  const end = halfWidth - 0.1;

  const curtainFrame = groupOf(
    [
      ...[-1, 1].map((side) =>
        part(cylinder(0.012, 0.012, 0.8, 10), materials.steel, [0, 0.4, side * (halfDepth - 0.08)]),
      ),
      part(
        cylinder(0.01, 0.01, halfDepth * 2 - 0.14, 10),
        materials.steel,
        [0, 0.79, 0],
        [Math.PI / 2, 0, 0],
      ),
      ...[0, 1, 2, 3].map((strip) => {
        const mesh = part(
          new PlaneGeometry(0.2, 0.7),
          curtain,
          [0.004 * (strip % 2), 0.43, -halfDepth + 0.17 + strip * 0.165],
          [0, Math.PI / 2 + (strip % 2 === 0 ? 0.05 : -0.05), 0],
        );
        mesh.castShadow = false;

        return mesh;
      }),
      beaconOf(materials, lamp, [0, 0.8, halfDepth - 0.08]),
    ],
    [-end, top, 0],
  );

  const bottle = (paint: Material, z: number) =>
    groupOf(
      [
        part(cylinder(0.055, 0.055, 0.42, 20), paint, [0, 0.21, 0]),
        part(cylinder(0.061, 0.063, 0.036, 18), materials.rubber, [0, 0.018, 0]),
        part(cylinder(0.056, 0.056, 0.068, 20), materials.shell, [0, 0.355, 0]),
        part(box(0.052, 0.026, 0.005), paint, [0, 0.355, 0.056]),
        part(box(0.008, 0.018, 0.007), materials.shell, [0, 0.355, 0.056]),
        part(
          cylinder(0.037, 0.038, 0.019, 20),
          materials.copper,
          [-0.035, 0.512, 0.026],
          [Math.PI / 2, 0, 0],
        ),
        part(
          cylinder(0.029, 0.029, 0.005, 20),
          materials.shell,
          [-0.035, 0.512, 0.037],
          [Math.PI / 2, 0, 0],
        ),
        part(box(0.005, 0.022, 0.004), materials.rubber, [-0.03, 0.52, 0.041], [0, 0, -0.51]),
        part(
          new SphereGeometry(0.055, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          paint,
          [0, 0.42, 0],
        ),
        part(cylinder(0.014, 0.018, 0.05, 12), materials.steel, [0, 0.49, 0]),
        part(ring(0.022, 0.005), materials.steel, [0, 0.52, 0], [Math.PI / 2, 0, 0]),
        part(
          cylinder(0.02, 0.02, 0.016, 16),
          materials.aluminium,
          [0.03, 0.48, 0.02],
          [Math.PI / 2, 0, 0],
        ),
        part(ring(0.058, 0.005), materials.steel, [0, 0.3, 0], [Math.PI / 2, 0, 0]),
      ],
      [end - 0.04, top, z],
    );

  const hotBead = apart(part(ball(0.016), hot, [0, 0.026, 0]));
  const workpiece = groupOf(
    [
      part(rounded(0.3, 0.018, 0.2, 0.004), materials.steel, [-0.16, 0.009, 0]),
      part(rounded(0.3, 0.018, 0.2, 0.004), materials.steel, [0.16, 0.009, 0]),
      part(rounded(0.024, 0.02, 0.2, 0.008), seam, [0, 0.014, 0]),
      ...Array.from({ length: 10 }, (_, i) =>
        part(
          cylinder(0.01, 0.011, 0.005, 10),
          materials.copper,
          [0, 0.024, -0.087 + i * 0.016],
          [0.3, 0, 0],
        ),
      ),
      ...[-1, 1].flatMap((s) => [
        part(box(0.063, 0.022, 0.065), clampPaint, [s * 0.284, 0.028, -0.028]),
        part(cylinder(0.012, 0.012, 0.058, 10), materials.steel, [s * 0.284, 0.056, -0.028]),
        part(box(0.099, 0.019, 0.029), materials.graphite, [s * 0.262, 0.085, -0.028]),
        part(cylinder(0.019, 0.018, 0.057, 12), materials.steel, [s * 0.223, 0.048, -0.028]),
        part(box(0.013, 0.03, 0.056), clampPaint, [s * 0.287, 0.101, -0.012], [0.59, 0, 0]),
      ]),
      hotBead,
      ...sparks.meshes,
    ],
    [-0.08, top + 0.006, 0.02],
  );

  const clamp = groupOf(
    [
      part(
        ring(0.05, 0.012, Math.PI * 1.3),
        clampPaint,
        [0, 0, 0],
        [0, Math.PI / 2, Math.PI * 0.35],
      ),
      part(cylinder(0.008, 0.008, 0.12, 10), materials.steel, [0, -0.02, 0.04]),
      part(cylinder(0.006, 0.006, 0.08, 8), materials.steel, [0, -0.08, 0.04], [0, 0, Math.PI / 2]),
    ],
    [0.2, top + 0.02, halfDepth - 0.06],
  );

  const helmet = groupOf(
    [
      part(rounded(0.16, 0.13, 0.13, 0.05), materials.graphite, [0, 0, 0]),
      part(rounded(0.139, 0.077, 0.02, 0.01), materials.rubber, [0, 0.011, 0.057]),
      part(rounded(0.112, 0.048, 0.009, 0.004), paintOf('#28796d', 0.12, 0.47), [0, 0.011, 0.069]),
      part(box(0.115, 0.012, 0.052), clampPaint, [0, 0.054, 0.054]),
      ...[-1, 1].map((s) =>
        part(
          cylinder(0.021, 0.021, 0.017, 12),
          materials.copper,
          [s * 0.075, 0.012, 0.008],
          [0, 0, Math.PI / 2],
        ),
      ),
    ],
    [-halfWidth + 0.268, top + 0.068, halfDepth - 0.197],
    [0, 0.56, 0],
  );

  const torch = groupOf(
    [
      part(cylinder(0.012, 0.014, 0.12, 12), materials.rubber, [0, 0, 0], [0, 0, Math.PI / 2]),
      part(
        cylinder(0.006, 0.01, 0.07, 10),
        paintOf('#b58a3a', 0.35, 0.8),
        [-0.09, 0.008, 0],
        [0, 0, Math.PI / 2 - 0.3],
      ),
    ],
    [0.43, top + 0.014, 0.068],
    [0, 0.4, 0],
  );

  const parts = [
    ...frameOf(kit, steelTop),
    decalOf(plate, [0.92, 0.6], [-0.08, top + 0.002, 0]),
    workpiece,
    clamp,
    curtainFrame,
    bottle(red, -0.22),
    bottle(green, -0.08),
    part(box(0.02, 0.44, 0.03), materials.graphite, [end - 0.04, top + 0.22, -0.3]),
    cableOf(
      [
        [end - 0.04, top + 0.5, -0.2],
        [end + 0.02, top + 0.3, -0.05],
        [0.56, top + 0.022, 0.036],
        [0.482, top + 0.014, 0.043],
      ],
      0.008,
      paintOf('#8f231c', 0.8, 0),
    ),
    cableOf(
      [
        [end - 0.04, top + 0.5, -0.06],
        [end - 0.02, top + 0.28, 0.06],
        [0.558, top + 0.022, 0.108],
        [0.482, top + 0.014, 0.056],
      ],
      0.008,
      paintOf('#2a6b33', 0.8, 0),
    ),
    torch,
    helmet,
    part(rounded(0.32, 0.08, 0.14, 0.01), paintOf('#c9a13a', 0.5, 0.2), [
      0.279,
      0.18,
      halfDepth - 0.138,
    ]),
    part(cylinder(0.08, 0.07, 0.14, 18), materials.steel, [0.542, 0.21, halfDepth - 0.15]),
  ];

  let flare = 0;

  return {
    parts,
    animate: (time, working, seconds) => {
      const flicker = 0.55 + 0.45 * Math.sin(time * 47) * Math.sin(time * 31 + 1.3);
      const arc = working > 0.3 ? working * flicker : 0;
      flare = Math.max(0, flare - seconds * 1.4);
      seam.emissiveIntensity = 0.25 + working * 1.4 + flare * 3;
      hot.emissiveIntensity = arc * 7 + flare * 6;
      curtain.emissiveIntensity = 0.06 + arc * 0.9 + flare * 0.5;

      hotBead.position.z = Math.sin(time * 0.7) * 0.08;

      if (arc > 0.4 && Math.random() < seconds * 18)
        sparks.burst([0, 0.03, hotBead.position.z], 2, 0.9);
      sparks.step(seconds);
    },
    toy: {
      object: workpiece,
      words: 'A weld, half done. Poke it for sparks',
      poke: () => {
        flare = 1;
        sparks.burst([0, 0.03, hotBead.position.z], 16, 1.4);
      },
    },
  };
};

/** A circuit board: green, with gold traces, pads and white marks. */
const boardSurface = (context: CanvasRenderingContext2D, width: number, height: number) => {
  context.fillStyle = '#185d4b';
  context.fillRect(0, 0, width, height);
  context.strokeStyle = '#dfa958';
  context.lineWidth = 2.5;
  context.lineJoin = 'round';

  // Fan each pin out at 45 degrees to a plated via at the edge of the board.
  for (const side of [-1, 1]) {
    for (let pin = 0; pin < 8; pin += 1) {
      const x = width / 2 + side * 46;
      const y = height / 2 + (pin - 3.5) * 13;
      const exit = height / 2 + (pin - 3.5) * 21;
      const turn = x + (42 - Math.abs(exit - y)) * side;
      const pad = width / 2 + side * 108;
      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(turn, y);
      context.lineTo(turn + side * Math.abs(exit - y), exit);
      context.lineTo(pad, exit);
      context.stroke();
      context.fillStyle = '#f6d07f';
      context.fillRect(x - 6, y - 3.5, 12, 7);
      context.beginPath();
      context.arc(pad, exit, 6, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#152d2c';
      context.beginPath();
      context.arc(pad, exit, 2.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  context.strokeStyle = '#f5f4cd';
  context.strokeRect(width / 2 - 37, height / 2 - 57, 74, 114);
  context.fillStyle = '#f5f4cd';
  context.fillRect(width / 2 - 34, 25, 8, 8);
  context.font = 'bold 13px monospace';
  context.fillText('U1', width / 2 - 18, 35);
};

/** An oscilloscope's screen behind its trace: a dark green grid of eight by six, its middle lines brighter. */
const scopeGrid = (context: CanvasRenderingContext2D, width: number, height: number) => {
  context.fillStyle = '#03120a';
  context.fillRect(0, 0, width, height);

  for (let column = 1; column < 8; column++) {
    context.fillStyle = column === 4 ? 'rgba(90,220,130,0.45)' : 'rgba(90,220,130,0.2)';
    context.fillRect((column / 8) * width, 0, 1, height);
  }

  for (let row = 1; row < 6; row++) {
    context.fillStyle = row === 3 ? 'rgba(90,220,130,0.45)' : 'rgba(90,220,130,0.2)';
    context.fillRect(0, (row / 6) * height, width, 1);
  }
};

/** A ribbon `points` long across a screen, its middle line moved each frame: an oscilloscope's trace. */
const traceOf = (points: number, width: number, material: Material) => {
  const positions = new Float32Array((points + 1) * 2 * 3);
  const indices: Array<number> = [];

  for (let index = 0; index < points; index++) {
    const [a, b, c, d] = [index * 2, index * 2 + 1, index * 2 + 2, index * 2 + 3];
    indices.push(a, b, c, b, d, c);
  }

  const geometry = new BufferGeometry();
  const attribute = new BufferAttribute(positions, 3);
  geometry.setAttribute('position', attribute);
  geometry.setIndex(indices);
  const mesh = new Mesh(geometry, material);

  const draw = (height: (along: number) => number, thick: number) => {
    for (let index = 0; index <= points; index++) {
      const along = index / points;
      const [x, y] = [(along - 0.5) * width, height(along)];
      positions.set([x, y + thick, 0, x, y - thick, 0], index * 6);
    }

    attribute.needsUpdate = true;
    geometry.computeBoundingSphere();
  };

  return { mesh, draw };
};

/** A counterbalanced magnifier. The task light is a ring beneath the glass. */
const inspectionArm = ({ materials: m, top }: BenchKit, ivory: Material) => {
  const pivots = [
    [0, 0.052, 0],
    [-0.086, 0.311, 0],
    [0.132, 0.411, 0.153],
  ] as const;
  const lens = groupOf(
    [
      part(ring(0.104, 0.022), ivory),
      part(ring(0.096, 0.008), m.trim, [0, 0, 0.017]),
      part(cylinder(0.089, 0.089, 0.009, 32), m.clear, [0, 0, 0], [Math.PI / 2, 0, 0]),
      part(box(0.075, 0.036, 0.042), ivory, [-0.119, 0, 0]),
      part(box(0.052, 0.023, 0.052), m.graphite, [0.105, 0, 0]),
    ],
    [0.245, 0.405, 0.173],
    [1.1, 0.04, 0.19],
  );

  return groupOf(
    [
      part(cylinder(0.073, 0.085, 0.029, 16), m.graphite, [0, 0.016, 0]),
      ...pivots.map((at) =>
        part(cylinder(0.032, 0.032, 0.083, 14), m.steel, at, [0, 0, Math.PI / 2]),
      ),
      ...[-1, 1].flatMap((s) => [
        part(cylinder(0.011, 0.011, 0.276, 10), ivory, [s * 0.023 - 0.043, 0.18, 0], [0, 0, 0.32]),
        part(
          cable(
            [
              [-0.086, 0.31 + s * 0.017, 0],
              [0.026, 0.364 + s * 0.017, 0.077],
              [0.132, 0.411 + s * 0.017, 0.153],
            ],
            0.011,
          ),
          ivory,
        ),
      ]),
      part(spring(0.014, 0.005, 0.182, 7), m.steel, [-0.043, 0.181, 0.014], [0, 0, 0.32]),
      lens,
    ],
    [-0.202, top, -0.289],
  );
};

/**
 * The electronics bench: a teal anti-static mat on a dark top, an oscilloscope at its left end
 * with a live green trace, its probes clipped to a board; circuit boards on the mat, the middle one
 * being soldered, a wisp of smoke rising off it while a robot works; a soldering station at the
 * right end with its iron in a coiled stand, its tip glowing, and a cabinet of small parts drawers
 * behind; a yellow multimeter at the front corner and boxes of parts on the shelf. Poked, the
 * scope's trace goes wild.
 */
const electronics = (kit: BenchKit): Bench => {
  const { materials, anisotropy, halfWidth, halfDepth, top, lamp } = kit;
  const paintOf = paintWith(materials);
  const mat = surfaceOf(materials.surfaces.rubber, [864, 456], matSurface, {
    roughness: 0.85,
    metalness: 0,
  });
  const board = surfaceOf(materials.surfaces.enamel, [256, 192], boardSurface, {
    roughness: 0.5,
    metalness: 0.2,
  });
  const casing = paintOf('#d4d1c8', 0.55, 0.1);
  const grid = canvasOf(128, 96);
  scopeGrid(grid.context, 128, 96);
  const screen = canvasMaterial(grid.canvas, anisotropy, 0.5);
  const beam = new MeshStandardMaterial({
    color: '#000000',
    emissive: '#5dff8a',
    emissiveIntensity: 3.2,
    roughness: 1,
  });
  const trace = traceOf(48, 0.19, beam);
  trace.mesh.position.set(-0.04, 0.005, 0.132);
  const tip = glowOf('#ff7a2a', 0.6, '#30302e');
  const smoke = wispsOf(5, anisotropy);
  const drawerPaints = ['#2f6bff', '#e2b52f', '#d4473b'].map((color) => paintOf(color, 0.45, 0.1));
  const display = glowOf('#ff4a3a', 1.4, '#140606');

  const scope = groupOf(
    [
      part(rounded(0.36, 0.24, 0.26, 0.02), casing, [0, 0.12, 0]),
      ...[-1, 1].flatMap((side) => [
        part(box(0.02, 0.026, 0.216), materials.rubber, [side * 0.143, 0.014, 0]),
        ...[0, 1, 2, 3, 4].map((i) =>
          part(box(0.006, 0.079, 0.012), materials.graphite, [
            side * 0.18,
            0.151,
            -0.073 + i * 0.027,
          ]),
        ),
      ]),
      part(rounded(0.34, 0.22, 0.012, 0.01), materials.graphite, [0, 0.12, 0.126]),
      part(rounded(0.22, 0.16, 0.006, 0.006), materials.rubber, [-0.04, 0.125, 0.131]),
      part(new PlaneGeometry(0.2, 0.15), screen, [-0.04, 0.125, 0.1345]),
      groupOf([apart(trace.mesh)], [0, 0.12, 0.003]),
      ...[0, 1, 2, 3].map((knob) =>
        part(
          cylinder(0.014, 0.016, 0.016, 16),
          materials.aluminium,
          [0.12 + (knob % 2) * 0.04, 0.17 - Math.floor(knob / 2) * 0.05, 0.138],
          [Math.PI / 2, 0, 0],
        ),
      ),
      ...[0, 1].map((jack) =>
        part(
          cylinder(0.009, 0.009, 0.02, 12),
          materials.steel,
          [0.12 + jack * 0.04, 0.05, 0.14],
          [Math.PI / 2, 0, 0],
        ),
      ),
      part(ring(0.11, 0.008, Math.PI), materials.graphite, [0, 0.24, 0]),
      beaconOf(materials, lamp, [0.13, 0.24, -0.08]),
    ],
    [-halfWidth + 0.24, top, -0.08],
  );

  const pcb = (at: At, turn: number) =>
    groupOf(
      [
        part(rounded(0.18, 0.006, 0.12, 0.003), board, [0, 0.003, 0]),
        part(box(0.045, 0.008, 0.03), materials.rubber, [-0.03, 0.009, 0.01]),
        part(box(0.025, 0.008, 0.02), materials.rubber, [0.04, 0.009, -0.03]),
        ...[-1, 1].flatMap((side) =>
          Array.from({ length: 5 }, (_, i) =>
            part(box(0.006, 0.005, 0.018), materials.aluminium, [
              -0.049 + i * 0.0095,
              0.008,
              0.01 + side * 0.019,
            ]),
          ),
        ),
        part(box(0.054, 0.012, 0.008), materials.copper, [0.021, 0.012, 0.055]),
        part(cylinder(0.008, 0.008, 0.02, 10), paintOf('#2b4fd1', 0.4, 0.1), [0.05, 0.016, 0.03]),
        part(
          cylinder(0.006, 0.006, 0.014, 10),
          paintOf('#d8c47a', 0.4, 0.3),
          [-0.06, 0.013, -0.03],
        ),
      ],
      at,
      [0, turn, 0],
    );

  const holder = new CatmullRomCurve3(
    Array.from({ length: 40 }, (_, index) => {
      const angle = index * 0.55;

      return new Vector3(Math.cos(angle) * 0.022, index * 0.0035, Math.sin(angle) * 0.022);
    }),
  );
  const iron = groupOf(
    [
      part(new TubeGeometry(holder, 120, 0.003, 6, false), materials.steel),
      part(cylinder(0.012, 0.012, 0.1, 12), paintOf('#1d2a44', 0.6, 0.1), [0, 0.1, 0]),
      part(cylinder(0.004, 0.007, 0.07, 10), materials.steel, [0, 0.025, 0]),
      part(cylinder(0.001, 0.004, 0.02, 8), tip, [0, -0.01, 0]),
    ],
    [halfWidth - 0.25, top + 0.03, 0.06],
    [0.7, 0, -0.35],
  );

  const drawers = groupOf(
    [
      part(rounded(0.22, 0.2, 0.14, 0.012), materials.graphite, [0, 0.1, 0]),
      ...Array.from({ length: 9 }, (_, index) =>
        part(rounded(0.06, 0.05, 0.012, 0.006), drawerPaints[index % 3] ?? materials.blue, [
          -0.07 + (index % 3) * 0.07,
          0.04 + Math.floor(index / 3) * 0.06,
          0.072,
        ]),
      ),
    ],
    [halfWidth - 0.16, top, -halfDepth + 0.14],
  );

  const meter = groupOf(
    [
      part(rounded(0.09, 0.022, 0.15, 0.012), paintOf('#f2c230', 0.5, 0.05), [0, 0.011, 0]),
      part(
        new PlaneGeometry(0.06, 0.035),
        glowOf('#b8e2a8', 0.3, '#28352a'),
        [0, 0.023, -0.035],
        [-Math.PI / 2, 0, 0],
      ),
      part(cylinder(0.022, 0.022, 0.008, 18), materials.rubber, [0, 0.025, 0.025]),
    ],
    [halfWidth - 0.413, top + 0.002, halfDepth - 0.17],
    [0, 0.35, 0],
  );

  const parts = [
    ...frameOf(kit, materials.graphite),
    inspectionArm(kit, casing),
    decalOf(mat, [halfWidth * 2 - 0.12, halfDepth * 2 - 0.12], [0, top + 0.002, 0]),
    scope,
    pcb([0.08, top + 0.003, 0.08], 0.2),
    part(cylinder(0.057, 0.057, 0.079, 18), materials.copper, [0.418, top + 0.052, -0.255]),
    ...[0.01, 0.094].map((y) =>
      part(cylinder(0.063, 0.063, 0.012, 18), casing, [0.418, top + y, -0.255]),
    ),
    part(cylinder(0.021, 0.021, 0.01, 14), materials.rubber, [0.418, top + 0.099, -0.255]),
    pcb([-0.1, top + 0.003, 0.24], -0.4),
    pcb([0.26, top + 0.003, -0.18], 0.9),
    cableOf(
      [
        [-halfWidth + 0.36, top + 0.05, 0.07],
        [-0.22, top + 0.06, 0.12],
        [0.02, top + 0.012, 0.1],
      ],
      0.005,
      paintOf('#e5c31f', 0.7, 0),
    ),
    cableOf(
      [
        [-halfWidth + 0.4, top + 0.05, 0.07],
        [-0.16, top + 0.04, 0.02],
        [0.12, top + 0.012, 0.04],
      ],
      0.005,
      materials.blue,
    ),
    groupOf(
      [
        part(rounded(0.18, 0.08, 0.13, 0.014), paintOf('#2b3646', 0.5, 0.2), [0, 0.04, 0]),
        part(rounded(0.06, 0.025, 0.004, 0.003), display, [-0.03, 0.05, 0.066]),
        part(
          cylinder(0.014, 0.014, 0.012, 14),
          materials.aluminium,
          [0.05, 0.05, 0.068],
          [Math.PI / 2, 0, 0],
        ),
      ],
      [halfWidth - 0.44, top, -0.04],
    ),
    iron,
    cableOf(
      [
        [halfWidth - 0.44, top + 0.04, -0.1],
        [halfWidth - 0.36, top + 0.02, -0.02],
        [halfWidth - 0.32, top + 0.12, 0.1],
      ],
      0.004,
      materials.rubber,
    ),
    part(rounded(0.08, 0.03, 0.06, 0.008), paintOf('#d6b13b', 0.9, 0), [
      halfWidth - 0.16,
      top + 0.015,
      0.2,
    ]),
    drawers,
    meter,
    smoke.anchor,
    part(rounded(0.2, 0.09, 0.14, 0.01), paintOf('#a9aaa6', 0.6, 0.05), [
      0.248,
      0.19,
      halfDepth - 0.15,
    ]),
    part(rounded(0.16, 0.07, 0.12, 0.01), paintOf('#c7b9a3', 0.7, 0), [
      0.48,
      0.18,
      halfDepth - 0.15,
    ]),
    cableOf(
      [
        [-halfWidth + 0.2, top + 0.02, -0.2],
        [-halfWidth + 0.08, top - 0.05, -halfDepth + 0.1],
        [-halfWidth + 0.08, 0.2, -halfDepth + 0.1],
        [-halfWidth + 0.3, 0.16, -halfDepth + 0.16],
      ],
      0.006,
      materials.rubber,
    ),
  ];

  let wild = 0;

  return {
    parts,
    animate: (time, working, seconds) => {
      wild = Math.max(0, wild - seconds * 0.6);
      const [height, speed] = [0.028 + working * 0.012 + wild * 0.03, 3 + working * 6 + wild * 18];
      trace.draw(
        (along) =>
          Math.sin(along * (12 + wild * 30) + time * speed) * height +
          (wild > 0 ? (Math.random() - 0.5) * wild * 0.05 : 0) +
          Math.sin(along * 40 + time * 9) * 0.004 * working,
        0.0028,
      );
      beam.emissive.set(wild > 0.4 ? '#ffd25a' : '#5dff8a');
      tip.emissiveIntensity = 0.5 + working * 2.4 * (0.8 + 0.2 * Math.sin(time * 13));
      light(display, '#ff4a3a', 0.3 + working * 0.1);

      smoke.puffs.forEach((_, index) => {
        const share = (time * 0.4 + index / smoke.puffs.length) % 1;
        blow(
          smoke,
          index,
          [
            0.08 + Math.sin(time * 1.4 + index * 2) * 0.03 * share,
            top + 0.02 + share * 0.34,
            0.08 + Math.cos(time + index) * 0.02,
          ],
          0.04 + share * 0.12,
          Math.sin(share * Math.PI) * 0.45 * working,
        );
      });
    },
    toy: {
      object: scope,
      words: 'An oscilloscope. Poke it and its trace goes wild',
      poke: () => {
        wild = 1;
      },
    },
  };
};

/** Three graduated spanners and two handled files hang clear of the loose hammer and vise. */
const toolRack = ({ materials: m, top }: BenchKit, paint: Material) => {
  const board = surfaceOf(m.surfaces.enamel, [620, 248], pegboard, {
    roughness: 0.74,
    metalness: 0.24,
  });

  return groupOf(
    [
      part(rounded(0.791, 0.307, 0.045, 0.009), m.graphite),
      part(new PlaneGeometry(0.76, 0.291), board, [0, 0, 0.024]),
      part(box(0.781, 0.019, 0.063), paint, [0, 0.154, 0.004]),
      part(box(0.732, 0.006, 0.012), m.trim, [0, 0.143, 0.03]),
      ...[-1, 1].map((side) =>
        part(box(0.035, 0.247, 0.054), m.steel, [side * 0.351, -0.068, -0.004]),
      ),
      ...[0, 1, 2].flatMap((i) => {
        const x = -0.275 + i * 0.124;
        const size = 0.185 - i * 0.026;

        return [
          part(cylinder(0.008, 0.008, 0.048, 8), m.copper, [x, 0.103, 0.037], [Math.PI / 2, 0, 0]),
          part(ring(0.021, 0.007), m.aluminium, [x, 0.092, 0.048]),
          part(box(0.021, size - 0.038, 0.014), m.aluminium, [x, 0.09 - size / 2, 0.048]),
          part(
            ring(0.027, 0.009, Math.PI * 1.48),
            m.aluminium,
            [x, 0.092 - size, 0.048],
            [0, 0, -0.735],
          ),
        ];
      }),
      ...[0.14, 0.249].flatMap((x, i) => [
        part(cylinder(0.009, 0.009, 0.131, 8), m.steel, [x, -0.041, 0.05]),
        part(cylinder(0.024, 0.024, 0.104, 10), i === 0 ? m.leather : paint, [x, 0.064, 0.05]),
        part(box(0.074, 0.019, 0.047), m.rubber, [x, 0.007, 0.041]),
      ]),
    ],
    [-0.296, top + 0.192, -0.391],
  );
};

/**
 * The assembly bench: a butcher-block top on steel legs, a blue bench vise at its front left with
 * a block of wood in its jaws, its handle turning while a robot works; a green drill press at its
 * right end, its spindle spinning and plunging while worked; a steel tray of nuts and bolts, a
 * mallet, a tape measure at the front corner, and a red toolbox on the shelf. Poked, the drill
 * press spins up and drills.
 */
const assembly = (kit: BenchKit): Bench => {
  const { materials, halfWidth, halfDepth, top, lamp } = kit;
  const paintOf = paintWith(materials);
  const wood = surfaceOf(tiled(materials.surfaces.walnut, 2, 1), [768, 420], butcherBlock, {
    roughness: 0.62,
    metalness: 0,
  });
  const castBlue = paintOf('#2f5d8c', 0.45, 0.35);
  const machineGreen = paintOf('#4f7a63', 0.42, 0.35);
  const timber = new MeshStandardMaterial({
    ...materials.surfaces.walnut,
    color: '#ffd6a1',
    roughness: 0.82,
  });

  const handle = apart(
    groupOf(
      [
        part(cylinder(0.006, 0.006, 0.16, 8), materials.steel, [0, 0, 0], [0, 0, Math.PI / 2]),
        part(ball(0.012), materials.steel, [0.08, 0, 0]),
        part(ball(0.012), materials.steel, [-0.08, 0, 0]),
      ],
      [0, 0.06, 0.2],
    ),
  );
  const vise = groupOf(
    [
      part(rounded(0.16, 0.03, 0.14, 0.01), castBlue, [0, 0.015, 0]),
      part(rounded(0.12, 0.08, 0.1, 0.02), castBlue, [0, 0.07, -0.02]),
      part(rounded(0.18, 0.07, 0.03, 0.01), castBlue, [0, 0.09, 0.04]),
      part(rounded(0.18, 0.07, 0.03, 0.01), castBlue, [0, 0.09, 0.13]),
      part(rounded(0.17, 0.012, 0.005, 0.002), materials.steel, [0, 0.12, 0.057]),
      part(rounded(0.17, 0.012, 0.005, 0.002), materials.steel, [0, 0.12, 0.113]),
      part(cylinder(0.01, 0.01, 0.14, 10), materials.steel, [0, 0.06, 0.12], [Math.PI / 2, 0, 0]),
      part(rounded(0.14, 0.07, 0.05, 0.008), timber, [0, 0.14, 0.085]),
      handle,
    ],
    [-halfWidth + 0.2, top, -0.128],
  );

  const spindle = groupOf([
    part(cylinder(0.018, 0.018, 0.06, 14), materials.steel, [0, -0.03, 0]),
    part(cylinder(0.024, 0.016, 0.05, 14), materials.graphite, [0, -0.08, 0]),
    part(cylinder(0.005, 0.005, 0.08, 8), materials.steel, [0, -0.14, 0]),
    part(spring(0.005, 0.003, 0.056, 4), materials.graphite, [0, -0.148, 0]),
    part(cylinder(0.022, 0.022, 0.007, 14), materials.copper, [0, -0.095, 0]),
  ]);
  const quill = apart(groupOf([spindle], [0, 0.6, 0.04]));
  const feed = apart(
    groupOf(
      [0, 1, 2].map((spoke) =>
        groupOf(
          [
            part(cylinder(0.005, 0.005, 0.1, 8), materials.steel, [0, 0.05, 0]),
            part(ball(0.018), materials.leather, [0, 0.1, 0]),
          ],
          [0, 0, 0],
          [(spoke * Math.PI * 2) / 3, 0, 0],
        ),
      ),
      [0.116, 0.64, -0.02],
    ),
  );
  const press = groupOf(
    [
      part(rounded(0.26, 0.03, 0.3, 0.01), machineGreen, [0, 0.015, -0.02]),
      part(cylinder(0.025, 0.025, 0.72, 16), materials.steel, [0, 0.39, -0.12]),
      part(cylinder(0.1, 0.1, 0.02, 24), machineGreen, [0, 0.28, 0.02]),
      part(rounded(0.05, 0.03, 0.12, 0.008), machineGreen, [0, 0.28, -0.07]),
      part(cylinder(0.036, 0.036, 0.056, 14), materials.graphite, [0, 0.28, -0.12]),
      part(rounded(0.129, 0.079, 0.105, 0.008), timber, [0, 0.329, 0.035]),
      part(cylinder(0.008, 0.008, 0.003, 10), materials.rubber, [0, 0.369, 0.04]),
      ...[-1, 1].map((s) => part(box(0.018, 0.018, 0.089), castBlue, [s * 0.071, 0.3, 0.037])),
      part(cylinder(0.034, 0.039, 0.034, 12), materials.rubber, [0, 0.581, 0.04]),
      part(rounded(0.093, 0.08, 0.012, 0.005), materials.graphite, [0, 0.66, 0.1]),
      part(
        cylinder(0.022, 0.024, 0.015, 14),
        materials.fault,
        [0, 0.665, 0.111],
        [Math.PI / 2, 0, 0],
      ),
      ...[-1, 1].flatMap((side) => [
        part(box(0.008, 0.019, 0.254), materials.copper, [side * 0.078, 0.732, -0.043]),
        ...[0, 1, 2, 3].map((i) =>
          part(box(0.006, 0.05, 0.011), materials.rubber, [side * 0.076, 0.655, -0.14 + i * 0.024]),
        ),
      ]),
      part(rounded(0.15, 0.15, 0.28, 0.03), machineGreen, [0, 0.66, -0.04]),
      part(
        cylinder(0.06, 0.06, 0.14, 20),
        materials.graphite,
        [0, 0.67, -0.24],
        [Math.PI / 2, 0, 0],
      ),
      part(rounded(0.16, 0.05, 0.32, 0.02), machineGreen, [0, 0.76, -0.06]),
      part(
        cylinder(0.025, 0.031, 0.049, 14),
        materials.aluminium,
        [0.097, 0.64, -0.02],
        [0, 0, Math.PI / 2],
      ),
      quill,
      feed,
      beaconOf(materials, lamp, [0, 0.785, 0.04]),
    ],
    [halfWidth - 0.22, top, 0.02],
  );

  const tray = groupOf(
    [
      part(rounded(0.28, 0.025, 0.15, 0.008), materials.steel, [0, 0.012, 0]),
      part(rounded(0.25, 0.004, 0.12, 0.002), materials.rubber, [0, 0.022, 0]),
      nutOf(materials, [-0.08, 0.02, 0.02], 0.3),
      nutOf(materials, [-0.02, 0.02, -0.03], 1.2),
      nutOf(materials, [0.05, 0.02, 0.03], 0.7),
      part(
        cylinder(0.008, 0.008, 0.1, 10),
        materials.steel,
        [0.06, 0.03, -0.02],
        [0, 0, Math.PI / 2],
      ),
    ],
    [0.239, top, 0.118],
    [0, -0.08, 0],
  );

  const mallet = groupOf(
    [
      part(cylinder(0.008, 0.008, 0.2, 10), timber, [0, 0, 0], [0, 0, Math.PI / 2]),
      part(cylinder(0.035, 0.035, 0.08, 16), paintOf('#a86b3a', 0.6, 0), [0.11, 0, 0]),
    ],
    [0.12, top + 0.035, -0.14],
    [0, 0.5, 0],
  );

  const tape = groupOf(
    [
      part(rounded(0.07, 0.03, 0.07, 0.02), paintOf('#f0c22e', 0.5, 0.05), [0, 0.015, 0]),
      part(cylinder(0.016, 0.016, 0.032, 14), materials.rubber, [0, 0.016, 0]),
      part(box(0.03, 0.004, 0.012), materials.steel, [0.045, 0.004, 0]),
    ],
    [halfWidth - 0.14, top, halfDepth - 0.1],
    [0, 0.7, 0],
  );

  const toolbox = groupOf(
    [
      part(rounded(0.3, 0.12, 0.14, 0.012), paintOf('#c22f26', 0.4, 0.4), [0, 0.06, 0]),
      part(rounded(0.32, 0.012, 0.15, 0.006), paintOf('#a92720', 0.4, 0.4), [0, 0.125, 0]),
      part(rounded(0.1, 0.02, 0.02, 0.008), materials.graphite, [0, 0.145, 0]),
      ...[-1, 1].map((side) =>
        part(box(0.02, 0.03, 0.006), materials.steel, [side * 0.1, 0.1, 0.072]),
      ),
    ],
    [0.362, 0.14, halfDepth - 0.146],
  );

  const parts = [
    ...frameOf(kit, wood),
    toolRack(kit, castBlue),
    vise,
    press,
    tray,
    mallet,
    tape,
    toolbox,
    cableOf(
      [
        [halfWidth - 0.22, top + 0.67, -0.32],
        [halfWidth - 0.2, top + 0.2, -halfDepth + 0.1],
        [halfWidth - 0.08, top - 0.05, -halfDepth + 0.08],
        [halfWidth - 0.08, 0.2, -halfDepth + 0.08],
        [-halfWidth + 0.3, 0.16, -halfDepth + 0.16],
      ],
      0.006,
      materials.rubber,
    ),
  ];

  let [turn, plunge, run] = [0, 0, 0];

  return {
    parts,
    animate: (_time, working, seconds) => {
      run = Math.max(0, run - seconds * 0.45);
      const drilling = Math.max(working, run);
      turn += seconds * drilling * 40;
      spindle.rotation.y = turn;
      plunge += seconds * (drilling > 0.3 ? 1.4 : 0);
      const depth = drilling > 0.3 ? 0.06 * Math.max(0, Math.sin(plunge)) : 0;
      quill.position.y = 0.6 - depth;
      feed.rotation.x = depth * 12;
      handle.rotation.z += seconds * working * 3;
    },
    toy: {
      object: press,
      words: 'A drill press. Poke it to drill a hole',
      poke: () => {
        run = 1;
        plunge = 0;
      },
    },
  };
};

/** A 3D printer's screen: dark blue, the job's percent large and a bar under it. */
const drawPrinterScreen = (context: CanvasRenderingContext2D, mono: string, percent: number) => {
  const { width, height } = context.canvas;
  context.fillStyle = '#0b1a33';
  context.fillRect(0, 0, width, height);
  context.fillStyle = '#cfe3ff';
  context.font = `600 26px ${mono}`;
  context.textBaseline = 'middle';
  context.fillText(`${percent}%`, 10, height * 0.38);
  context.fillStyle = 'rgba(207,227,255,0.25)';
  context.fillRect(10, height * 0.74, width - 20, 6);
  context.fillStyle = '#6fb6ff';
  context.fillRect(10, height * 0.74, ((width - 20) * percent) / 100, 6);
};

/** The radius of the printed vase at a share of its height: a foot, a belly and a flared lip. */
const vaseAt = (share: number) =>
  0.032 +
  Math.sin(share * Math.PI * 0.9) * 0.02 -
  share * 0.006 +
  (share > 0.85 ? (share - 0.85) * 0.12 : 0);

/** A continuous strand. Pay it out one cross-section at a time, with the nozzle and bed
 * tracing the very same curve. The tube has one draw call even with the entire vase visible. */
const vaseOf = (material: Material, bed: number) => {
  const turns = 16;
  const steps = turns * 36;
  const sides = 6;
  const pitch = 0.011;
  const path = new CatmullRomCurve3(
    Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const angle = t * turns * Math.PI * 2;
      const radius = vaseAt(t);

      return new Vector3(
        Math.cos(angle) * radius,
        bed + 0.006 + t * turns * pitch,
        Math.sin(angle) * radius,
      );
    }),
  );
  path.arcLengthDivisions = steps * 2;
  const tube = new TubeGeometry(path, steps, pitch * 0.58, sides, false);
  tube.setDrawRange(0, 0);
  const tip = new Vector3();

  return {
    mesh: part(tube, material),
    draw: (progress: number) => {
      tube.setDrawRange(0, Math.floor(steps * progress) * sides * 6);

      return path.getPointAt(progress, tip);
    },
  };
};

/** The Bowden tube is fixed at the spool. Two relative morphs let the loose end travel
 * with the carriage in X and Y, keeping the hose round without remeshing it. */
const feederOf = (material: Material) => {
  const path = new CatmullRomCurve3([
    new Vector3(0, 0.64, 0.006),
    new Vector3(0, 0.586, 0.103),
    new Vector3(0.13, 0.476, 0.071),
    new Vector3(0.095, 0.321, 0.015),
    new Vector3(0, 0.169, 0),
  ]);
  const hose = new TubeGeometry(path, 28, 0.007, 6);
  const uv = hose.getAttribute('uv');
  const bend = (x: number, y: number) => {
    const delta = new BufferAttribute(new Float32Array(uv.count * 3), 3);

    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i);
      const share = u * u * (3 - 2 * u);
      delta.setXYZ(i, x * share, y * share, 0);
    }

    return delta;
  };

  hose.morphTargetsRelative = true;
  hose.morphAttributes.position = [bend(1, 0), bend(0, 1)];
  const mesh = apart(part(hose, material));

  return {
    mesh,
    follow: (x: number, y: number) => {
      const bends = mesh.morphTargetInfluences;
      if (bends === undefined) return;
      bends[0] = x;
      bends[1] = y - 0.169;
    },
  };
};

/**
 * The printing bench: an aluminium-plated top with a 3D printer at its left end, its head tracing
 * each layer of a bright orange vase that grows layer by layer while a robot works, its fan
 * glowing blue, its spool turning on top and its screen counting the job's percent; finished prints,
 * a spare spool and a scraper at its right end, and spools of filament on the shelf. Poked, the
 * printer beeps and homes its head.
 */
const printing = (kit: BenchKit): Bench => {
  const { materials, inks, anisotropy, halfWidth, halfDepth, top, lamp } = kit;
  const paintOf = paintWith(materials);
  const filament = paintOf('#ff6a2b', 0.42, 0.05);
  const sheet = surfaceOf(materials.surfaces.brushed, [336, 288], printBed, {
    roughness: 0.54,
    metalness: 0.42,
  });
  const fan = glowOf('#5fb8ff', 1.4, '#0e1620');
  const nozzle = glowOf('#ff7a2a', 0.4, '#8a6a2a');
  const screenCanvas = canvasOf(128, 56);
  const screenMaterial = canvasMaterial(screenCanvas.canvas, anisotropy, 0.9);
  drawPrinterScreen(screenCanvas.context, inks.mono, 0);
  const [bedTop, wide, deep, tall] = [0.09, 0.42, 0.38, 0.52];
  const print = vaseOf(filament, bedTop);
  const feeder = feederOf(filament);
  const bed = apart(
    groupOf([part(rounded(0.32, 0.012, 0.28, 0.006), sheet, [0, bedTop - 0.006, 0]), print.mesh]),
  );
  const head = groupOf([
    part(rounded(0.082, 0.07, 0.06, 0.012), materials.graphite, [0, 0.04, 0]),
    part(box(0.084, 0.011, 0.046), filament, [0, 0.071, 0]),
    part(cylinder(0.012, 0.013, 0.015, 12), materials.copper, [0, 0.081, 0]),
    ...[-1, 1].map((s) =>
      part(box(0.006, 0.027, 0.006), materials.aluminium, [s * 0.03, 0.04, 0.031]),
    ),
    part(cylinder(0.018, 0.018, 0.004, 18), fan, [0, 0.04, 0.031], [Math.PI / 2, 0, 0]),
    part(ring(0.02, 0.004), materials.graphite, [0, 0.04, 0.033]),
    part(cylinder(0.003, 0.01, 0.022, 12), nozzle, [0, -0.002, 0]),
  ]);
  const gantry = apart(
    groupOf([part(box(wide, 0.02, 0.025), materials.aluminium, [0, 0.06, -0.035]), head]),
  );
  const spool = apart(
    groupOf(
      [
        part(
          cylinder(0.08, 0.08, 0.008, 28),
          materials.graphite,
          [-0.032, 0, 0],
          [0, 0, Math.PI / 2],
        ),
        part(
          cylinder(0.08, 0.08, 0.008, 28),
          materials.graphite,
          [0.032, 0, 0],
          [0, 0, Math.PI / 2],
        ),
        part(cylinder(0.068, 0.068, 0.058, 28), filament, [0, 0, 0], [0, 0, Math.PI / 2]),
        ...[-1, 1].flatMap((s) => [
          part(
            cylinder(0.029, 0.029, 0.012, 16),
            materials.steel,
            [s * 0.04, 0, 0],
            [0, 0, Math.PI / 2],
          ),
          part(box(0.005, 0.033, 0.011), filament, [s * 0.038, 0.05, 0]),
        ]),
      ],
      [0, tall + 0.11, -0.06],
    ),
  );

  const printer = groupOf(
    [
      part(rounded(wide + 0.04, 0.06, deep + 0.04, 0.012), materials.graphite, [0, 0.03, 0]),
      ...[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) =>
          part(box(0.03, tall, 0.03), materials.aluminium, [
            sx * (wide / 2),
            tall / 2 + 0.06,
            sz * (deep / 2),
          ]),
        ),
      ),
      ...[-1, 1].map((sz) =>
        part(box(wide, 0.03, 0.03), materials.aluminium, [0, tall + 0.06, sz * (deep / 2)]),
      ),
      ...[-1, 1].map((sx) =>
        part(box(0.03, 0.03, deep), materials.aluminium, [sx * (wide / 2), tall + 0.06, 0]),
      ),
      ...[-1, 1].map((side) =>
        part(box(0.012, 0.1, 0.02), materials.graphite, [side * 0.045, tall + 0.11, -0.06]),
      ),
      spool,
      feeder.mesh,
      ...[-1, 1].flatMap((side) => [
        part(cylinder(0.008, 0.008, tall, 10), materials.steel, [
          side * 0.179,
          tall / 2 + 0.06,
          -0.043,
        ]),
        part(box(0.013, tall, 0.021), materials.graphite, [
          side * 0.193,
          tall / 2 + 0.06,
          deep / 2,
        ]),
        part(rounded(0.065, 0.05, 0.067, 0.008), filament, [(side * wide) / 2, 0.069, deep / 2]),
        part(box(0.054, 0.04, 0.052), filament, [(side * wide) / 2, 0.58, deep / 2]),
      ]),
      part(box(wide - 0.055, 0.01, 0.017), materials.trim, [0, tall + 0.04, deep / 2 - 0.005]),
      ...Array.from({ length: 6 }, (_, i) =>
        part(
          box(0.009, 0.031, 0.006),
          materials.rubber,
          [-0.188 + i * 0.022, 0.031, deep / 2 + 0.02],
          [0, 0, -0.25],
        ),
      ),
      part(rounded(0.06, 0.05, 0.05, 0.01), materials.graphite, [
        wide / 2 - 0.05,
        tall + 0.1,
        deep / 2 - 0.05,
      ]),
      bed,
      gantry,
      part(new PlaneGeometry(0.12, 0.05), screenMaterial, [0.08, 0.03, deep / 2 + 0.021]),
      beaconOf(materials, lamp, [wide / 2, tall + 0.075, deep / 2]),
    ],
    [-halfWidth + 0.3, top, -0.06],
  );

  const prints = [
    part(rounded(0.06, 0.06, 0.06, 0.012), materials.blue, [halfWidth - 0.409, top + 0.044, 0.164]),
    part(cylinder(0.025, 0.035, 0.09, 20), filament, [halfWidth - 0.38, top + 0.059, 0.273]),
    groupOf(
      [
        part(rounded(0.05, 0.05, 0.04, 0.01), paintOf('#3fae6a', 0.45, 0.05), [0, 0.025, 0]),
        part(rounded(0.04, 0.035, 0.035, 0.01), paintOf('#3fae6a', 0.45, 0.05), [0, 0.068, 0]),
        part(ball(0.006), materials.rubber, [-0.01, 0.072, 0.018]),
        part(ball(0.006), materials.rubber, [0.01, 0.072, 0.018]),
      ],
      [halfWidth - 0.194, top + 0.014, 0.01],
      [0, -0.4, 0],
    ),
  ];

  const spareSpool = groupOf(
    [
      part(cylinder(0.08, 0.08, 0.008, 28), materials.graphite, [0, 0.004, 0]),
      part(cylinder(0.068, 0.068, 0.05, 28), paintOf('#f2f0ea', 0.45, 0), [0, 0.033, 0]),
      part(cylinder(0.08, 0.08, 0.008, 28), materials.graphite, [0, 0.062, 0]),
    ],
    [halfWidth - 0.2, top + 0.014, -0.2],
  );

  const scraper = groupOf(
    [
      part(box(0.06, 0.003, 0.05), materials.steel, [0.05, 0.002, 0]),
      part(rounded(0.08, 0.018, 0.026, 0.008), materials.blue, [-0.02, 0.009, 0]),
    ],
    [halfWidth - 0.44, top + 0.014, -0.06],
    [0, 0.6, 0],
  );

  const shelfSpools = [0.184, 0.353, 0.522].map((x, index) =>
    groupOf(
      [
        part(
          cylinder(0.07, 0.07, 0.008, 24),
          materials.graphite,
          [0, 0, -0.026],
          [Math.PI / 2, 0, 0],
        ),
        part(
          cylinder(0.06, 0.06, 0.044, 24),
          paintOf(['#2f6bff', '#f2f0ea', '#3fae6a'][index] ?? '#f2f0ea', 0.45, 0),
          [0, 0, 0],
          [Math.PI / 2, 0, 0],
        ),
        part(ring(0.062, 0.008), materials.graphite, [0, 0, 0.024]),
        part(
          cylinder(0.023, 0.023, 0.014, 12),
          materials.steel,
          [0, 0, 0.025],
          [Math.PI / 2, 0, 0],
        ),
      ],
      [x, 0.21, halfDepth - 0.112],
    ),
  );

  const parts = [
    ...frameOf(kit, materials.graphite),
    part(rounded(halfWidth * 2 - 0.06, 0.02, halfDepth * 2 - 0.06, 0.008), materials.aluminium, [
      0,
      top + 0.004,
      0,
    ]),
    printer,
    ...prints,
    spareSpool,
    scraper,
    ...shelfSpools,
    cableOf(
      [
        [-halfWidth + 0.3, top + 0.03, -0.27],
        [-halfWidth + 0.08, top - 0.05, -halfDepth + 0.08],
        [-halfWidth + 0.08, 0.2, -halfDepth + 0.08],
        [-halfWidth + 0.3, 0.16, -halfDepth + 0.16],
      ],
      0.006,
      materials.rubber,
    ),
  ];

  let [progress, done, hop, percent] = [0.35, 0, 0, -1];

  return {
    parts,
    animate: (_time, working, seconds) => {
      if (progress >= 1) {
        done += seconds;

        if (done > 2.5) [progress, done] = [0, 0];
      } else progress = Math.min(1, progress + seconds * working * 0.05);

      const tip = print.draw(progress);
      hop = Math.max(0, hop - seconds * 1.6);
      const home = hop > 0 ? Math.sin(hop * Math.PI) : 0;
      head.position.x = (1 - home) * tip.x - home * (wide / 2 - 0.06);
      bed.position.z = -(1 - home) * tip.z;
      gantry.position.y = tip.y + 0.019 + home * 0.08;
      feeder.follow(head.position.x, gantry.position.y + 0.084);
      spool.rotation.x -= seconds * working * (progress < 1 ? 0.8 : 0);
      fan.emissiveIntensity = 0.8 + working * 2.2;
      nozzle.emissiveIntensity = 0.3 + working * 1.6;

      const now = Math.round(progress * 100);
      if (now === percent) return;

      percent = now;
      drawPrinterScreen(screenCanvas.context, inks.mono, now);

      if (screenMaterial.map !== null) screenMaterial.map.needsUpdate = true;
    },
    toy: {
      object: printer,
      words: 'A 3D printer. Poke it to home its head',
      poke: () => {
        hop = 1;
      },
    },
  };
};

/** Each kind of bench, by its kind. */
const benches: Readonly<Record<BenchKind, (kit: BenchKit) => Bench>> = {
  welding,
  electronics,
  assembly,
  printing,
};

/** How many lit segments run along a bench's front, and how long a poke's chase takes to run their length, in seconds. */
const chase = { segments: 18, seconds: 0.9 } as const;

/**
 * A row of LED segments along a bench's front apron, as one instanced mesh, and how it lights:
 * dim blue at rest, and after a poke a bright head that runs from end to end with a fading tail.
 */
const chaseOf = (kit: BenchKit) => {
  const { halfWidth, halfDepth, top, materials } = kit;
  const legZ = halfDepth - 0.08;
  const span = halfWidth * 2 - 0.3;
  const segments = new InstancedMesh(
    box(span / chase.segments - 0.012, 0.012, 0.006),
    new MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
    chase.segments,
  );
  const place = new Object3D();
  const [blue, shade] = [materials.trim.emissive.clone(), new Color()];

  for (let index = 0; index < chase.segments; index++) {
    place.position.set(
      -span / 2 + (index + 0.5) * (span / chase.segments),
      top - 0.072,
      legZ + 0.017,
    );
    place.updateMatrix();
    segments.setMatrixAt(index, place.matrix);
    segments.setColorAt(index, shade.copy(blue).multiplyScalar(0.25));
  }

  return {
    mesh: segments,
    light: (since: number) => {
      const head = (since / chase.seconds) * (chase.segments + 6);

      for (let index = 0; index < chase.segments; index++) {
        const behind = head - index;
        const lit = behind >= 0 && behind < 6 ? (1 - behind / 6) ** 1.5 : 0;
        segments.setColorAt(index, shade.copy(blue).multiplyScalar(0.25 + lit * 2.2));
      }

      if (segments.instanceColor !== null) segments.instanceColor.needsUpdate = true;
    },
  };
};

/**
 * Builds a bench of a kind, its frame and everything on it, about its middle on the floor, with
 * a chase of lights along its front that `poke` sets running.
 */
export const benchOf = (kind: BenchKind, kit: BenchKit): PokedBench => {
  const bench = benches[kind](kit);
  const lights = chaseOf(kit);
  let [pokedAt, poked, lit] = [-10, false, false];

  return {
    parts: [...bench.parts, benchTrim(kind, kit), lights.mesh],
    animate: (time, working, seconds) => {
      bench.animate(time, working, seconds);

      if (poked) [pokedAt, poked] = [time, false];

      const since = time - pokedAt;
      const running = since >= 0 && since < chase.seconds * 1.4;
      if (!running && !lit) return;

      lights.light(running ? since : -1);
      lit = running;
    },
    toy: bench.toy,
    poke: () => {
      poked = true;
    },
  };
};
