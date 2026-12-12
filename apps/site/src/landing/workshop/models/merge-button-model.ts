import {
  CylinderGeometry,
  type Group,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  RepeatWrapping,
  LatheGeometry,
  RingGeometry,
  Vector2,
} from 'three';

import { canvasOf, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import {
  bake,
  box,
  cylinder,
  glowOf,
  groupOf,
  type Materials,
  part,
  ring,
  rounded,
  spring,
} from '../kit/parts';

/** The merge button and what the scene moves on it: `press` pushes its cap down and lights it, 0 up and dark to 1 down and lit. */
export interface MergeButtonModel {
  readonly group: Group;
  readonly cap: Object3D;
  readonly press: (share: number) => void;
}

/** The button's sizes: how tall its pedestal stands, its cap's radius, and how far a press pushes the cap down. */
const button = { high: 0.62, cap: 0.082, travel: 0.038 } as const;

/** The red the cap glows when pressed. */
const capRed = '#ff2a1a';

/** A band of yellow and black hazard stripes, slanted, to wrap round a collar. */
const hazardOf = (materials: Materials) => {
  const { canvas, context } = canvasOf(256, 32);
  context.fillStyle = '#f2b51b';
  context.fillRect(0, 0, 256, 32);
  context.fillStyle = '#16181a';

  for (let x = -32; x < 256 + 32; x += 32) {
    context.beginPath();
    context.moveTo(x, 32);
    context.lineTo(x + 16, 32);
    context.lineTo(x + 32, 0);
    context.lineTo(x + 16, 0);
    context.closePath();
    context.fill();
  }

  const texture = textureOf(canvas, 4);
  texture.wrapS = RepeatWrapping;
  texture.repeat.set(3, 1);

  return new MeshStandardMaterial({
    ...materials.surfaces.enamel,
    map: texture,
    roughness: 0.5,
    metalness: 0.1,
  });
};

/** The pedestal's label: MERGE in bold white on dark glass, between two red ticks. */
const labelOf = (inks: Inks) => {
  const { canvas, context } = canvasOf(256, 96);
  context.fillStyle = '#0b0d0f';
  context.fillRect(0, 0, 256, 96);
  context.strokeStyle = 'rgba(255,255,255,0.35)';
  context.lineWidth = 3;
  context.strokeRect(6, 6, 244, 84);
  context.fillStyle = capRed;
  context.fillRect(18, 40, 18, 16);
  context.fillRect(220, 40, 18, 16);
  context.fillStyle = '#f4f4f0';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `800 46px ${inks.sans}`;
  context.fillText('MERGE', 128, 50);

  const texture = textureOf(canvas, 4);

  return new MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: '#ffffff',
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
};

/**
 * Builds the merge button, its foot on the origin, facing +z: a red mushroom cap on a short
 * graphite pedestal, a yellow and black hazard collar round the cap's guard, an edge-lit ring
 * under the cap, steel joints, a MERGE label on the pedestal's front and a heavy base plate
 * bolted down. `press(1)` pushes the cap down and lights it red; `press(0)` lets it back up.
 */
export const mergeButtonModel = (materials: Materials, inks: Inks): MergeButtonModel => {
  const red = new MeshPhysicalMaterial({
    ...materials.surfaces.enamel,
    color: '#c81e1e',
    emissive: capRed,
    emissiveIntensity: 0.15,
    roughness: 0.22,
    clearcoat: 1,
    clearcoatRoughness: 0.08,
  });
  const { high, travel } = button;
  const glow = glowOf(0.34, 0.34, capRed, 0, 0.5);
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.02;
  const cap = groupOf(
    [
      part(cylinder(0.04, 0.044, 0.04, 24), materials.graphite, [0, 0.02, 0]),
      part(
        new LatheGeometry(
          [
            new Vector2(0.048, 0.019),
            new Vector2(0.076, 0.024),
            new Vector2(button.cap, 0.033),
            new Vector2(button.cap, 0.066),
            new Vector2(0.079, 0.074),
            new Vector2(0.069, 0.079),
            new Vector2(0, 0.079),
          ],
          40,
        ),
        red,
      ),
      part(ring(button.cap, 0.002), materials.graphite, [0, 0.038, 0], [Math.PI / 2, 0, 0]),
      // Two lanes converge at the centre of the button.
      ...[-1, 1].flatMap((side) => [
        part(
          new RingGeometry(0.007, 0.012, 16),
          materials.shell,
          [side * 0.03, 0.08, -0.026],
          [-Math.PI / 2, 0, 0],
        ),
        part(
          box(0.008, 0.002, 0.036),
          materials.shell,
          [side * 0.013, 0.08, -0.006],
          [0, -side * 0.94, 0],
        ),
      ]),
      part(box(0.009, 0.002, 0.023), materials.shell, [0, 0.08, 0.014]),
      part(
        new RingGeometry(0.007, 0.012, 16),
        materials.shell,
        [0, 0.08, 0.034],
        [-Math.PI / 2, 0, 0],
      ),
      glow,
    ],
    [0, high + 0.05, 0],
  );
  cap.scale.set(1, 0.85, 1);

  const group = groupOf([
    part(rounded(0.32, 0.03, 0.32, 0.012), materials.graphite, [0, 0.015, 0]),
    part(rounded(0.271, 0.012, 0.271, 0.006), materials.steel, [0, 0.032, 0]),
    part(cylinder(0.104, 0.116, 0.016, 24), materials.graphite, [0, 0.045, 0]),
    part(ring(0.09, 0.004), materials.amber, [0, 0.056, 0], [Math.PI / 2, 0, 0]),
    part(spring(0.061, 0.008, 0.093, 5), materials.copper, [0, 0.088, 0]),
    part(cylinder(0.081, 0.073, 0.031, 24), materials.aluminium, [0, 0.197, 0]),
    part(cylinder(0.075, 0.075, 0.251, 12), materials.steel, [0, 0.338, 0]),
    part(cylinder(0.08, 0.082, 0.024, 24), materials.graphite, [0, 0.468, 0]),
    part(cylinder(0.069, 0.069, 0.018, 24), materials.amber, [0, 0.52, 0]),
    ...[-1, 1].map((side) =>
      part(rounded(0.014, 0.203, 0.015, 0.005), materials.copper, [side * 0.071, 0.339, 0.017]),
    ),
    ...[-1, 1].flatMap((x) =>
      [-1, 1].map((z) =>
        part(cylinder(0.012, 0.012, 0.012, 8), materials.steel, [x * 0.13, 0.036, z * 0.13]),
      ),
    ),
    part(cylinder(0.07, 0.08, 0.05, 24), materials.steel, [0, 0.055, 0]),
    part(cylinder(0.05, 0.056, high - 0.12, 24), materials.graphite, [
      0,
      0.08 + (high - 0.12) / 2,
      0,
    ]),
    part(rounded(0.185, 0.113, 0.048, 0.011), materials.graphite, [0, high * 0.55, 0.068]),
    part(rounded(0.163, 0.08, 0.009, 0.003), labelOf(inks), [0, high * 0.55, 0.093]),
    ...[-1, 1].map((side) =>
      part(
        box(0.045, 0.009, 0.009),
        materials.trim,
        [0.017 * side, 0.251, 0.077],
        [0, 0, side * 0.591],
      ),
    ),
    part(cylinder(0.065, 0.06, 0.05, 28), materials.steel, [0, high - 0.015, 0]),
    part(new CylinderGeometry(0.106, 0.1, 0.05, 40, 1, true), hazardOf(materials), [
      0,
      high + 0.02,
      0,
    ]),
    part(cylinder(0.1, 0.1, 0.012, 40), materials.graphite, [0, high - 0.005, 0]),
    part(ring(0.1, 0.006), materials.aluminium, [0, high + 0.045, 0], [Math.PI / 2, 0, 0]),
    part(ring(0.06, 0.004), materials.trim, [0, high + 0.04, 0], [Math.PI / 2, 0, 0]),
    cap,
  ]);

  return {
    group: bake(group, [bake(cap)]),
    cap,
    press: (share) => {
      const down = Math.min(1, Math.max(0, share));
      cap.position.y = high + 0.05 - down * travel;
      red.emissiveIntensity = 0.15 + down * 2.4;
      glow.material.color.set(capRed).multiplyScalar(down * 1.2);
    },
  };
};
