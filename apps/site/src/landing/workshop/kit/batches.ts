import {
  BatchedMesh,
  BufferAttribute,
  BufferGeometry,
  DataTexture,
  FloatType,
  InstancedMesh,
  type Material,
  type Mesh,
  MeshDepthMaterial,
  MeshStandardMaterial,
  type Object3D,
  RGBAFormat,
  ShaderChunk,
  SkinnedMesh,
  Texture,
} from 'three';

import { meshIn, shadeLayer, twinOf } from './parts';

/**
 * The layer a mesh moves to once a batch draws it: out of the cameras' and the lights' sight, so
 * it's never drawn itself, and still where the pointer and the outline look for it.
 */
export const stagedLayer = 3;

/** How few meshes may share a material, and how they take and cast shadows, for a batch to be worth drawing them. */
const fewest = 3;

/**
 * What a batch keeps of its meshes' geometries, and what fills one a geometry lacks: every mesh in
 * a batch needs the same attributes.
 */
const kept = [
  ['position', 0],
  ['normal', 0],
  ['uv', 0],
  ['uv1', 0],
  ['color', 1],
  ['tangent', 0],
] as const;

/** The layers of a mesh the camera draws, and of a shadow shape, which only the lights' shadow cameras do. */
const [drawn, shading] = [1, 1 << shadeLayer];

/**
 * Where a mesh goes once a batch draws it: one the camera drew to `stagedLayer`, and a shadow
 * shape, which nothing points at or outlines, to no layer at all.
 */
const stagedFrom = (layers: number) => (layers === drawn ? 1 << stagedLayer : 0);

/**
 * The finishes of a batch whose meshes each keep a material of their own: eight numbers a mesh,
 * its colour and how rough it is, then its glow and how metal it is, and the texture the graphics
 * card reads them from. `kind` is what the meshes' materials have in common.
 */
interface Finishes {
  readonly kind: string;
  readonly numbers: Float32Array;
  readonly texture: DataTexture;
}

/**
 * A mesh a batch draws: its place in the batch, the layers it was on, what it was made of, and
 * what the batch last heard of it. `placed` keeps its placing as exactly as the mesh does, so a
 * still mesh matches it and is never sent again. `finishes` is null where the batch draws in the one material
 * all its meshes share.
 */
interface Staged {
  readonly mesh: Mesh<BufferGeometry, Material>;
  readonly layers: number;
  readonly batch: BatchedMesh;
  readonly id: number;
  readonly finishes: Finishes | null;
  readonly material: Material;
  readonly geometry: BufferGeometry;
  readonly version: number;
  readonly placed: Float64Array;
  shown: boolean;
  loose: boolean;
}

/** The scene's batches: `sync` tells them where their meshes are and which show, before each frame's render. */
export interface Batches {
  /** How many meshes the batches draw, and in how many draws. */
  readonly counts: () => { readonly meshes: number; readonly batches: number };
  /** The original surface meshes that can draw on their own in a close-up. */
  readonly draws: (object: Object3D) => boolean;
  readonly sync: () => void;
  readonly dispose: () => void;
}

/**
 * Whether a material draws solid in the plain way: nothing shows through it or is cut out of it,
 * and it has no shader of its own.
 */
const solid = (material: Material) =>
  !material.transparent &&
  material.depthWrite &&
  material.depthTest &&
  material.alphaTest === 0 &&
  !material.alphaToCoverage &&
  !('isShaderMaterial' in material) &&
  !('isLineBasicMaterial' in material);

/**
 * `object` as a mesh a batch can draw, or null: plain, solid, not mirrored, and either one the
 * camera draws or a shadow shape, which needs no normals.
 */
const batchable = (object: Object3D): Mesh<BufferGeometry, Material> | null => {
  const mesh = meshIn(object);
  if (mesh === null) return null;

  if (mesh instanceof InstancedMesh || mesh instanceof SkinnedMesh || mesh instanceof BatchedMesh)
    return null;

  const { material, geometry } = mesh;
  if (Array.isArray(material) || !solid(material)) return null;

  const { mask } = mesh.layers;
  const plain =
    (mask === drawn || mask === shading) &&
    !Object.hasOwn(mesh, 'onBeforeRender') &&
    !Object.hasOwn(mesh, 'onAfterRender') &&
    mesh.customDepthMaterial === undefined &&
    mesh.customDistanceMaterial === undefined &&
    Object.keys(geometry.morphAttributes).length === 0 &&
    geometry.drawRange.start === 0 &&
    geometry.drawRange.count === Infinity &&
    geometry.hasAttribute('position') &&
    (geometry.hasAttribute('normal') || mask === shading);
  if (!plain || mesh.matrixWorld.determinant() <= 0) return null;

  // SAFETY: the material was just found to be one material, not a list.
  return mesh as Mesh<BufferGeometry, Material>;
};

