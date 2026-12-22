import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  PlaneGeometry,
  Points,
  PointsMaterial,
  type CanvasTexture,
  Color,
  DoubleSide,
  type Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  ShaderMaterial,
} from 'three';

import { canvasOf, drawWall, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import { tiled } from '../kit/surfaces';
import { sun, sunLayer } from '../kit/render';
import { clouds, far, type Outside, outsideOf } from './outside-model';
import {
  bake,
  ball,
  box,
  cylinder,
  groupOf,
  type Materials,
  onePass,
  part,
  ring,
  rounded,
  shine,
} from '../kit/parts';

/**
 * Where the room's parts stand: the back wall, by its face, its height and its thickness; the
 * bench, by its half width; the belt the hatch's chute feeds; the hatch, across and up the wall;
 * the switch box set into the wall; and how far the platform drops to the page.
 */
export interface RoomPlaces {
  readonly wall: { readonly z: number; readonly top: number; readonly thick: number };
  readonly bench: { readonly halfWidth: number };
  readonly belt: { readonly z: number; readonly top: number };
  readonly hatch: { readonly x: number; readonly y: number };
  readonly switchBox: { readonly x: number; readonly halfWidth: number };
  readonly platform: { readonly drop: number };
}

/** How far the back wall reaches either side of the bench's middle: just past the bench's edges, with nothing standing along its sides. */
const sidesOf = ({ bench }: RoomPlaces) => ({ x: bench.halfWidth + 0.1 });

/** The windows along the back wall, over the belt: each one's middle across, and their size and height. */
const windows = { at: [-2.4, -0.9, 0.6, 2.1, 3.6], wide: 1.12, low: 0.98, high: 1.66 } as const;

/** How tall the building stands behind the back wall, and how far it reaches past the wall's left end, toward the sun, for the sun's shadow. */
const building = { high: 2.4, reach: 3.5 } as const;

/** The work lamps on the back wall, in the gaps between the windows, and how high they hang. */
const sconces = { at: [-3.15, -1.65, 2.85, 4.35], y: 1.42 } as const;

/** How many motes of dust drift in the light from the windows. */
const motes = 110;

/**
 * The room round the bench and what the scene changes in it: the back wall's face, the view out
 * of its windows, the shafts of light falling through them, the pipe painted in the site's blue,
 * the work lamps' bulbs and the glow they throw on the wall, and the dust drifting in the light.
 * `drift` moves the dust and the sky on; `overcast` is how much a cloud over the sun dims the
 * daylight now, from 0 not at all.
 */
export interface Room {
  readonly group: Group;
  readonly glow: MeshBasicMaterial;
  readonly bulb: MeshStandardMaterial;
  readonly motes: PointsMaterial;
  readonly drift: (seconds: number) => void;
  readonly overcast: () => number;
  readonly face: { readonly context: CanvasRenderingContext2D; readonly texture: CanvasTexture };
  readonly outside: Outside;
  readonly light: ShaderMaterial;
  readonly paint: MeshStandardMaterial;
}

/** Where a point on a window's glass lands on the floor, following the sun's light. */
const landing = (x: number, y: number, { wall }: RoomPlaces) => {
  const along = y / -sun.travel.y;

  return [x + sun.travel.x * along, 0, wall.z + 0.03 + sun.travel.z * along] as const;
};

/**
 * The sunlight falling through every window: for each, a slanted prism from the glass to where the
 * light lands on the floor, its four sides each a quad running from the glass (`v` 1) to the floor
 * (`v` 0) and across (`u` 0 to 1), so the light can fade along it and toward its edges.
 */
const shaftsOf = (material: Material, places: RoomPlaces) => {
  const { wall } = places;
  const positions: Array<number> = [];
  const uvs: Array<number> = [];
  const quad = (from: readonly [number, number], to: readonly [number, number]) => {
    const corners = [
      [from[0], from[1], wall.z + 0.03],
      [to[0], to[1], wall.z + 0.03],
      landing(to[0], to[1], places),
      landing(from[0], from[1], places),
    ];
    [0, 1, 2, 0, 2, 3].forEach((corner) => {
      positions.push(...(corners[corner] ?? [0, 0, 0]));
      uvs.push(corner === 1 || corner === 2 ? 1 : 0, corner < 2 ? 1 : 0);
    });
  };

  windows.at.forEach((x) => {
    const [left, right] = [x - windows.wide / 2 + 0.04, x + windows.wide / 2 - 0.04];
    const [low, high] = [windows.low + 0.03, windows.high - 0.03];
    quad([left, high], [right, high]);
    quad([left, low], [right, low]);
    quad([left, low], [left, high]);
    quad([right, low], [right, high]);
  });

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2));
  geometry.computeVertexNormals();
  const mesh = new Mesh(geometry, material);
  mesh.renderOrder = 5;
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  return mesh;
};

