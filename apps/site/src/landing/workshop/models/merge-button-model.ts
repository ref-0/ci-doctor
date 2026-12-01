import {
  CylinderGeometry,
  type Group,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  type Object3D,
  RepeatWrapping,
  SphereGeometry,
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
} from '../kit/parts';

/** The merge button and what the scene moves on it: `press` pushes its cap down and lights it, 0 up and dark to 1 down and lit. */
export interface MergeButtonModel {
  readonly group: Group;
  readonly cap: Object3D;
  readonly press: (share: number) => void;
}

/** The button's sizes: how tall its pedestal stands, its cap's radius, and how far a press pushes the cap down. */
const button = { high: 0.62, cap: 0.075, travel: 0.022 } as const;

/** The red the cap glows when pressed. */
const capRed = '#ff2a1a';

/** A band of yellow and black hazard stripes, slanted, to wrap round a collar. */
const hazardOf = () => {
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

  return new MeshStandardMaterial({ map: texture, roughness: 0.5, metalness: 0.1 });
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
        new SphereGeometry(button.cap, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2),
        red,
        [0, 0.03, 0],
      ),
      part(cylinder(button.cap, button.cap, 0.012, 32), red, [0, 0.026, 0]),
      glow,
    ],
    [0, high + 0.05, 0],
  );
  cap.scale.set(1, 0.85, 1);

  const group = groupOf([
    part(rounded(0.32, 0.03, 0.32, 0.012), materials.graphite, [0, 0.015, 0]),
    part(box(0.26, 0.004, 0.26), materials.trim, [0, 0.031, 0]),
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
    part(rounded(0.12, 0.06, 0.012, 0.004), labelOf(inks), [0, high * 0.55, 0.054]),
    part(cylinder(0.065, 0.06, 0.05, 28), materials.steel, [0, high - 0.015, 0]),
    part(new CylinderGeometry(0.106, 0.1, 0.05, 40, 1, true), hazardOf(), [0, high + 0.02, 0]),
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
