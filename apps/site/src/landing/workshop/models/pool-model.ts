import type { Spot } from '../kit/physics';
import {
  type Group,
  Mesh,
  MeshPhysicalMaterial,
  RepeatWrapping,
  RingGeometry,
  TorusGeometry,
  Vector4,
} from 'three';

import { bake, cylinder, groupOf, type Materials, part } from '../kit/parts';
import { canvasOf, textureOf } from '../kit/drawings';
import { type Surface, tiled } from '../kit/surfaces';
import { paddleDuck } from './paddle-duck';

/**
 * The paddling pool's model. `step` moves its water at the clock's `now`, sending ripples out from
 * whoever floats in it, at `floater`, or leaving it calm for null; `splash` sends a big ripple out
 * from where something hit the water.
 */
export interface PoolModel {
  readonly group: Group;
  readonly step: (now: number, floater: Spot | null, afloat: boolean, still: boolean) => void;
  readonly call: (at: Spot, now: number, still: boolean) => void;
  readonly splash: (at: Spot, now: number) => void;
}

/** Where the pool stands on the floor and its sizes: its rings' radius and thickness, and its water's height. */
export interface Pool {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  readonly tube: number;
  readonly water: number;
}

/** The colours of the pool's three rings, the lowest first: blue, cream and coral. */
const rings = ['#2f8fe6', '#f6f3ea', '#ff7a5c'] as const;

/** How far up each ring sits on the one under it, in rings' thicknesses: a little squashed together. */
const stacked = 1.68;

/** Blown-up vinyl in a colour: smooth, with a soft shine. */
const vinylOf = (vinyl: Surface, color: string) =>
  new MeshPhysicalMaterial({
    ...vinyl,
    color,
    roughness: 0.39,
    clearcoat: 0.7,
    clearcoatRoughness: 0.25,
  });

/** A repeating field of refracted light. Warp the edges between cells into waves once, then
 * let the reflections drift over the bed independently of the ripples from a splash. */
const causticsOf = () => {
  const size = 256;
  const { canvas, context } = canvasOf(size, size);
  const pixels = context.createImageData(size, size);
  const turns = Math.PI * 2;
  const cells = 6;
  const seeds = Array.from({ length: cells ** 2 }, (_, index) => {
    const i = index % cells;
    const j = Math.floor(index / cells);

    return [
      0.5 + 0.31 * Math.cos((turns * (i + 2 * j)) / cells),
      0.5 + 0.35 * Math.sin((turns * (2 * i - j)) / cells),
    ] as const;
  });

  for (let y = 0; y < size; y += 1) {
    const v = y / size;

    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const px = u * cells + 0.27 * Math.sin(turns * (3 * v + u));
      const py = v * cells + 0.29 * Math.cos(turns * (4 * u - v));
      let [near, next] = [4, 4];

      for (let j = Math.floor(py) - 1; j <= Math.floor(py) + 1; j += 1) {
        for (let i = Math.floor(px) - 1; i <= Math.floor(px) + 1; i += 1) {
          const seed = seeds[((j + cells) % cells) * cells + ((i + cells) % cells)];
          if (seed === undefined) continue;
          const dx = px - i - seed[0];
          const dy = py - j - seed[1];
          const distance = dx * dx + dy * dy;
          next = Math.min(next, Math.max(distance, near));
          near = Math.min(near, distance);
        }
      }

      const light = Math.exp((near - next) * 14);
      const at = (y * size + x) * 4;
      pixels.data[at] = 36 + 155 * light;
      pixels.data[at + 1] = 168 + 60 * light + 30 * near;
      pixels.data[at + 2] = 221 + 34 * light;
      pixels.data[at + 3] = 255;
    }
  }

  context.putImageData(pixels, 0, 0);
  const map = textureOf(canvas, 4);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.center.set(0.5, 0.5);

  return map;
};

/** Displace the same fine mesh the lamp reflections use. Each impact is a short
 * wave train with a travelling envelope. Derive its slope in the same pass so
 * the reflected highlight rolls with the crest and ends against the vinyl. */