/**
 * The sunlight's own material: additive, so it only lightens what's behind it; strongest by the
 * glass and thinning toward the floor, soft at its edges and where the eye looks along a side, and
 * gone at the floor; and dimmed, window by window, while a cloud drifting across the view outside
 * covers the sun. `tint` and `strength` are its uniforms.
 */
const shaftLightOf = (outside: Outside, { wall }: RoomPlaces) =>
  new ShaderMaterial({
    uniforms: {
      tint: { value: new Color('#ffe2b0') },
      strength: { value: 0 },
      clouds: { value: outside.clouds },
      drift: outside.drift,
    },
    vertexShader: `
      varying vec2 place;
      varying float facing;
      varying float height;
      varying float glassX;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vec3 turned = normalize(mat3(modelMatrix) * normal);
        facing = abs(dot(turned, normalize(cameraPosition - world.xyz)));
        place = uv;
        height = world.y;
        glassX = world.x - ${sun.travel.x.toFixed(4)} * (world.z - ${(wall.z + 0.03).toFixed(4)}) / ${sun.travel.z.toFixed(4)};
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      uniform float strength;
      uniform sampler2D clouds;
      uniform float drift;
      varying vec2 place;
      varying float facing;
      varying float height;
      varying float glassX;
      void main() {
        float edge = smoothstep(0.0, 0.22, place.x) * smoothstep(1.0, 0.78, place.x);
        float across = (glassX + ${(sun.toward.x / -sun.toward.z).toFixed(4)} * ${far.sky.toFixed(1)}) / ${far.span.toFixed(1)} + drift;
        float cover = min(1.0, texture2D(clouds, vec2(across, ${clouds.sunAt.toFixed(2)})).a * 1.3);
        float glow = strength * mix(0.3, 1.0, place.y) * edge * pow(max(facing, 0.0), 1.2)
          * smoothstep(0.0, 0.12, height) * (1.0 - 0.75 * cover);
        gl_FragColor = vec4(tint * glow, 1.0);
      }
    `,
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
    ...onePass,
  });

/**
 * The building round the windows, as only the sun's shadow sees it: a slab under them, one over
 * them up to the building's height, and the piers between and beside them, so sunlight gets in
 * only through the glass.
 */
const buildingOf = (places: RoomPlaces) => {
  const { wall } = places;
  const sides = sidesOf(places);
  const blocker = new MeshBasicMaterial({ color: '#000000' });
  const [from, to] = [-sides.x - wall.thick - building.reach, sides.x + wall.thick + 0.3];
  const z = wall.z - 0.06;
  const slab = (from: number, to: number, low: number, high: number) => {
    const mesh = part(box(to - from, high - low, 0.08), blocker, [
      (from + to) / 2,
      (low + high) / 2,
      z,
    ]);
    mesh.layers.set(sunLayer);
    mesh.receiveShadow = false;

    return mesh;
  };

  const edges = windows.at.flatMap((x) => [x - windows.wide / 2, x + windows.wide / 2]);
  const gaps = [from, ...edges, to];

  return groupOf([
    slab(from, to, -0.6, windows.low),
    slab(from, to, windows.high, building.high),
    ...Array.from({ length: gaps.length / 2 }, (_, index) =>
      slab(gaps[index * 2] ?? 0, gaps[index * 2 + 1] ?? 0, windows.low, windows.high),
    ),
  ]);
};