/**
 * What a plain material has in common with others a finish batch can draw beside it: everything
 * about it but its colour, its glow, and how rough and how metal it is, which the batch keeps for
 * each mesh. The workshop's repeating surfaces can share a batch when both textures and the
 * relief scale match. Other drawings and materials with shader hooks stay separate.
 */
const plainKind = (material: MeshStandardMaterial) => {
  if (
    Object.hasOwn(material, 'onBeforeCompile') ||
    Object.hasOwn(material, 'customProgramCacheKey')
  )
    return null;

  const { map, bumpMap, roughnessMap, bumpScale } = material;
  const textured = bumpMap !== null && bumpMap === roughnessMap;
  const other = Object.entries(material).some(
    ([key, value]) =>
      value instanceof Texture &&
      !(textured && (key === 'map' || key === 'roughnessMap' || key === 'bumpMap')),
  );
  if (other) return null;

  // Serialising the maps would encode their canvases for every mesh. Compare the textures by
  // identity instead, so two dyes over the same cloth cost one draw even while one changes.
  const bare = textured
    ? Object.assign(twinOf(material), { map: null, roughnessMap: null, bumpMap: null })
    : material;

  return JSON.stringify({
    ...bare.toJSON(),
    grain: textured ? [map?.uuid, bumpMap.uuid, bumpScale] : null,
    uuid: '',
    name: '',
    color: 0,
    emissive: 0,
    emissiveIntensity: 0,
    roughness: 0,
    metalness: 0,
    envMapIntensity: material.envMapIntensity,
  });
};

/** Swapping a drawing or changing a bump scale doesn't require a new shader. Track those
 * changes too, so one mesh can't keep drawing with a previous batch's textures. */
interface KnownKind {
  readonly version: number;
  readonly kind: string | null;
  readonly map: Texture | null;
  readonly bumpMap: Texture | null;
  readonly roughnessMap: Texture | null;
  readonly bumpScale: number;
}

const kinds = new WeakMap<MeshStandardMaterial, KnownKind>();

const kindOf = (material: Material) => {
  if (!(material instanceof MeshStandardMaterial)) return null;

  const known = kinds.get(material);
  const { version, map, bumpMap, roughnessMap, bumpScale } = material;
  if (
    known?.version === version &&
    known.map === map &&
    known.bumpMap === bumpMap &&
    known.roughnessMap === roughnessMap &&
    known.bumpScale === bumpScale
  )
    return known.kind;

  const kind = plainKind(material);
  kinds.set(material, { version, kind, map, bumpMap, roughnessMap, bumpScale });

  return kind;
};

/** `material` as a plain material of a kind, or null when it isn't one. */
const plainOf = (material: Material, kind: string) =>
  material instanceof MeshStandardMaterial && kindOf(material) === kind ? material : null;

/** How many numbers a finish batch keeps for each mesh. */
const finishSize = 8;

/**
 * Writes one of a mesh's finish numbers into a batch's, and says whether it changed.
 */
const put = (numbers: Float32Array, at: number, value: number) => {
  const next = Math.fround(value);
  if (numbers[at] === next) return false;

  numbers[at] = next;

  return true;
};

/**
 * Writes a material's finish into a batch's numbers for the mesh at `id`, and marks the texture to
 * be sent again if any of it changed.
 */
const paint = ({ numbers, texture }: Finishes, id: number, material: MeshStandardMaterial) => {
  const { color, emissive, emissiveIntensity: glow } = material;
  const at = id * finishSize;
  let changed = put(numbers, at, color.r);
  changed = put(numbers, at + 1, color.g) || changed;
  changed = put(numbers, at + 2, color.b) || changed;
  changed = put(numbers, at + 3, material.roughness) || changed;
  changed = put(numbers, at + 4, emissive.r * glow) || changed;
  changed = put(numbers, at + 5, emissive.g * glow) || changed;
  changed = put(numbers, at + 6, emissive.b * glow) || changed;
  changed = put(numbers, at + 7, material.metalness) || changed;

  if (changed) texture.needsUpdate = true;
};

