import { Box3, Mesh, MeshStandardMaterial, type Object3D, Vector3 } from 'three';
import { describe, expect, it } from 'vite-plus/test';

import { bake, ball, box, groupOf, meshIn, part, ring, rounded, shadeLayer } from './parts';

/** Every mesh under a root. */
const meshesOf = (root: Object3D) => {
  const found: Array<Mesh> = [];
  root.traverse((child) => {
    const mesh = meshIn(child);
    if (mesh !== null) found.push(mesh);
  });

  return found;
};

/** Whether a mesh lies only on the shadow layer, out of the camera's sight. */
const hidden = (mesh: Mesh) => mesh.layers.mask === 1 << shadeLayer;

describe('baking a unit', () => {
  it('casts the shadow of parts in several materials from one mesh the camera never sees', () => {
    const [steel, paint] = [new MeshStandardMaterial(), new MeshStandardMaterial()];
    const unit = bake(
      groupOf([
        part(box(0.2, 0.2, 0.2), steel, [0, 0, 0]),
        part(box(0.2, 0.2, 0.2), steel, [0.3, 0, 0]),
        part(box(0.2, 0.2, 0.2), paint, [0, 0.3, 0]),
      ]),
    );

    const meshes = meshesOf(unit);
    const shown = meshes.filter((mesh) => !hidden(mesh));
    const casting = meshes.filter((mesh) => mesh.castShadow);

    expect(shown.map((mesh) => mesh.material)).toEqual(expect.arrayContaining([steel, paint]));
    expect(shown).toHaveLength(2);
    expect(casting).toHaveLength(1);
    expect(casting.every(hidden)).toBe(true);
    expect(casting[0]?.geometry.getAttribute('position').count).toBe(
      shown.reduce((sum, mesh) => sum + mesh.geometry.getAttribute('position').count, 0),
    );
  });

  it('simplifies only the shadow of a curved part, even mirrored on a moving joint', () => {
    const steel = new MeshStandardMaterial();

    for (const geometry of [
      rounded(0.18, 0.11, 0.12, 0.042),
      rounded(0.29, 0.22, 0.032, 0.016),
      ball(0.08),
      ring(0.08, 0.01),
    ]) {
      const visible = part(geometry, steel, [0.12, -0.04, 0.28], [0, Math.PI / 2, 0]);
      visible.scale.set(-1, 1.4, 0.7);
      const unit = bake(groupOf([visible], [1, 2, 3], [0.1, 0, 0.45]));
      const shadow = meshesOf(unit).find(hidden);
      if (shadow === undefined) throw new Error('Missing shadow');

      expect(visible.geometry).toBe(geometry);
      expect(visible.castShadow).toBe(false);
      expect(shadow.castShadow).toBe(true);
      const vertices = (mesh: Mesh) =>
        mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count;
      expect(vertices(shadow)).toBeLessThan(vertices(visible));

      unit.rotation.y += 0.41;
      unit.updateMatrixWorld();
      const paint = new Box3().setFromObject(visible);
      const shade = new Box3().setFromObject(shadow);
      expect(shade.min.distanceTo(paint.min)).toBeLessThan(0.004);
      expect(shade.max.distanceTo(paint.max)).toBeLessThan(0.004);
      const points = shadow.geometry.getAttribute('position');
      const a = new Vector3();
      const b = new Vector3();
      const c = new Vector3();
      let volume = 0;

      for (let i = 0; i < points.count; i += 3) {
        a.fromBufferAttribute(points, i);
        b.fromBufferAttribute(points, i + 1);
        c.fromBufferAttribute(points, i + 2);
        volume += a.dot(b.cross(c)) / 6;
      }

      expect(volume).toBeGreaterThan(0);
    }
  });

  it('keeps small fittings in a rail’s colour draw and out of its shadow', () => {
    const steel = new MeshStandardMaterial();
    const rail = part(rounded(0.7, 0.06, 0.055, 0.014), steel);
    const bolt = part(ball(0.012), steel, [0, 0, 0.034]);
    const meshes = meshesOf(bake(groupOf([rail, bolt])));
    const shadow = meshes.find(hidden);
    const visible = meshes.filter((mesh) => !hidden(mesh));
    expect(visible).toHaveLength(1);
    expect(new Box3().setFromObject(groupOf(visible)).max.z).toBeGreaterThan(0.04);
    expect(shadow?.geometry.index?.count).toBe(36);
  });

  it('gives a unit with one casting mesh a shadow shape too', () => {
    const steel = new MeshStandardMaterial();
    const unit = bake(
      groupOf([
        part(box(0.2, 0.2, 0.2), steel, [0, 0, 0]),
        part(box(0.2, 0.2, 0.2), steel, [0.3, 0, 0]),
      ]),
    );

    const meshes = meshesOf(unit);

    const shade = meshes.find(hidden);

    expect(meshes).toHaveLength(2);
    expect(shade?.castShadow).toBe(true);
    expect(meshes.filter((mesh) => mesh !== shade).map((mesh) => mesh.castShadow)).toEqual([false]);
  });

  it('keeps what a caller holds apart out of the unit’s shadow', () => {
    const [steel, paint] = [new MeshStandardMaterial(), new MeshStandardMaterial()];
    const lid = groupOf([part(box(0.2, 0.02, 0.2), paint, [0, 0.2, 0])]);
    const unit = bake(
      groupOf([
        part(box(0.2, 0.2, 0.2), steel, [0, 0, 0]),
        part(box(0.2, 0.2, 0.2), paint, [0.3, 0, 0]),
        lid,
      ]),
      [lid],
    );

    const shade = meshesOf(unit).find(hidden);
    const lidMesh = meshesOf(lid)[0];

    expect(lidMesh?.castShadow).toBe(true);
    expect(shade?.geometry.getAttribute('position').count).toBe(
      2 * box(0.2, 0.2, 0.2).getAttribute('position').count,
    );
  });
});