const waterOf = (radius: number) => {
  const waves = Array.from({ length: 5 }, () => new Vector4(0, 0, -5, 0));
  const time = { value: 0 };
  const material = new MeshPhysicalMaterial({
    map: causticsOf(),
    roughness: 0.194,
    clearcoat: 0.56,
    clearcoatRoughness: 0.188,
    transparent: true,
    opacity: 0.825,
    depthWrite: false,
  });
  material.customProgramCacheKey = () => 'paddling-pool';
  material.onBeforeCompile = (program) => {
    program.uniforms.rings = { value: waves };
    program.uniforms.bathTime = time;
    const vary = 'varying float crest; varying vec2 drift; uniform float bathTime;\n';
    program.vertexShader =
      vary +
      'uniform vec4 rings[5];\n' +
      program.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `
        #include <beginnormal_vertex>
        vec2 p = position.xz;
        float t = bathTime;
        float a = dot(p, vec2(16.0, 7.0)) + t * 1.7;
        float b = dot(p, vec2(-9.0, 19.0)) + t * 2.11;
        float swell = 0.0024 * sin(a) + 0.0019 * cos(b);
        vec2 slope = 0.0024 * vec2(16.0, 7.0) * cos(a) - 0.0019 * vec2(-9.0, 19.0) * sin(b);
        crest = 0.0;
        for (int i = 0; i < 5; i++) {
          vec4 wave = rings[i];
          float age = t - wave.z;
          if (age < 0.0 || age > 2.1 || wave.w == 0.0) continue;
          vec2 delta = p - wave.xy;
          float r = length(delta);
          float front = r - age * 0.65;
          float envelope = exp(-front * front * 61.0 - age * 1.72) * wave.w;
          float phase = 57.0 * front;
          float lip = cos(phase);
          swell += envelope * 0.022 * lip;
          slope -= 0.022 * envelope * (57.0 * sin(phase) + 122.0 * front * lip) * delta / max(0.02, r);
          crest += envelope * smoothstep(0.5, 1.0, lip);
        }
        objectNormal.xz = -slope;
        drift = slope * 0.025 + vec2(sin(a), cos(b)) * 0.012;
      `,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        transformed.y += swell;`,
        );
    program.fragmentShader =
      vary +
      program.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec2 uv1 = vMapUv + drift;
        vec2 uv2 = vec2(vMapUv.y, -vMapUv.x) * 1.25 - drift;
        float t = bathTime * 0.021;
        vec3 first = texture2D(map, uv1 + vec2(t, t * 0.37)).rgb;
        vec3 second = texture2D(map, uv2 + vec2(-t * 0.4, t * 0.83)).rgb;
        float caustic = min(1.0, first.r * 0.92 + second.r * 0.64);
        float rim = smoothstep(0.32, 0.5, length(vMapUv - 0.5));
        diffuseColor.rgb = mix(vec3(0.011, 0.46, 0.65), vec3(0.026, 0.18, 0.37), rim);
        diffuseColor.rgb += caustic * vec3(0.49, 0.6, 0.53);
      `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
        #include <emissivemap_fragment>
        float fresnel = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0);
        totalEmissiveRadiance += vec3(0.53, 0.81, 0.88) * (0.37 * fresnel + 0.78 * crest);
      `,
        );
  };

  const mesh = new Mesh(new RingGeometry(0, radius, 72, 30).rotateX(-Math.PI / 2), material);
  mesh.receiveShadow = true;
  let next = 0;
  const wave = (x: number, z: number, now: number, strength: number) => {
    waves[next]?.set(x, z, now, strength);
    next = (next + 1) % waves.length;
  };

  return { mesh, wave, time };
};

export const poolModel = (materials: Materials, pool: Pool): PoolModel => {
  const vinyl = tiled(materials.surfaces.enamel, 8, 1);
  const inner = pool.radius - pool.tube;
  const [top, valveAt] = [pool.tube * (1 + stacked * 2), -0.9];
  const white = vinylOf(vinyl, '#f6f3ea');
  const water = waterOf(inner + 0.02);
  const duck = paddleDuck(materials, inner);
  water.mesh.position.y = pool.water;
  const wall = bake(
    groupOf([
      part(
        cylinder(inner + 0.03, inner + 0.03, 0.012, 48),
        vinylOf(materials.surfaces.enamel, '#97e5fa'),
        [0, 0.006, 0],
      ),
      ...Array.from({ length: 8 }, (_, i) =>
        part(
          new TorusGeometry(pool.radius, pool.tube + 0.0015, 18, 7, 0.143),
          white,
          [0, top, 0],
          [Math.PI / 2, 0, (Math.PI * i) / 4],
        ),
      ),
      ...rings.flatMap((color, index) => {
        const skin = index === 1 ? white : vinylOf(vinyl, color);
        const at = [0, pool.tube * (1 + stacked * index), 0] as const;

        return [
          part(new TorusGeometry(pool.radius, pool.tube, 18, 60), skin, at, [Math.PI / 2, 0, 0]),
          part(new TorusGeometry(pool.radius + pool.tube, 0.0028, 5, 60), skin, at, [
            Math.PI / 2,
            0,
            0,
          ]),
        ];
      }),
      part(
        cylinder(0.016, 0.02, 0.05, 12),
        white,
        [
          Math.sin(valveAt) * (pool.radius + pool.tube),
          top,
          Math.cos(valveAt) * (pool.radius + pool.tube),
        ],
        [0, valveAt + Math.PI / 2, Math.PI / 2],
      ),
    ]),
  );
  const group = groupOf([wall, water.mesh, duck.group], [pool.x, 0, pool.z]);
  let last = 0;
  let wake = -1;
  let rippled = -1;
  const local = { x: 0, z: 0 };

  return {
    group,
    step: (now, floater, afloat, still) => {
      const seconds = still ? 0 : Math.max(0, Math.min(0.06, now - last));
      last = now;
      water.time.value = still ? -10 : now;

      if (floater !== null) {
        local.x = floater.x - pool.x;
        local.z = floater.z - pool.z;

        if (afloat && !still && now - rippled >= 0.75) {
          rippled = now;
          water.wave(local.x, local.z, now, 0.56);
        }
      }

      const speed = duck.pose(now, seconds, floater === null ? null : local, still);
      duck.group.position.y += pool.water;

      if (!still && speed > 0.083 && now - wake >= 0.33) {
        const { x, z } = duck.group.position;
        water.wave(x, z, now, 0.47 * speed);
        wake = now;
      }
    },
    splash: (at, now) => {
      water.wave(at.x - pool.x, at.z - pool.z, now, 1);
      rippled = now;
    },
    call: (at, now, still) => {
      const x = at.x - pool.x;
      const z = at.z - pool.z;
      duck.tap({ x, z }, still);

      if (!still) water.wave(x, z, now, 0.89);
    },
  };
};