/** Finishes for up to `count` meshes of a kind, two points of a square texture each. */
const finishesFor = (kind: string, count: number): Finishes => {
  const across = Math.max(2, Math.ceil(Math.sqrt(count * 2)));
  const numbers = new Float32Array(across * across * 4);
  const texture = new DataTexture(numbers, across, across, RGBAFormat, FloatType);
  texture.needsUpdate = true;

  return { kind, numbers, texture };
};

/**
 * What a finish batch's shader swaps in the standard one's vertex half: it reads the mesh's two
 * points from the finishes and hands them, unblended, to the other half.
 */
const vertexSwaps = [
  [
    '#include <batching_pars_vertex>',
    `#include <batching_pars_vertex>
uniform highp sampler2D finishes;
flat varying vec4 vFinishTint;
flat varying vec4 vFinishGlow;`,
  ],
  [
    '#include <batching_vertex>',
    `#include <batching_vertex>
{
  int across = textureSize( finishes, 0 ).x;
  int first = int( getIndirectIndex( gl_DrawID ) ) * 2;
  vFinishTint = texelFetch( finishes, ivec2( first % across, first / across ), 0 );
  vFinishGlow = texelFetch( finishes, ivec2( ( first + 1 ) % across, ( first + 1 ) / across ), 0 );
}`,
  ],
] as const;

/**
 * What a finish batch's shader swaps in the standard one's other half: the colour, the glow, and
 * how rough and how metal come from the mesh's finish, not from the material.
 */
const fragmentSwaps = [
  [
    '#include <common>',
    `#include <common>
flat varying vec4 vFinishTint;
flat varying vec4 vFinishGlow;`,
  ],
  [
    'vec4 diffuseColor = vec4( diffuse, opacity );',
    'vec4 diffuseColor = vec4( vFinishTint.rgb, opacity );',
  ],
  ['vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = vFinishGlow.rgb;'],
  [
    '#include <roughnessmap_fragment>',
    ShaderChunk.roughnessmap_fragment.replace(
      'float roughnessFactor = roughness;',
      'float roughnessFactor = vFinishTint.a;',
    ),
  ],
  ['#include <metalnessmap_fragment>', 'float metalnessFactor = vFinishGlow.a;'],
] as const;

/** A shader's source with each swap made, which must find what it swaps: three.js may move it between versions. */
export const swapped = (source: string, swaps: ReadonlyArray<readonly [string, string]>) =>
  swaps.reduce((text, [from, to]) => {
    if (!text.includes(from)) throw new Error(`The standard shader has no "${from}" to swap`);

    return text.replace(from, to);
  }, source);

/**
 * The material a finish batch draws in: a copy of one of its meshes' plain materials, whose shader
 * takes each mesh's colour, glow, roughness and metalness from the batch's finishes.
 */
const finishMaterialOf = (like: MeshStandardMaterial, { texture }: Finishes) => {
  const material = like.clone();
  material.customProgramCacheKey = () => 'finishes';
  material.onBeforeCompile = (shader) => {
    shader.uniforms['finishes'] = { value: texture };
    shader.vertexShader = swapped(shader.vertexShader, vertexSwaps);
    shader.fragmentShader = swapped(shader.fragmentShader, fragmentSwaps);
  };

  return material;
};

/** Whether an object shows: it and everything over it, up to `root`, which it hangs under. */
const showsIn = (root: Object3D, object: Object3D) => {
  let at: Object3D | null = object;

  while (at !== null && at !== root) {
    if (!at.visible) return false;

    at = at.parent;
  }

  return at === root;
};

/** How many times a geometry's points have been written again since they were made. */
const versionOf = (geometry: BufferGeometry) => {
  const points = geometry.getAttribute('position');

  return points instanceof BufferAttribute ? points.version : points.data.version;
};

/** Whether two lists of sixteen numbers, a placing each, are the same. */
const alike = (a: ArrayLike<number>, b: ArrayLike<number>) => {
  for (let index = 0; index < 16; index++) if (a[index] !== b[index]) return false;

  return true;
};

