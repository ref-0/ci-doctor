import {
  BufferAttribute,
  type BufferGeometry,
  Color,
  DynamicDrawUsage,
  Mesh,
  MeshBasicMaterial,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { apart } from '../kit/parts';

/** One draw for a bank of separately lit lenses. Keep the glass opaque and
 * update the colours only when a light changes. Takes ownership of the pieces. */
export const indicators = (pieces: ReadonlyArray<BufferGeometry>) => {
  const geometry = mergeGeometries([...pieces]);
  const bulbs = new BufferAttribute(
    new Float32Array(geometry.getAttribute('position').count * 3),
    3,
  );
  bulbs.setUsage(DynamicDrawUsage);
  geometry.setAttribute('color', bulbs);
  const mesh = apart(
    new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, toneMapped: false })),
  );
  let edge = 0;
  const colour = new Color();
  const lights = pieces.map((piece) => {
    const start = edge;
    const end = start + piece.getAttribute('position').count;
    edge = end;
    piece.dispose();
    let tint = '';
    let level = -1;

    return (ink: string, power = 1) => {
      if (ink === tint && level === power) return;

      tint = ink;
      level = power;
      colour.set(ink).multiplyScalar(power);

      for (let i = start; i < end; i++) bulbs.setXYZ(i, colour.r, colour.g, colour.b);
      bulbs.needsUpdate = true;
    };
  });

  return { mesh, lights };
};
