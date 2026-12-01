import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  InstancedMesh,
  LinearFilter,
  Material,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  RepeatWrapping,
  ShaderChunk,
  ShaderMaterial,
  SkinnedMesh,
  SphereGeometry,
  SRGBColorSpace,
  type Texture,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import type { Inks } from './inks';

/**
 * The workshop's materials: machined aluminium, dark anodised metal, steel, rubber, the terminal
 * glass of visors and screens, clear glass, and the site's blue, lit. The robotics kit adds a
 * glowing trim in the site's blue for edge-lit strips, carbon fibre, polished chrome for actuator
 * rods, copper for coils and springs' contacts, lit trims in the signal colours: a ready green, a
 * warning amber and a fault red, and the glossy pearl-white shell the tools are moulded in.
 */
export interface Materials {
  readonly aluminium: MeshStandardMaterial;
  readonly graphite: MeshStandardMaterial;
  readonly steel: MeshStandardMaterial;
  readonly rubber: MeshStandardMaterial;
  readonly glass: MeshStandardMaterial;
  readonly clear: MeshPhysicalMaterial;
  readonly blue: MeshStandardMaterial;
  readonly trim: MeshStandardMaterial;
  readonly carbon: MeshPhysicalMaterial;
  readonly chrome: MeshStandardMaterial;
  readonly copper: MeshStandardMaterial;
  readonly ready: MeshStandardMaterial;
  readonly amber: MeshStandardMaterial;
  readonly fault: MeshStandardMaterial;
  readonly shell: MeshPhysicalMaterial;
}

/** A grey canvas as a data texture, tiled: for roughness and bumps, not colour. */
const dataOf = (
  draw: (context: CanvasRenderingContext2D, size: number) => void,
  repeat: number,
) => {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (context !== null) draw(context, size);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeat, repeat);

  return texture;
};

/** Brushed metal: fine streaks across, each a little lighter or darker, as a lathe or a belt leaves them. */
const brushed = (repeat: number) =>
  dataOf((context, size) => {
    context.fillStyle = '#9a9a9a';
    context.fillRect(0, 0, size, size);

    for (let line = 0; line < 900; line++) {
      const shade = 110 + Math.floor(Math.random() * 90);
      context.fillStyle = `rgba(${shade},${shade},${shade},0.35)`;
      context.fillRect(
        Math.random() * size - 40,
        Math.random() * size,
        40 + Math.random() * 160,
        1,
      );
    }
  }, repeat);

/** Anodised grain: a fine even speckle, so dark metal catches the light a little unevenly. */
const grain = (repeat: number) =>
  dataOf((context, size) => {
    const image = context.createImageData(size, size);

    for (let index = 0; index < size * size; index++) {
      const shade = 150 + Math.floor(Math.random() * 60);
      image.data.set([shade, shade, shade, 255], index * 4);
    }

    context.putImageData(image, 0, 0);
  }, repeat);

/** Carbon fibre: a two-by-two twill of dark tows, each lit along its length, as the weave shows under lacquer. */
const weave = () => {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const tow = size / 8;

  if (context !== null) {
    context.fillStyle = '#0d0f11';
    context.fillRect(0, 0, size, size);

    for (let row = 0; row < 8; row++)
      for (let column = 0; column < 8; column++) {
        const across = Math.floor((column + row) / 2) % 2 === 0;
        const [x, y] = [column * tow, row * tow];
        const sheen = across
          ? context.createLinearGradient(x, y, x, y + tow)
          : context.createLinearGradient(x, y, x + tow, y);
        sheen.addColorStop(0, '#15181b');
        sheen.addColorStop(0.5, '#3a3f45');
        sheen.addColorStop(1, '#15181b');
        context.fillStyle = sheen;
        context.fillRect(x + 0.5, y + 0.5, tow - 1, tow - 1);
      }
  }

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(3, 3);

  return texture;
};

/** A lit trim in a colour: dark when the light catches it, bright from within, so it reads as an edge-lit strip. */
const trimOf = (color: string, strength: number) =>
  new MeshStandardMaterial({
    color: '#0b0d0f',
    emissive: new Color(color),
    emissiveIntensity: strength,
    metalness: 0.2,
    roughness: 0.3,
  });

/** A finish on the palette: the one material that stands in for it, and its patch of the palette's sheets, as left, bottom, right and top, each 0 to 1. */
interface Swatch {
  readonly palette: MeshStandardMaterial;
  readonly patch: readonly [number, number, number, number];
}

/** Each shared finish's swatch on its palette, for a bake to paint its parts from. */
const swatches = new WeakMap<Material, Swatch>();

/**
 * The palette's sheets: how many patches lie along each side, the pixels across the sheet that
 * holds how rough, how metal and how bumpy each is, the pixels across the two that hold each
 * one's colour and glow, and how far inside its patch a part takes its finish from, as a share
 * of the patch, so it never picks up the patch next door.
 */
const paletteSheet = { across: 4, finish: 2048, tint: 64, margin: 0.08 } as const;

/** The grey a bump sheet is where nothing is bumpy, which is also the brushed streaks' own ground. */
const level = 154;

