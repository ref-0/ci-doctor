import {
  ACESFilmicToneMapping,
  BackSide,
  BoxGeometry,
  BufferGeometry,
  Color,
  DepthTexture,
  DirectionalLight,
  DoubleSide,
  HalfFloatType,
  HemisphereLight,
  InstancedMesh,
  Light,
  Matrix4,
  Mesh,
  Material,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NearestFilter,
  NoBlending,
  type Object3D,
  OrthographicCamera,
  type PerspectiveCamera,
  PCFShadowMap,
  PlaneGeometry,
  PMREMGenerator,
  PointLight,
  Points,
  PointsMaterial,
  type RenderItem,
  Scene,
  ShaderMaterial,
  SpotLight,
  Sprite,
  SpriteMaterial,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutlinePass } from 'three/addons/postprocessing/OutlinePass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FullScreenQuad, type Pass } from 'three/addons/postprocessing/Pass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { CopyShader } from 'three/addons/shaders/CopyShader.js';

import { type Batches, batchesOf, stagedLayer } from './batches';
import { beforeFrame, meshIn, shadeLayer } from './parts';
import { type Puffs, puffsOf } from './sprites';

/**
 * The miniature's blur: how fast it grows beyond the sharp band, in pixels at the stage's size for
 * each whole frame beyond it, and where the band lies, from 0 at the frame's bottom to 1 at its
 * top. The band reaches lower than it reaches high, so that the floor stays sharp down to
 * ci-doctor's console at its front, name and all, and only the bench's front lip and the back wall
 * blur.
 */
const tiltShift = { blur: 3.4, from: 0.13, to: 0.74 } as const;

/**
 * A tilt-shift blur along one way of the frame, `across` or `down`: none between the heights `from`
 * and `to`, then wider the further a pixel lies beyond either, by `h` of the frame for each frame.
 */
const tiltShiftOf = (way: 'across' | 'down') => ({
  name: `TiltShift ${way}`,
  uniforms: {
    tDiffuse: { value: null },
    h: { value: 0 },
    from: { value: tiltShift.from },
    to: { value: tiltShift.to },
  },
  vertexShader: `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float h;
    uniform float from;
    uniform float to;
    varying vec2 vUv;

    void main() {
      float spread = h * max(0.0, max(from - vUv.y, vUv.y - to));
      vec2 offset = ${way === 'across' ? 'vec2(spread, 0.0)' : 'vec2(0.0, spread)'};
      vec4 sum = texture2D(tDiffuse, vUv) * 0.1633;
      sum += (texture2D(tDiffuse, vUv - offset) + texture2D(tDiffuse, vUv + offset)) * 0.1531;
      sum += (texture2D(tDiffuse, vUv - 2.0 * offset) + texture2D(tDiffuse, vUv + 2.0 * offset)) * 0.12245;
      sum += (texture2D(tDiffuse, vUv - 3.0 * offset) + texture2D(tDiffuse, vUv + 3.0 * offset)) * 0.0918;
      sum += (texture2D(tDiffuse, vUv - 4.0 * offset) + texture2D(tDiffuse, vUv + 4.0 * offset)) * 0.051;
      gl_FragColor = sum;
    }`,
});

/** How dim a light is, at most, for its shadows not to be worth drawing. */
const unlit = 0.001;

/** The layer the camera sees while the scene draws only part of itself: that part is on it, and every light. */
const aloneLayer = 4;

/** The longest a frame may take, in milliseconds, before it counts as slow. */
const slowFrame = 26;

/**
 * When the workshop sheds cost: not in its first seconds, which hold its warm-up, and only when
 * over a third of a window of frames runs slow, so a one-off stall never trips it; and the coarser
 * pictures it steps down through first.
 */
const shedding = { after: 2000, window: 120, share: 1 / 3, ratios: [1.5, 1.25] } as const;

/**
 * Runs a pass's own renders of the scene with the shadow maps and the scene's placings as the
 * frame's main render left them, so they aren't drawn and worked out again for each.
 */
const reusing = (renderer: WebGLRenderer, scene: Object3D, render: () => void) => {
  const kept = { shadows: renderer.shadowMap.autoUpdate, placings: scene.matrixWorldAutoUpdate };
  renderer.shadowMap.autoUpdate = false;
  scene.matrixWorldAutoUpdate = false;
  render();
  renderer.shadowMap.autoUpdate = kept.shadows;
  scene.matrixWorldAutoUpdate = kept.placings;
};

/**
 * The frame's own render of the scene, into a buffer of its own that keeps the scene's depth for
 * the whole frame: the passes after it trade the composer's two buffers back and forth, and each
 * would write over the depth of one it drew into.
 */
