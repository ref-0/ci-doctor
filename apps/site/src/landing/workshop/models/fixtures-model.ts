import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DoubleSide,
  type Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  ShaderChunk,
  ShadowMaterial,
} from 'three';

import {
  canvasOf,
  drawCounter,
  drawFloor,
  drawNameplate,
  drawPad,
  drawQueue,
  drawRetryBelt,
  type FloorPlan,
  textureOf,
} from '../kit/drawings';
import type { Inks } from '../kit/inks';
import type { Spot } from '../kit/physics';
import {
  apart,
  bake,
  box,
  crisp,
  cylinder,
  groupOf,
  lampOf,
  ledsOf,
  type Materials,
  onePass,
  part,
  rounded,
  spring,
  ventOf,
} from '../kit/parts';
import { crateSize } from './things-model';

/**
 * Where the bench's fixtures stand, and their sizes: the bench's halves and its platform's edge,
 * the back wall's face, the belt with its gate, the hopper with how high the second and third
 * builds up its stack sit, the bin, the retry loop, the charging pad, the money pile that burns
 * the floor round it, and the upgrades' sockets: how high, and each one's place across, in the
 * sockets' order.
 */
export interface FixturePlaces {
  readonly bench: { readonly halfWidth: number; readonly halfDepth: number };
  readonly platform: { readonly drop: number; readonly run: number };
  readonly wall: { readonly z: number };
  readonly belt: {
    readonly from: number;
    readonly to: number;
    readonly z: number;
    readonly halfDepth: number;
    readonly top: number;
    readonly gate: number;
  };
  readonly hopper: Spot & { readonly second: number; readonly third: number };
  readonly bin: {
    readonly x: number;
    readonly z: number;
    readonly halfWidth: number;
    readonly halfDepth: number;
    readonly top: number;
  };
  readonly loop: {
    readonly from: number;
    readonly to: number;
    readonly z: number;
    readonly halfDepth: number;
    readonly top: number;
  };
  readonly pad: Spot & { readonly radius: number };
  readonly pile: Spot;
  readonly socket: { readonly y: number; readonly across: ReadonlyArray<number> };
}

/**
 * The fixed parts of the workshop and what the scene changes on them: the bench, the shadow it
 * casts on the page, from the lamps overhead and never the low sun, whose would run off the page, the belt's surface to scroll, the gate's lamp and curtain,
 * the hopper's lamp and its lift, the bin's elevator deck, the wall screen of PRs waiting, each upgrade socket's lamp, in
 * the sockets' order, the wall screen of builds merged, the charging pad, and the retry loop's
 * belt, its surface to scroll and its chevrons to light, and its sign.
 */
export interface Fixtures {
  readonly group: Group;
  readonly shade: ShadowMaterial;
  readonly beltSurface: CanvasTexture;
  readonly gateLamp: MeshStandardMaterial;
  readonly curtain: MeshBasicMaterial;
  readonly hopperLamp: MeshStandardMaterial;
  readonly lift: Group;
  readonly deck: Group;
  readonly queue: { readonly context: CanvasRenderingContext2D; readonly texture: CanvasTexture };
  readonly sockets: ReadonlyArray<MeshStandardMaterial>;
  readonly counter: { readonly context: CanvasRenderingContext2D; readonly texture: CanvasTexture };
  readonly pad: { readonly context: CanvasRenderingContext2D; readonly texture: CanvasTexture };
  readonly loopSurface: CanvasTexture;
  readonly loopBelt: MeshStandardMaterial;
  readonly retrySign: MeshStandardMaterial;
}

/** How many of the retry loop's chevrons tile each unit of its length. */
export const chevronsEach = 2.6;

/**
 * Builds the retry loop behind the belt: a low dark frame, its amber-chevroned belt running back
 * toward the loader, aluminium rails, end drums, a rubber stop at the loader's end, and a lit sign
 * on the wall over it.
 */
