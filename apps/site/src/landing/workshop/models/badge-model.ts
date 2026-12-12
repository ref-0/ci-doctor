import { Euler, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';

import { canvasOf, textureOf } from '../kit/drawings';
import type { Materials } from '../kit/parts';
import type { RobotModel } from './robot-model';

/** The harnesses the workers wear on their stickers, one each, in the atlas's order. */
export const wornHarnesses = [
  'claude-code',
  'codex',
  'cursor',
  'opencode',
  't3code',
  'antigravity',
] as const;

/** A harness a worker can wear. */
export type WornHarness = (typeof wornHarnesses)[number];

/**
 * The marks the stickers draw, by harness: each one's colour, `currentColor` for the paper's ink,
 * and its glyph, a path filled by the nonzero rule in its square box.
 */
export interface StickerMarks {
  readonly colors: Readonly<Record<WornHarness, { readonly color: string }>>;
  readonly glyphs: Readonly<
    Record<
      WornHarness,
      { readonly path: string; readonly box: readonly [x: number, y: number, side: number] }
    >
  >;
}

/**
 * Where a kit sticks its sticker: on a part of its own, or on the head's shell; at a point on that
 * part's surface and facing out from it, both in the space of the group the part hangs in; how
 * wide it is; and how far it's turned, like a sticker slapped on a laptop.
 */
export interface BadgeMount {
  readonly on: Mesh | 'head';
  readonly at: readonly [number, number, number];
  readonly facing: readonly [number, number, number];
  readonly size: number;
  readonly tilt: number;
}

/** A robot's sticker: the mesh that shows it, its corners' places in a cell, and the harness it shows now, or null while it's hidden. */
export interface Badge {
  readonly mesh: Mesh;
  readonly cell: Float32Array;
  worn: WornHarness | null;
}

/** Each sticker's paper: light, with the mark in its colour or dark ink, or dark, with the mark in light ink. */
const papers: Readonly<Record<WornHarness, 'light' | 'dark'>> = {
  'claude-code': 'light',
  codex: 'light',
  cursor: 'dark',
  opencode: 'light',
  t3code: 'dark',
  antigravity: 'light',
};

/** The atlas's cells: how many across and down, and how many pixels a side. */
const cells = { across: 3, down: 2, side: 256 };

/** The paper and ink of a light sticker and a dark one, and the white die-cut edge round both. */
const inks = {
  light: { paper: '#fbf9f4', ink: '#17191b' },
  dark: { paper: '#17191b', ink: '#f6f4ef' },
  edge: '#ffffff',
};

/**
 * Draws one sticker in its cell: a white die-cut edge with a faint rim, its paper, a ring round a
 * light paper in the mark's colour so it shows on a white shell, and its harness's mark in the middle.
 */
const drawSticker = (
  context: CanvasRenderingContext2D,
  harness: WornHarness,
  index: number,
  marks: StickerMarks,
) => {
  const { side } = cells;
  const [x, y] = [(index % cells.across) * side, Math.floor(index / cells.across) * side];
  const middle = side / 2;
  const paper = inks[papers[harness]];
  const { color } = marks.colors[harness];
  const glyph = marks.glyphs[harness];
  const [boxX, boxY, boxSide] = glyph.box;
  const mark = side * 0.52;
  const ink = color === 'currentColor' ? paper.ink : color;

  context.save();
  context.translate(x + middle, y + middle);
  context.beginPath();
  context.arc(0, 0, side * 0.47, 0, Math.PI * 2);
  context.fillStyle = inks.edge;
  context.fill();
  context.lineWidth = side * 0.012;
  context.strokeStyle = 'rgba(0, 0, 0, 0.16)';
  context.stroke();
  context.beginPath();
  context.arc(0, 0, side * 0.41, 0, Math.PI * 2);
  context.fillStyle = paper.paper;
  context.fill();

  if (papers[harness] === 'light') {
    context.lineWidth = side * 0.026;
    context.strokeStyle = ink;
    context.stroke();
  }

  context.translate(-mark / 2, -mark / 2);
  context.scale(mark / boxSide, mark / boxSide);
  context.translate(-boxX, -boxY);
  context.fillStyle = ink;
  context.fill(new Path2D(glyph.path));
  context.restore();
};

/** The stickers' atlas, drawn with `marks`, and the one material every robot's sticker shares: vinyl, a little glossy, lifted off what it's stuck to so it never flickers through. */
const atlasOf = (materials: Materials, anisotropy: number, marks: StickerMarks) => {
  const { canvas, context } = canvasOf(cells.across * cells.side, cells.down * cells.side);
  wornHarnesses.forEach((harness, index) => drawSticker(context, harness, index, marks));

  return new MeshStandardMaterial({
    ...materials.surfaces.enamel,
    map: textureOf(canvas, anisotropy),
    transparent: true,
    roughness: 0.42,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
};

/** Each scene's sticker material, by the materials it's built with, so its robots share one atlas and a disposed scene's goes with it. */
const atlases = new WeakMap<Materials, MeshStandardMaterial>();

/** Shows a harness on a sticker by pointing its corners at that harness's cell, or hides it for null. Allocates nothing. */
export const wear = (badge: Badge, harness: WornHarness | null) => {
  badge.worn = harness;
  badge.mesh.visible = harness !== null;

  if (harness === null) return;

  const index = wornHarnesses.indexOf(harness);
  const [column, row] = [index % cells.across, Math.floor(index / cells.across)];
  const uv = badge.mesh.geometry.getAttribute('uv');

  for (let corner = 0; corner < uv.count; corner++) {
    const [u, v] = [badge.cell[corner * 2] ?? 0, badge.cell[corner * 2 + 1] ?? 0];
    uv.setXY(corner, (column + u) / cells.across, 1 - (row + 1 - v) / cells.down);
  }

  uv.needsUpdate = true;
};

/** How deep a sticker's projection reaches each side of the surface: enough to wrap a curve, too little to reach the part's far side. */
const reach = 0.03;

/**
 * A robot's sticker, stuck to its mount's part and wrapped over its curves, and hung in the group
 * that part hangs in, so it moves with it: a hard hat's dome, a mask that flips. Build it once the
 * robot is assembled. It's hidden until it wears a harness, and takes light but casts no shadow.
 */
export const badgeOf = (
  materials: Materials,
  anisotropy: number,
  part: Mesh,
  mount: BadgeMount,
  marks: StickerMarks,
): Badge => {
  const material = atlases.get(materials) ?? atlasOf(materials, anisotropy, marks);
  atlases.set(materials, material);
  const { parent } = part;
  if (parent === null) throw new Error('A sticker needs its part hung in a group');

  part.updateWorldMatrix(true, false);
  const at = new Vector3(...mount.at).applyMatrix4(parent.matrixWorld);
  const facing = new Vector3(...mount.facing).transformDirection(parent.matrixWorld);
  const out = new Vector3(0, 0, 1);
  const turn = new Quaternion()
    .setFromUnitVectors(out, facing)
    .multiply(new Quaternion().setFromAxisAngle(out, mount.tilt));
  const geometry = new DecalGeometry(
    part,
    at,
    new Euler().setFromQuaternion(turn),
    new Vector3(mount.size, mount.size, reach * 2),
  );
  geometry.applyMatrix4(parent.matrixWorld.clone().invert());
  const cell = Float32Array.from(geometry.getAttribute('uv').array);

  const mesh = new Mesh(geometry, material);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.visible = false;
  parent.add(mesh);

  return { mesh, cell, worn: null };
};

/** The harness after `worn` in the stickers' order that `taken` doesn't hold, or null when it holds them all. */
export const nextHarness = (
  worn: WornHarness | null,
  taken: ReadonlyArray<WornHarness | null>,
): WornHarness | null => {
  const from = worn === null ? -1 : wornHarnesses.indexOf(worn);

  for (let step = 1; step <= wornHarnesses.length; step++) {
    const harness = wornHarnesses[(from + step) % wornHarnesses.length];
    if (harness !== undefined && !taken.includes(harness)) return harness;
  }

  return null;
};

/**
 * Deals the robots with a sticker that aren't `kept` the harnesses none of the `kept` wear,
 * shuffled, so once the whole workshop shows no two wear the same and the ones the visitor already
 * saw keep theirs.
 */
export const dealRest = (
  models: ReadonlyArray<RobotModel>,
  kept: ReadonlyArray<RobotModel>,
  random: () => number = Math.random,
) => {
  const taken = kept.map((model) => model.badge?.worn ?? null);
  const free = wornHarnesses
    .flatMap((harness) => (taken.includes(harness) ? [] : [{ harness, key: random() }]))
    .sort((a, b) => a.key - b.key);
  const rest = models.filter((model) => model.badge !== null && !kept.includes(model));
  rest.forEach((model, index) => model.wear(free[index]?.harness ?? null));
};

/** Gives each robot with a sticker a different harness, shuffled, so each page load deals them anew; the one left over waits for a swap. */
export const dealHarnesses = (
  models: ReadonlyArray<RobotModel>,
  random: () => number = Math.random,
) => {
  const dealt = wornHarnesses
    .map((harness) => ({ harness, key: random() }))
    .sort((a, b) => a.key - b.key);
  const wearers = models.filter((model) => model.badge !== null);
  wearers.forEach((model, index) => model.wear(dealt[index % dealt.length]?.harness ?? null));
};