/** One of a geometry's attributes as plain numbers, `size` to a vertex, or null where it can't be read so. */
const numbersOf = (geometry: BufferGeometry, name: string, size: number, fill: number) => {
  const count = geometry.getAttribute('position').count;
  if (!geometry.hasAttribute(name))
    return new BufferAttribute(new Float32Array(count * size).fill(fill), size);

  const from = geometry.getAttribute(name);
  if (from.itemSize !== size || from.count !== count) return null;

  if (from instanceof BufferAttribute && from.array instanceof Float32Array && !from.normalized)
    return new BufferAttribute(from.array, size);

  const numbers = new Float32Array(count * size);

  for (let vertex = 0; vertex < count; vertex++)
    for (let part = 0; part < size; part++)
      numbers[vertex * size + part] = from.getComponent(vertex, part);

  return new BufferAttribute(numbers, size);
};

/**
 * A geometry as a batch takes it: only the attributes in `sizes`, each as wide as the batch holds
 * it and filled in where the geometry has none, and an index, counted out where it has none. Null
 * where an attribute is the wrong width.
 */
const fitted = (geometry: BufferGeometry, sizes: ReadonlyMap<string, number>) => {
  const out = new BufferGeometry();

  for (const [name, fill] of kept) {
    const size = sizes.get(name);
    if (size === undefined) continue;

    const numbers = numbersOf(geometry, name, size, fill);
    if (numbers === null) return null;

    out.setAttribute(name, numbers);
  }

  const count = geometry.getAttribute('position').count;
  out.setIndex(
    geometry.getIndex() ??
      new BufferAttribute(
        Uint32Array.from({ length: count }, (_, vertex) => vertex),
        1,
      ),
  );

  return out;
};

/** How wide a batch holds each attribute any of its geometries has: as the first that has it does. */
const sizesOf = (geometries: ReadonlyArray<BufferGeometry>) => {
  const sizes = new Map<string, number>();

  for (const [name] of kept) {
    const first = geometries.find((geometry) => geometry.hasAttribute(name));
    if (first !== undefined) sizes.set(name, first.getAttribute(name).itemSize);
  }

  return sizes;
};

/**
 * One batch for meshes on the same layers that take and cast shadows alike, and either share a
 * material or have plain materials of one kind: each mesh's geometry goes into the batch's buffers
 * once, however many meshes use it, and each mesh becomes a place in the batch, which the graphics
 * card moves it to. Its shadow draws in `depth`, which every batch shares, so the lights' shadow
 * renders keep one shader for batches as they keep one for single meshes. Returns the batch and
 * the meshes it draws; a mesh whose geometry doesn't fit stays as it was.
 */
const batchOf = (
  meshes: ReadonlyArray<Mesh<BufferGeometry, Material>>,
  depth: MeshDepthMaterial,
) => {
  const [first] = meshes;
  if (first === undefined) return null;

  const kind = first.layers.mask === drawn ? kindOf(first.material) : null;
  const plain = kind === null ? null : plainOf(first.material, kind);
  const finishes = kind === null ? null : finishesFor(kind, meshes.length);
  const material =
    plain === null || finishes === null
      ? twinOf(first.material)
      : finishMaterialOf(plain, finishes);

  const sizes = sizesOf(meshes.map((mesh) => mesh.geometry));
  const fits = new Map<BufferGeometry, BufferGeometry | null>();
  meshes.forEach((mesh) => {
    if (!fits.has(mesh.geometry)) fits.set(mesh.geometry, fitted(mesh.geometry, sizes));
  });
  const taken = meshes.filter((mesh) => fits.get(mesh.geometry) !== null);
  if (taken.length < fewest) return null;

  const [vertices, indices] = [...fits.values()].reduce(
    ([points, corners], geometry) =>
      geometry === null
        ? [points, corners]
        : [
            points + geometry.getAttribute('position').count,
            corners + (geometry.getIndex()?.count ?? 0),
          ],
    [0, 0],
  );
  const batch = new BatchedMesh(taken.length, vertices, indices, material);
  Object.assign(batch, {
    customDepthMaterial: depth,
    castShadow: first.castShadow,
    receiveShadow: first.receiveShadow,
    renderOrder: first.renderOrder,
    frustumCulled: false,
    perObjectFrustumCulled: false,
    sortObjects: false,
    matrixAutoUpdate: false,
    raycast: () => undefined,
  });
  batch.layers.mask = first.layers.mask;

  const ids = new Map<BufferGeometry, number>();
  const staged = taken.map((mesh): Staged => {
    const fit = fits.get(mesh.geometry) ?? new BufferGeometry();
    const geometry = ids.get(mesh.geometry) ?? batch.addGeometry(fit);
    ids.set(mesh.geometry, geometry);
    const id = batch.addInstance(geometry);
    batch.setMatrixAt(id, mesh.matrixWorld);
    const layers = mesh.layers.mask;
    mesh.layers.mask = stagedFrom(layers);

    return {
      mesh,
      layers,
      batch,
      id,
      finishes,
      material: mesh.material,
      geometry: mesh.geometry,
      version: versionOf(mesh.geometry),
      placed: Float64Array.from(mesh.matrixWorld.elements),
      shown: true,
      loose: false,
    };
  });

  return { batch, staged, finishes };
};