const retryLoopOf = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  { loop, wall }: FixturePlaces,
) => {
  const length = loop.to - loop.from;
  const middle = (loop.from + loop.to) / 2;
  const across = loop.halfDepth * 2;
  const surface = canvasOf(64, 64);
  drawRetryBelt(surface.context, inks.attention);
  const texture = textureOf(surface.canvas, anisotropy);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(length * chevronsEach, 1);
  const surfaceMaterial = new MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: inks.attention,
    emissiveIntensity: 0.3,
    metalness: 0,
    roughness: 0.85,
  });
  const sign = canvasOf(320, 96);
  drawNameplate(sign.context, inks, { words: '‹ RETRY', ink: inks.attention });
  const signTexture = textureOf(sign.canvas, anisotropy);
  const signMaterial = new MeshStandardMaterial({
    map: signTexture,
    emissiveMap: signTexture,
    emissive: '#ffffff',
    emissiveIntensity: 0.6,
    metalness: 0.2,
    roughness: 0.3,
  });

  const group = groupOf([
    part(rounded(length + 0.1, loop.top - 0.04, across + 0.06, 0.02), materials.graphite, [
      middle,
      (loop.top - 0.04) / 2,
      loop.z,
    ]),
    part(box(length - 0.04, 0.016, across - 0.04), surfaceMaterial, [
      middle,
      loop.top - 0.01,
      loop.z,
    ]),
    ...[-1, 1].map((side) =>
      part(rounded(length + 0.12, 0.04, 0.035, 0.012), materials.aluminium, [
        middle,
        loop.top + 0.005,
        loop.z + side * (loop.halfDepth + 0.005),
      ]),
    ),
    ...[loop.from, loop.to].map((x) =>
      part(
        cylinder(0.06, 0.06, across + 0.03, 20),
        materials.steel,
        [x, loop.top - 0.06, loop.z],
        [Math.PI / 2, 0, 0],
      ),
    ),
    part(rounded(0.05, 0.12, across, 0.015), materials.rubber, [
      loop.from + 0.04,
      loop.top + 0.06,
      loop.z,
    ]),
    part(rounded(0.66, 0.22, 0.03, 0.012), materials.graphite, [-2.1, 0.76, wall.z + 0.016]),
    part(new PlaneGeometry(0.6, 0.18), signMaterial, [-2.1, 0.76, wall.z + 0.033]),
  ]);

  return { group, texture, surface: surfaceMaterial, sign: signMaterial };
};

/** The belt's rubber, ribbed across, to scroll as it runs. */
const beltTexture = (anisotropy: number, { belt }: FixturePlaces) => {
  const { canvas, context } = canvasOf(64, 64);
  context.fillStyle = '#151718';
  context.fillRect(0, 0, 64, 64);
  context.fillStyle = '#232627';
  context.fillRect(0, 0, 14, 64);
  const texture = textureOf(canvas, anisotropy);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set((belt.to - belt.from) * 5, 1);

  return texture;
};

/** What the floor shows: the walkway along the belt's front, and the burn round the money pile. */
const floorPlanOf = ({ bench, belt, bin, pile }: FixturePlaces): FloorPlan => ({
  bench,
  walkway: {
    back: belt.z + belt.halfDepth + 0.06,
    front: belt.z + belt.halfDepth + 0.86,
    from: belt.from - 1.3,
    to: bin.x + bin.halfWidth + 0.1,
  },
  burn: { x: pile.x, z: pile.z, half: 1 },
});

/** A canvas-faced panel: a box with the canvas on its front. */
const panelOf = (
  width: number,
  height: number,
  pixels: readonly [number, number],
  anisotropy: number,
) => {
  const { canvas, context } = canvasOf(pixels[0], pixels[1]);
  const texture = textureOf(canvas, anisotropy);
  const material = crisp(
    new MeshStandardMaterial({
      map: texture,
      emissiveMap: texture,
      emissive: '#ffffff',
      emissiveIntensity: 0.55,
      metalness: 0.2,
      roughness: 0.25,
    }),
  );
  const mesh = part(new PlaneGeometry(width, height), material);

  return { context, texture, mesh };
};

/** The platform's ramp: how many rows it's drawn in from its top to its foot, and how many columns sweep round each corner. */
const ramp = { rows: 12, sweep: 10 } as const;