class ScenePass extends RenderPass {
  constructor(
    scene: Scene,
    camera: PerspectiveCamera,
    private readonly frame: WebGLRenderTarget,
  ) {
    super(scene, camera);
  }

  override render(
    renderer: WebGLRenderer,
    writeBuffer: WebGLRenderTarget,
    _readBuffer: WebGLRenderTarget,
    deltaTime: number,
    maskActive: boolean,
  ) {
    super.render(renderer, writeBuffer, this.frame, deltaTime, maskActive);
  }
}

/**
 * Works out which way each pixel's surface faces from the frame's depth: from the pixel to its
 * neighbour across and its neighbour down, each taken on the side where the depth runs on
 * smoothly, so an edge isn't read as a slope. It writes the facing as the occlusion reads it,
 * packed into a colour.
 */
const facingShader = {
  vertexShader: `
    varying vec2 vUv;

    void main() {
      vUv = uv;
      gl_Position = vec4(position.xy, 0.0, 1.0);
    }`,
  fragmentShader: `
    uniform highp sampler2D tDepth;
    uniform mat4 unproject;
    varying vec2 vUv;

    float depthAt(const ivec2 pixel) {
      return texelFetch(tDepth, pixel, 0).r;
    }

    vec3 placeOf(const vec2 at, const float depth) {
      vec4 place = unproject * vec4(vec3(at, depth) * 2.0 - 1.0, 1.0);
      return place.xyz / place.w;
    }

    void main() {
      vec2 size = vec2(textureSize(tDepth, 0));
      ivec2 pixel = ivec2(vUv * size);
      float here = depthAt(pixel);
      float left = depthAt(pixel - ivec2(1, 0));
      float right = depthAt(pixel + ivec2(1, 0));
      float below = depthAt(pixel - ivec2(0, 1));
      float above = depthAt(pixel + ivec2(0, 1));
      float offLeft = abs(2.0 * left - depthAt(pixel - ivec2(2, 0)) - here);
      float offRight = abs(2.0 * right - depthAt(pixel + ivec2(2, 0)) - here);
      float offBelow = abs(2.0 * below - depthAt(pixel - ivec2(0, 2)) - here);
      float offAbove = abs(2.0 * above - depthAt(pixel + ivec2(0, 2)) - here);
      vec3 place = placeOf(vUv, here);
      vec3 across = offLeft < offRight
        ? place - placeOf(vUv - vec2(1.0 / size.x, 0.0), left)
        : placeOf(vUv + vec2(1.0 / size.x, 0.0), right) - place;
      vec3 down = offBelow < offAbove
        ? place - placeOf(vUv - vec2(0.0, 1.0 / size.y), below)
        : placeOf(vUv + vec2(0.0, 1.0 / size.y), above) - place;
      gl_FragColor = vec4(normalize(cross(across, down)) * 0.5 + 0.5, 1.0);
    }`,
} as const;

/**
 * Ambient occlusion shaded from the depth the frame's own render of the scene left, so the scene
 * isn't drawn a second time for it: one pass first works each pixel's facing out from that depth,
 * at the occlusion's own size. It takes the scene's picture from the frame and hands it on,
 * shaded, to the passes after. Whatever writes no depth casts no occlusion: sprites, points,
 * see-through light (glows, beams and the hologram) and the page's shadow catcher all leave depth
 * alone, or every flame, puff of smoke and glow would darken what's behind it in a square, and
 * the catcher would darken the page round whatever stands at the bench's edge.
 */
class Occlusion extends GTAOPass {
  private readonly unproject = new Matrix4();

  private readonly facingMaterial: ShaderMaterial;

  private readonly facingQuad: FullScreenQuad;

  constructor(
    scene: Scene,
    camera: PerspectiveCamera,
    private readonly frame: WebGLRenderTarget,
    private readonly facing = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType,
      minFilter: NearestFilter,
      magFilter: NearestFilter,
      depthBuffer: false,
    }),
  ) {
    super(scene, camera, 1, 1, {
      depthTexture: frame.depthTexture ?? undefined,
      normalTexture: facing.texture,
    });
    this.facingMaterial = new ShaderMaterial({
      ...facingShader,
      uniforms: { tDepth: { value: frame.depthTexture }, unproject: { value: this.unproject } },
      blending: NoBlending,
      depthTest: false,
      depthWrite: false,
    });
    this.facingQuad = new FullScreenQuad(this.facingMaterial);
  }

  /** Shades at half the frame's width and height, a quarter of its pixels, and blends back smoothly. */
  override setSize(width: number, height: number) {
    const [across, down] = [Math.ceil(width / 2), Math.ceil(height / 2)];
    super.setSize(across, down);
    this.facing.setSize(across, down);
  }

  override render(
    renderer: WebGLRenderer,
    writeBuffer: WebGLRenderTarget,
    _readBuffer: WebGLRenderTarget,
    deltaTime: number,
    maskActive: boolean,
  ) {
    this.unproject.copy(this.camera.projectionMatrixInverse);
    renderer.setRenderTarget(this.facing);
    this.facingQuad.render(renderer);

    super.render(renderer, writeBuffer, this.frame, deltaTime, maskActive);
  }

  override dispose() {
    super.dispose();
    this.facing.dispose();
    this.facingMaterial.dispose();
    this.facingQuad.dispose();
  }
}

