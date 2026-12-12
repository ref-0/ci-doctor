import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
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
  drawQueue,
  drawRetryBelt,
  type FloorPlan,
  printGrain,
  textureOf,
} from '../kit/drawings';
import type { Inks } from '../kit/inks';
import type { Spot } from '../kit/physics';
import { bake, box, crisp, cylinder, groupOf, type Materials, part, rounded } from '../kit/parts';
import { tiled, type Surface } from '../kit/surfaces';
import { beltModel } from './belt-model';
import { inspectionModel } from './inspection-model';
import { type Bay, slabOf } from './lift-bay';
import { elevatorBay, elevatorModel } from './elevator-model';
import { hopperModel } from './hopper-model';

/**
 * Where the bench's fixtures stand, and their sizes: the bench's halves and its platform's edge,
 * the back wall's face, the belt with its gate, the hopper with how high the third
 * build up its stack sits, the bin, the retry loop, the money pile that burns
 * the floor round it, and the upgrades' sockets: how high, and each one's place across, in the
 * sockets' order.
 */
export interface FixturePlaces {
  readonly bench: { readonly halfWidth: number; readonly halfDepth: number };
  readonly bays: ReadonlyArray<Bay>;
  readonly hauler: FloorPlan['hauler'];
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
  readonly hopper: Spot & { readonly third: number };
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
  readonly pile: Spot;
  readonly socket: { readonly y: number; readonly across: ReadonlyArray<number> };
}

/**
 * The fixed parts of the workshop and what the scene changes on them: the bench, the shadow it
 * casts on the page, from the lamps overhead and never the low sun, whose would run off the page, the belt's surface to scroll, the inspection gate,
 * the hopper's lamp and its lift, the bin's elevator deck, the wall screen of PRs waiting, each upgrade socket's lamp, in
 * the sockets' order, the wall screen of builds merged, and the retry loop's
 * belt, its surface to scroll and its chevrons to light, and its sign.
 */
