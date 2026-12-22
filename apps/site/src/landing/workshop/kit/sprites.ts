import {
  AdditiveBlending,
  type Blending,
  type Camera,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  Object3D,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  Vector2,
  type Vector3,
} from 'three';

import { canvasOf, textureOf } from './drawings';
import { shows } from './parts';

/** The soft round glows drawn so far, one for each sharpness asked for, so every pool of them shares a drawing. */
const glows = new Map<number, Texture>();

/** A soft round glow, white at its middle and gone at its edge, for smoke, sparks, powder and halos. */
export const puffOf = (anisotropy: number) => {
  const drawn = glows.get(anisotropy);
  if (drawn !== undefined) return drawn;

  const { canvas, context } = canvasOf(64, 64);
  const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.45, 'rgba(255,255,255,0.55)');
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, 64, 64);
  const texture = textureOf(canvas, anisotropy);
  glows.set(anisotropy, texture);

  return texture;
};

/**
 * One puff of a pool, as whoever steps the pool leaves it each frame: whether it shows, how big it
 * is across and up, its tint, how solid it is, 0 to 1, and how far it's turned, in radians.
 */
export interface Puff {
  shown: boolean;
  readonly scale: Vector2;
  readonly color: Color;
  opacity: number;
  turn: number;
}

/**
 * A pool of puffs that live a while each: where each is and how it moves, three numbers a puff,
 * and its age and life. `anchor` goes in the scene where the puffs belong: they're placed from it,
 * and show only while it does. `foot` is the point of a puff's picture that sits at its place, and
 * `order` when the pool draws among the others, later over earlier.
 */
export interface Pool {
  readonly anchor: Object3D;
  readonly map: Texture;
  readonly glows: boolean;
  readonly foot: readonly [number, number];
  readonly order: number;
  readonly puffs: ReadonlyArray<Puff>;
  readonly at: Float32Array;
  readonly speed: Float32Array;
  readonly age: Float32Array;
  readonly life: Float32Array;
  next: number;
  owed: number;
}

/** Each pool by its anchor, for `puffsOf` to find the pools in a scene. */
const pools = new WeakMap<Object3D, Pool>();

/** How a pool's puffs sit and stack unless it says otherwise: held by their middles, drawn with the rest. */
const plainPool = { foot: [0.5, 0.5], order: 6 } as const;

interface PoolPlacing {
  readonly foot: readonly [number, number];
  readonly order: number;
}

/**
 * A pool of `count` puffs of one picture, each fading on its own, all hidden until sent off. Its
 * anchor draws nothing itself: `puffsOf` draws every pool in a scene in one go.
 */
export const poolOf = (
  count: number,
  map: Texture,
  blending: Blending,
  tint: Color,
  { foot, order }: PoolPlacing = plainPool,
): Pool => {
  const pool: Pool = {
    anchor: new Object3D(),
    map,
    glows: blending === AdditiveBlending,
    foot,
    order,
    puffs: Array.from({ length: count }, () => ({
      shown: false,
      scale: new Vector2(1, 1),
      color: tint.clone(),
      opacity: 1,
      turn: 0,
    })),
    at: new Float32Array(count * 3),
    speed: new Float32Array(count * 3),
    age: new Float32Array(count).fill(1),
    life: new Float32Array(count).fill(1),
    next: 0,
    owed: 0,
  };
  pools.set(pool.anchor, pool);

  return pool;
};

/** Writes a point's three numbers into a pool's array at a puff's place. */
const put = (numbers: Float32Array, index: number, { x, y, z }: Vector3) => {
  numbers[index * 3] = x;
  numbers[index * 3 + 1] = y;
  numbers[index * 3 + 2] = z;
};

/** Puts one of a pool's puffs at a point, from its anchor, for a pool whose puffs stay where they're put. */
export const plant = (pool: Pool, index: number, at: Vector3) => {
  put(pool.at, index, at);
};

/** Sends off the pool's oldest puff from a point at a velocity, to live `life` seconds; returns it, to tint. */
export const emit = (pool: Pool, from: Vector3, velocity: Vector3, life: number) => {
  const index = pool.next;
  pool.next = (index + 1) % pool.puffs.length;
  put(pool.at, index, from);
  put(pool.speed, index, velocity);
  pool.age[index] = 0;
  pool.life[index] = life;

  return pool.puffs[index];
};

/**
 * Moves every live puff in a pool on a frame: `drag` slows it, `lift` pushes it up, and `look`
 * sizes and fades it by how much of its life is gone, 0 to 1. A puff past its life hides.
 */