/** Hands the frame's picture of the scene on unshaded, in the occlusion's place once that's shed. */
class Carry extends ShaderPass {
  constructor(private readonly frame: WebGLRenderTarget) {
    super(CopyShader);
  }

  override render(
    renderer: WebGLRenderer,
    writeBuffer: WebGLRenderTarget,
    _readBuffer: WebGLRenderTarget,
    deltaTime: number,
    maskActive: boolean,
  ) {
    super.render(renderer, writeBuffer, this.frame, deltaTime, maskActive);
  }
}

/** How much nearer than a part the scene must be, in the scene's units, for the part to count as hidden behind it. */
const hiddenBy = 0.03;

/** What the outline's mask shader reads a depth with and tests it by, as three.js ships it, and what the workshop's reads and tests instead. */
const maskEdits = [
  [
    'unpackRGBAToDepth(texture2DProj( depthTexture, projTexCoord ))',
    'texture2DProj( sceneDepth, projTexCoord ).x',
  ],
  ['uniform sampler2D depthTexture;', 'uniform sampler2D sceneDepth;'],
  ['(-vPosition.z > viewZ)', `(-vPosition.z > viewZ + ${hiddenBy})`],
] as const;

/**
 * The outline round what the pointer is on. three.js's draws the whole scene again, without the
 * outlined thing, to learn where it's hidden; this one reads the depth the frame's own render
 * left instead, where anything nearer than the thing hides it, so that second render draws an
 * empty scene into a one-pixel buffer. three.js puts back the background and the override
 * material it found on the scene it began with, the empty one, so `render` puts the shown scene's
 * own back. Its one render of the outlined thing reuses the frame's shadows and placings, and
 * sees the meshes a batch draws in the frame, each of which it draws itself.
 */
export class Outline extends OutlinePass {
  private readonly shown: Scene;

  private readonly nothing = new Scene();

  constructor(resolution: Vector2, scene: Scene, camera: PerspectiveCamera, depth: DepthTexture) {
    super(resolution, scene, camera);
    this.shown = scene;
    const mask = this.prepareMaskMaterial;
    mask.fragmentShader = maskEdits.reduce((shader, [ships, reads]) => {
      if (!shader.includes(ships)) throw new Error(`The outline's mask shader has no ${ships}`);

      return shader.replace(ships, reads);
    }, mask.fragmentShader);
    mask.uniforms['sceneDepth'] = { value: depth };
  }

  /** three.js calls this to hide the outlined thing round its depth render: that render gets the empty scene instead. */
  _changeVisibilityOfSelectedObjects(visible: boolean) {
    this.renderScene = visible ? this.shown : this.nothing;
  }

  override setSize(width: number, height: number) {
    super.setSize(width, height);
    this.renderTargetDepthBuffer.setSize(1, 1);
  }

  override render(
    renderer: WebGLRenderer,
    writeBuffer: WebGLRenderTarget,
    readBuffer: WebGLRenderTarget,
    deltaTime: number,
    maskActive: boolean,
  ) {
    const { background, overrideMaterial } = this.shown;
    this.renderCamera.layers.enable(stagedLayer);
    reusing(renderer, this.shown, () => {
      super.render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
    });
    this.renderCamera.layers.disable(stagedLayer);
    this.renderScene = this.shown;
    Object.assign(this.shown, { background, overrideMaterial });
    this.nothing.overrideMaterial = null;
  }
}

/** How many frames pass between looks at which shader draws each material. */
const ranked = 45;

/** The number the shader program a material draws with goes by, or 0 where the renderer holds none for it yet. */
const programOf = (renderer: WebGLRenderer, material: Material) => {
  const held = renderer.properties.get(material);
  if (!(held instanceof Object && 'currentProgram' in held)) return 0;

  const program = held.currentProgram;

  return program instanceof Object && 'id' in program ? Number(program.id) + 1 : 0;
};