/** The canvas a texture was drawn on, or null when it wasn't drawn on one. */
const drawnOn = (texture: Texture | null) => {
  const image: unknown = texture?.image;

  return image instanceof HTMLCanvasElement ? image : null;
};

/** A canvas `size` square with its drawing context. */
const sheetOf = (size: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context === null) throw new Error('No 2D canvas');

  return { canvas, context };
};

/**
 * One patch of the palette's finish sheet, for one finish: its height in red, for bumps, how
 * rough it is in green and how metal in blue, as three.js reads each. A finish with a drawn
 * roughness has that drawing repeated across the inside of the patch as often as the finish
 * repeats it across a face.
 */
const finishOf = (finish: MeshStandardMaterial, size: number) => {
  const { context } = sheetOf(size);
  context.fillStyle = `rgb(${level},${level},${level})`;
  context.fillRect(0, 0, size, size);
  const drawn = drawnOn(finish.roughnessMap);
  const pattern = drawn === null ? null : context.createPattern(drawn, 'repeat');

  if (drawn !== null && pattern !== null) {
    const inset = size * paletteSheet.margin;
    const tile = (size - inset * 2) / (finish.roughnessMap?.repeat.x ?? 1);
    pattern.setTransform(
      new DOMMatrix().translate(inset, inset).scale(tile / drawn.width, tile / drawn.height),
    );
    context.fillStyle = pattern;
    context.fillRect(0, 0, size, size);
  }

  const image = context.getImageData(0, 0, size, size);
  const { data } = image;
  const bumpy = finish.bumpMap !== null;

  for (let index = 0; index < data.length; index += 4) {
    const grey = data[index] ?? level;
    data[index] = bumpy ? grey : level;
    data[index + 1] = (drawn === null ? 255 : grey) * finish.roughness;
    data[index + 2] = finish.metalness * 255;
  }

  return image;
};

/**
 * Puts finishes on one palette: a single material whose sheets hold each finish in a patch of its
 * own, so a bake can paint parts in different finishes from it and merge them into one mesh, one
 * draw where there was one for each finish. Each must be a solid, still finish: nothing may
 * change it once it's on the palette, as the palette wouldn't follow.
 */
const paletteOf = (finishes: ReadonlyArray<MeshStandardMaterial>) => {
  const { across, finish: size, tint } = paletteSheet;
  const [sheet, tints, glows] = [sheetOf(size), sheetOf(tint), sheetOf(tint)];
  const brightest = Math.max(
    1,
    ...finishes.map((each) => (each.emissive.getHex() === 0 ? 0 : each.emissiveIntensity)),
  );
  glows.context.fillStyle = '#000000';
  glows.context.fillRect(0, 0, tint, tint);

  const textures = [sheet, tints, glows].map(({ canvas }) => new CanvasTexture(canvas));
  const [finished, tinted, glowing] = textures;
  if (finished === undefined || tinted === undefined || glowing === undefined)
    throw new Error('A palette needs its sheets');

  finished.anisotropy = 8;
  [tinted, glowing].forEach((texture) => {
    texture.colorSpace = SRGBColorSpace;
    texture.generateMipmaps = false;
    texture.minFilter = LinearFilter;
  });
  const palette = new MeshStandardMaterial({
    map: tinted,
    emissiveMap: glowing,
    emissive: '#ffffff',
    emissiveIntensity: brightest,
    roughness: 1,
    metalness: 1,
    roughnessMap: finished,
    metalnessMap: finished,
    bumpMap: finished,
    bumpScale: Math.max(...finishes.map((each) => (each.bumpMap === null ? 0 : each.bumpScale))),
  });

  finishes.forEach((each, index) => {
    const [column, row] = [index % across, Math.floor(index / across)];
    sheet.context.putImageData(
      finishOf(each, size / across),
      (column * size) / across,
      (row * size) / across,
    );
    const cell = tint / across;
    tints.context.fillStyle = `#${each.color.getHexString()}`;
    tints.context.fillRect(column * cell, row * cell, cell, cell);
    glows.context.fillStyle = `#${each.emissive
      .clone()
      .multiplyScalar(each.emissiveIntensity / brightest)
      .getHexString()}`;
    glows.context.fillRect(column * cell, row * cell, cell, cell);
    swatches.set(each, {
      palette,
      patch: [column / across, 1 - (row + 1) / across, (column + 1) / across, 1 - row / across],
    });
  });
};

/**
 * Paints a part's geometry from a swatch, moving where its faces take their finish from to the
 * inside of the swatch's patch. Returns whether it could: a geometry with no such places, or with
 * some beyond a face's own square, as one that repeats a drawing has, is left as it was.
 */
const paint = (geometry: BufferGeometry, { patch }: Swatch) => {
  const uv = geometry.getAttribute('uv');
  if (!geometry.hasAttribute('uv') || uv.itemSize !== 2) return false;

  for (let index = 0; index < uv.count; index++) {
    const [u, v] = [uv.getX(index), uv.getY(index)];
    if (u < -0.001 || u > 1.001 || v < -0.001 || v > 1.001) return false;
  }

  const [left, bottom, right, top] = patch;
  const [wide, tall] = [right - left, top - bottom];
  const inset = paletteSheet.margin;

  for (let index = 0; index < uv.count; index++)
    uv.setXY(
      index,
      left + wide * (inset + (1 - inset * 2) * uv.getX(index)),
      bottom + tall * (inset + (1 - inset * 2) * uv.getY(index)),
    );

  return true;
};

