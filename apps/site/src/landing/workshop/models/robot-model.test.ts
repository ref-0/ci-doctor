import { Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vite-plus/test';

import { placePad } from './tracks';
import { lensOf } from './visor';

describe('workshop robot geometry', () => {
  it('closes the curved visor at the back and keeps the face upright across the front', () => {
    const lens = lensOf(0.419, 0.247, 0.238);
    const index = lens.index;
    if (index === null) throw new Error('Missing visor triangles');

    const normals = lens.getAttribute('normal');
    expect(normals.getZ(0)).toBeCloseTo(1);
    expect(normals.getZ(normals.count - 1)).toBeCloseTo(-1);
    const layout = lens.getAttribute('uv');
    expect(Math.min(...layout.array)).toBeCloseTo(0);
    expect(Math.max(...layout.array)).toBeCloseTo(1);

    const edges = new Map<number, number>();

    for (let i = 0; i < index.count; i++) {
      const a = index.getX(i);
      const b = index.getX(i % 3 === 2 ? i - 2 : i + 1);
      const key = Math.min(a, b) * normals.count + Math.max(a, b);
      edges.set(key, (edges.get(key) ?? 0) + Math.sign(a - b));
    }

    expect([...edges.values()].every((balance) => balance === 0)).toBe(true);
  });

  it('rolls each tread tangent to both bends and keeps the lower run still on the floor', () => {
    const matrix = new Matrix4();
    const at = (distance: number) => {
      placePad(matrix, distance);

      return new Vector3().setFromMatrixPosition(matrix);
    };

    const half = 0.24 + Math.PI * 0.068;
    const step = 0.00001;

    for (const distance of [0.12, 0.24, 0.34, half, half + 0.24, half + 0.31, half * 2]) {
      const point = at(distance);
      const travel = new Vector3(0, 0, step).transformDirection(matrix).multiplyScalar(step);
      expect(at(distance + step).distanceTo(point.add(travel))).toBeLessThan(1e-8);
    }

    const before = at(half + 0.1);
    const after = at(half + 0.15);
    expect(before.y - 0.007).toBeCloseTo(-0.075);
    expect(after.z + 0.05).toBeCloseTo(before.z);
    expect(at(0).distanceTo(at(2 * half))).toBeLessThan(1e-8);
  });
});