/** A soft round glow, warm at its heart: a work lamp's light on the wall. */
const glowTexture = (anisotropy: number) => {
  const { canvas, context } = canvasOf(128, 128);
  const glow = context.createRadialGradient(64, 40, 0, 64, 64, 64);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, 128, 128);

  return textureOf(canvas, anisotropy);
};

/** A work lamp on the back wall: a dark shade on an arm, its bulb lit, and its warm glow spread on the wall round it. */
const sconceOf = (
  materials: Materials,
  x: number,
  bulb: Material,
  glow: Material,
  { wall }: RoomPlaces,
) =>
  groupOf([
    part(rounded(0.05, 0.12, 0.03, 0.01), materials.graphite, [
      x,
      sconces.y + 0.06,
      wall.z + 0.015,
    ]),
    part(
      cylinder(0.012, 0.012, 0.16, 8),
      materials.steel,
      [x, sconces.y + 0.08, wall.z + 0.09],
      [Math.PI / 2, 0, 0],
    ),
    part(cylinder(0.04, 0.09, 0.09, 20), materials.graphite, [x, sconces.y + 0.05, wall.z + 0.17]),
    part(ball(0.035), bulb, [x, sconces.y + 0.01, wall.z + 0.17]),
    (() => {
      const mesh = new Mesh(new PlaneGeometry(1.1, 1.1), glow);
      mesh.position.set(x, sconces.y - 0.18, wall.z + 0.012);
      mesh.renderOrder = 4;

      return mesh;
    })(),
  ]);

/**
 * Dust drifting in the windows' light: points scattered through the shafts of sunlight, each
 * drifting slowly on its own way for a while, then starting again elsewhere in the light.
 */