/** The materials, in the given inks: only the blue follows the theme; metal is metal in either. */
export const materialsOf = (inks: Inks): Materials => {
  const [streaks, speckle] = [brushed(2), grain(3)];

  const made: Materials = {
    aluminium: new MeshStandardMaterial({
      color: '#b4b3ae',
      metalness: 0.85,
      roughness: 0.52,
      roughnessMap: streaks,
      bumpMap: streaks,
      bumpScale: 0.6,
    }),
    graphite: new MeshStandardMaterial({
      color: '#25282a',
      metalness: 0.55,
      roughness: 0.55,
      roughnessMap: speckle,
    }),
    steel: new MeshStandardMaterial({
      color: '#9a9ea1',
      metalness: 0.92,
      roughness: 0.3,
      roughnessMap: streaks,
    }),
    rubber: new MeshStandardMaterial({ color: '#141617', metalness: 0, roughness: 0.92 }),
    glass: new MeshStandardMaterial({ color: '#07090a', metalness: 0.3, roughness: 0.12 }),
    clear: new MeshPhysicalMaterial({
      color: '#e6f0f7',
      metalness: 0,
      roughness: 0.08,
      transmission: 0,
      transparent: true,
      opacity: 0.22,
      clearcoat: 1,
      clearcoatRoughness: 0.16,
      depthWrite: false,
    }),
    blue: new MeshStandardMaterial({
      color: inks.primary,
      emissive: new Color(inks.primary),
      emissiveIntensity: 0.55,
      metalness: 0.35,
      roughness: 0.35,
    }),
    trim: trimOf(inks.primary, 1.7),
    carbon: new MeshPhysicalMaterial({
      color: '#ffffff',
      map: weave(),
      metalness: 0.3,
      roughness: 0.42,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
    }),
    chrome: new MeshStandardMaterial({ color: '#dfe3e6', metalness: 1, roughness: 0.08 }),
    copper: new MeshStandardMaterial({
      color: '#c27a4a',
      metalness: 0.95,
      roughness: 0.28,
      roughnessMap: streaks,
    }),
    ready: trimOf(inks.done, 2.2),
    amber: trimOf(inks.attention, 2.2),
    fault: trimOf(inks.conflict, 2.4),
    shell: new MeshPhysicalMaterial({
      color: '#eef1f2',
      metalness: 0,
      roughness: 0.3,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
    }),
  };
  paletteOf([
    made.graphite,
    made.steel,
    made.rubber,
    made.aluminium,
    made.chrome,
    made.copper,
    made.glass,
    made.blue,
    made.trim,
    made.ready,
    made.amber,
    made.fault,
  ]);

  return made;
};

/** A machined screw head, flush on a plate: a shallow steel disc with a hex socket. */
export const screwOf = (materials: Materials, [x, y, z]: readonly [number, number, number]) =>
  groupOf(
    [
      part(cylinder(0.022, 0.022, 0.008, 14), materials.steel),
      part(cylinder(0.009, 0.009, 0.01, 6), materials.rubber, [0, 0.002, 0]),
    ],
    [x, y, z],
  );

/** Whether an object shows: it and everything it hangs under. */
export const shows = (object: Object3D) => {
  for (let at: Object3D | null = object; at !== null; at = at.parent) if (!at.visible) return false;

  return true;
};

/**
 * What a mesh needs done before each frame's render, once the scene's placings are worked out,
 * such as placing what it draws: `composerOf` finds each in the scene and calls it.
 */
export const beforeFrame = new WeakMap<Object3D, () => void>();

/**
 * A material as another kind of mesh draws it, a batch or an instanced mesh: an object of its own
 * that reads everything from `material`, so it looks the same and follows every change made to it.
 * The renderer keeps a material's shader by the object it's handed, one shader for each kind of
 * mesh, and picks it again, sending every light again, each time one material's draws change from
 * one kind to another; with an object of its own, each kind keeps its shader.
 */
export const twinOf = <Kind extends Material>(material: Kind) =>
  // SAFETY: an object whose prototype is the material is that material in every property it reads.
  Object.create(material) as Kind;

/**
 * What a see-through, two-sided material takes to draw in one pass, where it's a flat sheet or
 * adds its light to what's behind it. The renderer otherwise draws such a material's back faces
 * and then its front, and picks its shader again for each, on every frame; for a flat sheet, or
 * for light that only adds up, the two passes come to the same picture as one.
 */
export const onePass = { forceSinglePass: true } as const;

/** A lamp's own material, so each glows on its own: off, it's dark glass. */
export const lampOf = () =>
  new MeshStandardMaterial({
    color: '#16191a',
    emissive: new Color('#000000'),
    metalness: 0.2,
    roughness: 0.3,
  });

/**
 * How much sharper than the GPU's mipmaps a screen's text is sampled, in mipmap levels: enough that
 * text seen small and at a slant reads crisp, not so much that it shimmers as the camera moves.
 */
const sharper = -0.75;