/**
 * The platform's edge: a short ramp all round the bench's top, from its edge down to the page,
 * easing out of the top and into the page so neither shows a crease, swept round each corner.
 * It's a shade lighter at its crest, where the light catches it, and fades out over its last
 * stretch, so the platform settles into the page rather than standing apart from it.
 */
const rampOf = ({ bench, platform }: FixturePlaces) => {
  const { drop, run } = platform;
  const corners: ReadonlyArray<readonly [number, number, number]> = [
    [bench.halfWidth, bench.halfDepth, 0],
    [-bench.halfWidth, bench.halfDepth, Math.PI / 2],
    [-bench.halfWidth, -bench.halfDepth, Math.PI],
    [bench.halfWidth, -bench.halfDepth, (Math.PI * 3) / 2],
  ];
  const around = corners.flatMap(([x, z, from]) =>
    Array.from({ length: ramp.sweep + 1 }, (_, step) => {
      const turn = from + (step / ramp.sweep) * (Math.PI / 2);

      return [x, z, Math.cos(turn), Math.sin(turn)] as const;
    }),
  );
  const rows = ramp.rows + 1;
  const places = new Float32Array(around.length * rows * 3);
  const tints = new Float32Array(around.length * rows * 4);
  const [crest, foot] = [new Color('#5d6265'), new Color('#4a4e51')];
  const tint = new Color();
  around.forEach(([x, z, outX, outZ], column) =>
    Array.from({ length: rows }, (_, row) => {
      const share = row / ramp.rows;
      const index = column * rows + row;
      places.set(
        [
          x + outX * run * share,
          -drop * (1 - Math.cos(Math.PI * share)) * 0.5,
          z + outZ * run * share,
        ],
        index * 3,
      );
      tint.copy(crest).lerp(foot, Math.min(1, share * 3));
      const fade = Math.min(1, Math.max(0, (share - 0.55) / 0.45));
      tints.set([tint.r, tint.g, tint.b, 1 - fade * fade * (3 - 2 * fade)], index * 4);
    }),
  );
  const faces = around.flatMap((_, column) => {
    const next = (column + 1) % around.length;

    return Array.from({ length: ramp.rows }, (__, row) => {
      const [a, b] = [column * rows + row, next * rows + row];

      return [a, b, b + 1, a, b + 1, a + 1];
    }).flat();
  });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(places, 3));
  geometry.setAttribute('color', new BufferAttribute(tints, 4));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const mesh = new Mesh(
    geometry,
    new MeshStandardMaterial({
      vertexColors: true,
      transparent: true,
      metalness: 0.2,
      roughness: 0.75,
    }),
  );
  mesh.receiveShadow = true;

  return mesh;
};

/**
 * Builds the bench and everything fixed on it: the top, sealed concrete; its platform's ramped edge; the belt with its rollers,
 * frame and gate; the hopper that drops builds; the bin they land in, with its counter; the
 * tool board with its hooks, its tools' shadows, its sign and its chest; and the charging pad.
 * Each of these is a child of the group, in that order, and its still parts are baked on their own,
 * as the visitor picks each apart.
 */