const dustOf = (random: () => number, places: RoomPlaces) => {
  const { wall } = places;
  const positions = new Float32Array(motes * 3);
  const drifts = Array.from({ length: motes }, () => [
    (random() - 0.5) * 0.04,
    0.01 + random() * 0.03,
    (random() - 0.5) * 0.04,
  ]);
  const ages = Array.from({ length: motes }, () => random() * 12);
  const place = (index: number) => {
    const window = windows.at[index % windows.at.length] ?? 0;
    const x = window + (random() - 0.5) * (windows.wide - 0.1);
    const y = windows.low + random() * (windows.high - windows.low);
    const [floorX, , floorZ] = landing(x, y, places);
    const down = 0.08 + random() * 0.84;
    positions.set(
      [x + (floorX - x) * down, y * (1 - down), wall.z + 0.03 + (floorZ - wall.z - 0.03) * down],
      index * 3,
    );
    ages[index] = 0;
  };

  for (let index = 0; index < motes; index++) place(index);

  const geometry = new BufferGeometry();
  const attribute = new BufferAttribute(positions, 3);
  geometry.setAttribute('position', attribute);
  const material = new PointsMaterial({
    color: '#fff1d8',
    size: 0.018,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const points = new Points(geometry, material);

  return {
    points,
    material,
    drift: (seconds: number) => {
      for (let index = 0; index < motes; index++) {
        const at = index * 3;
        const [x = 0, y = 0, z = 0] = drifts[index] ?? [];
        positions[at] = (positions[at] ?? 0) + x * seconds;
        positions[at + 1] = (positions[at + 1] ?? 0) + y * seconds;
        positions[at + 2] = (positions[at + 2] ?? 0) + z * seconds;
        ages[index] = (ages[index] ?? 0) + seconds;

        if ((ages[index] ?? 0) > 14) place(index);
      }

      attribute.needsUpdate = true;
    },
  };
};

/** A window in the back wall: the view out through its glass, a deep dark reveal, an aluminium frame, mullions and a sill. */
const windowOf = (materials: Materials, x: number, glass: Material, { wall }: RoomPlaces) => {
  const [wide, tall] = [windows.wide, windows.high - windows.low];
  const middle = (windows.high + windows.low) / 2;
  const bar = (width: number, height: number, [bx, by]: readonly [number, number], depth = 0.05) =>
    part(rounded(width, height, depth, 0.012), materials.aluminium, [bx, by, wall.z + 0.03]);

  const clear = (mesh: Mesh) => {
    mesh.castShadow = false;

    return mesh;
  };

  return groupOf([
    clear(part(box(wide, tall, 0.02), materials.rubber, [x, middle, wall.z - 0.005])),
    clear(part(new PlaneGeometry(wide - 0.04, tall - 0.04), glass, [x, middle, wall.z + 0.008])),
    bar(wide + 0.08, 0.05, [x, windows.high + 0.02]),
    bar(wide + 0.08, 0.05, [x, windows.low - 0.02]),
    bar(0.05, tall + 0.08, [x - wide / 2 - 0.02, middle]),
    bar(0.05, tall + 0.08, [x + wide / 2 + 0.02, middle]),
    part(rounded(0.022, tall, 0.03, 0.006), materials.graphite, [x, middle, wall.z + 0.02]),
    part(rounded(wide, 0.022, 0.03, 0.006), materials.graphite, [
      x,
      windows.low + tall * 0.62,
      wall.z + 0.02,
    ]),
    part(rounded(wide + 0.16, 0.03, 0.12, 0.01), materials.aluminium, [
      x,
      windows.low - 0.06,
      wall.z + 0.06,
    ]),
  ]);
};

interface PipeRun {
  readonly y: number;
  readonly radius: number;
  readonly out: number;
}

/** A pipe along the back wall, across its whole width, with flanges at its joints and brackets holding it off the wall. */
const pipeOf = (
  materials: Materials,
  paint: Material,
  { y, radius, out }: PipeRun,
  places: RoomPlaces,
) => {
  const { wall } = places;
  const sides = sidesOf(places);
  const span = sides.x * 2;
  const z = wall.z + out;
  const flanges = Array.from({ length: 6 }, (_, index) =>
    part(
      cylinder(radius + 0.018, radius + 0.018, 0.035, 20),
      materials.steel,
      [-sides.x + ((index + 0.5) / 6) * span, y, z],
      [0, 0, Math.PI / 2],
    ),
  );
  const brackets = Array.from({ length: 12 }, (_, index) =>
    part(rounded(0.035, radius * 2 + 0.03, out + 0.02, 0.008), materials.graphite, [
      -sides.x + ((index + 0.5) / 12) * span,
      y,
      wall.z + out / 2,
    ]),
  );

  return groupOf([
    part(cylinder(radius, radius, span, 20), paint, [0, y, z], [0, 0, Math.PI / 2]),
    ...flanges,
    ...brackets,
  ]);
};

/**
 * The hatch builds roll in through, low in the back wall behind the hopper: a dark opening framed
 * in hazard stripes, rubber flaps hanging across it, and the roller bed they roll along to the
 * hopper.
 */
const hatchOf = (materials: Materials, stripes: Material, { wall, belt, hatch }: RoomPlaces) => {
  const [wide, tall] = [0.58, 0.5];
  const bedFrom = wall.z;
  const bedTo = belt.z - 0.24;
  const rollers = Math.floor((bedTo - bedFrom) / 0.1);

  return groupOf([
    part(box(wide, tall, 0.04), materials.rubber, [hatch.x, hatch.y, wall.z - 0.01]),
    part(rounded(wide + 0.12, tall + 0.12, 0.03, 0.015), stripes, [
      hatch.x,
      hatch.y,
      wall.z + 0.005,
    ]),
    part(box(wide, tall, 0.035), materials.rubber, [hatch.x, hatch.y, wall.z + 0.01]),
    ...Array.from({ length: 6 }, (_, index) =>
      part(rounded(wide / 6 - 0.008, tall - 0.04, 0.01, 0.003), materials.rubber, [
        hatch.x - wide / 2 + (index + 0.5) * (wide / 6),
        hatch.y,
        wall.z + 0.035,
      ]),
    ),
    part(rounded(wide + 0.14, 0.04, 0.05, 0.01), materials.aluminium, [
      hatch.x,
      hatch.y + tall / 2 + 0.06,
      wall.z + 0.03,
    ]),
    ...[-1, 1].map((side) =>
      part(rounded(0.04, 0.08, bedTo - bedFrom, 0.01), materials.graphite, [
        hatch.x + side * 0.25,
        belt.top - 0.04,
        (bedFrom + bedTo) / 2,
      ]),
    ),
    ...Array.from({ length: rollers }, (_, index) =>
      part(
        cylinder(0.022, 0.022, 0.46, 12),
        materials.steel,
        [hatch.x, belt.top - 0.022, bedFrom + 0.06 + index * 0.1],
        [0, 0, Math.PI / 2],
      ),
    ),
    ...[-1, 1].flatMap((side) =>
      [bedFrom + 0.1, bedTo - 0.08].map((z) =>
        part(rounded(0.04, belt.top - 0.08, 0.04, 0.01), materials.graphite, [
          hatch.x + side * 0.25,
          (belt.top - 0.08) / 2,
          z,
        ]),
      ),
    ),
  ]);
};

interface RoomSides {
  readonly x: number;
}

/** Paints the room's canvases in the given inks: the back wall's face, and its pipe. */
const paintRoom = (
  room: Pick<Room, 'face' | 'paint'>,
  inks: Inks,
  sides: RoomSides,
  coating: CanvasTexture,
) => {
  drawWall(room.face.context, inks, coating, {
    span: sides.x * 2,
    words: [
      ['LINE 01', -3.75, 0.62, 0.11],
      ['MERGES', 4.95, 0.62, 0.11],
    ],
  });
  room.face.texture.needsUpdate = true;
  room.paint.color.set(inks.primary);
};

interface RoomLight {
  readonly day: number;
  readonly wall: number;
}

/**
 * Lights the room for the time of day, `day` 1 at noon and 0 at night, and its work lamps' `wall`
 * circuit, 0 off to 1 on: by day, warm sunlight falls through the windows in long shafts, dust
 * glinting in it, dimmer while a cloud covers the sun; by night, the windows show the city's
 * lights, a faint cool moonlight falls through them, and the work lamps, when on, light the wall
 * round them.
 */
export const lightRoom = (room: Room, { day, wall }: RoomLight) => {
  const tint: unknown = room.light.uniforms['tint']?.value;
  if (tint instanceof Color) tint.copy(moonlight).lerp(sunlight, day);
  shine(room.light, 0.05 + day * 0.2);
  room.motes.opacity = 0.12 + day * 0.5 * (1 - room.overcast());
  room.outside.light(day);
  room.glow.opacity = wall * 0.5;
  room.bulb.emissiveIntensity = wall * 2.4;
  room.bulb.color.set(wall > 0.5 ? '#fff3dc' : '#8a8478');
};

/** The colour of sunlight through the windows, and of moonlight. */
const sunlight = new Color('#ffdcaa');

const moonlight = new Color('#8fb0ff');

/**
 * Builds the room round the bench: the back wall, painted steel with windows over the belt and the
 * hatch builds come in through, steel columns at its ends and a girder along its top, and pipes and
 * conduit along it; and the light that falls through
 * the windows onto the floor. The sides
 * stand open, so the floor runs out to the page.
 */
export const roomModel = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  places: RoomPlaces,
): Room => {
  const { wall, switchBox, platform } = places;
  const sides = sidesOf(places);
  const span = sides.x * 2;
  const faceCanvas = canvasOf(2048, Math.round((2048 * wall.top) / span));
  const face = { context: faceCanvas.context, texture: textureOf(faceCanvas.canvas, anisotropy) };
  const coating = tiled(materials.surfaces.enamel, 8, 1);
  const faceMaterial = new MeshStandardMaterial({
    ...coating,
    map: face.texture,
    metalness: 0.35,
    roughness: 0.72,
  });

  const outside = outsideOf(anisotropy, sun.toward.x / -sun.toward.z);
  const light = shaftLightOf(outside, places);
  const paint = new MeshStandardMaterial({
    ...materials.surfaces.enamel,
    color: inks.primary,
    metalness: 0.2,
    roughness: 0.52,
  });
  // Keep the upper trim satin so it won't flare in the low sun.
  const trim = new MeshStandardMaterial({
    ...materials.surfaces.brushed,
    color: '#aeb4b4',
    metalness: 0.5,
    roughness: 0.93,
  });
  const stripes = new MeshStandardMaterial({
    ...materials.surfaces.enamel,
    color: inks.attention,
    roughness: 0.6,
  });
  const glow = new MeshBasicMaterial({
    map: glowTexture(anisotropy),
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const bulb = new MeshStandardMaterial({
    color: '#fff3dc',
    emissive: '#ffcf8a',
    emissiveIntensity: 2.4,
    roughness: 0.3,
  });
  let seed = 3;
  const dust = dustOf(() => {
    seed = (seed * 16807) % 2147483647;

    return seed / 2147483647;
  }, places);

  const overcast = () => clouds.dims * outside.cover(windows.at);
  const room = { face, outside, overcast, light, paint, glow, bulb, motes: dust.material };
  paintRoom(room, inks, sides, coating.map);

  const wallFace = part(box(span + wall.thick * 2, wall.top, wall.thick), faceMaterial, [
    0,
    wall.top / 2,
    wall.z - wall.thick / 2,
  ]);
  wallFace.castShadow = false;
  const backWall = groupOf([
    wallFace,
    part(box(span + wall.thick * 2, platform.drop, wall.thick), materials.graphite, [
      0,
      -platform.drop / 2,
      wall.z - wall.thick / 2,
    ]),
    part(rounded(span + 0.5, 0.14, 0.3, 0.03), materials.graphite, [
      0,
      wall.top + 0.07,
      wall.z - 0.04,
    ]),
    part(rounded(span + 0.52, 0.03, 0.32, 0.01), trim, [0, wall.top + 0.155, wall.z - 0.04]),
    ...[-1, 1].map((side) =>
      part(rounded(0.26, wall.top + 0.6, 0.26, 0.03), materials.graphite, [
        side * (sides.x + 0.05),
        (wall.top - 0.58) / 2 + 0.01,
        wall.z - 0.02,
      ]),
    ),
  ]);

  const group = groupOf([
    backWall,
    ...windows.at.map((x) => windowOf(materials, x, outside.material, places)),
    shaftsOf(light, places),
    buildingOf(places),
    pipeOf(materials, paint, { y: 1.62, radius: 0.034, out: 0.08 }, places),
    part(cylinder(0.034, 0.034, 1.4, 16), paint, [sides.x - 0.32, 0.92, wall.z + 0.08]),
    part(ring(0.07, 0.012), materials.graphite, [sides.x - 0.32, 0.34, wall.z + 0.15]),
    part(
      cylinder(0.02, 0.02, 0.08, 10),
      materials.steel,
      [sides.x - 0.32, 0.34, wall.z + 0.11],
      [Math.PI / 2, 0, 0],
    ),
    part(rounded(0.2, 0.18, 0.12, 0.02), materials.graphite, [sides.x - 0.32, 0.22, wall.z + 0.06]),
    ...[
      [-sides.x, switchBox.x - switchBox.halfWidth + 0.06],
      [switchBox.x + switchBox.halfWidth - 0.06, sides.x],
    ].map(([from = 0, to = 0]) =>
      part(
        cylinder(0.016, 0.016, to - from, 10),
        materials.steel,
        [(from + to) / 2, 0.88, wall.z + 0.05],
        [0, 0, Math.PI / 2],
      ),
    ),
    ...[-5.4, -1.65, 1.35, 4.35].map((x) =>
      part(rounded(0.14, 0.14, 0.06, 0.015), materials.graphite, [x, 0.88, wall.z + 0.04]),
    ),
    hatchOf(materials, stripes, places),
    ...sconces.at.map((x) => sconceOf(materials, x, bulb, glow, places)),
    dust.points,
  ]);

  return {
    group: bake(group),
    ...room,
    drift: (seconds) => {
      dust.drift(seconds);
      outside.step(seconds);
    },
  };
};