/**
 * Samples a material's picture and glow sharper than its mipmaps would, for a screen or sign whose
 * text the scene shows small. Returns the material.
 */
export const crisp = <Kind extends Material>(material: Kind) => {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        ShaderChunk.map_fragment.replace(
          'texture2D( map, vMapUv )',
          `texture2D( map, vMapUv, ${sharper.toFixed(2)} )`,
        ),
      )
      .replace(
        '#include <emissivemap_fragment>',
        ShaderChunk.emissivemap_fragment.replace(
          'texture2D( emissiveMap, vEmissiveMapUv )',
          `texture2D( emissiveMap, vEmissiveMapUv, ${sharper.toFixed(2)} )`,
        ),
      );
  };

  return material;
};

/** Each colour's name as a colour, read once: reading a name takes a while, and lamps are lit in the same few every frame. */
const read = new Map<string, Color>();

/**
 * A colour by its name, to copy from and never to change: the same one each time for a name, so
 * what lights a lamp every frame reads its colour's name once.
 */
export const colorOf = (name: string): Readonly<Color> => {
  const known = read.get(name);
  if (known !== undefined) return known;

  const color = new Color(name);
  if (read.size < 256) read.set(name, color);

  return color;
};

/** Lights a lamp in a colour at a strength from 0, off, to 1. */
export const light = (lamp: MeshStandardMaterial, color: string, strength: number) => {
  lamp.emissive.copy(colorOf(color));
  lamp.emissiveIntensity = strength * 4.2;
  lamp.color.copy(colorOf(strength > 0.05 ? color : '#16191a'));
};

/**
 * A beam's own material, in a lamp's colour: additive, so it only lightens what's behind it, and
 * over the bare page, where nothing is, it shows only as far as it glows, so an unlit beam leaves
 * no mark there; brightest at its lamp and fading out along its length, and soft at its edges, where the eye
 * looks along its surface rather than through it; and gone below the floor, even past the bench's
 * edge. Off until `shine` lights it.
 */
export const beamLightOf = (color: string) =>
  new ShaderMaterial({
    uniforms: { tint: { value: new Color(color) }, strength: { value: 0 } },
    vertexShader: `
      varying float along;
      varying float facing;
      varying float height;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vec3 turned = normalize(mat3(modelMatrix) * normal);
        facing = abs(dot(turned, normalize(cameraPosition - world.xyz)));
        along = uv.y;
        height = world.y;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      uniform float strength;
      varying float along;
      varying float facing;
      varying float height;
      void main() {
        float glow = strength * pow(max(along, 0.0), 1.8) * pow(max(facing, 0.0), 1.6)
          * smoothstep(0.0, 0.06, height);
        vec3 lit = tint * glow;
        gl_FragColor = vec4(lit, max(lit.r, max(lit.g, lit.b)));
      }
    `,
    transparent: true,
    premultipliedAlpha: true,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
    ...onePass,
  });

/** Lights a beam to a strength, 0 for off. */
export const shine = (beam: ShaderMaterial, strength: number) => {
  const uniform = beam.uniforms['strength'];
  if (uniform !== undefined) uniform.value = strength;
};

/**
 * A beam of light as a soft open cone from a lamp's lens, `length` long and `radius` wide at its
 * end, pointing down its local -y until turned; it casts and takes no shadows.
 */
export const beamOf = (length: number, lens: number, radius: number, material: Material) => {
  const geometry = new CylinderGeometry(lens, radius, length, 28, 1, true);
  geometry.translate(0, -length / 2, 0);
  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = 5;

  return mesh;
};

/** Straight down, the way a beam points before it's turned. */
const down = new Vector3(0, -1, 0);

/** Turns a beam, or anything pointing down its local -y, to point from where it is toward a point. */
export const aimDown = (object: Object3D, from: Vector3, to: Vector3) => {
  object.quaternion.setFromUnitVectors(down, to.clone().sub(from).normalize());
};

/** How small a part may be across, in metres, and still cast a shadow: one smaller casts none. */
const smallest = 0.06;

/** How far a geometry reaches across, in metres, at its widest, as built. */
const acrossOf = (geometry: BufferGeometry) => {
  if (geometry.boundingBox === null) geometry.computeBoundingBox();
  const size = geometry.boundingBox?.getSize(new Vector3()) ?? new Vector3();

  return Math.max(size.x, size.y, size.z);
};

/** A mesh that takes shadows, and casts them when it is 6 cm across or more, placed and turned. */
export const part = (
  geometry: BufferGeometry,
  material: Material,
  [x, y, z]: readonly [number, number, number] = [0, 0, 0],
  [rx, ry, rz]: readonly [number, number, number] = [0, 0, 0],
) => {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.rotation.set(rx, ry, rz);
  mesh.castShadow = acrossOf(geometry) >= smallest;
  mesh.receiveShadow = true;

  return mesh;
};

/**
 * A store of geometries by their sizes, so every part of one size shares one geometry: the parts
 * never change their geometry, so sharing it costs nothing and saves memory and uploads.
 */
const sharedOf = <Kind>() => {
  const built = new Map<string, Kind>();

  return (sizes: ReadonlyArray<number>, make: () => Kind) => {
    const key = sizes.map((size) => size.toFixed(4)).join(',');
    const found = built.get(key);
    if (found !== undefined) return found;

    const made = make();
    built.set(key, made);

    return made;
  };
};

