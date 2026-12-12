import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  type CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  Points,
  PointsMaterial,
} from 'three';

import { canvasOf, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import { type Overlord, overlordOf } from './overlord-model';
import {
  apart,
  ball,
  box,
  cable,
  crisp,
  cylinder,
  glowOf,
  groupOf,
  type Materials,
  onePass,
  part,
  ring,
  rounded,
} from '../kit/parts';

/** A signal a caption or a number shows in: a problem, a warning, work going on, or all's well. */
export type Tone = 'conflict' | 'attention' | 'active' | 'done';

/** One of the line's numbers as the caption shows it: its value, or a dash until ci-doctor measured it, its label and its tone. */
export interface Metric {
  readonly value: string;
  readonly label: string;
  readonly tone: Tone;
}

/** What the caption over the workshop says: a line on where the story is, in its tone, and the line's numbers. */
export interface Caption {
  readonly tone: Tone;
  readonly title: string;
  readonly metrics: ReadonlyArray<Metric>;
}

/**
 * What ci-doctor's hologram shows: where the story is and the line's numbers; ci-doctor's score,
 * or null before it has measured the line; its plan, one cell for each skill but its own, those
 * done and those new code broke, by number from 1; and `blink`, which dims the status light so it
 * pulses while the line needs work.
 */
export interface Readout {
  readonly caption: Caption;
  readonly score: number | null;
  readonly planned: boolean;
  readonly done: ReadonlySet<number>;
  readonly broken: ReadonlySet<number>;
  readonly names: ReadonlyArray<string>;
  readonly blink: boolean;
}

/**
 * ci-doctor's console: its parts, set on the hub's top; the glass deck, for a crack laid over it;
 * the hologram, for the camera to frame; the overlord the hologram shows, for the scene to direct;
 * how it moves each frame, given the clock, how much ci-doctor works at it, 0 to 1, and the step,
 * 0 while the scene stands still; `show`, which lights the overlord's badge in the story's tone;
 * `poke`, a click's flourish; and `knock`, the hammer's glitch.
 */
export interface HoloConsole {
  readonly parts: ReadonlyArray<Object3D>;
  readonly glass: Mesh;
  readonly hologram: Object3D;
  readonly overlord: Overlord;
  readonly animate: (time: number, working: number, seconds: number) => void;
  readonly show: (readout: Readout) => void;
  readonly poke: () => void;
  readonly knock: () => void;
}

/** What the console is built with: the materials, the inks, and how sharp a canvas stays at a slant. */
export interface ConsoleKit {
  readonly materials: Materials;
  readonly inks: Inks;
  readonly anisotropy: number;
}

/**
 * The hologram's sizes, in the scene's units: how high the overlord's waist floats over the deck,
 * how large it stands, how far it leans back, in radians, so it faces a viewer looking down on it, and where its words show,
 * in front of its waist, with their plate's width and height.
 */
const holo = {
  waist: 0.46,
  scale: 1.25,
  lean: -0.38,
  words: { y: -0.05, out: 0.32, width: 0.9, height: 0.1 },
} as const;

/** Where the emitter stands on the deck, front to back, and its lens's radius. */
const emitter = { z: -0.14, lens: 0.13 } as const;

/** How long a click's flourish runs, and the hammer's glitch, its blackout and its reboot, in seconds. */
const timing = { poke: 1.1, glitch: 0.9, dark: 0.45, reboot: 0.5 } as const;

/** How many motes of light rise through the beam. */
const moteCount = 30;

/** When the hologram draws: its light, after the fire, its smoke and the lamps' beams, and before the robots' speech. */
const layering = { light: 9 } as const;

/** A tone as the hologram's ink. */
const toneInk = (inks: Inks, tone: Tone) => {
  switch (tone) {
    case 'conflict':
      return inks.conflict;
    case 'attention':
      return inks.attention;
    case 'active':
      return inks.primary;
    case 'done':
      return inks.done;
  }
};

/** Light, not paint: a material that adds its colour to what's behind it, seen from both sides, never shadowed. */
const lightOf = (map: CanvasTexture | null, color: string, opacity: number) =>
  new MeshBasicMaterial({
    map,
    color,
    transparent: true,
    opacity,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
    ...onePass,
    toneMapped: false,
  });

/** A steady number from a seed, between 0 and 1, so a drawn trace looks the same each time. */
const noise = (seed: number) => {
  const value = Math.sin(seed * 12.9898) * 43758.5453;

  return value - Math.floor(value);
};

/** The beam's picture: brightest at the lens, fading as it rises, with a few rays brighter than the rest. */
const beamPicture = (anisotropy: number) => {
  const { canvas, context } = canvasOf(128, 128);
  const fade = context.createLinearGradient(0, 0, 0, canvas.height);
  fade.addColorStop(0, 'rgba(255,255,255,0.12)');
  fade.addColorStop(1, 'rgba(255,255,255,0.75)');
  context.fillStyle = fade;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.globalCompositeOperation = 'lighter';

  for (let ray = 0; ray < 9; ray++) {
    context.globalAlpha = 0.15 + noise(ray) * 0.25;
    context.fillStyle = '#ffffff';
    context.fillRect(Math.floor(noise(ray + 20) * canvas.width), 0, 2, canvas.height);
  }

  context.globalAlpha = 1;
  context.globalCompositeOperation = 'source-over';

  return textureOf(canvas, anisotropy);
};

/**
 * The glass deck's face: dark glass printed with a touch panel lit in the site's blue, keys in
 * rows, two sliders, a dial and the controls' names.
 */
const drawDeck = (context: CanvasRenderingContext2D, inks: Inks) => {
  const { width, height } = context.canvas;
  context.fillStyle = '#05080b';
  context.fillRect(0, 0, width, height);
  context.fillStyle = inks.primary;
  context.globalAlpha = 0.06;

  for (let x = 0; x < width; x += 24) context.fillRect(x, 0, 1, height);

  context.globalAlpha = 1;
  context.strokeStyle = inks.primary;
  context.lineWidth = 3;

  for (let key = 0; key < 21; key++) {
    const [x, y] = [36 + (key % 7) * 62, 30 + Math.floor(key / 7) * 58];
    context.globalAlpha = 0.7;
    context.beginPath();
    context.roundRect(x, y, 50, 44, 8);
    context.stroke();
    context.globalAlpha = noise(key) > 0.7 ? 0.45 : 0.08;
    context.fillStyle = inks.primary;
    context.fill();
  }

  [0, 1].forEach((row) => {
    const y = 64 + row * 92;
    context.globalAlpha = 0.5;
    context.fillRect(500, y - 2, 230, 4);
    context.globalAlpha = 1;
    context.shadowColor = inks.primary;
    context.shadowBlur = 14;
    context.fillRect(500 + (row === 0 ? 150 : 70), y - 14, 16, 28);
    context.shadowBlur = 0;
  });

  context.globalAlpha = 0.6;
  context.beginPath();
  context.arc(850, height / 2, 70, 0, Math.PI * 2);
  context.stroke();
  context.globalAlpha = 1;
  context.lineWidth = 8;
  context.shadowColor = inks.primary;
  context.shadowBlur = 12;
  context.beginPath();
  context.arc(850, height / 2, 70, -Math.PI / 2, Math.PI * 0.4);
  context.stroke();
  context.shadowBlur = 0;
  context.beginPath();
  context.arc(850, height / 2, 14, 0, Math.PI * 2);
  context.fill();

  context.globalAlpha = 0.85;
  context.font = `600 18px ${inks.mono}`;
  context.textBaseline = 'middle';
  ['MEASURE', 'PLAN', 'SHIP'].forEach((word, index) => {
    context.fillText(word, 960, 50 + index * 60);
  });
  context.globalAlpha = 1;
};

/**
 * Builds ci-doctor's console on the hub's top, about the top's middle: an emitter, a machined ring
 * round a glowing lens with a ring of LEDs turning in it and three prongs leaning in over it,
 * casting a beam of light up into the hologram: the overlord, standing in the beam from the waist
 * up, its words typing out on a plate in front of it, motes of light rising round it. Behind on the
 * left, a small robot arm tends it, its tool's beam reaching into the light. In front, a glass
 * touch deck. A click brightens the hologram, sweeps a light along the deck, flares the prongs and
 * prompts the overlord to reply; the hammer glitches the hologram, which tears, blacks out to a line and
 * unfolds again.
 */
export const consoleOf = ({ materials, inks, anisotropy }: ConsoleKit): HoloConsole => {
  const beamLight = lightOf(beamPicture(anisotropy), inks.primary, 0.55);
  const lens = new MeshStandardMaterial({
    color: '#0b1220',
    emissive: inks.primary,
    emissiveIntensity: 1.4,
    roughness: 0.1,
    metalness: 0.4,
  });
  const tips = new MeshStandardMaterial({
    color: '#0b1220',
    emissive: inks.primary,
    emissiveIntensity: 1.6,
  });
  const motes = new PointsMaterial({
    color: inks.primary,
    size: 0.016,
    transparent: true,
    opacity: 0.9,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });

  const lord = overlordOf(
    inks,
    anisotropy,
    new PlaneGeometry(holo.words.width / holo.scale, holo.words.height / holo.scale),
  );
  lord.words.position.set(0, holo.words.y / holo.scale, holo.words.out / holo.scale);
  const stage = groupOf([lord.figure, lord.words]);
  stage.scale.setScalar(holo.scale);
  const hologram = apart(groupOf([stage], [0, holo.waist, emitter.z], [holo.lean, 0, 0]));
  [lord.figure, lord.words, lord.bolt].forEach((each) => {
    each.renderOrder = layering.light;
  });

  const beamHeight = holo.waist + 0.06;
  const beam = new Mesh(
    new CylinderGeometry(0.2, emitter.lens, beamHeight, 32, 1, true),
    beamLight,
  );
  beam.position.set(0, 0.04 + beamHeight / 2, emitter.z);
  beam.scale.z = 0.7;
  const flare = glowOf(0.5, 0.5, inks.primary, 0.9, 0.2);
  flare.rotation.x = -Math.PI / 2;
  flare.position.set(0, 0.043, emitter.z);

  const spots = new Float32Array(moteCount * 3);
  const dust = new BufferGeometry();
  dust.setAttribute('position', new BufferAttribute(spots, 3));
  const rising = new Points(dust, motes);
  rising.frustumCulled = false;
  const leds = apart(
    groupOf(
      Array.from({ length: 18 }, (_, index) => {
        const angle = (index / 18) * Math.PI * 2;

        return part(
          box(0.012, 0.006, 0.022),
          materials.trim,
          [Math.sin(angle) * 0.2, 0, Math.cos(angle) * 0.2],
          [0, angle, 0],
        );
      }),
      [0, 0.033, emitter.z],
    ),
  );
  const prongs = [0, 1, 2].map((index) => {
    const angle = Math.PI + (index * Math.PI * 2) / 3;
    const lean = groupOf(
      [
        part(rounded(0.04, 0.15, 0.05, 0.012), materials.graphite, [0, 0.075, 0]),
        part(box(0.006, 0.11, 0.054), materials.trim, [0, 0.075, 0]),
        part(ball(0.014), tips, [0, 0.158, 0]),
      ],
      [0, 0, 0],
      [-0.42, 0, 0],
    );

    return groupOf(
      [
        part(cylinder(0.018, 0.018, 0.05, 12), materials.steel, [0, 0, 0], [0, 0, Math.PI / 2]),
        lean,
      ],
      [Math.sin(angle) * 0.245, 0.04, emitter.z + Math.cos(angle) * 0.245],
      [0, angle, 0],
    );
  });

  const toolBeam = new Mesh(
    new CylinderGeometry(0.0015, 0.005, 0.36, 6, 1, true),
    lightOf(null, inks.primary, 0.8),
  );
  toolBeam.position.y = 0.06 + 0.18;
  const wrist = groupOf(
    [
      part(cylinder(0.022, 0.03, 0.05, 14), materials.steel, [0, 0.025, 0]),
      part(cylinder(0.012, 0.012, 0.012, 12), tips, [0, 0.056, 0]),
      toolBeam,
    ],
    [0, 0.18, 0],
  );
  const elbow = groupOf(
    [
      part(cylinder(0.026, 0.026, 0.05, 16), materials.steel, [0, 0, 0], [Math.PI / 2, 0, 0]),
      part(rounded(0.032, 0.18, 0.032, 0.008), materials.graphite, [0, 0.09, 0]),
      part(box(0.034, 0.12, 0.004), materials.trim, [0, 0.09, 0.017]),
      wrist,
    ],
    [0, 0.24, 0],
  );
  const shoulder = groupOf(
    [
      part(cylinder(0.03, 0.03, 0.07, 16), materials.steel, [0, 0, 0], [Math.PI / 2, 0, 0]),
      part(rounded(0.042, 0.24, 0.042, 0.01), materials.aluminium, [0, 0.12, 0]),
      part(
        cable(
          [
            [0.03, 0.02, 0.0],
            [0.04, 0.14, 0.01],
            [0.03, 0.24, 0.0],
          ],
          0.006,
        ),
        materials.rubber,
      ),
      elbow,
    ],
    [0, 0.07, 0],
  );
  const swivel = apart(
    groupOf(
      [part(rounded(0.09, 0.06, 0.09, 0.02), materials.graphite, [0, 0.03, 0]), shoulder],
      [-0.66, 0.03, -0.3],
    ),
  );

  const glassFace = canvasOf(1024, 220);
  drawDeck(glassFace.context, inks);
  const glassTexture = textureOf(glassFace.canvas, anisotropy);
  const glassMaterial = crisp(
    new MeshStandardMaterial({
      map: glassTexture,
      emissiveMap: glassTexture,
      emissive: '#ffffff',
      emissiveIntensity: 0.8,
      roughness: 0.08,
      metalness: 0.4,
    }),
  );
  const glass = apart(
    part(new PlaneGeometry(0.95, 0.2), glassMaterial, [-0.06, 0.0315, 0.28], [-Math.PI / 2, 0, 0]),
  );
  const sweep = glowOf(0.16, 0.22, inks.primary, 0, 0.45);
  sweep.rotation.x = -Math.PI / 2;
  sweep.position.set(0, 0.034, 0.28);

  const sweepInk = new Color(inks.primary);
  const glows: ReadonlyArray<readonly [MeshBasicMaterial | PointsMaterial, number]> = [
    [beamLight, 0.55],
    [motes, 0.9],
  ];
  let pokedAt = -10;
  let knockedAt = -10;
  let poked = false;
  let knocked = false;

  return {
    parts: [
      part(cylinder(0.24, 0.27, 0.03, 40), materials.graphite, [0, 0.015, emitter.z]),
      part(cylinder(0.21, 0.21, 0.008, 40), materials.aluminium, [0, 0.033, emitter.z]),
      part(cylinder(emitter.lens, emitter.lens, 0.01, 40), lens, [0, 0.036, emitter.z]),
      part(
        ring(emitter.lens + 0.006, 0.006),
        materials.copper,
        [0, 0.038, emitter.z],
        [Math.PI / 2, 0, 0],
      ),
      part(
        ring(emitter.lens + 0.036, 0.003),
        materials.graphite,
        [0, 0.037, emitter.z],
        [Math.PI / 2, 0, 0],
      ),
      leds,
      ...prongs,
      flare,
      beam,
      rising,
      hologram,
      apart(lord.bolt),
      part(cylinder(0.065, 0.075, 0.03, 20), materials.graphite, [-0.66, 0.015, -0.3]),
      part(cylinder(0.068, 0.068, 0.006, 20), materials.trim, [-0.66, 0.031, -0.3]),
      swivel,
      part(rounded(1.01, 0.022, 0.26, 0.01), materials.steel, [-0.06, 0.011, 0.28]),
      part(rounded(1.0, 0.03, 0.25, 0.01), materials.graphite, [-0.06, 0.015, 0.28]),
      glass,
      sweep,
    ],
    glass,
    hologram,
    overlord: lord.overlord,
    animate: (time, working, seconds) => {
      if (poked) {
        pokedAt = time;
        poked = false;
      }

      if (knocked) {
        knockedAt = time;
        knocked = false;
      }

      const sincePoke = time - pokedAt;
      const flourish = sincePoke >= 0 && sincePoke < timing.poke ? 1 - sincePoke / timing.poke : 0;
      const sinceKnock = time - knockedAt;
      const tearing = sinceKnock >= 0 && sinceKnock < timing.glitch;
      const dark = sinceKnock >= timing.glitch && sinceKnock < timing.glitch + timing.dark;
      const unfolding = Math.min(
        1,
        Math.max(0, (sinceKnock - timing.glitch - timing.dark) / timing.reboot),
      );
      const power = dark ? 0 : 1;

      const shimmer = 0.93 + 0.07 * Math.sin(time * 37) * Math.sin(time * 11.3);
      const drop = tearing && Math.random() < 0.35 ? 0.15 : 1;
      const bright = (1 + working * 0.2 + flourish * 0.35) * shimmer * drop * power;
      glows.forEach(([material, base]) => {
        material.opacity = base * bright;
      });
      hologram.position.x = tearing && Math.random() < 0.3 ? (Math.random() - 0.5) * 0.08 : 0;
      hologram.scale.y = dark
        ? 0.02
        : 0.02 +
          0.98 * (sinceKnock < timing.glitch ? 1 : unfolding * unfolding * (3 - 2 * unfolding));
      hologram.visible = !dark || Math.sin(time * 60) > 0;
      lord.animate(time, seconds, { strength: bright, red: tearing ? 0.7 : 0, lit: power > 0 });

      leds.rotation.y = time * (0.8 + working);
      tips.emissiveIntensity = 1.4 + flourish * 3 + Math.sin(time * 4) * 0.3;
      lens.emissiveIntensity = (1.2 + Math.sin(time * 2.3) * 0.2 + flourish) * power;

      for (let index = 0; index < moteCount; index++) {
        const seed = noise(index + 1);
        const share = (time * (0.22 + working * 0.2) + seed) % 1;
        const spread = emitter.lens * 0.8 + share * 0.25;
        spots[index * 3] = Math.sin(seed * 40) * spread;
        spots[index * 3 + 1] = 0.05 + share * (holo.waist + 0.5);
        spots[index * 3 + 2] = emitter.z + Math.cos(seed * 31) * spread * 0.6;
      }

      dust.getAttribute('position').needsUpdate = true;

      swivel.rotation.y = 0.35 + Math.sin(time * 0.4) * 0.25 * (0.5 + working);
      shoulder.rotation.z = -0.35 + Math.sin(time * 0.7) * 0.08 * (0.5 + working) - flourish * 0.15;
      elbow.rotation.z = -0.95 + Math.sin(time * 0.9 + 1) * 0.12 * (0.5 + working);
      wrist.rotation.z = Math.sin(time * 1.3) * 0.2;

      sweep.position.x = -0.52 + (1 - flourish) * 0.95;
      sweep.material.color.copy(sweepInk).multiplyScalar(flourish * 1.4);
    },
    show: (readout) => {
      lord.badge(toneInk(inks, readout.caption.tone), readout.blink);
    },
    poke: () => {
      poked = true;
      lord.poke();
    },
    knock: () => {
      knocked = true;
    },
  };
};
