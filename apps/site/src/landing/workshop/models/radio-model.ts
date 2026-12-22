import {
  BackSide,
  BoxGeometry,
  CylinderGeometry,
  Color,
  type Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
} from 'three';

import { canvasOf, textureOf } from '../kit/drawings';
import { tiled } from '../kit/surfaces';
import type { Spot } from '../kit/physics';
import {
  apart,
  bake,
  ball,
  box,
  cable,
  cylinder,
  crisp,
  everyFrame,
  groupOf,
  lampOf,
  type Materials,
  part,
  ring,
  rounded,
  spring,
  ventOf,
} from '../kit/parts';

/** The radio's sizes: its body, and its two speakers' radius and their middles across from its own. */
const size = { width: 0.5, height: 0.27, depth: 0.17, speaker: 0.082, apart: 0.15 } as const;

/**
 * The radio and the parts the scene moves: its two speaker cones, which thump with the sound when
 * it's on, its dial's window, lit while it plays, and its power lamp. `hit` is an unseen box a
 * little bigger than the radio, so a click near it still turns it on. `poke` sweeps its level
 * meter up and back, for a visitor's click.
 */
export interface RadioModel {
  readonly group: Group;
  readonly hit: Mesh;
  readonly cones: ReadonlyArray<Group>;
  readonly dial: MeshStandardMaterial;
  readonly lamp: MeshStandardMaterial;
  readonly poke: () => void;
}

/** The level meter's segments, left to right, and how long a poke's sweep runs, in seconds. */
const meter = { segments: 10, sweep: 0.9 } as const;

/** The backlit scale sits under glass. Its ink masks the amber light when the radio plays. */
const tunerOf = () => {
  const { canvas, context } = canvasOf(320, 144);
  const paper = context.createLinearGradient(0, 0, 0, 144);
  paper.addColorStop(0, '#7a6754');
  paper.addColorStop(0.4, '#ffe8b3');
  paper.addColorStop(1, '#e0b577');
  context.fillStyle = paper;
  context.fillRect(0, 0, 320, 144);
  context.fillStyle = '#261d1a';
  context.textAlign = 'center';
  context.font = 'bold 25px "IBM Plex Mono", monospace';

  for (let i = 0; i <= 20; i += 1) {
    const x = 26 + i * 13.4;
    const major = i % 5 === 0;
    context.fillRect(x - 1.5, 20, 3, major ? 48 : 25);

    if (major) context.fillText(String(88 + i), x, 104);
  }

  context.fillRect(15, 117, 290, 4);
  context.fillStyle = '#b12e16';
  context.fillRect(198, 0, 7, 144);
  const dial = lampOf();
  dial.map = textureOf(canvas, 4);
  dial.emissiveMap = dial.map;

  return crisp(dial);
};

interface RadioPlace extends Spot {
  readonly turn: number;
}

/**
 * Builds the radio where it stands, at `radio`: a gunmetal boombox with walnut cheeks on sprung
 * rubber feet, a dark face with a speaker each side in its aluminium ring, a dial's window between
 * them over a ten-segment level meter in the site's blue, with its lamp and two knobs, an
 * edge-lit line along its face, vents on top, a steel carry handle and its aerial raised at a
 * slant on a coiled lead. The meter follows the speakers' thump while it plays. What stays still
 * is baked; the cones are left to thump.
 */
