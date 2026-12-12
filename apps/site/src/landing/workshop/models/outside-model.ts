import { Color, RepeatWrapping, ShaderMaterial, type Texture } from 'three';

import { canvasOf, textureOf } from '../kit/drawings';

/**
 * How far out the view through the windows lies behind the back wall, in the workshop's units:
 * the near rooftops, the far ones and the sky, so each shifts less than the last as the camera
 * moves, and all the windows look out on one city; and how far across, out there, the drawings of
 * the clouds and the rooftops run before they repeat.
 */
export const far = { near: 14, farther: 26, sky: 40, span: 40 } as const;

/**
 * How the clouds go: how fast they drift across the sky, in its units a second; how much one over
 * the sun dims the daylight, from 0 not at all to 1 out; and how high in the windows, from their
 * foot at 0 to their head at 1, the line to the sun crosses the clouds.
 */
export const clouds = { speed: 0.12, dims: 0.45, sunAt: 0.82 } as const;

/**
 * The plane that crosses the sky now and then: how long until the next, in seconds, at least
 * `every` and up to `more` past that; how fast it flies, in the sky's units a second; from where to
 * where across the sky; and how high in the windows it flies, from their foot at 0 to their head at 1.
 */
const flights = {
  every: 40,
  more: 50,
  speed: 0.9,
  from: -18,
  to: 22,
  low: 0.52,
  high: 0.62,
} as const;

/** The sky's colours, high, low and at the horizon, by day and by night. */
const skies = {
  day: ['#2f6fc8', '#6fa6e4', '#c4d8ea'],
  night: ['#0b1630', '#1a2f57', '#22355c'],
} as const;

/** The view through the windows and what the scene changes on it. */
export interface Outside {
  /** The windows' glass, all of them at once: one shader drawing the city out past the wall. */
  readonly material: ShaderMaterial;
  /** The clouds' drawing, which the sunlight's shafts read, to dim as a cloud passes the sun. */
  readonly clouds: Texture;
  /** How far the clouds have drifted, across their drawing from 0 to 1, as a uniform the shafts share. */
  readonly drift: { value: number };
  /** Moves the sky on a frame: the clouds drift, a plane crosses now and then, and windows out there light and go dark. */
  readonly step: (seconds: number) => void;
  /** Shows the view by day, at 1, or by night, at 0. */
  readonly light: (day: number) => void;
  /** How much cloud covers the sun now, as seen from the windows at `across` on the wall, on average: 0 clear to 1 covered. */
  readonly cover: (across: ReadonlyArray<number>) => number;
}

/** A random source that gives the same numbers from the same seed, so the city looks the same each visit. */
const seededOf = (seed: number) => {
  let state = seed;

  return () => {
    state = (state * 16807) % 2147483647;

    return state / 2147483647;
  };
};

/**
 * Draws the clouds: soft banks of white puffs strung across a strip that repeats, high in the sky,
 * over where the plane flies, with clear sky between them.
 */
const cloudsDrawn = () => {
  const { canvas, context } = canvasOf(512, 128);
  const random = seededOf(5);
  const banks = 7;

  for (let bank = 0; bank < banks; bank++) {
    const x = (bank + random() * 0.6) * (512 / banks);
    const y = 12 + random() * 26;
    const puffs = 5 + Math.floor(random() * 6);

    for (let puff = 0; puff < puffs; puff++) {
      const [px, py, radius] = [
        x + (random() - 0.5) * 64,
        y + (random() - 0.5) * 14,
        9 + random() * 15,
      ];

      [-512, 0, 512].forEach((wrap) => {
        const glow = context.createRadialGradient(px + wrap, py, 0, px + wrap, py, radius);
        glow.addColorStop(0, 'rgba(255,255,255,0.55)');
        glow.addColorStop(0.6, 'rgba(255,255,255,0.3)');
        glow.addColorStop(1, 'rgba(255,255,255,0)');
        context.save();
        context.translate(px + wrap, py);
        context.scale(1, 1.4);
        context.translate(-px - wrap, -py);
        context.fillStyle = glow;
        context.fillRect(px + wrap - radius, py - radius, radius * 2, radius * 2);
        context.restore();
      });
    }
  }

  return { canvas, density: context.getImageData(0, 0, 512, 128).data };
};

/**
 * Draws the rooftops: a strip of buildings that repeats, each its own height and shade in the red
 * channel, some with a mast, a water tank or a stepped top, solid where a building stands and
 * clear above.
 */
const rooftopsDrawn = () => {
  const { canvas, context } = canvasOf(2048, 128);
  const random = seededOf(11);
  let x = 0;

  while (x < 2048) {
    const wide = 16 + random() * 34;
    const tall = 128 * (0.14 + random() * 0.3);
    const shade = Math.round(150 + random() * 105);
    context.fillStyle = `rgb(${shade},0,0)`;
    context.fillRect(x, 128 - tall, Math.min(wide, 2048 - x), tall);

    const top = random();
    if (top < 0.18) context.fillRect(x + wide * 0.45, 128 - tall - 14, 1.5, 14);
    else if (top < 0.32) context.fillRect(x + wide * 0.2, 128 - tall - 6, 8, 6);
    else if (top < 0.5) context.fillRect(x + wide * 0.25, 128 - tall - 7, wide * 0.5, 7);

    x += wide + 1;
  }

  return canvas;
};