export interface Fixtures {
  readonly group: Group;
  readonly shade: ShadowMaterial;
  readonly concrete: Surface;
  readonly slab: BufferGeometry;
  readonly gate: ReturnType<typeof inspectionModel>;
  readonly queue: { readonly context: CanvasRenderingContext2D; readonly texture: CanvasTexture };
  readonly counter: { readonly context: CanvasRenderingContext2D; readonly texture: CanvasTexture };
  readonly belt: ReturnType<typeof beltModel>;
  readonly hopper: ReturnType<typeof hopperModel>;
  readonly bin: ReturnType<typeof elevatorModel>;
  readonly loop: Group;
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
  const surface = canvasOf(128, 128);
  drawRetryBelt(surface.context, inks.attention);
  printGrain(surface.context, materials.surfaces.rubber.map);
  const texture = textureOf(surface.canvas, anisotropy);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(length * chevronsEach, 1);
  const surfaceMaterial = new MeshStandardMaterial({
    ...beltGrain(materials.surfaces.rubber, texture),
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

/** The belt's rubber travels with its print, even when the line speeds up or reverses. */
const beltGrain = (rubber: Surface, print: CanvasTexture) => {
  const relief = rubber.bumpMap.clone();
  relief.repeat.copy(print.repeat);
  relief.offset = print.offset;

  return { roughnessMap: relief, bumpMap: relief, bumpScale: rubber.bumpScale };
};

/** What the floor shows: the walkway along the belt's front, and the burn round the money pile. */
const floorPlanOf = ({ bench, belt, bin, pile, hauler }: FixturePlaces): FloorPlan => ({
  bench,
  hauler,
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
 * tool board with its hooks, its tools' shadows, its sign and its chest.
 * Each of these is a child of the group, in that order, and its still parts are baked on their own,
 * as the visitor picks each apart.
 */
export const fixturesModel = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  places: FixturePlaces,
): Fixtures => {
  const { bench, platform, wall, belt, hopper, bin } = places;
  const deep = Math.round((2048 * bench.halfDepth) / bench.halfWidth);
  const { canvas, context } = canvasOf(2048, deep);
  const relief = canvasOf(1536, Math.round(deep * 0.75));
  const grain = tiled(materials.surfaces.concrete, 8, 4.8);
  drawFloor(context, relief.context, inks, floorPlanOf(places), grain);
  const bumpMap = new CanvasTexture(relief.canvas);
  bumpMap.anisotropy = anisotropy;
  const concrete: Surface = {
    map: textureOf(canvas, anisotropy),
    bumpMap,
    bumpScale: 0.31,
    roughnessMap: bumpMap,
  };
  const topMaterial = new MeshStandardMaterial({
    ...concrete,
    metalness: 0,
    roughness: 1,
  });
  // A second, finer aggregate scale at boot height. One filtered sample supplies both
  // pigment and slope. At a distance its mipmaps converge on the plain sealer.
  topMaterial.customProgramCacheKey = () => 'aggregate';
  topMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.aggregate = { value: materials.surfaces.concrete.bumpMap };
    shader.fragmentShader =
      'uniform sampler2D aggregate;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `float grit = texture2D( aggregate, vMapUv * vec2( 31.0, 18.6 ) ).r - 0.5;
       float tooth = smoothstep( 0.33, 0.62, roughnessFactor );
       diffuseColor.rgb *= 1.0 + ( 0.3 + 0.66 * tooth ) * grit;
       vec2 pits = vec2( dFdx( grit ), dFdy( grit ) ) * ( 0.06 + 0.19 * tooth );
       normal = perturbNormalArb( -vViewPosition, normal, dHdxy_fwd() + pits, faceDirection );`,
      );
  };

  const slab = slabOf(bench, [...places.bays, elevatorBay(bin)]);
  const top = part(slab, topMaterial, [0, 0.002, 0], [-Math.PI / 2, 0, 0]);
  top.castShadow = false;
  top.renderOrder = -1;
  // An open-topped depth mask under the apron. From a low angle at the edge it
  // conceals the shafts below the stage, leaving their interiors visible from above.
  const skirt = new MeshBasicMaterial({ colorWrite: false });
  const sides = [-1, 1].flatMap((sign) => [
    part(
      new PlaneGeometry(2 * bench.halfWidth, 4),
      skirt,
      [0, -2, sign * bench.halfDepth],
      [0, sign > 0 ? 0 : Math.PI, 0],
    ),
    part(
      new PlaneGeometry(2 * bench.halfDepth, 4),
      skirt,
      [sign * bench.halfWidth, -2, 0],
      [0, (sign * Math.PI) / 2, 0],
    ),
  ]);

  for (const side of sides) {
    side.renderOrder = -2;
    side.castShadow = false;
    side.receiveShadow = false;
  }

  const benchGroup = groupOf([top, rampOf(places), ...sides]);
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

  const gate = inspectionModel(materials, inks, anisotropy, belt);
  const conveyor = beltModel(materials, inks, anisotropy, places);
  conveyor.group.add(gate.group);

  const feeder = hopperModel(materials, inks, anisotropy, hopper, belt.top);
  const queueScreen = panelOf(0.92, 0.42, [384, 176], anisotropy);
  drawQueue(queueScreen.context, inks, 0);
  const mount = (parent: Group, screen: Mesh, x: number) => {
    const border = part(rounded(0.98, 0.48, 0.04, 0.02), materials.graphite);
    border.position.set(x, 1.3, wall.z + 0.02).sub(parent.position);
    screen.position.set(x, 1.3, wall.z + 0.045).sub(parent.position);
    parent.add(border, screen);
  };

  mount(feeder.group, queueScreen.mesh, -3.75);

  const counter = panelOf(0.92, 0.42, [384, 176], anisotropy);
  drawCounter(counter.context, inks, 0);
  const elevator = elevatorModel(materials, inks, anisotropy, bin);
  mount(elevator.group, counter.mesh, 4.95);

  const retryLoop = retryLoopOf(materials, inks, anisotropy, places);

  return {
    group: groupOf(
      [benchGroup, conveyor.group, feeder.group, elevator.group, retryLoop.group].map((each) =>
        bake(each),
      ),
    ),
    shade,
    slab,
    concrete,
    gate,
    queue: { context: queueScreen.context, texture: queueScreen.texture },
    counter: { context: counter.context, texture: counter.texture },
    belt: conveyor,
    hopper: feeder,
    bin: elevator,
    loop: retryLoop.group,
    loopSurface: retryLoop.texture,
    loopBelt: retryLoop.surface,
    retrySign: retryLoop.sign,
  };
};