/**
 * Draws the scene's solid parts shader by shader rather than in the order their materials were
 * made, so the renderer changes shader program once for each program in view, not each time two
 * neighbouring materials differ: every change sends the camera and all the lights again. Solid
 * parts draw in any order, depth sorting them, and a part's render order still comes first.
 * `rank` looks again at which program draws each material, every so many frames, as materials
 * come and go.
 */
const byShader = (renderer: WebGLRenderer, scene: Scene) => {
  const order = { ranks: new Uint16Array(2048), frames: 0 };

  renderer.setOpaqueSort((a: RenderItem, b: RenderItem) => {
    if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;

    if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;

    const shader = (order.ranks[a.material.id] ?? 0) - (order.ranks[b.material.id] ?? 0);
    if (shader !== 0) return shader;

    if (a.material.id !== b.material.id) return a.material.id - b.material.id;

    if (a.materialVariant !== b.materialVariant) return a.materialVariant - b.materialVariant;

    return a.z === b.z ? a.id - b.id : a.z - b.z;
  });

  return {
    rank: () => {
      order.frames += 1;

      if (order.frames % ranked !== 1) return;

      scene.traverse((object) => {
        const material = meshIn(object)?.material;
        if (material === undefined || Array.isArray(material)) return;

        if (material.id >= order.ranks.length) {
          const wider = new Uint16Array(material.id * 2);
          wider.set(order.ranks);
          order.ranks = wider;
        }

        order.ranks[material.id] = programOf(renderer, material);
      });
    },
  };
};

/** Every material a pass keeps in its own fields, looking one level into lists. */
const materialsIn = (pass: Pass): ReadonlyArray<Material> =>
  Object.values(pass)
    .flat()
    .filter((each) => each instanceof Material);

/**
 * A scene holding each material once on a flat card, and again on an instanced one, for compiling
 * the passes' materials ahead: their full-screen ones, and those they draw the whole scene in.
 */
const cardsOf = (materials: ReadonlyArray<Material>) => {
  const cards = new Scene();
  const card = new PlaneGeometry(2, 2);
  materials.forEach((material) => {
    cards.add(new Mesh(card, material), new InstancedMesh(card, material, 1));
  });

  return cards;
};

/** Yields while building a late model, even if leaving the page means its next frame never runs. */
export const nextFrame = (signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const frame = requestAnimationFrame(() => {
      signal.removeEventListener('abort', cancel);
      resolve();
    });
    const cancel = () => {
      cancelAnimationFrame(frame);
      reject(signal.reason);
    };

    signal.addEventListener('abort', cancel, { once: true });
  });

/** The textures on a workshop material, including pictures read by the custom shaders. */
const mapsOf = (material: Material): ReadonlyArray<Texture | null> => {
  if (material instanceof ShaderMaterial)
    return Object.values(material.uniforms).flatMap(({ value }) =>
      value instanceof Texture ? [value] : [],
    );

  if (
    material instanceof MeshBasicMaterial ||
    material instanceof PointsMaterial ||
    material instanceof SpriteMaterial
  )
    return [material.map, material.alphaMap];

  if (!(material instanceof MeshStandardMaterial)) return [];

  return [
    material.map,
    material.emissiveMap,
    material.roughnessMap,
    material.metalnessMap,
    material.bumpMap,
    material.alphaMap,
  ];
};

/** Take each drawing once. Colour, bump, roughness and metalness can all share one sheet. */
const texturesIn = (root: Object3D) => {
  const textures = new Set<Texture>();
  root.traverse((object) => {
    if (!(object instanceof Mesh || object instanceof Points || object instanceof Sprite)) return;

    const materials: ReadonlyArray<Material> = [object.material].flat();
    materials.flatMap(mapsOf).forEach((texture) => {
      if (texture !== null) textures.add(texture);
    });
  });

  return textures;
};

/** Sends each map once, one per frame, while the workshop is still open. */
export const warmTextures = async (
  renderer: Pick<WebGLRenderer, 'initTexture'>,
  root: Object3D,
  signal: AbortSignal,
) => {
  for (const texture of texturesIn(root)) {
    signal.throwIfAborted();
    renderer.initTexture(texture);
    await nextFrame(signal);
  }
};

/** The scene's own assets after the batch and effects passes have removed their private meshes. */
export const disposeModels = (root: Object3D, spare: Iterable<Texture>) => {
  const textures = texturesIn(root);

  for (const texture of spare) textures.add(texture);

  const geometries = new Set<Pick<BufferGeometry, 'dispose'>>();
  const finishes = new Set<Material>();
  root.traverse((child) => {
    if (!(child instanceof Mesh || child instanceof Points || child instanceof Sprite)) return;

    if (child instanceof InstancedMesh) child.dispose();

    if (!(child instanceof Sprite) && child.geometry instanceof BufferGeometry)
      geometries.add(child.geometry);

    const materials: ReadonlyArray<Material> = [child.material].flat();
    materials.forEach((each) => finishes.add(each));
  });

  geometries.forEach((geometry) => geometry.dispose());
  finishes.forEach((finish) => finish.dispose());
  textures.forEach((texture) => texture.dispose());
};