/** The view's own shader, drawing each window's glass from where the camera looks through it. */
const vertexShader = `
  varying vec3 spot;
  varying vec2 place;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    spot = world.xyz;
    place = uv;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

/**
 * Looks out through the glass at a point: finds how the line from the camera slants across and
 * down, and so where it meets the near rooftops, the far ones and the sky behind them. Draws the
 * sky's colour by height, stars by night, the clouds, the plane and its trail in front of them,
 * the far rooftops hazy and the near ones with windows lit by night that come on and go off, and a faint
 * sheen across the glass.
 */
const fragmentShader = `
  uniform float day;
  uniform float time;
  uniform float drift;
  uniform vec4 plane;
  uniform sampler2D clouds;
  uniform sampler2D rooftops;
  uniform vec3 dayHigh;
  uniform vec3 dayLow;
  uniform vec3 dayHorizon;
  uniform vec3 nightHigh;
  uniform vec3 nightLow;
  uniform vec3 nightHorizon;
  varying vec3 spot;
  varying vec2 place;

  float hash(vec2 at) {
    return fract(sin(dot(at, vec2(127.1, 311.7))) * 43758.5453);
  }

  void main() {
    vec3 look = spot - cameraPosition;
    float depth = max(-look.z, 0.05);
    float slope = look.x / depth;
    float steep = clamp(look.y / depth + 0.5, -0.6, 0.6);
    float skyX = spot.x + slope * ${far.sky.toFixed(1)};
    float nearX = spot.x + slope * ${far.near.toFixed(1)};
    float fartherX = spot.x + slope * ${far.farther.toFixed(1)};
    float skyV = place.y - steep * 0.08;
    float cityV = place.y + steep * 0.3;

    vec3 high = mix(nightHigh, dayHigh, day);
    vec3 low = mix(nightLow, dayLow, day);
    vec3 horizon = mix(nightHorizon, dayHorizon, day);
    vec3 color = mix(horizon, low, smoothstep(0.0, 0.75, skyV));
    color = mix(color, high, smoothstep(0.75, 1.0, skyV));

    vec2 star = vec2(skyX * 3.0, skyV * 9.0);
    float twinkle = 0.7 + 0.3 * sin(time * 1.7 + hash(floor(star)) * 40.0);
    float lit = step(0.93, hash(floor(star))) * (1.0 - smoothstep(0.05, 0.2, length(fract(star) - 0.5)));
    color += vec3(0.75, 0.8, 1.0) * lit * twinkle * (1.0 - day) * 0.8;

    float cloud = texture2D(clouds, vec2(skyX / ${far.span.toFixed(1)} + drift, skyV)).a;
    vec3 cloudColor = mix(vec3(0.07, 0.09, 0.15), mix(vec3(0.74, 0.78, 0.85), vec3(1.0), cloud), day);
    color = mix(color, cloudColor, min(1.0, cloud * 1.3) * mix(0.75, 0.9, day));

    vec2 at = vec2(skyX, skyV * 3.5) - vec2(plane.x, plane.y * 3.5);
    float along = at.x * plane.z;
    float body = 1.0 - smoothstep(0.05, 0.1, abs(at.y) + max(abs(along) - 0.26, 0.0));
    float wide = 0.08 - along * 0.025;
    float trail = (1.0 - smoothstep(wide * 0.3, wide, abs(at.y))) * step(along, -0.3) * exp(along * 0.3);
    color = mix(color, vec3(1.0), trail * 0.75 * day * plane.w);
    color = mix(color, mix(vec3(0.02, 0.03, 0.05), vec3(0.22, 0.25, 0.3), day), body * plane.w);
    float blink = step(0.7, fract(time * 1.1)) * (1.0 - smoothstep(0.0, 0.09, length(at)));
    color += vec3(1.0, 0.3, 0.25) * blink * plane.w * (1.0 - day) * 2.0;

    vec4 farther = texture2D(rooftops, vec2(fartherX / ${far.span.toFixed(1)} + 0.43, cityV * 1.4 - 0.02));
    vec3 hazy = mix(mix(vec3(0.012, 0.018, 0.035), vec3(0.2, 0.25, 0.33), day), horizon, 0.45);
    color = mix(color, hazy * (0.85 + 0.3 * farther.r), smoothstep(0.4, 0.6, farther.a));

    vec4 near = texture2D(rooftops, vec2(nearX / ${far.span.toFixed(1)}, cityV));
    vec3 block = mix(vec3(0.004, 0.006, 0.012), vec3(0.1, 0.13, 0.19), day) * (0.7 + 0.5 * near.r);
    vec2 cell = vec2(nearX * 7.0, cityV * 18.0);
    vec2 id = floor(cell);
    vec2 inside = fract(cell);
    float pane = step(0.3, inside.x) * step(inside.x, 0.75) * step(0.3, inside.y) * step(inside.y, 0.72);
    float seed = hash(id);
    float period = 14.0 + seed * 40.0;
    float on = step(hash(id + floor(time / period + seed)), 0.38);
    vec3 lamp = mix(vec3(1.0, 0.68, 0.34), vec3(0.49, 0.75, 1.0), step(0.74, hash(id + 17.0)));
    vec3 windows = mix(lamp * on * (0.6 + 0.4 * seed), block * (0.63 + 0.22 * seed), day);
    float solid = smoothstep(0.4, 0.6, near.a);
    color = mix(color, mix(block, windows, pane), solid);

    float edge = min(min(place.x, 1.0 - place.x), min(place.y, 1.0 - place.y));
    color *= mix(0.8, 1.0, smoothstep(0.0, 0.08, edge));
    // The twin reflections slide with the viewing angle. Glass catches more light at a slant.
    float sweep = place.x * 0.55 + place.y * 0.45 + slope * 0.14;
    float sheen = smoothstep(0.42, 0.5, sweep) * (1.0 - smoothstep(0.5, 0.62, sweep));
    sheen += 0.4 * (1.0 - smoothstep(0.006, 0.023, abs(sweep - 0.64)));
    float grazing = pow(1.0 - abs(normalize(look).z), 3.0);
    color += vec3(0.69, 0.86, 1.0) * (sheen + grazing) * mix(0.023, 0.12, day);

    gl_FragColor = vec4(color * mix(0.55, 0.85, day), 1.0);
  }