export const stepPool = (
  pool: Pool,
  seconds: number,
  drag: number,
  lift: number,
  look: (puff: Puff, gone: number) => void,
) => {
  const slow = Math.exp(-drag * seconds);

  pool.puffs.forEach((puff, index) => {
    const age = (pool.age[index] ?? 1) + seconds;
    const life = pool.life[index] ?? 1;
    pool.age[index] = age;
    puff.shown = age < life;

    if (!puff.shown) return;

    for (let axis = 0; axis < 3; axis++) {
      const at = index * 3 + axis;
      const speed = (pool.speed[at] ?? 0) * slow + (axis === 1 ? lift * seconds : 0);
      pool.speed[at] = speed;
      pool.at[at] = (pool.at[at] ?? 0) + speed * seconds;
    }

    look(puff, age / life);
  });
};

/** How many of a pool's puffs are owed this frame, at `rate` a second. */
export const owedOf = (pool: Pool, rate: number, seconds: number) => {
  pool.owed += rate * seconds;
  const count = Math.floor(pool.owed);
  pool.owed -= count;

  return count;
};

/** Every pool in a scene, drawn in one go: `sync` places the puffs that show, before each frame's render. */
export interface Puffs {
  readonly sync: () => void;
  readonly dispose: () => void;
}

/**
 * What the graphics card keeps for each puff: its place in the room, its size, its tint and how
 * solid it is, which picture it wears and whether it glows, and where it's held and how it's turned.
 */
const kept = [
  ['place', 3],
  ['size', 2],
  ['tint', 4],
  ['kind', 2],
  ['pose', 3],
] as const;

/**
 * Places a puff as three.js places a sprite: a square facing the camera, held at its foot, turned
 * about it, and sized in the room.
 */
const vertexShader = `
  attribute vec3 place;
  attribute vec2 size;
  attribute vec4 tint;
  attribute vec2 kind;
  attribute vec3 pose;
  varying vec2 vUv;
  flat varying vec4 vTint;
  flat varying vec2 vKind;

  void main() {
    vUv = uv;
    vTint = tint;
    vKind = kind;
    vec4 mvPosition = viewMatrix * vec4( place, 1.0 );
    vec2 aligned = ( position.xy - ( pose.xy - vec2( 0.5 ) ) ) * size;
    vec2 turned = vec2(
      cos( pose.z ) * aligned.x - sin( pose.z ) * aligned.y,
      sin( pose.z ) * aligned.x + cos( pose.z ) * aligned.y
    );
    mvPosition.xy += turned;
    gl_Position = projectionMatrix * mvPosition;
  }`;

/**
 * Colours a puff as three.js colours a sprite, from the picture it wears, then hands the colour on
 * already weighed by how solid it is, with no cover at all for a puff that glows: so glowing puffs
 * and plain ones blend rightly in one draw, each over those behind it.
 */
const fragmentShaderOf = (pictures: number) => `
  ${Array.from({ length: pictures }, (_, index) => `uniform sampler2D map${index};`).join('\n  ')}
  varying vec2 vUv;
  flat varying vec4 vTint;
  flat varying vec2 vKind;

  void main() {
    vec4 texel = vec4( 0.0 );
    ${Array.from(
      { length: pictures },
      (_, index) =>
        `texel += texture2D( map${index}, vUv ) * ( 1.0 - min( 1.0, abs( vKind.x - ${index}.0 ) ) );`,
    ).join('\n    ')}
    gl_FragColor = vTint * texel;
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor = vec4( gl_FragColor.rgb * gl_FragColor.a, gl_FragColor.a * ( 1.0 - vKind.y ) );
  }`;

/**
 * Draws every pool under `scene` in one call: each puff a square the graphics card turns to
 * `camera`, sorted far to near each frame as three.js sorts sprites, so they blend as they did when
 * each drew alone. Built once the scene is whole; a pool added later never draws.
 */
