import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  type Group,
  type Object3D,
  InstancedMesh,
  type Material,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NormalBlending,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import * as three from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

import { canvasOf, drawHazardBand, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import {
  apart,
  bake,
  beamLightOf,
  cylinder,
  glowOf,
  groupOf,
  lampOf,
  light,
  type Materials,
  meshIn,
  onePass,
  part,
  ring,
  rounded,
  shine,
} from '../kit/parts';
import { emit, owedOf, poolOf, puffOf, stepPool } from '../kit/sprites';

/**
 * What the hauler is doing: parked in its bay; taking its driver on; driving to the heavy box;
 * lifting it in its beam; taking it away past the screen's edge; driving back to its bay; letting
 * its driver off; or standing where a driver left it, the box still in its beam if it had it.
 */
export type HaulPhase =
  | 'parked'
  | 'boarding'
  | 'fetching'
  | 'lifting'
  | 'away'
  | 'back'
  | 'alighting'
  | 'stranded';

/**
 * Whether a heavy box is about: none, one falling in from above, one on the floor waiting for the
 * hauler, or one held in the hauler's beam.
 */
export type HeavyState = 'none' | 'falling' | 'waiting' | 'held';

/**
 * How the hauler lifts a box, in seconds, and when each part of it runs, as shares of the whole:
 * its boom reaches out over the box, its beam comes on, the box rises off the floor, and the boom
 * draws it in to ride over the hauler's front.
 */
export const lifting = {
  seconds: 2.6,
  out: [0, 0.3],
  beam: [0.15, 0.4],
  raise: [0.35, 0.65],
  draw: [0.62, 1],
} as const;

/**
 * Where the box rides in the beam: how far ahead of the hauler's middle, out over its nose and
 * clear of its driver, how high its bottom floats, and how far it bobs.
 */
export const held = { ahead: 0.54, high: 0.74, bob: 0.025 } as const;

/** How far along a share of a whole runs between `from` and `to`, 0 before and 1 after. */
export const across = (share: number, [from, to]: readonly [number, number]) =>
  Math.min(1, Math.max(0, (share - from) / (to - from)));

/**
 * The hauler as its model shows it: where it stands and which way it faces, what it's doing,
 * whether anyone drives it, how fast it goes, how far through lifting a box it is, 0 to 1, and
 * when it last honked.
 */
export interface Carrier {
  readonly x: number;
  readonly z: number;
  readonly heading: number;
  readonly phase: HaulPhase;
  readonly driver: object | null;
  readonly speed: number;
  readonly lift: number;
  readonly honkedAt: number;
}

/**
 * The heavy box as the model shows it: whether it's about, where its middle is and its bottom's
 * height, which way it's turned, and when the visitor last tried to shift it.
 */
export interface Cargo {
  readonly state: HeavyState;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly turn: number;
  readonly nudgedAt: number;
}

/**
 * What the hauler's model stands on and carries: the ground's height across the page; the hauler,
 * the way it faces parked in its bay, how high its deck stands and how far behind its middle its
 * driver rides; and half the heavy box's size.
 */
export interface HaulerPlaces {
  readonly groundAt: (x: number) => number;
  readonly hauler: { readonly heading: number; readonly deck: number; readonly ride: number };
  readonly heavy: { readonly half: number };
}

/**
 * The hauler's four repulsor pods, under its corners: how far across and along from its middle
 * they sit, how wide they are, and how high their glowing faces are above the hull's foot.
 */
const pods = { across: 0.27, along: 0.4, radius: 0.08, face: 0.09 } as const;

/**
 * How the hauler hovers: how far it sinks onto its feet when nobody drives it, how fast it rises
 * and settles, a share a second, how far it bobs, how far it pitches as it sets off and stops and
 * leans into a turn, in radians, and how far its nose dips under a box.
 */
const hover = {
  settle: 0.08,
  rate: 1.8,
  bob: 0.006,
  pitch: 0.05,
  lean: 0.07,
  dip: 0.025,
} as const;

/**
 * The hauler's crane: where its mast stands on the turret atop its cowl, where its tip rests
 * folded over the nose, how long the mast's fixed sleeve and the jib's are, and how far above the
 * box's top the emitter holds it. The mast telescopes straight up and the jib straight out from
 * the knuckle at its top, so neither passes through the box it carries.
 */
const boom = {
  pivot: new Vector3(0, 0.49, 0.16),
  stowed: new Vector3(0, 0.8, 0.5),
  mast: 0.26,
  jib: 0.28,
  over: 0.36,
} as const;

/**
 * The beam's look: how wide it is at the emitter and at the box, how many rings run down it at
 * once and how many a second each starts down, and how wide they spread past the box.
 */
const beam = { lens: 0.1, wide: 0.36, rings: 3, rate: 0.9, past: 0.52 } as const;

/** The ripples under each repulsor pod: how many run at once and how many a second each starts down. */
const ripples = { each: 3, rate: 1.3 } as const;

/** The hauler and the heavy box as the scene shows them. */
export interface HaulerModel {
  readonly group: Group;
  /** The hauler itself, which the visitor clicks to honk. */
  readonly body: Group;
  /** The heavy box, which the visitor clicks to try to shift. */
  readonly crate: Group;
  /**
   * Shows them as they are: the hauler hovering where it stands, risen and humming while driven,
   * settled on its feet when not, leaning and pitching as it drives, its repulsors lighting the
   * floor under it; its crane reaching for or holding the box, its beam lit as it lifts, its eyes
   * blinking, its tail lights flashing while it drives and its headlights on at night, flashing
   * as it honks; the box where it is, rocking a moment when the visitor tries to shift it; and
   * the dust a landing threw up.
   */
  readonly show: (
    hauler: Carrier,
    heavy: Cargo,
    frame: {
      readonly seconds: number;
      readonly clock: number;
      readonly time: number;
      readonly day: number;
    },
  ) => void;
  /** Throws up a ring of dust round the box where it just landed. */
  readonly land: (heavy: Cargo) => void;
}

/** A cylinder one unit tall about its middle, stretched and turned each frame to span two points. */
const spanOf = (radius: number, material: MeshStandardMaterial) => {
  const mesh = new Mesh(new CylinderGeometry(radius, radius, 1, 16), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  return apart(mesh);
};

/** Straight up, the way a span points before it's turned. */
const up = new Vector3(0, 1, 0);

/** Stretches and turns a span to reach from one point to another. */
const span = (mesh: Mesh, from: Vector3, to: Vector3) => {
  const way = to.clone().sub(from);
  const length = Math.max(0.001, way.length());
  mesh.position.copy(from).addScaledVector(way, 0.5);
  mesh.quaternion.setFromUnitVectors(up, way.divideScalar(length));
  mesh.scale.set(1, length, 1);
};

/**
 * The hull's side profile, as a shape across z, forward, and y, up, inset by its rounding: a flat
 * underside, a square tail, a low flat deck where the driver stands, a cowl rising in front of it
 * to a flat top where the crane stands, and a nose sloping down to a blunt lip.
 */
const profileOf = () => {
  const side = new three.Shape();
  side.moveTo(-0.57, 0.15);
  side.lineTo(0.5, 0.15);
  side.quadraticCurveTo(0.57, 0.15, 0.57, 0.21);
  side.lineTo(0.33, 0.395);
  side.quadraticCurveTo(0.3, 0.41, 0.26, 0.41);
  side.lineTo(0.07, 0.41);
  side.quadraticCurveTo(-0.02, 0.41, -0.03, 0.31);
  side.quadraticCurveTo(-0.04, 0.23, -0.12, 0.23);
  side.lineTo(-0.57, 0.23);
  side.closePath();

  return side;
};

/** How far the hull's rounding reaches: out round its profile, and out past its sides. */
const rounding = { size: 0.03, thick: 0.04, wide: 0.56 } as const;

/**
 * How the hull narrows: toward the nose from `nose` forward, by up to `point` of its width at the
 * tip, and up its cowl from the deck, by up to `tuck` of its width at the cowl's top.
 */
const taper = { nose: 0.36, point: 0.2, tuck: 0.24 } as const;

/** Narrows the hull's width at each point: toward its nose, and in up its cowl. */
const narrow = (geometry: ExtrudeGeometry) => {
  const { array, count } = geometry.attributes['position'] ?? { array: [], count: 0 };

  for (let index = 0; index < count; index++) {
    const [y, z] = [array[index * 3 + 1] ?? 0, array[index * 3 + 2] ?? 0];
    const forward = Math.max(0, (z - taper.nose) / (0.6 - taper.nose));
    const upward = Math.min(1, Math.max(0, (y - 0.25) / 0.19));
    const scale = (1 - taper.point * forward ** 2) * (1 - taper.tuck * upward);
    array[index * 3] = (array[index * 3] ?? 0) * scale;
  }
};

/** The hull: the profile drawn out across its width, its edges rounded, narrowed to its nose and up its cowl, its middle on the origin. */
const hullOf = () => {
  const geometry = new ExtrudeGeometry(profileOf(), {
    depth: rounding.wide,
    bevelEnabled: true,
    bevelSize: rounding.size,
    bevelThickness: rounding.thick,
    bevelSegments: 4,
    curveSegments: 10,
  });
  geometry.rotateY(-Math.PI / 2);
  geometry.translate(rounding.wide / 2, 0, 0);
  narrow(geometry);
  geometry.deleteAttribute('uv');
  const smooth = toCreasedNormals(geometry, 0.7);
  geometry.dispose();

  return smooth;
};

/** How far the hull's sides stand out from its middle. */
const flankAt = rounding.wide / 2 + rounding.thick;

/** The nose's slope: its middle on the hull's face, and how far it's turned back from upright. */
const nose = { z: 0.462, y: 0.339, turn: -0.913 } as const;

/** Maps a plane's picture onto part of its texture: the share across, `u`, and up, `v`, it takes. */
const spanned = (
  geometry: PlaneGeometry,
  [u0, u1]: readonly [number, number],
  [v0, v1]: readonly [number, number],
) => {
  const uv = geometry.getAttribute('uv');

  for (let index = 0; index < uv.count; index++)
    uv.setXY(index, u0 + uv.getX(index) * (u1 - u0), v0 + uv.getY(index) * (v1 - v0));

  return geometry;
};

/** Where the flank's picture lies on its texture, up from the foot, and the hazard strip below it. */
const flankSpan = { panel: [1 / 3, 1], strip: [0, 1 / 3] } as const;

/**
 * The hauler's name on its flanks: a dark inset panel with HAULER in stencil white, hazard
 * chevrons at either end, and a light strip along its foot, drawn on a second canvas to glow;
 * below it on the same texture, a strip of hazard stripes for the hauler's front lip.
 */
const flankOf = (inks: Inks, anisotropy: number) => {
  const { canvas, context } = canvasOf(512, 96);
  context.fillStyle = '#1b1e21';
  context.fillRect(0, 0, 512, 64);
  const strip = canvasOf(512, 32);
  drawHazardBand(strip.context, '#f2c14e');
  context.drawImage(strip.canvas, 0, 64);
  [0, 432].forEach((x) => {
    const stripe = canvasOf(80, 46);
    drawHazardBand(stripe.context, '#f2c14e');
    context.drawImage(stripe.canvas, x, 4);
  });
  context.fillStyle = '#e9e4d8';
  context.font = `700 30px ${inks.mono}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('HAULER', 256, 27);
  const lit = canvasOf(512, 96);
  lit.context.fillStyle = '#000000';
  lit.context.fillRect(0, 0, 512, 96);
  lit.context.fillStyle = '#ffffff';
  lit.context.fillRect(0, 56, 512, 5);

  return new MeshStandardMaterial({
    map: textureOf(canvas, anisotropy),
    emissiveMap: textureOf(lit.canvas, anisotropy),
    emissive: new Color(inks.primary),
    emissiveIntensity: 1,
    metalness: 0.4,
    roughness: 0.45,
  });
};

/**
 * Draws the heavy box's side, 256 square: dark painted steel with panel seams, `node_modules`
 * stencilled large, a yellow warning plate with its weight, and hazard stripes along its foot.
 */
const drawCrateSide = (context: CanvasRenderingContext2D, inks: Inks) => {
  context.fillStyle = '#353b40';
  context.fillRect(0, 0, 256, 256);
  context.strokeStyle = 'rgba(0,0,0,0.45)';
  context.lineWidth = 3;
  [86, 170].forEach((x) => {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, 214);
    context.stroke();
  });
  const band = canvasOf(256, 42);
  drawHazardBand(band.context, '#f2c14e');
  context.drawImage(band.canvas, 0, 214);
  context.fillStyle = '#e9e4d8';
  context.font = `800 30px ${inks.mono}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('node_modules', 128, 72);
  context.fillStyle = '#f2c14e';
  context.fillRect(58, 112, 140, 70);
  context.fillStyle = '#17181a';
  context.font = `800 30px ${inks.mono}`;
  context.fillText('HEAVY', 128, 136);
  context.font = `700 22px ${inks.mono}`;
  context.fillText('2.4 t', 128, 165);
};

/** Draws the heavy box's top, 128 square: the same steel, crossed by seams, a lifting point stencilled in its middle. */
const drawCrateTop = (context: CanvasRenderingContext2D) => {
  context.fillStyle = '#3a4045';
  context.fillRect(0, 0, 128, 128);
  context.strokeStyle = 'rgba(0,0,0,0.45)';
  context.lineWidth = 2;
  context.strokeRect(8, 8, 112, 112);
  context.strokeStyle = '#f2c14e';
  context.lineWidth = 5;
  context.beginPath();
  context.arc(64, 64, 22, 0, Math.PI * 2);
  context.stroke();
  context.beginPath();
  context.moveTo(64, 34);
  context.lineTo(64, 94);
  context.moveTo(34, 64);
  context.lineTo(94, 64);
  context.stroke();
};

/** The heavy box's paint, its sides over the upper half of one texture and its top the lower. */
const crateSkinOf = (inks: Inks, anisotropy: number) => {
  const { canvas, context } = canvasOf(256, 512);
  drawCrateSide(context, inks);
  context.save();
  context.translate(0, 256);
  context.scale(2, 2);
  drawCrateTop(context);
  context.restore();

  return new MeshStandardMaterial({
    map: textureOf(canvas, anisotropy),
    metalness: 0.35,
    roughness: 0.55,
  });
};

/**
 * Builds the heavy box, its bottom's middle at its origin: a steel crate with its stencils on every
 * side and its top, steel caps on its corners and two lifting eyes on top, baked to a draw for
 * each of its materials.
 */
const crateOf = (materials: Materials, inks: Inks, anisotropy: number, half: number) => {
  const skin = crateSkinOf(inks, anisotropy);
  const faces = [0, 1, 2, 3].map((turn) =>
    part(
      spanned(new PlaneGeometry(half * 2 - 0.03, half * 2 - 0.03), [0, 1], [0.5, 1]),
      skin,
      [
        Math.sin((turn * Math.PI) / 2) * (half + 0.002),
        half,
        Math.cos((turn * Math.PI) / 2) * (half + 0.002),
      ],
      [0, (turn * Math.PI) / 2, 0],
    ),
  );
  const caps = [-1, 1].flatMap((sx) =>
    [-1, 1].flatMap((sz) =>
      [0.05, half * 2 - 0.05].map((y) =>
        part(rounded(0.11, 0.1, 0.11, 0.02), materials.steel, [
          sx * (half - 0.04),
          y,
          sz * (half - 0.04),
        ]),
      ),
    ),
  );
  const eyes = [-1, 1].map((sx) =>
    part(ring(0.035, 0.01), materials.steel, [sx * 0.14, half * 2 + 0.03, 0]),
  );

  return bake(
    groupOf([
      part(rounded(half * 2, half * 2, half * 2, 0.025), materials.graphite, [0, half, 0]),
      ...faces,
      part(
        spanned(new PlaneGeometry(half * 2 - 0.03, half * 2 - 0.03), [0, 1], [0, 0.5]),
        skin,
        [0, half * 2 + 0.002, 0],
        [-Math.PI / 2, 0, 0],
      ),
      ...caps,
      ...eyes,
    ]),
  );
};

/** The repulsors' columns' own material: additive light, brightest at the pod and fading to the floor, soft at its edges, and gone below the floor. */
const columnLightOf = (color: string) =>
  new ShaderMaterial({
    uniforms: {
      tint: { value: new Color(color) },
      strength: { value: 0 },
      ground: { value: 0 },
    },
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
      uniform float ground;
      varying float along;
      varying float facing;
      varying float height;
      void main() {
        float glow = strength * pow(max(along, 0.0), 1.4) * pow(max(facing, 0.0), 1.3)
          * smoothstep(ground, ground + 0.012, height);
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

/** Sets a uniform on a shader material, if it has one by that name. */
const uniform = (material: ShaderMaterial, name: string, value: number) => {
  const found = material.uniforms[name];
  if (found !== undefined) found.value = value;
};

/**
 * The repulsors' columns: one soft open cone under each pod, all in one mesh, a unit long down
 * from the pods' faces, stretched each frame to reach the floor.
 */
const columnsOf = (color: string) => {
  const cones = [-1, 1].flatMap((sx) =>
    [-1, 1].map((sz) => {
      const cone = new CylinderGeometry(pods.radius * 0.75, pods.radius * 1.25, 1, 20, 1, true);
      cone.translate(sx * pods.across, -0.5, sz * pods.along);

      return cone;
    }),
  );
  const mesh = new Mesh(mergeGeometries(cones, false), columnLightOf(color));
  mesh.position.y = pods.face;
  mesh.renderOrder = 5;

  return apart(mesh);
};

/**
 * A set of flat rings of light in one draw, each placed, sized and lit on its own: additive, so a
 * ring's colour is how brightly it shows, black for gone.
 */
const ringsOf = (count: number, tube: number) => {
  const geometry = ring(1, tube)
    .clone()
    .rotateX(Math.PI / 2);
  const rings = new InstancedMesh(
    geometry,
    new MeshBasicMaterial({
      color: '#ffffff',
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
    count,
  );
  const dark = new Color(0, 0, 0);

  for (let index = 0; index < count; index++) rings.setColorAt(index, dark);
  rings.frustumCulled = false;
  rings.renderOrder = 6;

  return rings;
};

/** A ring's placing, kept to build each frame's matrices without making new ones. */
const placing = {
  matrix: new Matrix4(),
  turn: new Quaternion(),
  size: new Vector3(),
  lit: new Color(),
} as const;

/** Places one of a set of rings at a point, `radius` wide, lit in a colour at a strength. */
const putRing = (
  rings: InstancedMesh,
  index: number,
  at: Vector3,
  radius: number,
  color: Color,
  strength: number,
) => {
  placing.size.setScalar(Math.max(0.001, radius));
  placing.matrix.compose(at, placing.turn, placing.size);
  rings.setMatrixAt(index, placing.matrix);
  rings.setColorAt(index, placing.lit.copy(color).multiplyScalar(Math.max(0, strength)));
};

/**
 * The light the repulsors throw on the floor, as a picture: a soft glow the hull's shape, brighter
 * in a spot under each pod. It spans the hull and a little more, front to back down the picture.
 */
const poolPictureOf = (anisotropy: number) => {
  const { canvas, context } = canvasOf(128, 192);
  const wide = context.createRadialGradient(64, 96, 0, 64, 96, 64);
  wide.addColorStop(0, 'rgba(255,255,255,0.55)');
  wide.addColorStop(1, 'rgba(255,255,255,0)');
  context.save();
  context.translate(64, 96);
  context.scale(1, 1.45);
  context.translate(-64, -96);
  context.fillStyle = wide;
  context.fillRect(0, 0, 128, 192);
  context.restore();
  [-1, 1].forEach((sx) =>
    [-1, 1].forEach((sz) => {
      const [x, y] = [64 + sx * 26.5, 96 + sz * 40.5];
      const spot = context.createRadialGradient(x, y, 0, x, y, 22);
      spot.addColorStop(0, 'rgba(255,255,255,1)');
      spot.addColorStop(0.4, 'rgba(255,255,255,0.5)');
      spot.addColorStop(1, 'rgba(255,255,255,0)');
      context.fillStyle = spot;
      context.fillRect(x - 22, y - 22, 44, 44);
    }),
  );

  return textureOf(canvas, anisotropy);
};

/** The light pool under the hull: flat on the floor, additive, its footprint the hull's and a little more. */
const floorPoolOf = (anisotropy: number) => {
  const mesh = new Mesh(
    new PlaneGeometry(1.3, 1.95),
    new MeshBasicMaterial({
      map: poolPictureOf(anisotropy),
      color: '#000000',
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  mesh.renderOrder = 4;

  return mesh;
};

/** A corner of the hauler, as which side across and which end along, each -1 or 1. */
interface Corner {
  readonly sx: number;
  readonly sz: number;
}

/** What the hauler's hover remembers from frame to frame: how far it has risen, how hard it works, and how it moved last. */
interface Hovering {
  rise: number;
  load: number;
  speed: number;
  heading: number;
  push: number;
  turning: number;
  blinkAt: number;
}

/** Eases a number toward another by a share a second. */
const toward = (from: number, to: number, rate: number, seconds: number) =>
  from + (to - from) * Math.min(1, rate * seconds);

/**
 * Builds the hauler and the heavy box: a low hover sled in ceramic white over graphite, four
 * repulsor pods glowing under its corners, a face of two eyes in a visor on its sloping nose,
 * headlights and a hazard-striped lip below them, its name on dark panels along its flanks with a
 * light strip at their foot, a low deck behind where its driver stands at a dash, amber tail
 * lights on its tail and fins; and on its cowl a turret under a telescoping crane whose floating
 * emitter holds a box in a beam of light, rings running down it. Under it, the pods throw columns
 * of light and rings down to a pool of light on the floor, and push glowing dust out as it moves.
 */
export const haulerModelOf = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  { groundAt, hauler: size, heavy: load }: HaulerPlaces,
): HaulerModel => {
  const tint = new Color(inks.primary);
  const core = new MeshStandardMaterial({
    color: '#0b0d10',
    emissive: tint.clone(),
    emissiveIntensity: 0.6,
    metalness: 0.2,
    roughness: 0.3,
  });
  const lens = core.clone();
  const eyes = core.clone();
  const [beacon, lamps] = [lampOf(), lampOf()];
  const flank = flankOf(inks, anisotropy);
  const glowing = new Set<Material>([core, lens, eyes, beacon, lamps]);
  const glowless = <Kind extends Object3D>(root: Kind) => {
    root.traverse((child) => {
      const mesh = meshIn(child);
      if (mesh !== null && !Array.isArray(mesh.material) && glowing.has(mesh.material))
        mesh.castShadow = false;
    });

    return root;
  };

  const { deck, ride } = size;

  const look = groupOf(
    [-1, 1].map((sx) => part(rounded(0.075, 0.042, 0.01, 0.012), eyes, [sx * 0.09, -0.008, 0])),
    [0, nose.y + 0.006, nose.z + 0.005],
    [nose.turn, 0, 0],
  );
  apart(bake(glowless(look)));
  const rod = spanOf(0.026, materials.chrome);
  const stage = spanOf(0.02, materials.chrome);
  const head = apart(
    bake(
      glowless(
        groupOf([
          part(rounded(0.1, 0.09, 0.1, 0.03), materials.graphite),
          part(
            cylinder(0.034, 0.034, boom.jib, 16),
            materials.graphite,
            [0, 0, boom.jib / 2],
            [Math.PI / 2, 0, 0],
          ),
          part(ring(0.036, 0.007), core, [0, 0, boom.jib]),
        ]),
      ),
    ),
  );
  const emitter = apart(
    bake(
      glowless(
        groupOf([
          part(cylinder(0.08, 0.1, 0.03, 28), materials.graphite, [0, -0.035, 0]),
          part(cylinder(0.022, 0.03, 0.04, 14), materials.graphite, [0, 0, 0]),
          part(ring(0.095, 0.011), lens, [0, -0.085, 0], [Math.PI / 2, 0, 0]),
          part(new CircleGeometry(0.075, 28), lens, [0, -0.052, 0], [Math.PI / 2, 0, 0]),
        ]),
      ),
    ),
  );
  const columns = columnsOf(inks.primary);

  const corners = [-1, 1].flatMap((sx) => [-1, 1].map((sz): Corner => ({ sx, sz })));
  const hull = groupOf([
    part(hullOf(), materials.shell),
    part(rounded(0.46, 0.04, 0.9, 0.015), materials.graphite, [0, 0.12, 0]),
    ...corners.flatMap(({ sx, sz }) => [
      part(cylinder(pods.radius * 0.72, pods.radius, 0.08, 28), materials.graphite, [
        sx * pods.across,
        pods.face + 0.04,
        sz * pods.along,
      ]),
      part(
        ring(pods.radius, 0.009),
        core,
        [sx * pods.across, pods.face + 0.012, sz * pods.along],
        [Math.PI / 2, 0, 0],
      ),
      part(
        new CircleGeometry(pods.radius * 0.78, 24),
        core,
        [sx * pods.across, pods.face - 0.001, sz * pods.along],
        [Math.PI / 2, 0, 0],
      ),
      part(cylinder(0.02, 0.022, 0.03, 12), materials.graphite, [sx * 0.14, 0.095, sz * 0.28]),
    ]),
    ...[-1, 1].map((sx) =>
      part(
        spanned(new PlaneGeometry(0.8, 0.064), [0, 1], [...flankSpan.panel]),
        flank,
        [sx * (flankAt + 0.002), 0.19, -0.09],
        [0, (sx * Math.PI) / 2, 0],
      ),
    ),
    part(
      rounded(0.44, 0.13, 0.012, 0.006),
      materials.glass,
      [0, nose.y, nose.z],
      [nose.turn, 0, 0],
    ),
    part(rounded(0.4, 0.008, 0.01, 0.003), core, [0, 0.389, 0.407], [nose.turn, 0, 0]),
    look,
    part(
      spanned(new PlaneGeometry(0.38, 0.032), [0, 0.74], [...flankSpan.strip]),
      flank,
      [0, 0.175, 0.604],
    ),
    ...[-1, 1].map((sx) =>
      part(cylinder(0.026, 0.026, 0.012, 16), lamps, [sx * 0.2, 0.178, 0.6], [Math.PI / 2, 0, 0]),
    ),
    part(rounded(0.42, 0.022, 0.008, 0.004), beacon, [0, 0.195, -0.603]),
    part(rounded(0.46, 0.008, 0.42, 0.004), materials.graphite, [0, deck + 0.002, -0.34]),
    ...[-1, 1].flatMap((sx) => [
      part(rounded(0.022, 0.12, 0.16, 0.008), materials.graphite, [sx * 0.29, deck + 0.05, -0.5]),
      part(rounded(0.024, 0.018, 0.06, 0.006), beacon, [sx * 0.29, deck + 0.115, -0.55]),
    ]),
    part(rounded(0.28, 0.1, 0.06, 0.02), materials.graphite, [0, 0.36, -0.06], [0.6, 0, 0]),
    part(new PlaneGeometry(0.2, 0.06), core, [0, 0.378, -0.087], [Math.PI + 0.6, 0, 0]),
    ...[-1, 1].map((sx) =>
      part(
        cylinder(0.014, 0.014, 0.08, 10),
        materials.graphite,
        [sx * 0.11, 0.405, -0.1],
        [Math.PI / 2, 0, 0],
      ),
    ),
    part(cylinder(0.085, 0.095, 0.06, 28), materials.graphite, [0, 0.46, boom.pivot.z]),
    part(ring(0.092, 0.008), core, [0, 0.442, boom.pivot.z], [Math.PI / 2, 0, 0]),
    part(cylinder(0.04, 0.04, boom.mast, 18), materials.graphite, [
      0,
      boom.pivot.y + boom.mast / 2,
      boom.pivot.z,
    ]),
    part(
      ring(0.042, 0.007),
      core,
      [0, boom.pivot.y + boom.mast, boom.pivot.z],
      [Math.PI / 2, 0, 0],
    ),
    rod,
    head,
    stage,
    emitter,
    columns,
  ]);
  bake(glowless(hull));
  const pivot = new Vector3(0, deck, -ride);
  hull.position.copy(pivot).negate();
  const tilt = groupOf([hull], [pivot.x, pivot.y, pivot.z]);
  const body = groupOf([tilt]);

  const field = beamLightOf(inks.primary);
  const cone = new Mesh(new CylinderGeometry(beam.lens, beam.wide, 1, 28, 1, true), field);
  cone.geometry.translate(0, -0.5, 0);
  cone.renderOrder = 5;
  const halos = ringsOf(beam.rings, 0.035);
  const glow = glowOf(1, 1, inks.primary, 0.9, 0.5);
  glow.rotation.x = -Math.PI / 2;
  const under = floorPoolOf(anisotropy);
  const wakes = ringsOf(corners.length * ripples.each, 0.05);

  const crate = crateOf(materials, inks, anisotropy, load.half);
  const dust = poolOf(20, puffOf(anisotropy), NormalBlending, new Color('#b8ad9c'));
  const wash = poolOf(6, puffOf(anisotropy), AdditiveBlending, tint.clone());
  const shown = groupOf([body, cone, halos, glow, under, wakes, crate, dust.anchor, wash.anchor]);
  const [tip, elbow, target, at, from, speed] = [
    new Vector3(),
    new Vector3(),
    new Vector3(),
    new Vector3(),
    new Vector3(),
    new Vector3(),
  ];
  const padsAt = corners.map(
    ({ sx, sz }) => new Vector3(sx * pods.across, pods.face, sz * pods.along),
  );
  const padsWorld = corners.map(() => new Vector3());

  const hovering: Hovering = {
    rise: 0,
    load: 0,
    speed: 0,
    heading: size.heading,
    push: 0,
    turning: 0,
    blinkAt: 2,
  };

  const float = (hauler: Carrier, heavy: Cargo, seconds: number, clock: number) => {
    const driven = hauler.driver !== null || heavy.state === 'held';
    hovering.rise = toward(hovering.rise, driven ? 1 : 0, hover.rate, seconds);
    hovering.load = toward(hovering.load, heavy.state === 'held' ? 1 : 0, 2, seconds);
    const step = Math.max(seconds, 0.001);
    const turned = Math.atan2(
      Math.sin(hauler.heading - hovering.heading),
      Math.cos(hauler.heading - hovering.heading),
    );
    hovering.push = toward(hovering.push, (hauler.speed - hovering.speed) / step, 6, seconds);
    hovering.turning = toward(hovering.turning, turned / step, 6, seconds);
    hovering.speed = hauler.speed;
    hovering.heading = hauler.heading;

    const { rise } = hovering;
    const slow = 1 - hovering.load * 0.35;
    const bob =
      rise * hover.bob * (Math.sin(clock * 2.3 * slow) + 0.5 * Math.sin(clock * 3.7 * slow + 1));
    body.position.set(hauler.x, groundAt(hauler.x) + (rise - 1) * hover.settle + bob, hauler.z);
    body.rotation.y = hauler.heading;
    const pitch = Math.max(-hover.pitch, Math.min(hover.pitch, -hovering.push * 0.03));
    const lean = Math.max(-hover.lean, Math.min(hover.lean, -hovering.turning * 0.05));
    tilt.rotation.set(
      rise * (pitch + hovering.load * hover.dip + Math.sin(clock * 1.9) * 0.004),
      0,
      rise * (lean + Math.sin(clock * 1.3 + 2) * 0.004),
    );
  };

  const reachFor = (hauler: Carrier, heavy: Cargo) => {
    const out = heavy.state === 'held' ? 1 : hauler.lift;
    const reach = hauler.phase === 'lifting' ? across(hauler.lift, lifting.out) : out;
    const eased = reach * reach * (3 - 2 * reach);
    const [x, z] =
      heavy.state === 'held'
        ? [heavy.x, heavy.z]
        : [
            hauler.x + Math.sin(hauler.heading) * held.ahead,
            hauler.z + Math.cos(hauler.heading) * held.ahead,
          ];
    const top =
      (heavy.state === 'held' ? heavy.y : groundAt(x) + held.high) + load.half * 2 + boom.over;
    target.set(x, top, z);
    hull.worldToLocal(target);
    tip.copy(boom.stowed).lerp(target, eased);

    return eased;
  };

  const extend = (clock: number) => {
    elbow.set(0, Math.max(tip.y, boom.pivot.y + boom.mast + 0.04), boom.pivot.z);
    span(rod, boom.pivot, elbow);
    head.position.copy(elbow);
    head.rotation.y = Math.atan2(tip.x - elbow.x, tip.z - elbow.z);
    at.copy(tip).setY(elbow.y);
    span(stage, elbow, at);
    emitter.position.copy(at).setY(at.y - 0.05 + Math.sin(clock * 2.6) * 0.006);
  };

  const lightBeam = (heavy: Cargo, strength: number, time: number) => {
    emitter.getWorldPosition(from);
    from.y -= 0.09;
    const lit = heavy.state === 'held' ? strength : 0;
    const bottom = heavy.y;
    const reach = Math.max(0.05, from.y - bottom);
    cone.visible = lit > 0.01;
    cone.position.copy(from);
    cone.scale.set(1, Math.max(0.05, from.y - (bottom + load.half * 2)), 1);
    shine(field, lit * 0.9);
    halos.visible = lit > 0.01;
    const boxAt = Math.max(0.05, (from.y - bottom - load.half * 2) / reach);

    for (let index = 0; index < beam.rings; index++) {
      const share = (time * beam.rate + index / beam.rings) % 1;
      const atBox = Math.min(1, share / boxAt);
      at.set(heavy.x, from.y - reach * share, heavy.z);
      const radius = beam.lens + (beam.past - beam.lens) * atBox;
      putRing(halos, index, at, radius, tint, lit * 0.55 * Math.sin(share * Math.PI));
    }

    halos.instanceMatrix.needsUpdate = true;

    if (halos.instanceColor !== null) halos.instanceColor.needsUpdate = true;
    glow.visible = lit > 0.01;
    glow.position.set(heavy.x, groundAt(heavy.x) + 0.012, heavy.z);
    const rise = Math.max(0, heavy.y - groundAt(heavy.x));
    glow.scale.setScalar(0.9 + rise * 0.4);
    glow.material.color.copy(tint).multiplyScalar(lit * Math.max(0.2, 1 - rise * 0.6));
  };

  const showUnder = (hauler: Carrier, power: number, seconds: number, clock: number) => {
    padsAt.forEach((pad, index) => {
      padsWorld[index]?.copy(pad);
      padsWorld[index]?.applyMatrix4(hull.matrixWorld);
    });
    const floor = groundAt(hauler.x);
    const high = Math.max(0.005, (padsWorld[0]?.y ?? floor) - floor);
    const spread = 0.85 + high * 4;

    under.position.set(hauler.x, floor + 0.006, hauler.z);
    under.rotation.set(-Math.PI / 2, hauler.heading, 0, 'YXZ');
    under.scale.set(spread, spread, 1);
    under.material.color.copy(tint).multiplyScalar((power * 1.6) / spread ** 2);

    columns.scale.y = high;
    uniform(columns.material, 'strength', power * 0.75);
    uniform(columns.material, 'ground', floor);

    const rate = ripples.rate * (0.6 + power);
    padsWorld.forEach((pad, index) => {
      for (let each = 0; each < ripples.each; each++) {
        const share = (clock * rate + each / ripples.each + index * 0.23) % 1;
        at.set(pad.x, pad.y - (pad.y - floor) * share + 0.004, pad.z);
        const radius = pods.radius * (0.7 + share * (0.6 + high * 6));
        const strength = power * 0.9 * Math.sin(share * Math.PI);
        putRing(wakes, index * ripples.each + each, at, radius, tint, strength);
      }
    });
    wakes.instanceMatrix.needsUpdate = true;

    if (wakes.instanceColor !== null) wakes.instanceColor.needsUpdate = true;

    const moving = Math.min(1, hauler.speed / 1.2);
    const owed = owedOf(wash, moving * 16 + Math.abs(hovering.push) * 2, seconds);

    for (let count = 0; count < owed; count++) {
      const pad = padsWorld[Math.floor(Math.random() * padsWorld.length)] ?? at;
      from.set(pad.x, floor + 0.02, pad.z);
      speed.set(pad.x - hauler.x, 0, pad.z - hauler.z).normalize();
      speed.multiplyScalar(0.7 + Math.random() * 0.6);
      speed.x -= Math.sin(hauler.heading) * hauler.speed * 0.5;
      speed.z -= Math.cos(hauler.heading) * hauler.speed * 0.5;
      speed.y = 0.04 + Math.random() * 0.08;
      emit(wash, from, speed, 0.5 + Math.random() * 0.4);
    }

    stepPool(wash, seconds, 3, 0.05, (mote, gone) => {
      mote.scale.setScalar(0.06 + gone * 0.22);
      mote.opacity = 0.55 * (1 - gone) ** 1.6;
    });
  };

  const showCrate = (heavy: Cargo, time: number) => {
    crate.visible = heavy.state !== 'none';
    const rocked = time - heavy.nudgedAt;
    const rock = rocked < 0.6 ? Math.sin(rocked * 38) * 0.035 * (1 - rocked / 0.6) : 0;
    const floating = heavy.state === 'held' ? Math.sin(time * 1.7) * 0.03 : 0;
    crate.position.set(heavy.x, heavy.y, heavy.z);
    crate.rotation.set(floating + rock, heavy.turn, floating * 0.6 - rock * 0.5);
  };

  return {
    group: shown,
    body,
    crate,
    show: (hauler, heavy, frame) => {
      const { seconds, clock, time, day } = frame;
      float(hauler, heavy, seconds, clock);
      body.updateMatrixWorld();
      const reach = reachFor(hauler, heavy);
      extend(clock);
      const lifted = hauler.phase === 'lifting' ? across(hauler.lift, lifting.beam) : 1;
      const strength = heavy.state === 'held' ? lifted : 0;
      body.updateMatrixWorld();
      lightBeam(heavy, strength, clock);
      showCrate(heavy, time);

      const moving = Math.min(1, hauler.speed / 1.2);
      const power =
        0.14 + hovering.rise * 0.42 + moving * 0.28 + hovering.load * 0.3 + strength * 0.1;
      const pulse = 0.5 + 0.5 * Math.sin(clock * (2.4 + power * 7));
      core.emissiveIntensity = 0.45 + power * 1.9 * (0.82 + 0.18 * pulse);
      flank.emissiveIntensity = 0.3 + power * 1.1;
      showUnder(hauler, power * (0.9 + 0.1 * pulse), seconds, clock);
      lens.emissiveIntensity = 0.5 + strength * (1.6 + pulse * 0.7) + reach * 0.3;

      hovering.blinkAt -= seconds;

      if (hovering.blinkAt < -0.12) hovering.blinkAt = 2 + Math.random() * 3;
      look.scale.y = hovering.blinkAt < 0 ? 0.15 : 1;
      eyes.emissiveIntensity = 1 + hovering.rise * 0.5;
      const honked = time - hauler.honkedAt < 0.5;
      const driving = hauler.speed > 0.05 || hauler.phase === 'lifting';
      const flashing = honked || (driving && Math.sin(clock * 10) > 0);
      light(beacon, inks.attention, flashing ? 1 : 0.06);
      light(lamps, '#fff4dc', honked && Math.sin(clock * 30) > 0 ? 1 : (1 - day) * 0.7 + 0.05);

      stepPool(dust, seconds, 3.2, 0.25, (cloud, gone) => {
        cloud.scale.setScalar(0.25 + gone * 0.9);
        cloud.opacity = 0.5 * (1 - gone) ** 1.5;
      });
    },
    land: (heavy) => {
      const spot = new Vector3();
      const push = new Vector3();

      for (let index = 0; index < dust.puffs.length; index++) {
        const turn = (index / dust.puffs.length) * Math.PI * 2;
        spot.set(
          heavy.x + Math.sin(turn) * load.half,
          groundAt(heavy.x) + 0.05,
          heavy.z + Math.cos(turn) * load.half,
        );
        push.set(
          Math.sin(turn) * (1.6 + Math.random()),
          0.3 + Math.random() * 0.5,
          Math.cos(turn) * (1.6 + Math.random()),
        );
        emit(dust, spot, push, 0.9 + Math.random() * 0.6);
      }
    },
  };
};
