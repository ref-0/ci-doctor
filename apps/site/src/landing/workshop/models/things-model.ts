import {
  BufferGeometry,
  CanvasTexture,
  Color,
  DynamicDrawUsage,
  type Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Texture,
  Vector2,
  type WebGLRenderer,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { stagedLayer, swapped } from '../kit/batches';
import { canvasOf, drawHash, drawUpgrade, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import {
  bake,
  ball,
  beforeFrame,
  box,
  colorOf,
  cylinder,
  grainOf,
  groupOf,
  lampOf,
  type Materials,
  part,
  ring,
  rounded,
  shows,
} from '../kit/parts';
import { extinguisherModel } from './hazards-model';

/** The tools that rest on the benches, one of each. */
export const toolKinds = ['wrench', 'hammer', 'magnifier', 'screwdriver', 'oilcan'] as const;

/** A tool that rests on a bench, and any tool: one of the benches', or the fire extinguisher on its fire point. */
export type BenchTool = (typeof toolKinds)[number];

export type ToolKind = BenchTool | 'extinguisher';

/** A crate's size. */
export const crateSize = 0.4;

/**
 * Each tool, built about its grip, its head toward +y, as it hangs, as a robot's tool: a sleek
 * pearl-white shell over dark anodised parts, edge-lit in the site's blue, with a status LED. The
 * wrench's jaw glows along its inside edge; the hammer is a pulse hammer, its head a white drum
 * ringed in light with chrome faces along ±x; the magnifier is a scanner, a lit ring round its
 * lens with a crosshair over it; the screwdriver's bit is a blade of light; and the oil can is a
 * white canister with a window of glowing amber oil and its spout where it always was.
 */
const tools: Readonly<Record<BenchTool, (materials: Materials) => Group>> = {
  wrench: (materials) =>
    groupOf([
      part(rounded(0.054, 0.12, 0.034, 0.016), materials.shell, [0, -0.07, 0]),
      part(box(0.01, 0.09, 0.036), materials.trim, [0, -0.07, 0]),
      part(cylinder(0.02, 0.022, 0.016, 16), materials.graphite, [0, -0.136, 0]),
      part(rounded(0.036, 0.14, 0.02, 0.008), materials.shell, [0, 0.05, 0]),
      part(box(0.006, 0.11, 0.022), materials.trim, [0, 0.05, 0]),
      part(
        ring(0.05, 0.017, Math.PI * 1.55),
        materials.shell,
        [0, 0.17, 0],
        [0, 0, -Math.PI * 0.27],
      ),
      part(
        ring(0.034, 0.005, Math.PI * 1.45),
        materials.trim,
        [0, 0.17, 0.012],
        [0, 0, -Math.PI * 0.25],
      ),
      part(ball(0.007), materials.ready, [0, -0.03, 0.018]),
    ]),
  hammer: (materials) =>
    groupOf([
      part(cylinder(0.015, 0.017, 0.2, 14), materials.shell, [0, 0.03, 0]),
      part(cylinder(0.024, 0.024, 0.09, 16), materials.graphite, [0, -0.09, 0]),
      ...[-0.06, -0.12].map((y) =>
        part(cylinder(0.026, 0.026, 0.007, 18), materials.trim, [0, y, 0]),
      ),
      part(cylinder(0.038, 0.038, 0.12, 24), materials.shell, [0.01, 0.15, 0], [0, 0, Math.PI / 2]),
      ...[-1, 1].map((side) =>
        part(
          cylinder(0.041, 0.041, 0.009, 24),
          materials.trim,
          [0.01 + side * 0.034, 0.15, 0],
          [0, 0, Math.PI / 2],
        ),
      ),
      ...[-1, 1].map((side) =>
        part(
          cylinder(0.031, 0.034, 0.016, 24),
          materials.chrome,
          [0.01 + side * 0.066, 0.15, 0],
          [0, 0, Math.PI / 2],
        ),
      ),
      part(box(0.034, 0.016, 0.006), materials.trim, [0.01, 0.15, 0.037]),
      part(cylinder(0.025, 0.025, 0.012, 16), materials.graphite, [0, -0.14, 0]),
      part(ball(0.006), materials.amber, [0, -0.09, 0.024]),
    ]),
  magnifier: (materials) =>
    groupOf([
      part(ring(0.066, 0.013), materials.shell, [0, 0.12, 0]),
      part(ring(0.055, 0.004), materials.trim, [0, 0.12, 0.011]),
      part(cylinder(0.056, 0.056, 0.006, 32), materials.clear, [0, 0.12, 0], [Math.PI / 2, 0, 0]),
      part(box(0.07, 0.003, 0.002), materials.trim, [0, 0.12, 0.004]),
      part(box(0.003, 0.07, 0.002), materials.trim, [0, 0.12, 0.004]),
      part(rounded(0.032, 0.022, 0.026, 0.007), materials.graphite, [0, 0.194, 0]),
      part(ball(0.005), materials.fault, [0, 0.199, 0.013]),
      part(rounded(0.028, 0.032, 0.028, 0.008), materials.graphite, [0, 0.05, 0]),
      part(cylinder(0.017, 0.018, 0.15, 16), materials.shell, [0, -0.02, 0]),
      part(box(0.006, 0.09, 0.037), materials.trim, [0, -0.02, 0]),
      part(cylinder(0.02, 0.02, 0.012, 16), materials.graphite, [0, -0.1, 0]),
    ]),
  screwdriver: (materials) =>
    groupOf([
      part(cylinder(0.027, 0.031, 0.1, 6), materials.shell, [0, -0.05, 0]),
      ...[-0.085, -0.02].map((y) =>
        part(cylinder(0.031, 0.031, 0.008, 18), materials.trim, [0, y, 0]),
      ),
      part(cylinder(0.014, 0.022, 0.03, 16), materials.graphite, [0, 0.012, 0]),
      part(cylinder(0.006, 0.006, 0.13, 10), materials.trim, [0, 0.09, 0]),
      part(box(0.016, 0.018, 0.005), materials.chrome, [0, 0.162, 0]),
      part(cylinder(0.026, 0.026, 0.01, 16), materials.graphite, [0, -0.105, 0]),
      part(ball(0.005), materials.ready, [0, -0.05, 0.029]),
    ]),
  oilcan: (materials) =>
    groupOf([
      part(cylinder(0.056, 0.062, 0.12, 24), materials.shell, [0, -0.02, 0]),
      ...[-0.08, 0.04].map((y) =>
        part(cylinder(0.064, 0.064, 0.01, 24), materials.graphite, [0, y, 0]),
      ),
      part(box(0.018, 0.075, 0.01), materials.amber, [0, -0.02, 0.058]),
      part(cylinder(0.013, 0.056, 0.05, 24), materials.graphite, [0, 0.07, 0]),
      part(cylinder(0.015, 0.015, 0.012, 14), materials.trim, [0, 0.097, 0]),
      part(cylinder(0.005, 0.009, 0.16, 10), materials.chrome, [0.05, 0.13, 0], [0, 0, -0.75]),
      part(rounded(0.02, 0.07, 0.04, 0.008), materials.graphite, [-0.07, -0.01, 0]),
      part(box(0.004, 0.05, 0.03), materials.trim, [-0.081, -0.01, 0]),
    ]),
};

/**
 * Builds a tool: one of the benches', scaled up a little to read at the scene's size and baked, as
 * it moves only as one, or the fire extinguisher.
 */
export const toolModel = (materials: Materials, kind: ToolKind) => {
  if (kind === 'extinguisher') return extinguisherModel(materials);

  const tool = tools[kind](materials);
  tool.children.forEach((child) => child.scale.setScalar(1.45));
  tool.children.forEach((child) => child.position.multiplyScalar(1.45));

  return bake(tool);
};

/**
 * A crate and what the scene changes on it: an aluminium box with its build's hash etched on its
 * front and back, a lamp strip across its lid that shows its check, and the cache press's stamp on
 * its lid, shown once the press stamps it.
 */
export interface CrateModel {
  readonly group: Group;
  readonly stamp: Mesh;
  /** Lights its lamp strip in a colour, 0 dark to 1 full on. */
  readonly light: (color: string, strength: number) => void;
  readonly redraw: (hash: string) => void;
}

/**
 * Where each of a crate's finishes lies on its one sheet, as left, bottom, right and top, each 0
 * to 1 from the sheet's bottom left: its etched label across the top half, its aluminium in the
 * bottom left, and a swatch each for its dark bar and its lamp strip. A part takes its finish from
 * inside its patch, by `margin` of the patch each side, so a far-off crate never picks up the
 * patch next door.
 */
const crateSheet = {
  label: [0, 0.5, 1, 1],
  aluminium: [0, 0, 0.5, 0.5],
  bar: [0.56, 0.1, 0.76, 0.4],
  lamp: [0.8, 0.1, 1, 0.4],
  margin: 0.08,
} as const;

/** A patch of a sheet: its left, bottom, right and top. */
type Patch = readonly [number, number, number, number];

/** A patch drawn in by the sheet's margin on every side. */
const within = ([left, bottom, right, top]: Patch): Patch => {
  const [across, up] = [(right - left) * crateSheet.margin, (top - bottom) * crateSheet.margin];

  return [left + across, bottom + up, right - across, top - up];
};

/** A patch as a rectangle on a canvas `size` square: its left, top, width and height in pixels. */
const pixelsOf = ([left, bottom, right, top]: Patch, size: number) =>
  [left * size, (1 - top) * size, (right - left) * size, (top - bottom) * size] as const;

/**
 * A copy of a geometry, with no index, placed by `place`, that takes its finish from a patch of
 * the crate's sheet: spread across the inside of the patch as the geometry's own faces lie, or all
 * from the patch's middle when `flat`, for a part in one plain colour.
 */
const finished = (
  geometry: BufferGeometry,
  patch: Patch,
  place: (geometry: BufferGeometry) => void,
  flat = false,
) => {
  const copy = geometry.index === null ? geometry.clone() : geometry.toNonIndexed();
  place(copy);
  const [left, bottom, right, top] = within(patch);
  const uv = copy.getAttribute('uv');

  for (let index = 0; index < uv.count; index++) {
    const [u, v] = flat ? [0.5, 0.5] : [uv.getX(index), uv.getY(index)];
    uv.setXY(index, left + (right - left) * u, bottom + (top - bottom) * v);
  }

  return copy;
};

/** What every crate shares: its one geometry, and the sheets that say how rough, how metal, how bumpy and how lit each patch is. */
interface CrateKit {
  readonly geometry: BufferGeometry;
  readonly finish: CanvasTexture;
  readonly bumps: CanvasTexture;
  readonly lit: CanvasTexture;
}

/** The crates' shared kit, by the materials it was drawn from. */
const crateKits = new WeakMap<Materials, CrateKit>();

/** How rough and how metal each of a crate's finishes is: its aluminium and its bar as the shared materials are, its label and its lamp strip as their own. */
const crateFinishes = {
  label: { roughness: 0.4, metalness: 0.55 },
  bar: { roughness: 0.55 * 0.7, metalness: 0.55 },
  lamp: { roughness: 0.3, metalness: 0.2 },
} as const;

/** The pixels across the crates' shared sheets. */
const kitSize = 1024;

/**
 * Draws the crates' bump sheet: flat everywhere but the aluminium's patch, which holds the brushed
 * streaks of the shared aluminium, repeated across the patch's inside as often as that material
 * repeats them across a face.
 */
const drawBumps = (context: CanvasRenderingContext2D, aluminium: MeshStandardMaterial) => {
  context.fillStyle = '#9a9a9a';
  context.fillRect(0, 0, kitSize, kitSize);
  const streaks = grainOf(aluminium);
  if (streaks === null) return;

  const [x, y, width, height] = pixelsOf(crateSheet.aluminium, kitSize);
  const [left, top, wide, tall] = pixelsOf(within(crateSheet.aluminium), kitSize);
  const repeats = aluminium.bumpMap?.repeat.x ?? 1;
  const pattern = context.createPattern(streaks, 'repeat');
  if (pattern === null) return;

  pattern.setTransform(
    new DOMMatrix()
      .translate(left, top)
      .scale(wide / repeats / streaks.width, tall / repeats / streaks.height),
  );
  context.fillStyle = pattern;
  context.fillRect(x, y, width, height);
};

/**
 * Draws the crates' finish sheet from their bump sheet: how rough each pixel is in green and how
 * metal in blue, as three.js reads them. The aluminium is as rough as its streaks make the shared
 * aluminium, and each other patch one even finish.
 */
const drawFinish = (
  context: CanvasRenderingContext2D,
  bumps: CanvasRenderingContext2D,
  aluminium: MeshStandardMaterial,
) => {
  const image = bumps.getImageData(0, 0, kitSize, kitSize);
  const { data } = image;

  for (let index = 0; index < data.length; index += 4) {
    data[index + 1] = (data[index + 1] ?? 0) * aluminium.roughness;
    data[index + 2] = aluminium.metalness * 255;
  }

  context.putImageData(image, 0, 0);
  (['label', 'bar', 'lamp'] as const).forEach((name) => {
    const { roughness, metalness } = crateFinishes[name];
    context.fillStyle = `rgb(0,${Math.round(roughness * 255)},${Math.round(metalness * 255)})`;
    context.fillRect(...pixelsOf(crateSheet[name], kitSize));
  });
};

/** Builds what every crate shares, once for each set of materials. */
const crateKitOf = (materials: Materials, anisotropy: number): CrateKit => {
  const found = crateKits.get(materials);
  if (found !== undefined) return found;

  const s = crateSize;
  const side = box(s * 0.84, s * 0.56, 0.004);
  const geometry = mergeGeometries([
    finished(rounded(s, s, s, 0.03), crateSheet.aluminium, () => undefined),
    finished(side, crateSheet.label, (front) => front.translate(0, 0, s / 2 + 0.002)),
    finished(side, crateSheet.label, (back) =>
      back.rotateY(Math.PI).translate(0, 0, -s / 2 - 0.002),
    ),
    finished(
      rounded(s * 0.7, 0.03, 0.06, 0.012),
      crateSheet.lamp,
      (strip) => strip.translate(0, s / 2 + 0.01, 0),
      true,
    ),
    finished(
      box(s + 0.004, 0.03, 0.03),
      crateSheet.bar,
      (bar) => bar.translate(0, -s / 2 + 0.05, s / 2 - 0.012),
      true,
    ),
  ]);

  const [bumps, finish, lit] = [
    canvasOf(kitSize, kitSize),
    canvasOf(kitSize, kitSize),
    canvasOf(256, 256),
  ];
  drawBumps(bumps.context, materials.aluminium);
  drawFinish(finish.context, bumps.context, materials.aluminium);
  lit.context.fillStyle = '#000000';
  lit.context.fillRect(0, 0, 256, 256);
  lit.context.fillStyle = '#ffffff';
  lit.context.fillRect(...pixelsOf(crateSheet.lamp, 256));

  const textures = [finish, bumps, lit].map(({ canvas }) => new CanvasTexture(canvas));
  textures.forEach((texture) => {
    texture.anisotropy = anisotropy;
  });
  const [finishes, bumped, lights] = textures;
  if (finishes === undefined || bumped === undefined || lights === undefined)
    throw new Error('A crate needs its sheets');

  const kit = { geometry, finish: finishes, bumps: bumped, lit: lights };
  crateKits.set(materials, kit);

  return kit;
};

/** The pixels across a crate's own patch of the yard's sheet, and across the label drawn onto it. */
const sheetSize = { sheet: 256, label: [192, 128] } as const;

/**
 * What the yard's shader swaps in the standard one: each crate takes its colours from its own
 * patch of the yard's sheet, `across` patches to a side, and its lamp strip's glow from the yard.
 */
const yardSwaps = (across: number) =>
  ({
    vertex: [
      [
        '#include <common>',
        `#include <common>
attribute vec2 cell;
attribute vec3 lit;
varying vec3 vLit;`,
      ],
      [
        '#include <uv_vertex>',
        `#include <uv_vertex>
vMapUv = ( vMapUv + cell ) / ${across}.0;
vLit = lit;`,
      ],
    ],
    fragment: [
      [
        '#include <common>',
        `#include <common>
varying vec3 vLit;`,
      ],
      ['vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vLit;'],
    ],
  }) as const;

/**
 * Every crate in a scene, drawn in one call: `mesh` draws them all and casts their shadows, and
 * `crate` builds one more, up to the number the yard was made for. Before each frame's render the
 * yard places and lights the crates that show.
 */
export interface CrateYard {
  readonly mesh: InstancedMesh;
  readonly crate: () => CrateModel;
}

/**
 * Builds a yard for up to `count` crates, which all draw in one call and cast their shadows in
 * another: each crate's box, etched sides, lamp strip and bar are one geometry, which the graphics
 * card places once for each crate, and take their colours from a patch of one sheet, which holds
 * each crate's hash, and their finish from the sheets all crates share. A crate's own mesh stays
 * in the scene where the scene moves it, on `stagedLayer`, for the pointer and the outline; a new
 * hash is sent to the graphics card as its patch alone. Each crate's lid is ready to take the
 * cache press's `stamp`, hidden until then.
 */
export const crateYardOf = (
  renderer: WebGLRenderer,
  materials: Materials,
  inks: Inks,
  stamp: Material,
  count: number,
): CrateYard => {
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const kit = crateKitOf(materials, anisotropy);
  const across = Math.max(1, Math.ceil(Math.sqrt(count)));
  const { sheet: size } = sheetSize;
  const sheet = canvasOf(across * size, across * size);
  const patch = canvasOf(size, size);
  const label = canvasOf(...sheetSize.label);
  const texture = textureOf(sheet.canvas, anisotropy);
  const sent = new Texture(patch.canvas);
  const colours = [
    ['#d9d8d2', [0, 0.5, 1, 1]],
    [`#${materials.aluminium.color.getHexString()}`, [0, 0, 1, 0.5]],
    [`#${materials.graphite.color.getHexString()}`, crateSheet.bar],
    ['#16191a', crateSheet.lamp],
  ] as const;

  const material = new MeshStandardMaterial({
    map: texture,
    emissiveMap: kit.lit,
    emissive: '#000000',
    roughness: 1,
    metalness: 1,
    roughnessMap: kit.finish,
    metalnessMap: kit.finish,
    bumpMap: kit.bumps,
    bumpScale: materials.aluminium.bumpScale,
  });
  const swaps = yardSwaps(across);
  material.customProgramCacheKey = () => `crates ${across}`;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = swapped(shader.vertexShader, swaps.vertex);
    shader.fragmentShader = swapped(shader.fragmentShader, swaps.fragment);
  };

  const geometry = new BufferGeometry();
  Object.entries(kit.geometry.attributes).forEach(([name, attribute]) => {
    geometry.setAttribute(name, attribute);
  });
  geometry.setIndex(kit.geometry.getIndex());
  const [patches, lit] = [
    new InstancedBufferAttribute(new Float32Array(count * 2), 2),
    new InstancedBufferAttribute(new Float32Array(count * 3), 3),
  ];
  [patches, lit].forEach((attribute) => attribute.setUsage(DynamicDrawUsage));
  geometry.setAttribute('cell', patches);
  geometry.setAttribute('lit', lit);

  const mesh = new InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  Object.assign(mesh, {
    count: 0,
    castShadow: true,
    receiveShadow: true,
    frustumCulled: false,
    matrixAutoUpdate: false,
    raycast: () => undefined,
  });

  const standIn = new MeshBasicMaterial();
  const bodies: Array<Mesh> = [];
  const glows: Array<Color> = [];
  const at = new Vector2();
  let live = false;

  const crate = (): CrateModel => {
    const index = bodies.length;
    if (index >= count) throw new Error(`The yard holds ${count} crates`);

    const [column, row] = [index % across, Math.floor(index / across)];
    const body = new Mesh(kit.geometry, standIn);
    body.layers.set(stagedLayer);
    const glow = new Color('#000000');
    bodies.push(body);
    glows.push(glow);

    const s = crateSize;
    const stamped = part(
      new PlaneGeometry(0.3, 0.1),
      stamp,
      [0, s / 2 + 0.002, 0.11],
      [-Math.PI / 2, 0, 0],
    );
    stamped.castShadow = false;
    stamped.visible = false;

    const redraw = (hash: string) => {
      colours.forEach(([color, area]) => {
        patch.context.fillStyle = color;
        patch.context.fillRect(...pixelsOf(area, size));
      });
      drawHash(label.context, inks, hash);
      patch.context.drawImage(label.canvas, ...pixelsOf(within(crateSheet.label), size));
      sheet.context.drawImage(patch.canvas, column * size, (across - 1 - row) * size);

      if (live)
        renderer.copyTextureToTexture(sent, texture, null, at.set(column * size, row * size));
      else texture.needsUpdate = true;
    };

    return {
      group: groupOf([body, stamped]),
      stamp: stamped,
      light: (color, strength) => {
        glow.copy(colorOf(color)).multiplyScalar(strength * 4.2);
      },
      redraw,
    };
  };

  const sync = () => {
    live = true;

    if (!mesh.visible) return;

    let shown = 0;

    bodies.forEach((body, index) => {
      if (!shows(body)) return;

      const glow = glows[index] ?? standIn.color;
      mesh.setMatrixAt(shown, body.matrixWorld);
      patches.setXY(shown, index % across, Math.floor(index / across));
      lit.setXYZ(shown, glow.r, glow.g, glow.b);
      shown += 1;
    });

    mesh.count = shown;
    [mesh.instanceMatrix, patches, lit].forEach((attribute) => {
      attribute.needsUpdate = true;
    });
  };

  beforeFrame.set(mesh, sync);

  return { mesh, crate };
};

/** An upgrade's model and its lamp: the scene lights the lamp by where the upgrade is and whether it works. */
export interface UpgradeModel {
  readonly group: Group;
  readonly lamp: MeshStandardMaterial;
}

/**
 * Builds a skill's upgrade as a machined cartridge: a brushed aluminium case with dark grips at
 * its sides, a glass face with the skill's mark lit on it, a lamp strip along its top, and pins at
 * its back that seat in a socket, baked, as it moves only as one.
 */
export const upgradeModel = (
  materials: Materials,
  anisotropy: number,
  mark: HTMLImageElement | null,
): UpgradeModel => {
  const { canvas, context } = canvasOf(160, 112);
  drawUpgrade(context, mark);
  const texture = textureOf(canvas, anisotropy);
  const face = new MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: '#ffffff',
    emissiveIntensity: 0.8,
    metalness: 0.2,
    roughness: 0.15,
  });
  const lamp = lampOf();
  const [w, h, d] = [0.24, 0.17, 0.12];
  const group = groupOf([
    part(rounded(w, h, d, 0.028), materials.aluminium),
    ...[-1, 1].map((side) =>
      part(rounded(0.03, h * 0.86, d * 0.82, 0.012), materials.graphite, [
        side * (w / 2 + 0.006),
        0,
        0,
      ]),
    ),
    part(rounded(w * 0.8, h * 0.66, 0.012, 0.012), materials.graphite, [0, -0.006, d / 2]),
    part(box(w * 0.74, h * 0.58, 0.004), face, [0, -0.006, d / 2 + 0.006]),
    part(rounded(w * 0.6, 0.018, 0.04, 0.008), lamp, [0, h / 2 + 0.004, 0.01]),
    ...[-0.06, 0, 0.06].map((x) =>
      part(
        cylinder(0.008, 0.008, 0.03, 8),
        materials.steel,
        [x, -0.01, -d / 2 - 0.012],
        [Math.PI / 2, 0, 0],
      ),
    ),
  ]);

  return { group: bake(group), lamp };
};
