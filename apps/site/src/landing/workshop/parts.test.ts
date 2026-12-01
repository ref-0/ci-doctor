import { Mesh, MeshStandardMaterial, type Object3D } from 'three';
import { describe, expect, it } from 'vite-plus/test';

import { bake, box, groupOf, meshIn, part, shadeLayer } from './parts';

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