/** The rounded boxes built so far, by size. */
const roundedShared = sharedOf<RoundedBoxGeometry>();

/** The plain boxes built so far, by size. */
const boxShared = sharedOf<BoxGeometry>();

/** The cylinders built so far, by size. */
const cylinderShared = sharedOf<CylinderGeometry>();

/** The balls built so far, by size. */
const ballShared = sharedOf<SphereGeometry>();

/** The rings built so far, by size. */
const ringShared = sharedOf<TorusGeometry>();

/** The springs built so far, by size. */
const springShared = sharedOf<TubeGeometry>();

/**
 * How many segments round each edge of a rounded box, by how far it reaches across: fewer on small
 * boxes, whose rounding shows only as a soft edge.
 */
const roundingOf = (across: number) => {
  if (across < 0.04) return 1;

  return across < 0.1 ? 2 : 3;
};

/** A box with softened edges, as machined parts have, rounded more finely the bigger it is. */
export const rounded = (width: number, height: number, depth: number, radius = 0.025) =>
  roundedShared(
    [width, height, depth, radius],
    () =>
      new RoundedBoxGeometry(
        width,
        height,
        depth,
        roundingOf(Math.max(width, height, depth)),
        Math.min(radius, width / 2, height / 2, depth / 2),
      ),
  );

/** A plain box, for parts too small to show their edges. */
export const box = (width: number, height: number, depth: number) =>
  boxShared([width, height, depth], () => new BoxGeometry(width, height, depth));

/** A cylinder standing up, its top and bottom radii, its height, smooth enough for its size. */
export const cylinder = (top: number, bottom: number, height: number, sides = 24) =>
  cylinderShared(
    [top, bottom, height, sides],
    () => new CylinderGeometry(top, bottom, height, sides),
  );

/** A ball, smooth enough for its size: coarser under 3 cm across, where its facets don't show. */
export const ball = (radius: number) =>
  ballShared([radius], () =>
    radius < 0.015 ? new SphereGeometry(radius, 10, 8) : new SphereGeometry(radius, 20, 14),
  );

/** A ring, as a torus: its radius and its tube's, and how much of the circle it goes round. */
export const ring = (radius: number, tube: number, arc = Math.PI * 2) =>
  ringShared([radius, tube, arc], () => new TorusGeometry(radius, tube, 10, 32, arc));

/**
 * A coil spring standing up, its middle on the origin: `radius` to the wire's middle, the wire
 * `wire` thick, `length` tall, wound `turns` times.
 */
export const spring = (radius: number, wire: number, length: number, turns: number) =>
  springShared([radius, wire, length, turns], () => {
    const steps = Math.max(24, Math.round(turns * 16));
    const points = Array.from({ length: steps + 1 }, (_, step) => {
      const share = step / steps;
      const angle = share * turns * Math.PI * 2;

      return new Vector3(
        Math.cos(angle) * radius,
        (share - 0.5) * length,
        Math.sin(angle) * radius,
      );
    });

    return new TubeGeometry(new CatmullRomCurve3(points), steps, wire / 2, 6, false);
  });

/** A cable through points, `radius` thick, sagging smoothly between them as a curve. */
export const cable = (points: ReadonlyArray<readonly [number, number, number]>, radius = 0.012) =>
  new TubeGeometry(
    new CatmullRomCurve3(points.map(([x, y, z]) => new Vector3(x, y, z))),
    Math.max(12, points.length * 10),
    radius,
    6,
    false,
  );

/**
 * A hydraulic actuator standing up, its foot on the origin, `length` tall: a dark anodised
 * cylinder over its lower part, a chrome rod out of its top through a lit collar, and a clevis
 * eye at each end.
 */
export const pistonOf = (materials: Materials, length: number, radius = 0.028) => {
  const barrel = length * 0.56;

  return groupOf([
    part(cylinder(radius * 0.7, radius * 0.7, radius * 1.2, 12), materials.steel, [
      0,
      radius * 0.6,
      0,
    ]),
    part(cylinder(radius, radius, barrel, 16), materials.graphite, [0, radius + barrel / 2, 0]),
    part(cylinder(radius * 1.12, radius * 1.12, radius * 0.5, 16), materials.trim, [
      0,
      radius + barrel,
      0,
    ]),
    part(
      cylinder(radius * 0.45, radius * 0.45, length - barrel - radius * 1.6, 12),
      materials.chrome,
      [0, radius + barrel + (length - barrel - radius * 1.6) / 2, 0],
    ),
    part(cylinder(radius * 0.7, radius * 0.7, radius * 1.2, 12), materials.steel, [
      0,
      length - radius * 0.6,
      0,
    ]),
  ]);
};

/** Straight up, the way an actuator stands before it's turned. */
const up = new Vector3(0, 1, 0);

/** A hydraulic actuator from one point to another, its barrel at `from` and its rod reaching `to`. */
export const pistonBetween = (
  materials: Materials,
  [fx, fy, fz]: readonly [number, number, number],
  [tx, ty, tz]: readonly [number, number, number],
  radius = 0.028,
) => {
  const [from, to] = [new Vector3(fx, fy, fz), new Vector3(tx, ty, tz)];
  const piston = pistonOf(materials, from.distanceTo(to), radius);
  piston.position.copy(from);
  piston.quaternion.setFromUnitVectors(up, to.sub(from).normalize());

  return piston;
};