`;

/**
 * Makes the view out of the windows: one city out past the back wall, seen through every window
 * from wherever the camera stands, the near rooftops shifting more than the far ones and the sky
 * least. Clouds drift across it, now and then a plane crosses, trailing white by day and blinking
 * by night, and by night the city's windows light and go dark one by one. `sunward` is how far
 * across the line to the sun runs for each unit it runs back, for which cloud covers it.
 */
export const outsideOf = (anisotropy: number, sunward: number): Outside => {
  const drawn = cloudsDrawn();
  const cloudTexture = textureOf(drawn.canvas, anisotropy);
  cloudTexture.wrapS = RepeatWrapping;
  const rooftops = textureOf(rooftopsDrawn(), anisotropy);
  rooftops.wrapS = RepeatWrapping;
  const drift = { value: 0 };
  const time = { value: 0 };
  const plane = { x: 0, y: 0.8, heading: 1, flying: false, wait: 8 };
  const uniforms = {
    day: { value: 1 },
    time,
    drift,
    plane: { value: [0, 0, 1, 0] },
    clouds: { value: cloudTexture },
    rooftops: { value: rooftops },
    dayHigh: { value: new Color(skies.day[0]) },
    dayLow: { value: new Color(skies.day[1]) },
    dayHorizon: { value: new Color(skies.day[2]) },
    nightHigh: { value: new Color(skies.night[0]) },
    nightLow: { value: new Color(skies.night[1]) },
    nightHorizon: { value: new Color(skies.night[2]) },
  };
  const material = new ShaderMaterial({ uniforms, vertexShader, fragmentShader });

  const densityAt = (across: number, high: number) => {
    const x = ((across % 1) + 1) % 1;
    const column = x * 512;
    const row = Math.min(127, Math.max(0, Math.round((1 - high) * 127)));
    const [left, share] = [Math.floor(column), column - Math.floor(column)];
    const at = (spot: number) => (drawn.density[(row * 512 + (spot % 512)) * 4 + 3] ?? 0) / 255;

    return at(left) * (1 - share) + at(left + 1) * share;
  };

  return {
    material,
    clouds: cloudTexture,
    drift,
    step: (seconds) => {
      time.value += seconds;
      drift.value = (drift.value + (clouds.speed / far.span) * seconds) % 1;

      if (!plane.flying) {
        plane.wait -= seconds;

        if (plane.wait <= 0) {
          plane.heading = Math.random() < 0.5 ? -1 : 1;
          plane.x = plane.heading > 0 ? flights.from : flights.to;
          plane.y = flights.low + Math.random() * (flights.high - flights.low);
          plane.flying = true;
        }
      } else {
        plane.x += plane.heading * flights.speed * seconds;

        if (plane.x < flights.from || plane.x > flights.to) {
          plane.flying = false;
          plane.wait = flights.every + Math.random() * flights.more;
        }
      }

      uniforms.plane.value = [plane.x, plane.y, plane.heading, plane.flying ? 1 : 0];
    },
    light: (day) => {
      uniforms.day.value = day;
    },
    cover: (across) =>
      across.reduce(
        (sum, x) =>
          sum +
          Math.min(
            1,
            densityAt((x + sunward * far.sky) / far.span + drift.value, clouds.sunAt) * 1.3,
          ),
        0,
      ) / Math.max(1, across.length),
  };
};
