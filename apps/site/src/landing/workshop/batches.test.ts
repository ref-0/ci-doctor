import {
  BatchedMesh,
  Matrix4,
  type Mesh,
  MeshStandardMaterial,
  type Object3D,
  Scene,
  Texture,
} from 'three';
import { describe, expect, it, vi } from 'vite-plus/test';

import { batchesOf, stagedLayer } from './batches';
import { box, groupOf, meshIn, part } from './parts';

/** Every batch added to a scene. */
const batchesIn = (scene: Object3D) =>
  scene.children.flatMap((child) => (child instanceof BatchedMesh ? [child] : []));

/** The first mesh under a root. */
const meshOf = (root: Object3D) => {
  const found: Array<Mesh> = [];
  root.traverse((child) => {
    const mesh = meshIn(child);
    if (mesh !== null) found.push(mesh);
  });
  const [first] = found;
  if (first === undefined) throw new Error('no mesh under the root');

  return first;
};

/** A scene of `count` crates in one material with a drawing on it, each in a group of its own, and one odd part in another. */
const yard = (count: number) => {
  const [steel, paint] = [
    new MeshStandardMaterial({ map: new Texture() }),
    new MeshStandardMaterial({ map: new Texture() }),
  ];
  const crates = Array.from({ length: count }, (_, index) =>
    groupOf([part(box(0.2, 0.2, 0.2), steel, [index, 0, 0])]),
  );
  const odd = groupOf([part(box(0.2, 0.2, 0.2), paint, [0, 1, 0])]);
  const scene = new Scene();
  scene.add(...crates, odd);

  return { scene, steel, crates, odd };
};

/** Where a batch holds its mesh at `id`. */
const placedAt = (batch: BatchedMesh, id: number) => batch.getMatrixAt(id, new Matrix4());

describe('batching a scene', () => {
  it('draws meshes that share a material in one batch and leaves them where the pointer looks', () => {
    const { scene, crates, odd } = yard(4);

    const batches = batchesOf(scene);

    expect(batches.counts()).toEqual({ meshes: 4, batches: 1 });
    expect(batchesIn(scene)).toHaveLength(1);
    expect(crates.map((crate) => meshOf(crate).layers.mask)).toEqual(
      crates.map(() => 1 << stagedLayer),
    );
    expect(meshOf(odd).layers.mask).toBe(1);
  });

  it('leaves a material too few meshes share to draw them itself', () => {
    const { scene } = yard(2);

    expect(batchesOf(scene).counts()).toEqual({ meshes: 0, batches: 0 });
    expect(batchesIn(scene)).toHaveLength(0);
  });

  it('follows a mesh as it moves and hides', () => {
    const { scene, crates } = yard(3);
    const batches = batchesOf(scene);
    const [batch] = batchesIn(scene);
    const [moved, hidden] = crates;
    if (batch === undefined || moved === undefined || hidden === undefined)
      throw new Error('the yard has a batch and crates');

    moved.position.set(0, 5, 0);
    hidden.visible = false;
    scene.updateMatrixWorld();
    batches.sync();

    expect(placedAt(batch, 0).elements).toEqual(meshOf(moved).matrixWorld.elements);
    expect(batch.getVisibleAt(0)).toBe(true);
    expect(batch.getVisibleAt(1)).toBe(false);
  });

  it('sends a still mesh to the graphics card once, however finely it is placed', () => {
    const { scene, crates } = yard(3);
    crates.forEach((crate, index) => {
      crate.position.set(0.1 + index / 3, 0.7, -0.3);
      crate.rotation.y = 0.4;
    });
    const batches = batchesOf(scene);
    const [batch] = batchesIn(scene);
    const [moved] = crates;
    if (batch === undefined || moved === undefined) throw new Error('the yard has a batch');

    const sent = vi.spyOn(batch, 'setMatrixAt');
    scene.updateMatrixWorld();
    batches.sync();
    batches.sync();

    expect(sent).not.toHaveBeenCalled();

    moved.position.x += 0.01;
    scene.updateMatrixWorld();
    batches.sync();

    expect(sent).toHaveBeenCalledTimes(1);
  });

  it('hands a mesh back to draw itself once its material changes', () => {
    const { scene, crates } = yard(3);
    const batches = batchesOf(scene);
    const [batch] = batchesIn(scene);
    const [first] = crates;
    if (batch === undefined || first === undefined) throw new Error('the yard has a batch');

    meshOf(first).material = new MeshStandardMaterial();
    batches.sync();

    expect(batches.counts().meshes).toBe(2);
    expect(batch.getVisibleAt(0)).toBe(false);
    expect(meshOf(first).layers.mask).toBe(1);
  });

  it('draws plain materials of one kind in one batch, each mesh keeping a material of its own', () => {
    const paints = ['#b3261f', '#2f7a3a', '#1c4fd1', '#d9d6ce'].map(
      (color) => new MeshStandardMaterial({ color, roughness: 0.4 }),
    );
    const scene = new Scene();
    scene.add(...paints.map((paint, index) => part(box(0.2, 0.2, 0.2), paint, [index, 0, 0])));

    const batches = batchesOf(scene);

    expect(batches.counts()).toEqual({ meshes: 4, batches: 1 });
  });

  it('keeps a plain material of another kind out of the batch', () => {
    const paints = ['#b3261f', '#2f7a3a', '#1c4fd1'].map(
      (color) => new MeshStandardMaterial({ color }),
    );
    const flat = new MeshStandardMaterial({ color: '#d9d6ce', flatShading: true });
    const scene = new Scene();
    scene.add(
      ...[...paints, flat].map((paint, index) => part(box(0.2, 0.2, 0.2), paint, [index, 0, 0])),
    );

    expect(batchesOf(scene).counts()).toEqual({ meshes: 3, batches: 1 });
  });

  it('hands a mesh back once its plain material is given a drawing', () => {
    const paints = ['#b3261f', '#2f7a3a', '#1c4fd1'].map(
      (color) => new MeshStandardMaterial({ color }),
    );
    const scene = new Scene();
    scene.add(...paints.map((paint, index) => part(box(0.2, 0.2, 0.2), paint, [index, 0, 0])));
    const batches = batchesOf(scene);
    const [first] = paints;
    if (first === undefined) throw new Error('the scene has paints');

    first.map = new Texture();
    first.needsUpdate = true;
    batches.sync();

    expect(batches.counts().meshes).toBe(2);
  });

  it('puts every mesh back as it was when it is done', () => {
    const { scene, crates } = yard(3);

    batchesOf(scene).dispose();

    expect(batchesIn(scene)).toHaveLength(0);
    expect(crates.map((crate) => meshOf(crate).layers.mask)).toEqual([1, 1, 1]);
  });
});