export const fixturesModel = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  places: FixturePlaces,
): Fixtures => {
  const { bench, platform, wall, belt, hopper, bin, pad, socket } = places;
  const deep = Math.round((2048 * bench.halfDepth) / bench.halfWidth);
  const { canvas, context } = canvasOf(2048, deep);
  const shine = canvasOf(1024, Math.round(deep / 2));
  drawFloor(context, shine.context, inks, floorPlanOf(places));
  const roughnessMap = new CanvasTexture(shine.canvas);
  roughnessMap.anisotropy = anisotropy;
  const topMaterial = new MeshStandardMaterial({
    map: textureOf(canvas, anisotropy),
    roughnessMap,
    metalness: 0,
    roughness: 1,
  });
  const [w, d] = [bench.halfWidth * 2, bench.halfDepth * 2];
  const top = part(new PlaneGeometry(w, d), topMaterial, [0, 0.002, 0], [-Math.PI / 2, 0, 0]);
  top.castShadow = false;
  top.renderOrder = -1;
  const benchGroup = groupOf([top, rampOf(places)]);
  const shade = new ShadowMaterial({ opacity: 0.3, depthWrite: false });
  shade.customProgramCacheKey = () => 'page-shade';
  shade.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <shadowmask_pars_fragment>',
      ShaderChunk.shadowmask_pars_fragment.replace('#if NUM_DIR_LIGHT_SHADOWS > 0', '#if 0'),
    );
  };

  /**
   * How far the page catches shadows: from the back wall forward only, since the canvas reaches up
   * over the page above the stage, where shadows cast behind the wall would land over the hero.
   */
  const caught = { back: wall.z - 0.1, front: 15 };
  const floor = part(
    new PlaneGeometry(60, caught.front - caught.back),
    shade,
    [0, -platform.drop - 0.002, (caught.front + caught.back) / 2],
    [-Math.PI / 2, 0, 0],
  );
  floor.castShadow = false;
  benchGroup.add(floor);

  const beltSurface = beltTexture(anisotropy, places);
  const beltMaterial = new MeshStandardMaterial({
    map: beltSurface,
    metalness: 0,
    roughness: 0.85,
  });
  const length = belt.to - belt.from;
  const middle = (belt.from + belt.to) / 2;
  const gateLamp = lampOf();
  const curtain = new MeshBasicMaterial({
    color: inks.primary,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: DoubleSide,
    ...onePass,
    blending: AdditiveBlending,
  });
  const across = belt.halfDepth * 2;
  const rollers = Math.floor(length / 0.42);
  const sockets = socket.across.map((x) => ({ x, lamp: lampOf() }));
  const socketFront = belt.z + across / 2 + 0.05;
  const beltGroup = groupOf([
    part(rounded(length + 0.18, belt.top - 0.06, across + 0.1, 0.03), materials.graphite, [
      middle,
      (belt.top - 0.06) / 2,
      belt.z,
    ]),
    part(box(length, 0.02, across - 0.06), beltMaterial, [middle, belt.top - 0.012, belt.z]),
    ...[-1, 1].map((side) =>
      part(rounded(length + 0.2, 0.06, 0.05, 0.015), materials.aluminium, [
        middle,
        belt.top + 0.01,
        belt.z + side * (belt.halfDepth + 0.01),
      ]),
    ),
    ...[-1, 1].flatMap((side) =>
      Array.from({ length: rollers }, (_, index) =>
        part(
          cylinder(0.028, 0.028, 0.012, 12),
          materials.steel,
          [
            belt.from + 0.21 + index * 0.42,
            belt.top - 0.09,
            belt.z + side * (belt.halfDepth + 0.052),
          ],
          [Math.PI / 2, 0, 0],
        ),
      ),
    ),
    ...[belt.from, belt.to].map((x) =>
      part(
        cylinder(0.09, 0.09, across + 0.04, 24),
        materials.steel,
        [x, belt.top - 0.08, belt.z],
        [Math.PI / 2, 0, 0],
      ),
    ),
    ...[-1, 1].map((side) =>
      part(rounded(0.16, 1.02, 0.14, 0.03), materials.graphite, [
        belt.gate,
        0.51,
        belt.z + side * (belt.halfDepth + 0.1),
      ]),
    ),
    ...[-1, 1].map((side) =>
      part(rounded(0.03, 0.8, 0.03, 0.01), gateLamp, [
        belt.gate,
        0.52,
        belt.z + side * (belt.halfDepth + 0.025),
      ]),
    ),
    part(rounded(0.3, 0.16, across + 0.36, 0.04), materials.graphite, [belt.gate, 1.06, belt.z]),
    part(rounded(0.31, 0.03, across + 0.37, 0.012), materials.aluminium, [belt.gate, 1.15, belt.z]),
    part(rounded(0.05, 0.02, across - 0.02, 0.008), gateLamp, [belt.gate, 0.975, belt.z]),
    part(new PlaneGeometry(across, 0.62), curtain, [belt.gate, 0.66, belt.z], [0, Math.PI / 2, 0]),
    ...sockets.flatMap(({ x, lamp }) => [
      part(rounded(0.29, 0.22, 0.03, 0.02), materials.aluminium, [
        x,
        socket.y,
        socketFront + 0.005,
      ]),
      part(rounded(0.25, 0.18, 0.02, 0.014), materials.rubber, [
        x,
        socket.y + 0.005,
        socketFront + 0.016,
      ]),
      part(rounded(0.16, 0.014, 0.012, 0.005), lamp, [x, socket.y - 0.093, socketFront + 0.022]),
    ]),
  ]);

  const hopperLamp = lampOf();
  const queueScreen = panelOf(0.92, 0.42, [384, 176], anisotropy);
  drawQueue(queueScreen.context, inks, 0);
  queueScreen.mesh.position.set(-3.75, 1.3, wall.z + 0.045);
  const cage = 0.235;
  const lift = apart(
    groupOf(
      [
        part(rounded(0.46, 0.04, 0.46, 0.012), materials.aluminium, [0, -0.02, 0]),
        part(cylinder(0.05, 0.05, 0.3, 16), materials.steel, [0, -0.17, 0]),
      ],
      [hopper.x, belt.top, hopper.z],
    ),
  );
  const hopperGroup = groupOf([
    part(rounded(0.62, belt.top - 0.02, 0.62, 0.03), materials.graphite, [
      hopper.x,
      (belt.top - 0.02) / 2,
      hopper.z,
    ]),
    part(rounded(0.5, 0.025, 0.02, 0.008), hopperLamp, [hopper.x, 0.22, hopper.z + 0.312]),
    groupOf([ventOf(materials, 0.4, 0.1, 5)], [hopper.x, 0.1, hopper.z + 0.311]),
    groupOf(
      [ledsOf(materials, [materials.ready, materials.amber, materials.fault])],
      [hopper.x + 0.2, belt.top - 0.06, hopper.z + 0.312],
    ),
    ...[-1, 1].map((sx) =>
      part(box(0.006, hopper.third + crateSize / 2 + 0.02 - belt.top, 0.004), materials.trim, [
        hopper.x + sx * cage,
        (hopper.third + crateSize / 2 + 0.02 + belt.top) / 2,
        hopper.z + cage + 0.021,
      ]),
    ),
    lift,
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) =>
        part(
          rounded(0.04, hopper.third + crateSize / 2 + 0.06 - belt.top, 0.04, 0.01),
          materials.aluminium,
          [
            hopper.x + sx * cage,
            (hopper.third + crateSize / 2 + 0.06 + belt.top) / 2,
            hopper.z + sz * cage,
          ],
        ),
      ),
    ),
    ...[hopper.second - 0.05, hopper.third + crateSize / 2 + 0.04].flatMap((y) => [
      part(rounded(cage * 2 + 0.04, 0.035, 0.03, 0.01), materials.graphite, [
        hopper.x,
        y,
        hopper.z + cage,
      ]),
      part(rounded(0.03, 0.035, cage * 2 + 0.04, 0.01), materials.graphite, [
        hopper.x - cage,
        y,
        hopper.z,
      ]),
      part(rounded(0.03, 0.035, cage * 2 + 0.04, 0.01), materials.graphite, [
        hopper.x + cage,
        y,
        hopper.z,
      ]),
    ]),
    part(rounded(0.98, 0.48, 0.04, 0.02), materials.graphite, [-3.75, 1.3, wall.z + 0.02]),
    queueScreen.mesh,
  ]);

  const counter = panelOf(0.92, 0.42, [384, 176], anisotropy);
  drawCounter(counter.context, inks, 0);
  counter.mesh.position.set(4.95, 1.3, wall.z + 0.045);
  const side = 0.07;
  const shaft = bin.top + 0.24;
  const edge = new MeshStandardMaterial({ color: inks.attention, roughness: 0.55, metalness: 0.1 });
  const deck = apart(
    groupOf(
      [
        part(
          rounded(
            bin.halfWidth * 2 - side * 2 - 0.01,
            0.05,
            bin.halfDepth * 2 - side * 2 - 0.01,
            0.01,
          ),
          materials.aluminium,
          [0, -0.025, 0],
        ),
        ...[-1, 1].map((sz) =>
          part(box(bin.halfWidth * 2 - side * 2 - 0.02, 0.012, 0.05), edge, [
            0,
            0.002,
            sz * (bin.halfDepth - side - 0.035),
          ]),
        ),
      ],
      [bin.x, bin.top, bin.z],
    ),
  );
  const binGroup = groupOf([
    part(box(bin.halfWidth * 2 - 0.02, 0.01, bin.halfDepth * 2 - 0.02), materials.rubber, [
      bin.x,
      0.006,
      bin.z,
    ]),
    part(box(bin.halfWidth * 2, shaft, side), materials.graphite, [
      bin.x,
      shaft / 2,
      bin.z + bin.halfDepth - side / 2,
    ]),
    part(box(bin.halfWidth * 2, shaft, side), materials.graphite, [
      bin.x,
      shaft / 2,
      bin.z - bin.halfDepth + side / 2,
    ]),
    part(box(side, shaft, bin.halfDepth * 2), materials.graphite, [
      bin.x + bin.halfWidth - side / 2,
      shaft / 2,
      bin.z,
    ]),
    part(box(side, shaft, bin.halfDepth * 2), materials.graphite, [
      bin.x - bin.halfWidth + side / 2,
      shaft / 2,
      bin.z,
    ]),
    deck,
    part(box(bin.halfWidth * 2 - 0.04, 0.006, 0.004), materials.trim, [
      bin.x,
      shaft - 0.012,
      bin.z + bin.halfDepth + 0.001,
    ]),
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) =>
        part(spring(0.03, 0.008, 0.08, 4), materials.steel, [
          bin.x + sx * (bin.halfWidth - side - 0.05),
          0.05,
          bin.z + sz * (bin.halfDepth - side - 0.05),
        ]),
      ),
    ),
    ...[-1, 1].map((sx) =>
      part(rounded(bin.halfWidth * 2 + 0.02, 0.025, 0.05, 0.01), materials.aluminium, [
        bin.x,
        bin.top + 0.245,
        bin.z + sx * (bin.halfDepth - 0.02),
      ]),
    ),
    part(rounded(0.98, 0.48, 0.04, 0.02), materials.graphite, [4.95, 1.3, wall.z + 0.02]),
    counter.mesh,
  ]);

  const padCanvas = canvasOf(256, 256);
  const padTexture = textureOf(padCanvas.canvas, anisotropy);
  drawPad(padCanvas.context, inks, 0);
  const padMaterial = new MeshStandardMaterial({
    map: padTexture,
    emissiveMap: padTexture,
    emissive: '#ffffff',
    emissiveIntensity: 0.6,
    transparent: true,
    metalness: 0.2,
    roughness: 0.75,
  });
  const padGroup = groupOf([
    part(cylinder(pad.radius, pad.radius + 0.02, 0.03, 36), materials.graphite, [
      pad.x,
      0.015,
      pad.z,
    ]),
    part(
      new PlaneGeometry(pad.radius * 2, pad.radius * 2),
      padMaterial,
      [pad.x, 0.032, pad.z],
      [-Math.PI / 2, 0, 0],
    ),
  ]);

  const retryLoop = retryLoopOf(materials, inks, anisotropy, places);

  return {
    group: groupOf(
      [benchGroup, beltGroup, hopperGroup, binGroup, padGroup, retryLoop.group].map((each) =>
        bake(each),
      ),
    ),
    shade,
    beltSurface,
    gateLamp,
    curtain,
    hopperLamp,
    lift,
    deck,
    queue: { context: queueScreen.context, texture: queueScreen.texture },
    sockets: sockets.map(({ lamp }) => lamp),
    counter: { context: counter.context, texture: counter.texture },
    pad: { context: padCanvas.context, texture: padTexture },
    loopSurface: retryLoop.texture,
    loopBelt: retryLoop.surface,
    retrySign: retryLoop.sign,
  };
};