export const puffsOf = (scene: Object3D, camera: Camera): Puffs => {
  const found: Array<Pool> = [];
  scene.traverse((object) => {
    const pool = pools.get(object);
    if (pool !== undefined) found.push(pool);
  });

  const maps = [...new Set(found.map((pool) => pool.map))];
  const most = found.reduce((count, pool) => count + pool.puffs.length, 0);
  const square = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(square.getIndex());
  geometry.setAttribute('position', square.getAttribute('position'));
  geometry.setAttribute('uv', square.getAttribute('uv'));
  const [places, sizes, tints, kinds, poses] = kept.map(([name, size]) => {
    const attribute = new InstancedBufferAttribute(new Float32Array(most * size), size);
    attribute.setUsage(DynamicDrawUsage);
    geometry.setAttribute(name, attribute);

    return attribute;
  });
  if (
    places === undefined ||
    sizes === undefined ||
    tints === undefined ||
    kinds === undefined ||
    poses === undefined
  )
    throw new Error('A puff needs all it keeps');

  geometry.instanceCount = 0;

  const material = new ShaderMaterial({
    uniforms: Object.fromEntries(maps.map((map, index) => [`map${index}`, { value: map }])),
    vertexShader,
    fragmentShader: fragmentShaderOf(Math.max(1, maps.length)),
    transparent: true,
    premultipliedAlpha: true,
    depthWrite: false,
  });
  const mesh = new Mesh(geometry, material);
  Object.assign(mesh, {
    frustumCulled: false,
    matrixAutoUpdate: false,
    renderOrder: plainPool.order,
    raycast: () => undefined,
  });
  scene.add(mesh);

  const first = found.map((_, index) =>
    found.slice(0, index).reduce((count, pool) => count + pool.puffs.length, 0),
  );
  const owner = new Uint16Array(most);
  found.forEach((pool, index) => {
    owner.fill(index, first[index] ?? 0, (first[index] ?? 0) + pool.puffs.length);
  });
  const [where, depth, order] = [
    new Float32Array(most * 3),
    new Float32Array(most),
    new Uint16Array(most),
  ];
  const grown = new Float32Array(found.length * 2);
  const farFirst = (a: number, b: number) =>
    (found[owner[a] ?? 0]?.order ?? 0) - (found[owner[b] ?? 0]?.order ?? 0) ||
    (depth[a] ?? 0) - (depth[b] ?? 0);

  /** Finds where each showing puff is in the room and how far off, and returns how many show. */
  const gather = () => {
    const view = camera.matrixWorldInverse.elements;
    let count = 0;

    found.forEach((pool, index) => {
      if (!shows(pool.anchor)) return;

      const e = pool.anchor.matrixWorld.elements;
      grown[index * 2] = Math.hypot(e[0] ?? 0, e[1] ?? 0, e[2] ?? 0);
      grown[index * 2 + 1] = Math.hypot(e[4] ?? 0, e[5] ?? 0, e[6] ?? 0);

      for (let puff = 0; puff < pool.puffs.length; puff++) {
        if (pool.puffs[puff]?.shown !== true) continue;

        const slot = (first[index] ?? 0) + puff;
        const [x, y, z] = [
          pool.at[puff * 3] ?? 0,
          pool.at[puff * 3 + 1] ?? 0,
          pool.at[puff * 3 + 2] ?? 0,
        ];
        const wx = (e[0] ?? 0) * x + (e[4] ?? 0) * y + (e[8] ?? 0) * z + (e[12] ?? 0);
        const wy = (e[1] ?? 0) * x + (e[5] ?? 0) * y + (e[9] ?? 0) * z + (e[13] ?? 0);
        const wz = (e[2] ?? 0) * x + (e[6] ?? 0) * y + (e[10] ?? 0) * z + (e[14] ?? 0);
        where[slot * 3] = wx;
        where[slot * 3 + 1] = wy;
        where[slot * 3 + 2] = wz;
        depth[slot] =
          (view[2] ?? 0) * wx + (view[6] ?? 0) * wy + (view[10] ?? 0) * wz + (view[14] ?? 0);
        order[count] = slot;
        count += 1;
      }
    });

    return count;
  };

  /** Hands the graphics card the puff in `slot`, as the one it draws `nth`. */
  const hand = (slot: number, nth: number) => {
    const index = owner[slot] ?? 0;
    const pool = found[index];
    const puff = pool?.puffs[slot - (first[index] ?? 0)];
    if (pool === undefined || puff === undefined) return;

    places.setXYZ(nth, where[slot * 3] ?? 0, where[slot * 3 + 1] ?? 0, where[slot * 3 + 2] ?? 0);
    sizes.setXY(
      nth,
      puff.scale.x * (grown[index * 2] ?? 1),
      puff.scale.y * (grown[index * 2 + 1] ?? 1),
    );
    tints.setXYZW(nth, puff.color.r, puff.color.g, puff.color.b, puff.opacity);
    kinds.setXY(nth, maps.indexOf(pool.map), pool.glows ? 1 : 0);
    poses.setXYZ(nth, pool.foot[0], pool.foot[1], puff.turn);
  };

  return {
    sync: () => {
      const count = gather();
      geometry.instanceCount = count;

      if (count === 0) return;

      order.subarray(0, count).sort(farFirst);

      for (let nth = 0; nth < count; nth++) hand(order[nth] ?? 0, nth);

      [places, sizes, tints, kinds, poses].forEach((attribute) => {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, count * attribute.itemSize);
        attribute.needsUpdate = true;
      });
    },
    dispose: () => {
      mesh.removeFromParent();
      geometry.dispose();
      square.dispose();
      maps.forEach((texture) => texture.dispose());
      material.dispose();
    },
  };
};
