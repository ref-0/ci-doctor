import { BufferGeometry, Float32BufferAttribute, type Material } from 'three';

import { groupOf, type Materials, part } from '../kit/parts';

/**
 * A convex display with a rolled edge. Each loop follows the same rounded rectangle from
 * the centre out, then curls over its lip into the helmet. The print stays face-on across
 * the curved glass so its eyes don't repeat on the sides.
 */
export const lensOf = (width: number, height: number, front: number, bow = 1) => {
  const points: Array<readonly [number, number]> = [];
  const radius = height * 0.39;
  const x = width / 2 - radius;
  const y = height / 2 - radius;

  for (let corner = 0; corner < 4; corner++) {
    const a = corner === 0 || corner === 3 ? x : -x;
    const b = corner < 2 ? y : -y;

    for (let i = 0; i <= 7; i++) {
      const angle = (corner + i / 7) * (Math.PI / 2);
      points.push([a + radius * Math.cos(angle), b + radius * Math.sin(angle)]);
    }

    // Keep the long straight runs of the bezel curved in depth too.
    if (corner % 2 === 0) {
      for (let i = 1; i < 8; i++) points.push([a * (1 - i / 4), (Math.sign(b) * height) / 2]);
    } else points.push([(Math.sign(a) * width) / 2, 0]);
  }

  const vertices = [0, 0, front];
  const uvs = [0.5, 0.5];
  const indices: Array<number> = [];
  const count = points.length;
  const profile = [
    [0.23, 0],
    [0.46, 0],
    [0.67, 0],
    [0.84, 0],
    [0.94, 0],
    [0.98, 0.003],
    [1, 0.009],
    [1, 0.024],
    [0.93, 0.055],
  ] as const;

  profile.forEach(([scale, inset], row) => {
    const base = row * count + 1;
    points.forEach(([px, py], index) => {
      const u = (px * scale) / width;
      const v = (py * scale) / height;
      const z = front - (0.132 * u * u + 0.052 * v * v) * bow - inset;
      vertices.push(px * scale, py * scale, z);
      uvs.push(u + 0.5, v + 0.5);
      const at = base + index;
      const next = base + ((index + 1) % count);
      if (row === 0) indices.push(0, at, next);
      else indices.push(at - count, at, next, next, next - count, at - count);
    });
  });

  const back = vertices.length / 3;
  vertices.push(0, 0, front - 0.08);
  uvs.push(0.5, 0.5);

  for (let i = 0; i < count; i++) {
    const last = back - count;
    indices.push(back, last + ((i + 1) % count), last + i);
  }

  const lens = new BufferGeometry();
  lens.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  lens.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  lens.setIndex(indices);
  lens.computeVertexNormals();

  return lens;
};

const glass = lensOf(0.419, 0.247, 0.238);

const gasket = lensOf(0.443, 0.269, 0.229);

const surround = lensOf(0.459, 0.284, 0.218);

/** All three layers come away together when the robot puts on its dark glasses. */
export const plateOf = (materials: Materials, display: Material) =>
  groupOf([
    part(glass, display, [0, 0.19, 0]),
    part(gasket, materials.graphite, [0, 0.19, 0]),
    part(surround, materials.steel, [0, 0.19, 0]),
  ]);