/**
 * A row of status LEDs across x, their middle on the origin: a small lit dome for each material,
 * `gap` apart, on a dark strip.
 */
export const ledsOf = (
  materials: Materials,
  lights: ReadonlyArray<Material>,
  gap = 0.03,
  size = 0.008,
) =>
  groupOf([
    part(
      rounded(lights.length * gap + size * 2, size * 2.4, size * 1.6, size * 0.6),
      materials.graphite,
    ),
    ...lights.map((lit, index) =>
      part(ball(size), lit, [(index - (lights.length - 1) / 2) * gap, 0, size * 0.7]),
    ),
  ]);

/** Vent slats across a face: `count` thin dark bars filling `width` by `height`, standing proud of z = 0. */
export const ventOf = (materials: Materials, width: number, height: number, count: number) =>
  groupOf(
    Array.from({ length: count }, (_, index) =>
      part(box(width, (height / count) * 0.45, 0.008), materials.rubber, [
        0,
        (index + 0.5 - count / 2) * (height / count),
        0.002,
      ]),
    ),
  );

/** The soft glows built so far, by colour and shape. */
const glowShared = new Map<string, Texture>();

/**
 * A soft glow's picture: white in a rounded rectangle that fades out to its edge, `inset` of the
 * way in, or a round spot when `inset` is 0.5.
 */
const glowPictureOf = (inset: number) => {
  const key = inset.toFixed(3);
  const found = glowShared.get(key);
  if (found !== undefined) return found;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');

  if (context !== null) {
    const image = context.createImageData(size, size);

    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const [u, v] = [Math.abs(x / (size - 1) - 0.5), Math.abs(y / (size - 1) - 0.5)];
        const edge = 0.5 - inset;
        const out =
          Math.hypot(Math.max(0, u - edge), Math.max(0, v - edge)) / Math.max(inset, 0.001);
        const glow = Math.max(0, 1 - out) ** 2.2;
        image.data.set([255, 255, 255, Math.round(glow * 255)], (y * size + x) * 4);
      }

    context.putImageData(image, 0, 0);
  }

  const texture = new CanvasTexture(canvas);
  glowShared.set(key, texture);

  return texture;
};

/**
 * A soft additive glow, as a flat card facing +z: `width` by `height`, its light fading out over
 * `inset` of its size, in a colour at a strength. It lightens what's behind it and casts nothing,
 * as the light a screen or a strip spills round itself.
 */
export const glowOf = (
  width: number,
  height: number,
  color: string,
  strength: number,
  inset = 0.3,
) => {
  const mesh = new Mesh(
    new PlaneGeometry(width, height),
    new MeshBasicMaterial({
      map: glowPictureOf(inset),
      color: new Color(color).multiplyScalar(strength),
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      toneMapped: false,
    }),
  );
  mesh.renderOrder = 4;

  return mesh;
};

/**
 * Runs `step` with the page's clock, in seconds, whenever `mesh` is drawn, so a model can animate
 * itself without the scene calling it; it runs only while the mesh is on screen and may run more
 * than once a frame, so `step` should set state from the time, not add to it.
 */
export const everyFrame = (mesh: Mesh, step: (time: number) => void) => {
  mesh.onBeforeRender = () => {
    step(performance.now() / 1000);
  };
};

/** A group of parts, placed and turned. */
export const groupOf = (
  children: ReadonlyArray<Object3D>,
  [x, y, z]: readonly [number, number, number] = [0, 0, 0],
  [rx, ry, rz]: readonly [number, number, number] = [0, 0, 0],
) => {
  const group = new Group();
  if (children.length > 0) group.add(...children);
  group.position.set(x, y, z);
  group.rotation.set(rx, ry, rz);

  return group;
};

/** Records every part under an object as what the visitor picks when they point at it, overriding any earlier record. */
export const pickable = <Pick>(picks: Map<Object3D, Pick>, object: Object3D, pick: Pick) => {
  object.traverse((child) => {
    picks.set(child, pick);
  });

  return object;
};

/** The objects kept out of every merge, with all under them: parts that move, turn, scale, show or hide on their own. */
const kept = new WeakSet<Object3D>();

/**
 * Keeps `object`, and everything under it, out of any merge, so it can still move, turn, scale,
 * show or hide on its own. Returns the object.
 */
export const apart = <Kind extends Object3D>(object: Kind) => {
  kept.add(object);

  return object;
};

/** The canvas a material's bumps are drawn on, or null when it has none drawn so. */
export const grainOf = (material: MeshStandardMaterial) => drawnOn(material.bumpMap);

/** `object` as a mesh, typed by what any mesh holds, or null when it isn't one. */
export const meshIn = (object: Object3D): Mesh<BufferGeometry, Material | Array<Material>> | null =>
  object instanceof Mesh ? object : null;

/** Whether a material lets what's behind it show or writes no depth, so its parts must sort on their own. */
const seeThrough = (material: Material) => material.transparent || !material.depthWrite;