/**
 * Where the sun is: low behind the back wall and off to the left, so its light falls through the
 * windows in long slanted shafts onto the floor in front of the belt, every shadow stretches
 * forward and to the right, and no glint off the tops of things catches the viewer's eye.
 * `toward` points at it; `travel` is the way its light goes.
 */
export const sun = {
  toward: new Vector3(-0.587, 0.407, -0.7).normalize(),
  travel: new Vector3(0.587, -0.407, 0.7).normalize(),
} as const;

/**
 * The layer only the sun's shadow sees: a stand-in for the building round the windows, taller
 * than the back wall and reaching on past its sunward end, so sunlight reaches the floor near the
 * wall only through the windows.
 */
export const sunLayer = 1;

/** A renderer for the workshop: soft shadows, filmic tone, and a clear background so the page shows round the bench. */
export const rendererOf = () => {
  const renderer = new WebGLRenderer({
    antialias: false,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  renderer.setClearColor(0x000000, 0);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'pan-y';

  return renderer;
};

/**
 * A photo studio for the workshop's metal and enamel to reflect, never seen itself: a dim room, a
 * big soft box overhead, a long strip light down each side for the clean highlights glossy toys
 * and machined parts catch, a warm card in front and a cool one behind.
 */
const studioOf = () => {
  const studio = new Scene();
  const room = new Mesh(
    new BoxGeometry(30, 16, 30),
    new MeshBasicMaterial({ color: '#424952', side: BackSide }),
  );
  room.position.y = 5;
  studio.add(room);

  const panels: ReadonlyArray<
    readonly [readonly [number, number], readonly [number, number, number], number, string, number]
  > = [
    [[11, 7], [0, 11, 1], Math.PI / 2, '#ffffff', 2.4],
    [[1.4, 12], [-12, 5, 0], 0, '#ffffff', 3.4],
    [[1.4, 12], [12, 5, 0], 0, '#ffffff', 3.4],
    [[12, 3.5], [0, 3, 14], 0, '#ffe2bd', 1.5],
    [[8, 1.6], [-10, 1.2, 4], 0, '#cfe3ff', 1.2],
    [[9, 1.4], [4, -1, 12], 0, '#bfdaff', 0.85],
    [[12, 3.5], [0, 4, -14], 0, '#c2d6ff', 1.2],
  ];
  panels.forEach(([[width, height], [x, y, z], tilt, color, strength]) => {
    const panel = new Mesh(
      new PlaneGeometry(width, height),
      new MeshBasicMaterial({
        color: new Color(color).multiplyScalar(strength),
        side: DoubleSide,
      }),
    );
    panel.position.set(x, y, z);
    panel.lookAt(0, tilt === 0 ? y : 0, 0);
    studio.add(panel);
  });

  return studio;
};

/**
 * How lit the workshop is: `day` 1 at noon and 0 at night, each circuit of lamps from 0 off to 1
 * on, how far across to aim the overhead light at night, how much a cloud over the sun dims
 * the daylight, from 0 not at all, and how far the camera
 * has gone below, to the stop under the workshop, 0 not at all to 1 down there, where the same
 * lights shine as bright and white as day whatever the workshop's hour.
 */
export interface Lighting {
  readonly day: number;
  readonly ceiling: number;
  readonly toward: number;
  /** Ease in a little reflected sky and studio light for an equipment close-up. */
  readonly detail: number;
  readonly wall: number;
  readonly overcast: number;
  readonly below: number;
}

/** Colours the lights pass between: daylight and the lamps over the line, the sky by day and by night, the ground's bounce, and the white tiles and pale floor of the stop below. */
const tints = {
  sun: new Color('#fff0d8'),
  lamps: new Color('#ffe2b8'),
  sky: new Color('#fff6ec'),
  moon: new Color('#8ea8e8'),
  rimDay: new Color('#cfe0ff'),
  rimNight: new Color('#6f8fd8'),
  groundDay: new Color('#2a2622'),
  groundNight: new Color('#0b0d10'),
  tiles: new Color('#f6fbf8'),
  flags: new Color('#b9c0bc'),
} as const;

/**
 * Lights the workshop for the time of day, in pools with darker floor between them rather than
 * evenly. By day, light from high skylights falls from above and a little in front in a soft pool
 * over the floor's middle, falling off toward its corners, casting soft shadows; a low sun behind
 * the back wall shines through its windows in long warm patches on the floor, stretching every
 * shadow toward the viewer; a cool light from behind outlines every edge; and the sky fills the
 * room a little. By night, only the lamps over the line, when on, light it from above, in pools on
 * the line and a softer one over the middle, so the corners fall dark but for the screens and the
 * floodlights; a faint moonlight comes from behind, and the lamp over the switch box shines when
 * the wall lamps do. The studio gives metal something to reflect,
 * dimmer at night. `ease` halves the shadows' detail, for when frames run slow. `corner` is where
 * the switch box stands, its lamp over it.
 */
export const lightsOf = (
  renderer: WebGLRenderer,
  scene: Scene,
  corner: { readonly x: number; readonly z: number },
) => {
  const environment = new PMREMGenerator(renderer);
  const studio = studioOf();
  scene.environment = environment.fromScene(studio, 0.03).texture;
  environment.dispose();
  studio.traverse((child) => {
    if (!(child instanceof Mesh)) return;

    if (child.geometry instanceof BufferGeometry) child.geometry.dispose();

    if (child.material instanceof MeshBasicMaterial) child.material.dispose();
  });

  const key = new SpotLight('#fff3df', 2.6, 0, 0.52, 0.8, 0);
  key.position.set(-1.5, 15, 7);
  key.target.position.set(0, 0, 0.2);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.layers.enable(shadeLayer);
  key.shadow.camera.near = 6;
  key.shadow.camera.far = 26;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 5;

  const rim = new DirectionalLight('#cfe0ff', 0.6);
  rim.position.set(5, 9, -8);

  const fill = new HemisphereLight('#ffffff', '#2a2622', 0.8);

  const cornerLamp = new PointLight('#ffd7a3', 0, 5.5, 1.6);
  cornerLamp.position.set(corner.x + 0.5, 2.3, corner.z + 1.2);

  const daylight = new DirectionalLight('#ffd9a6', 0);
  daylight.target.position.set(0, 0, -0.6);
  daylight.position.copy(sun.toward).multiplyScalar(24).add(daylight.target.position);
  daylight.castShadow = true;
  daylight.shadow.mapSize.set(2048, 1024);
  Object.assign(daylight.shadow.camera, {
    left: -9.6,
    right: 9.6,
    top: 5.6,
    bottom: -5.6,
    near: 12,
    far: 36,
  });
  daylight.shadow.camera.updateProjectionMatrix();
  daylight.shadow.camera.layers.enable(sunLayer);
  daylight.shadow.camera.layers.enable(shadeLayer);
  daylight.shadow.bias = -0.0005;
  daylight.shadow.normalBias = 0.025;
  daylight.shadow.radius = 3;

  scene.add(key, key.target, rim, fill, cornerLamp, daylight, daylight.target);

  return {
    light: ({ day, ceiling, toward, detail, wall, overcast, below }: Lighting) => {
      const night = 1 - day;
      const above = 1 - below;
      // Let the eye adjust in the corners without relighting the room or adding a lamp.
      const reflected = detail * night * above;
      scene.environmentIntensity =
        (day * 0.5 + night * (0.08 + ceiling * 0.11)) * above + below * 0.5 + reflected * 0.21;
      key.target.position.x = toward * night * above;
      key.intensity = (day * 2.3 + night * ceiling * 2.2) * above + below * 2;
      key.angle = 0.42 - night * 0.02;
      key.penumbra = 1;
      key.color.copy(tints.lamps).lerp(tints.sun, day).lerp(tints.tiles, below);
      key.shadow.autoUpdate = key.intensity > unlit && below < 1;
      daylight.intensity = day * day * 3 * (1 - overcast) * above;
      daylight.shadow.autoUpdate = daylight.intensity > unlit;
      rim.intensity = (day * 0.4 + night * 0.5) * above + below * 0.3;
      rim.color.copy(tints.rimNight).lerp(tints.rimDay, day);
      fill.intensity =
        (day * 0.6 + night * (0.025 + ceiling * 0.04)) * above + below * 1.15 + reflected * 0.43;
      fill.color.copy(tints.moon).lerp(tints.sky, day).lerp(tints.tiles, below);
      fill.groundColor.copy(tints.groundNight).lerp(tints.groundDay, day).lerp(tints.flags, below);
      cornerLamp.intensity = wall * 2.2 * above;
      renderer.toneMappingExposure = (1 + day * 0.18) * above + below * 1.1;
    },
    ease: () => {
      [key.shadow, daylight.shadow].forEach((shadow) => {
        shadow.map?.dispose();
        shadow.map = null;
        shadow.mapSize.multiplyScalar(0.5);
      });
    },
  };
};

/**
 * The passes the workshop draws through: the scene, ambient occlusion where parts meet, a little
 * bloom on lamps and screens, which `glow` turns up at night, a tilt-shift blur that makes the
 * bench read as a miniature, which `sharpen` lifts for a close look, skipping its passes once it's gone, a bright outline glowing in `edge` round what `outline` names, the thing the
 * pointer is on or the visitor holds, then tone and anti-aliasing. `warm` compiles every shader
 * they need, for the targets they draw into, without holding up the page. When frames keep running
 * slow it sheds cost a step at a time: a coarser picture, then no occlusion, then no blur, calling
 * `slow` for the scene to shed more. `join` takes in something added to the scene after `batch`:
 * it compiles its shaders, reads each new one's inputs, one a frame, so its first draw waits on
 * none of them, and runs its work before each frame. `alone` draws only the things it's
 * given, by every light as before, so no shader changes, and leaves the batches as they were, for
 * when nothing else can be seen; given null, it draws everything again.
 */
export const composerOf = (
  renderer: WebGLRenderer,
  scene: Scene,
  camera: PerspectiveCamera,
  slow: () => void,
  edge: string,
) => {
  const depth = new DepthTexture(1, 1);
  const frame = new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthTexture: depth });
  const composer = new EffectComposer(
    renderer,
    new WebGLRenderTarget(1, 1, { type: HalfFloatType, depthBuffer: false }),
  );
  const occlusion = new Occlusion(scene, camera, frame);
  const carry = new Carry(frame);
  carry.enabled = false;
  occlusion.blendIntensity = 0.85;
  occlusion.updateGtaoMaterial({
    radius: 0.32,
    distanceExponent: 1.4,
    thickness: 1.2,
    scale: 1,
    samples: 12,
  });
  occlusion.updatePdMaterial({
    lumaPhi: 10,
    depthPhi: 2,
    normalPhi: 3,
    radius: 6,
    rings: 2,
    samples: 12,
  });
  const bloom = new UnrealBloomPass(new Vector2(1, 1), 0.4, 0.5, 2.1);
  const across = new ShaderPass(tiltShiftOf('across'));
  const down = new ShaderPass(tiltShiftOf('down'));
  const smooth = new SMAAPass();
  const outline = new Outline(new Vector2(1, 1), scene, camera, depth);
  Object.assign(outline, { edgeStrength: 4.2, edgeGlow: 1, edgeThickness: 2 });
  outline.visibleEdgeColor.set(edge);
  outline.hiddenEdgeColor.set(edge).multiplyScalar(0.35);
  outline.enabled = false;

  composer.addPass(new ScenePass(scene, camera, frame));
  composer.addPass(occlusion);
  composer.addPass(carry);
  composer.addPass(bloom);
  composer.addPass(across);
  composer.addPass(down);
  composer.addPass(outline);
  composer.addPass(new OutputPass());
  composer.addPass(smooth);

  const size = { width: 1, height: 1 };
  let blurred = true;
  const fit = () => {
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(size.width, size.height);
    const ratio = renderer.getPixelRatio();
    frame.setSize(size.width * ratio, size.height * ratio);
    const [h, v] = [across.uniforms['h'], down.uniforms['h']];
    if (h !== undefined) h.value = tiltShift.blur / size.width;

    if (v !== undefined) v.value = tiltShift.blur / size.height;
  };

  const coarser = (ratio: number) => () => {
    if (renderer.getPixelRatio() <= ratio) return false;

    renderer.setPixelRatio(ratio);
    fit();

    return true;
  };

  const steps: Array<() => boolean> = [
    ...shedding.ratios.map(coarser),
    () => {
      occlusion.enabled = false;
      carry.enabled = true;

      return true;
    },
    () => {
      blurred = false;
      across.enabled = false;
      down.enabled = false;
      slow();

      return true;
    },
  ];
  const shed = () => {
    for (let step = steps.shift(); step !== undefined; step = steps.shift()) if (step()) return;
  };

  const timing = { run: 0, frames: 0, slow: 0 };
  const shaders = byShader(renderer, scene);
  let batches: Batches | null = null;
  let puffs: Puffs | null = null;
  const placed: Array<() => void> = [];
  const placedLate: Array<() => void> = [];
  const aimed: Array<Object3D> = [];
  let roots: ReadonlyArray<Object3D> = [];
  const read = new WeakSet<NonNullable<WebGLRenderer['info']['programs']>[number]>();
  let alone = false;
  let lit = false;

  return {
    glow: (strength: number) => {
      bloom.strength = strength;
    },
    sharpen: (share: number) => {
      [across, down].forEach((pass) => {
        pass.enabled = blurred && share < 1;
        const [from, to] = [pass.uniforms['from'], pass.uniforms['to']];
        if (from !== undefined) from.value = tiltShift.from * (1 - share);

        if (to !== undefined) to.value = tiltShift.to + share * (1 - tiltShift.to);
      });
    },
    outline: (objects: Array<Object3D>) => {
      outline.selectedObjects = objects;
      outline.enabled = objects.length > 0;
    },
    batch: () => {
      if (batches === null)
        scene.traverse((object) => {
          const place = beforeFrame.get(object);
          if (place !== undefined) placed.push(place);
        });

      puffs ??= puffsOf(scene, camera);
      batches ??= batchesOf(scene);
      scene.matrixWorldAutoUpdate = false;

      return batches.counts();
    },
    alone: (shown: ReadonlyArray<Object3D> | null) => {
      const next = shown ?? [];
      if (
        alone === (shown !== null) &&
        roots.length === next.length &&
        roots.every((root, i) => root === next[i])
      )
        return;

      alone = shown !== null;
      camera.layers.set(alone ? aloneLayer : 0);
      roots.forEach((root) => {
        if (!next.includes(root)) root.traverse((object) => object.layers.disable(aloneLayer));
      });
      next.forEach((root) => {
        if (roots.includes(root)) return;
        root.traverse((object) => {
          // A batched robot still has its own mesh. Draw that here, without the other
          // robots and benches in the same batch or a crate's invisible picking proxy.
          if (object.layers.isEnabled(0) || batches?.draws(object))
            object.layers.enable(aloneLayer);
        });
      });
      roots = next;

      if (lit || !alone) return;

      lit = true;
      scene.traverse((object) => {
        if (!(object instanceof Light)) return;

        object.layers.enable(aloneLayer);
        aimed.push(object);

        if (object instanceof DirectionalLight || object instanceof SpotLight)
          aimed.push(object.target);
      });
    },
    join: async (late: Object3D, signal: AbortSignal) => {
      signal.throwIfAborted();
      // A join can start while another one is still compiling. Only wait for programs
      // introduced since this join began, and read a shared program just once.
      const existing = new Set(renderer.info.programs);
      late.traverse((object) => {
        const place = beforeFrame.get(object);
        if (place !== undefined) placedLate.push(place);
      });
      renderer.setRenderTarget(frame);
      const compiled = renderer.compileAsync(late, camera, scene);
      renderer.setRenderTarget(null);

      await Promise.all([compiled, warmTextures(renderer, late, signal)]);
      signal.throwIfAborted();

      for (const program of renderer.info.programs ?? []) {
        if (existing.has(program) || read.has(program)) continue;

        read.add(program);
        program.getUniforms();
        program.getAttributes();
        await nextFrame(signal);
      }
    },
    render: (milliseconds: number) => {
      shaders.rank();

      if (batches !== null && alone) {
        aimed.forEach((object) => object.updateWorldMatrix(true, false));
        roots.forEach((root) => root.updateMatrixWorld());
        placedLate.forEach((place) => place());
      } else if (batches !== null) {
        scene.updateMatrixWorld();
        batches.sync();
        puffs?.sync();
        placed.forEach((place) => place());
        placedLate.forEach((place) => place());
      }

      composer.render();

      if (steps.length === 0) return;

      timing.run += milliseconds;

      if (timing.run < shedding.after) return;

      timing.frames += 1;

      if (milliseconds > slowFrame) timing.slow += 1;

      if (timing.frames < shedding.window) return;

      const slowly = timing.slow > timing.frames * shedding.share;
      timing.frames = 0;
      timing.slow = 0;

      if (slowly) shed();
    },
    warm: async () => {
      renderer.setRenderTarget(frame);
      const lit = renderer.compileAsync(scene, camera);
      const passes = composer.passes.flatMap(materialsIn);
      const flat = renderer.compileAsync(cardsOf([...new Set(passes)]), new OrthographicCamera());
      renderer.setRenderTarget(null);
      const last = composer.passes.at(-1);
      const shown =
        last === undefined
          ? Promise.resolve()
          : renderer.compileAsync(cardsOf(materialsIn(last)), new OrthographicCamera());
      await Promise.all([lit, flat, shown]);
    },
    setSize: (width: number, height: number) => {
      size.width = width;
      size.height = height;
      fit();
    },
    dispose: () => {
      batches?.dispose();
      puffs?.dispose();
      occlusion.dispose();
      outline.dispose();
      bloom.dispose();
      smooth.dispose();
      carry.dispose();
      composer.dispose();
      frame.dispose();
    },
  };
};