/**
 * Hands the scene's meshes that share a material to batches, so each such material draws in one
 * call, its meshes placed by the graphics card from a texture of their placings rather than one
 * by one by the page. Meshes in plain materials or over the same grain go to one batch for each
 * kind of material, whoever's material each is: the batch keeps each mesh's colour, glow,
 * roughness and metalness, and follows them as they change. A mesh a batch draws stays in the scene where it was, on `stagedLayer`, so
 * what moves it, points at it, outlines it or measures it carries on as before. Built once the
 * scene is whole; what's added later draws itself.
 */
export const batchesOf = (scene: Object3D): Batches => {
  scene.updateMatrixWorld(true);
  const groups = new Map<string, Array<Mesh<BufferGeometry, Material>>>();
  scene.traverse((object) => {
    const mesh = batchable(object);
    if (mesh === null) return;

    const kind = mesh.layers.mask === drawn ? kindOf(mesh.material) : null;
    const key = [
      kind ?? mesh.material.uuid,
      mesh.layers.mask,
      mesh.castShadow,
      mesh.receiveShadow,
      mesh.renderOrder,
    ].join('|');
    groups.set(key, [...(groups.get(key) ?? []), mesh]);
  });

  const depth = new MeshDepthMaterial();
  const made = [...groups.values()].flatMap((meshes) => {
    const batch = meshes.length < fewest ? null : batchOf(meshes, depth);

    return batch === null ? [] : [batch];
  });
  const staged = made.flatMap((each) => each.staged);
  const surfaces = new WeakSet<Object3D>();
  staged.forEach(({ mesh, layers }) => {
    if (layers === drawn) surfaces.add(mesh);
  });
  made.forEach(({ batch }) => {
    scene.add(batch);
  });

  /** Hands a mesh back to draw itself, as when what it's made of changed under the batch. */
  const loosen = (each: Staged) => {
    each.loose = true;
    surfaces.delete(each.mesh);
    each.batch.setVisibleAt(each.id, false);
    each.mesh.layers.mask = each.layers;
  };

  return {
    counts: () => ({ meshes: staged.filter((each) => !each.loose).length, batches: made.length }),
    draws: (object) => surfaces.has(object),
    sync: () => {
      for (const each of staged) {
        if (each.loose) continue;

        const { mesh, placed, finishes } = each;
        const plain = finishes === null ? null : plainOf(mesh.material, finishes.kind);
        const made = finishes === null ? mesh.material === each.material : plain !== null;
        const same =
          made &&
          mesh.geometry === each.geometry &&
          versionOf(mesh.geometry) === each.version &&
          mesh.castShadow === each.batch.castShadow &&
          mesh.receiveShadow === each.batch.receiveShadow &&
          solid(mesh.material);

        if (!same) {
          loosen(each);
          continue;
        }

        const shown = mesh.material.visible && showsIn(scene, mesh);

        if (shown !== each.shown) {
          each.shown = shown;
          each.batch.setVisibleAt(each.id, shown);
        }

        if (!shown) continue;

        if (finishes !== null && plain !== null) paint(finishes, each.id, plain);

        const { elements } = mesh.matrixWorld;
        if (alike(elements, placed)) continue;

        placed.set(elements);

        if (mesh.matrixWorld.determinant() > 0) each.batch.setMatrixAt(each.id, mesh.matrixWorld);
        else loosen(each);
      }
    },
    dispose: () => {
      staged.forEach((each) => {
        surfaces.delete(each.mesh);
        each.mesh.layers.mask = each.layers;
      });
      made.forEach(({ batch, finishes }) => {
        batch.removeFromParent();
        batch.dispose();
        const materials: ReadonlyArray<Material> = [batch.material].flat();
        materials.forEach((material) => material.dispose());
        finishes?.texture.dispose();
      });
      depth.dispose();
    },
  };
};