/**
 * `object` as a mesh a merge may take, with its material, or null: a plain mesh with one solid
 * material, no children, no hook run as it draws, no morphs and nothing drawn short of its whole
 * geometry.
 */
const mergeableOf = (object: Object3D) => {
  const mesh = meshIn(object);
  if (mesh === null || object instanceof InstancedMesh || object instanceof SkinnedMesh)
    return null;

  const { material, geometry } = mesh;
  if (Array.isArray(material)) return null;

  const plain =
    mesh.children.length === 0 &&
    !seeThrough(material) &&
    !Object.hasOwn(mesh, 'onBeforeRender') &&
    !Object.hasOwn(mesh, 'onAfterRender') &&
    Object.keys(geometry.morphAttributes).length === 0 &&
    geometry.drawRange.start === 0 &&
    geometry.drawRange.count === Infinity;

  return plain ? { mesh, material, geometry } : null;
};

/** Turns each triangle of a geometry with no index over, so a mirrored part still faces out. */
const turnOver = (geometry: BufferGeometry) => {
  Object.values(geometry.attributes).forEach((attribute) => {
    const { array, itemSize } = attribute;

    for (let corner = 0; corner + 2 < attribute.count; corner += 3)
      for (let item = 0; item < itemSize; item++) {
        const [b, c] = [(corner + 1) * itemSize + item, (corner + 2) * itemSize + item];
        const held = array[b] ?? 0;
        array[b] = array[c] ?? 0;
        array[c] = held;
      }
  });
};

/** A part waiting to merge: its geometry placed in its root's space, whether it casts a shadow, and whether it is small enough to cast none. */
interface Piece {
  readonly mesh: Mesh;
  readonly material: Material;
  readonly geometry: BufferGeometry;
  readonly small: boolean;
}

/** Merges pieces of one material and flags into one mesh in their root's space, or null when their geometries can't join. */
const joinedOf = (pieces: ReadonlyArray<Piece>, castShadow: boolean) => {
  const [first] = pieces;
  if (first === undefined) return null;

  const loose = pieces.some(({ geometry }) => geometry.index === null);
  const list = pieces.map(({ geometry }) =>
    loose && geometry.index !== null ? geometry.toNonIndexed() : geometry,
  );
  const geometry = mergeGeometries(list, false);
  if (geometry === null) return null;

  const { receiveShadow, renderOrder, frustumCulled, layers } = first.mesh;
  const mesh = new Mesh(geometry, first.material);
  Object.assign(mesh, { castShadow, receiveShadow, renderOrder, frustumCulled });
  mesh.layers.mask = layers.mask;
  mesh.matrixAutoUpdate = false;

  return mesh;
};

/**
 * The layer a unit's shadow shape lies on. The camera doesn't see it, so the shape is never drawn
 * in the picture; each light that casts shadows has it switched on for its shadow's camera.
 */
export const shadeLayer = 2;

/** The materials shadow hulls wear, one for each way a part's own material faces its faces to a light. */
const shadeMaterials = new Map<string, MeshBasicMaterial>();

/** The material a shadow shape wears to cast as parts of `material` do: the same faces toward the light. */
const shadeMaterialOf = ({ side, shadowSide }: Material) => {
  const key = `${side}|${shadowSide}`;
  const found = shadeMaterials.get(key) ?? new MeshBasicMaterial({ side, shadowSide });
  shadeMaterials.set(key, found);

  return found;
};

/** Whether a material casts the plain shadow of its part's shape, with nothing cut out of it by a texture. */
const castsWhole = (material: Material) => material.alphaTest === 0 && !material.alphaToCoverage;

/** A geometry's shape alone, its corners with none of what colours or lights them, as a shadow needs. */
const hullOf = (geometry: BufferGeometry) => {
  const hull = new BufferGeometry();
  hull.setAttribute('position', geometry.getAttribute('position').clone());
  hull.setIndex(geometry.index?.clone() ?? null);

  return hull;
};

/** A unit's parts that cast shadows through one material's faces: the meshes drawn for them, and their hulls. */
interface Casters {
  readonly material: MeshBasicMaterial;
  readonly meshes: Array<Mesh>;
  readonly hulls: Array<BufferGeometry>;
}

/**
 * Gives a unit one shadow shape for each list of casters: every shape of the list merged into a
 * mesh on the shadow layer under `root`, which casts for all of them, so the meshes drawn in the
 * picture cast nothing themselves. A unit's shadow then costs one draw for each light, however
 * many materials it is made of; and a mesh drawn in the picture, casting nothing whether its unit
 * has one caster or many, can share a draw with every other mesh in its material.
 */
const shade = (root: Object3D, casters: ReadonlyArray<Casters>) => {
  casters.forEach(({ material, meshes, hulls }) => {
    const loose = hulls.some((hull) => hull.index === null);
    const list = hulls.map((hull) => (loose && hull.index !== null ? hull.toNonIndexed() : hull));
    const merged = mergeGeometries(list, false);
    [...hulls, ...list].forEach((hull) => hull.dispose());

    if (merged === null) return;

    const mesh = new Mesh(merged, material);
    mesh.castShadow = true;
    mesh.layers.set(shadeLayer);
    mesh.matrixAutoUpdate = false;
    root.add(mesh);
    meshes.forEach((each) => {
      each.castShadow = false;
    });
  });
};

