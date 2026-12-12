import {
  CanvasTexture,
  Color,
  type Group,
  type Material,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
} from 'three';

import { canvasOf, printGrain, textureOf } from '../kit/drawings';
import { bake, type Materials, onePass, part } from '../kit/parts';
import type { Surface } from '../kit/surfaces';

/** The car, the platform and the keeper carry the same green enamel and brass. */
export const railFinishes = (materials: Materials) => {
  const paint = (color: string, grain: Surface, roughness: number, metalness: number) =>
    new MeshStandardMaterial({ ...grain, color, roughness, metalness });
  const { brushed, enamel, linen, walnut } = materials.surfaces;

  return {
    brass: paint('#f5b55a', brushed, 0.38, 0.72),
    jade: paint('#17605a', enamel, 0.38, 0.28),
    iron: paint('#153337', enamel, 0.49, 0.38),
    ivory: paint('#faecd1', enamel, 0.34, 0.13),
    vermilion: paint('#cf4222', enamel, 0.36, 0.18),
    oak: paint('#e48d49', walnut, 0.46, 0.04),
    serge: paint('#283857', linen, 0.88, 0),
    opal: new MeshBasicMaterial({ color: new Color('#ffe1a3').multiplyScalar(2.85) }),
  };
};

export type RailFinishes = ReturnType<typeof railFinishes>;

/** Below the workshop's shadow map, occlusion is baked into the tiles and contact patches. */
export const fit = (group: Group) => {
  group.traverse((child) => {
    child.castShadow = false;
    child.receiveShadow = false;
  });

  return bake(group);
};

/** A thin face looking out along +z, before turning. */
export const card = (
  width: number,
  height: number,
  material: Material,
  at: readonly [number, number, number],
  turn: readonly [number, number, number] = [0, 0, 0],
) => {
  const mesh = part(new PlaneGeometry(width, height), material, at, turn);
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  return mesh;
};

/** Backlit ink. A paper, enamel or metal tooth can show through the print. */
export const drawnOf = (
  canvas: HTMLCanvasElement,
  anisotropy: number,
  lift = 1.1,
  grain?: Surface,
) => {
  const context = canvas.getContext('2d');

  if (grain !== undefined && context !== null) {
    context.save();
    context.resetTransform();
    context.globalAlpha = 0.54;
    printGrain(context, grain.map);
    context.restore();
  }

  return new MeshBasicMaterial({
    map: textureOf(canvas, anisotropy),
    color: new Color(lift, lift, lift),
  });
};

/** A soft pool of light or shadow. The square edge of the plane stays invisible. */
export const poolOf = (color: string, opacity: number) => {
  const { canvas, context } = canvasOf(128, 128);
  const fade = context.createRadialGradient(64, 64, 0, 64, 64, 64);
  fade.addColorStop(0, '#ffffff');
  fade.addColorStop(0.38, '#ffffffaf');
  fade.addColorStop(0.75, '#ffffff29');
  fade.addColorStop(1, '#ffffff00');
  context.fillStyle = fade;
  context.fillRect(0, 0, 128, 128);

  return new MeshBasicMaterial({
    map: new CanvasTexture(canvas),
    color,
    opacity,
    transparent: true,
    depthWrite: false,
    ...onePass,
  });
};