export const radioModel = (materials: Materials, radio: RadioPlace): RadioModel => {
  const shell = new MeshPhysicalMaterial({
    ...materials.surfaces.enamel,
    color: '#293a4d',
    metalness: 0.55,
    roughness: 0.32,
    clearcoat: 0.8,
    clearcoatRoughness: 0.2,
  });
  const blue = materials.trim.emissive.clone();
  const segments = Array.from(
    { length: meter.segments },
    () =>
      new MeshStandardMaterial({
        color: '#0b0d0f',
        emissive: new Color(blue),
        emissiveIntensity: 0.1,
      }),
  );
  const [dial, lamp] = [tunerOf(), lampOf()];
  const paper = new MeshStandardMaterial({
    ...tiled(materials.surfaces.linen, 4, 1),
    color: '#646675',
    side: BackSide,
    roughness: 0.85,
  });
  const wood = new MeshStandardMaterial({
    ...materials.surfaces.walnut,
    color: '#efab68',
    roughness: 0.61,
  });
  const face = size.depth / 2;
  const middle = size.height / 2 + 0.03;
  const bars = segments.map((lit, index) =>
    part(box(0.006, 0.016, 0.004), lit, [
      (index - (meter.segments - 1) / 2) * 0.009,
      middle + 0.008,
      face + 0.009,
    ]),
  );
  const cones = [-1, 1].map((side) =>
    apart(
      bake(
        groupOf(
          [
            part(
              new CylinderGeometry(0.069, 0.024, 0.014, 36, 1, true),
              paper,
              [0, 0, 0.008],
              [Math.PI / 2, 0, 0],
            ),
            part(ring(0.028, 0.002), materials.copper, [0, 0, 0.003]),
            part(ring(0.055, 0.002), materials.graphite, [0, 0, 0.012]),
            part(ball(0.024), materials.graphite, [0, 0, 0.004]),
          ],
          [side * size.apart, middle, face + 0.007],
        ),
      ),
    ),
  );

  const group = groupOf(
    [
      ...[-1, 1].flatMap((sx) =>
        [-1, 1].map((sz) =>
          groupOf(
            [
              part(cylinder(0.022, 0.026, 0.012, 12), materials.rubber, [0, 0.006, 0]),
              part(spring(0.012, 0.004, 0.02, 4), materials.steel, [0, 0.022, 0]),
            ],
            [sx * (size.width / 2 - 0.05), 0, sz * (size.depth / 2 - 0.04)],
          ),
        ),
      ),
      part(rounded(size.width, size.height, size.depth, 0.045), shell, [0, middle, 0]),
      ...[-1, 1].map((side) =>
        part(rounded(0.02, size.height + 0.01, size.depth + 0.01, 0.008), wood, [
          side * (size.width / 2 - 0.004),
          middle,
          0,
        ]),
      ),
      part(box(size.width - 0.1, 0.004, 0.004), materials.trim, [
        0,
        middle - size.height / 2 + 0.03,
        face + 0.008,
      ]),
      groupOf(
        [ventOf(materials, 0.18, 0.08, 6)],
        [0, middle + size.height / 2 + 0.001, 0],
        [-Math.PI / 2, 0, 0],
      ),
      ...bars,
      part(rounded(size.width - 0.04, size.height - 0.05, 0.012, 0.02), materials.graphite, [
        0,
        middle,
        face,
      ]),
      ...[-1, 1].map((side) =>
        part(ring(size.speaker, 0.011), materials.aluminium, [
          side * size.apart,
          middle,
          face + 0.01,
        ]),
      ),
      ...[-1, 1].flatMap((side) => [
        part(ring(0.07, 0.008), materials.rubber, [side * size.apart, middle, face + 0.019]),
        part(ring(0.084, 0.002), materials.chrome, [side * size.apart, middle, face + 0.021]),
        part(ring(0.089, 0.003), materials.copper, [side * size.apart, middle, face + 0.018]),
        part(rounded(0.025, 0.015, 0.052, 0.004), materials.aluminium, [
          side * 0.15,
          size.height + 0.032,
          0,
        ]),
        part(box(0.003, 0.012, 0.002), materials.rubber, [
          side * 0.032,
          middle - 0.057,
          face + 0.022,
        ]),
      ]),
      ...cones,
      part(rounded(0.11, 0.06, 0.011, 0.005), materials.copper, [0, middle + 0.045, face + 0.006]),
      part(rounded(0.1, 0.05, 0.012, 0.01), dial, [0, middle + 0.045, face + 0.008]),
      part(ball(0.012), lamp, [0, middle - 0.02, face + 0.01]),
      ...[-1, 1].map((side) =>
        part(
          cylinder(0.016, 0.016, 0.02, 14),
          materials.aluminium,
          [side * 0.032, middle - 0.065, face + 0.012],
          [Math.PI / 2, 0, 0],
        ),
      ),
      ...[-1, 1].map((side) =>
        part(cylinder(0.01, 0.01, 0.09, 8), materials.steel, [side * 0.15, size.height + 0.07, 0]),
      ),
      part(
        cylinder(0.012, 0.012, 0.3, 8),
        materials.steel,
        [0, size.height + 0.115, 0],
        [0, 0, Math.PI / 2],
      ),
      part(rounded(0.186, 0.031, 0.038, 0.015), materials.leather, [0, size.height + 0.115, 0]),
      ...[-1, 1].map((side) =>
        part(
          cylinder(0.017, 0.017, 0.009, 12),
          materials.copper,
          [side * 0.094, size.height + 0.115, 0],
          [0, 0, Math.PI / 2],
        ),
      ),
      part(
        cylinder(0.005, 0.007, 0.42, 10),
        materials.steel,
        [size.width / 2 - 0.08, size.height + 0.2, -0.03],
        [-0.25, 0, -0.45],
      ),
      part(ball(0.012), materials.steel, [size.width / 2 + 0.011, size.height + 0.383, -0.077]),
      part(ball(0.015), materials.graphite, [size.width / 2 - 0.165, size.height + 0.04, 0.014]),
      part(
        cable(
          [
            [size.width / 2 - 0.1, size.height + 0.02, -0.05],
            [size.width / 2 - 0.04, size.height + 0.04, -0.07],
            [size.width / 2 - 0.165, size.height + 0.04, 0.012],
          ],
          0.005,
        ),
        materials.rubber,
      ),
    ],
    [radio.x, 0, radio.z],
  );
  group.rotation.y = radio.turn;
  const hit = new Mesh(
    new BoxGeometry(size.width + 0.3, size.height + 0.45, size.depth + 0.3),
    materials.glass,
  );
  hit.position.y = (size.height + 0.45) / 2;
  hit.visible = false;
  group.add(hit);

  let pokedAt = -10;
  const first = cones[0];
  const [driver] = bars;

  if (driver !== undefined) {
    everyFrame(driver, (time) => {
      const since = time - pokedAt;
      const sweep = since < meter.sweep ? Math.sin((since / meter.sweep) * Math.PI) : 0;
      const beat = first === undefined ? 0 : Math.max(0, (first.scale.z - 1) / 0.9);
      const level = Math.max(sweep, beat) * meter.segments;
      segments.forEach((lit, index) => {
        lit.emissiveIntensity = index < level ? 2.2 : 0.1;
      });
    });
  }

  return {
    group: bake(group),
    hit,
    cones,
    dial,
    lamp,
    poke: () => {
      pokedAt = performance.now() / 1000;
    },
  };
};
