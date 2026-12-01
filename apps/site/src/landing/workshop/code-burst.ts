import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  Points,
  ShaderMaterial,
  type Texture,
  type Vector3,
} from 'three';

/**
 * How the letters of a burst of code fly: how long one lives, in seconds, at least and at most;
 * how much of its speed it keeps each second; how fast it falls; and how tall one is, in the
 * workshop's units.
 */
const flying = { least: 1.2, most: 2.6, keeps: 0.3, falls: 1.6, tall: 0.2 } as const;

/** The shader that draws each flying letter: one of the sheet's 64, changing as it flies, white at first and then the code's green, fading out. */
const letterShader = {
  vertex: `
    uniform float tall;
    uniform float screen;
    uniform float time;
    attribute float seed;
    attribute float left;
    varying float vPick;
    varying float vLeft;
    void main() {
      vec4 view = modelViewMatrix * vec4(position, 1.0);
      vPick = floor(fract(seed + floor(time * (5.0 + seed * 9.0)) * 0.137) * 63.99);
      vLeft = left;
      gl_PointSize = left <= 0.0 ? 0.0 : tall * screen * projectionMatrix[1][1] * 0.5 / -view.z;
      gl_Position = projectionMatrix * view;
    }
  `,
  fragment: `
    uniform sampler2D letters;
    uniform vec3 ink;
    varying float vPick;
    varying float vLeft;
    void main() {
      vec2 within = vec2(gl_PointCoord.x, 1.0 - gl_PointCoord.y);
      vec2 sheet = (vec2(mod(vPick, 8.0), floor(vPick / 8.0)) + within) / 8.0;
      float letter = texture2D(letters, sheet).r;
      if (letter < 0.01) discard;
      float fresh = smoothstep(0.75, 1.0, vLeft);
      vec3 color = mix(ink, vec3(1.0), fresh) * letter * min(1.0, vLeft * 2.5) * (1.0 + fresh * 2.0);
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }
  `,
} as const;

/**
 * A pool of letters of code that fly out every way from a point, slow, sink and fade, each
 * changing as it goes, drawn from a sheet of `letters`. It's drawn only while some fly, after the
 * first frames, when it's drawn empty so its shader is ready. `dispose` frees it and the sheet.
 */
export const codeBurstOf = (letters: Texture, count: number) => {
  const positions = new Float32Array(count * 3).fill(-50);
  const velocities = new Float32Array(count * 3);
  const life = new Float32Array(count);
  const span = new Float32Array(count).fill(1);
  const left = new Float32Array(count);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('left', new BufferAttribute(left, 1));
  geometry.setAttribute(
    'seed',
    new BufferAttribute(Float32Array.from({ length: count }, Math.random), 1),
  );
  const uniforms = {
    letters: { value: letters },
    ink: { value: new Color('#35ff78') },
    tall: { value: flying.tall },
    screen: { value: 1000 },
    time: { value: 0 },
  };
  const points = new Points(
    geometry,
    new ShaderMaterial({
      uniforms,
      vertexShader: letterShader.vertex,
      fragmentShader: letterShader.fragment,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  points.frustumCulled = false;
  let next = 0;
  let frames = 0;

  return {
    points,
    emit: (at: Vector3, amount: number, speed: number) => {
      for (let index = 0; index < amount; index++) {
        const slot = next;
        next = (next + 1) % count;
        const turn = Math.random() * Math.PI * 2;
        const up = Math.random() * 2 - 1;
        const flat = Math.sqrt(1 - up * up);
        const fast = speed * (0.25 + Math.random() ** 2 * 0.95);
        positions[slot * 3] = at.x;
        positions[slot * 3 + 1] = at.y;
        positions[slot * 3 + 2] = at.z;
        velocities[slot * 3] = Math.cos(turn) * flat * fast;
        velocities[slot * 3 + 1] = up * fast;
        velocities[slot * 3 + 2] = Math.sin(turn) * flat * fast;
        span[slot] = flying.least + Math.random() * (flying.most - flying.least);
        life[slot] = span[slot] ?? 1;
      }
    },
    step: (seconds: number, time: number, screen: number) => {
      const keeps = flying.keeps ** seconds;
      let alive = false;

      for (let slot = 0; slot < count; slot++) {
        const lasts = life[slot] ?? 0;
        if (lasts <= 0) continue;

        alive = true;
        life[slot] = lasts - seconds;
        left[slot] = Math.max(0, (lasts - seconds) / (span[slot] ?? 1));

        for (let axis = 0; axis < 3; axis++) {
          const at = slot * 3 + axis;
          velocities[at] =
            (velocities[at] ?? 0) * keeps - (axis === 1 ? flying.falls * seconds : 0);
          positions[at] = (positions[at] ?? 0) + (velocities[at] ?? 0) * seconds;
        }
      }

      frames += 1;
      points.visible = alive || frames < 4;
      uniforms.time.value = time;
      uniforms.screen.value = screen;

      if (!alive) return;

      const [moved, fading] = [geometry.attributes['position'], geometry.attributes['left']];
      if (moved !== undefined) moved.needsUpdate = true;

      if (fading !== undefined) fading.needsUpdate = true;
    },
    dispose: () => {
      geometry.dispose();
      points.material.dispose();
      letters.dispose();
    },
  };
};