/**
 * Bakes the still parts under `root` into one mesh for each material and each way they take
 * light, in the root's own space, so a model built from many pieces costs a draw for each of its
 * materials rather than one for each piece. It leaves out whatever `apart` marked or `keep` names,
 * with everything under them; whatever is hidden; and see-through parts, which sort on their own.
 * The merged meshes keep their parts' materials, so lighting or recolouring a material still
 * shows; they join the root, and the pieces and any group left empty leave it. A part under 6 cm
 * across casts with the bigger parts of its material where there are any, as it did, and
 * otherwise casts no shadow. The parts that cast do so through one shape for the whole unit, on
 * `shadeLayer`, not each through its own mesh. Call it on one unit the visitor picks at a time,
 * never across two. Returns the root.
 */
export const bake = <Kind extends Object3D>(root: Kind, keep: ReadonlyArray<Object3D> = []) => {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const held = new Set(keep);
  const buckets = new Map<string, Array<Piece>>();

  const visit = (object: Object3D) => {
    object.children.forEach((child) => {
      if (held.has(child) || kept.has(child) || !child.visible) return;

      const found = mergeableOf(child);

      if (found === null) {
        visit(child);

        return;
      }

      const { mesh } = found;
      const matrix = toRoot.clone().multiply(mesh.matrixWorld);
      const mirrored = matrix.determinant() < 0;
      const source =
        mirrored && found.geometry.index !== null
          ? found.geometry.toNonIndexed()
          : found.geometry.clone();
      const geometry = source.applyMatrix4(matrix);
      if (mirrored) turnOver(geometry);
      ['skinIndex', 'skinWeight', ...(found.material.vertexColors ? [] : ['color'])].forEach(
        (name) => geometry.deleteAttribute(name),
      );

      const swatch = swatches.get(found.material);
      const material =
        swatch !== undefined && paint(geometry, swatch) ? swatch.palette : found.material;
      const small = acrossOf(geometry) < smallest;
      const looks = Object.keys(geometry.attributes)
        .sort((a, b) => a.localeCompare(b))
        .map((name) => `${name}:${geometry.getAttribute(name).itemSize}`)
        .join();
      const flags = [mesh.receiveShadow, mesh.renderOrder, mesh.layers.mask, mesh.frustumCulled];
      const cast = small ? 'either' : String(mesh.castShadow);
      const key = `${material.uuid}|${flags.join()}|${looks}|${cast}`;
      buckets.set(key, [...(buckets.get(key) ?? []), { mesh, material, geometry, small }]);
    });
  };

  visit(root);

  const joined = new Map<string, { readonly cast: Array<Piece>; readonly bare: Array<Piece> }>();
  buckets.forEach((pieces, key) => {
    const base = key.slice(0, key.lastIndexOf('|'));
    const found = joined.get(base) ?? { cast: [], bare: [] };
    pieces.forEach((piece) => {
      (piece.small || !piece.mesh.castShadow ? found.bare : found.cast).push(piece);
    });
    joined.set(base, found);
  });

  const emptied = new Set<Object3D>();
  const casters = new Map<MeshBasicMaterial, Casters>();
  const casts = (mesh: Mesh, pieces: ReadonlyArray<Piece>) => {
    const [first] = pieces;
    if (first === undefined || !castsWhole(first.material)) return;

    const material = shadeMaterialOf(first.material);
    const found = casters.get(material) ?? { material, meshes: [], hulls: [] };
    found.meshes.push(mesh);
    found.hulls.push(...pieces.map(({ geometry }) => hullOf(geometry)));
    casters.set(material, found);
  };

  joined.forEach(({ cast, bare }) => {
    const small = bare.filter((piece) => piece.small);
    const groups: ReadonlyArray<readonly [ReadonlyArray<Piece>, boolean]> =
      cast.length > 0
        ? [
            [[...cast, ...small], true],
            [bare.filter((piece) => !piece.small), false],
          ]
        : [[bare, false]];

    groups.forEach(([pieces, castShadow]) => {
      if (pieces.length < 2) {
        pieces.forEach((piece) => {
          piece.mesh.castShadow = castShadow;

          if (castShadow) casts(piece.mesh, [piece]);

          piece.geometry.dispose();
        });

        return;
      }

      const mesh = joinedOf(pieces, castShadow);
      if (mesh !== null && castShadow) casts(mesh, pieces);

      pieces.forEach(({ geometry }) => geometry.dispose());

      if (mesh === null) return;

      root.add(mesh);
      pieces.forEach((piece) => {
        if (piece.mesh.parent !== null) emptied.add(piece.mesh.parent);
        piece.mesh.removeFromParent();
      });
    });
  });

  emptied.forEach((object) => {
    let at: Object3D | null = object;

    while (
      at !== null &&
      at !== root &&
      at.children.length === 0 &&
      !held.has(at) &&
      !kept.has(at)
    ) {
      const up: Object3D | null = at.parent;
      at.removeFromParent();
      at = up;
    }
  });

  shade(root, [...casters.values()]);

  return root;
};
