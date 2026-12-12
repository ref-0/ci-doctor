import {
  CustomBlending,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  OneMinusSrcAlphaFactor,
  type PerspectiveCamera,
  PlaneGeometry,
  type Scene,
  Vector3,
  ZeroFactor,
} from 'three';

import type { ShelfModel } from './models/shelf-model';

/** Keep both workers in shot, all the way down to a tablet. Avoid a camera move on resize. */
export const frameShelf = (camera: PerspectiveCamera, width: number, height: number) => {
  camera.aspect = width / height;
  const span = Math.max(2.34, 5.42 / camera.aspect);
  const range = span / (2 * Math.tan(MathUtils.degToRad(camera.fov) / 2));
  const pitch = MathUtils.degToRad(13);
  const centre = 0.92;
  camera.position.set(0, centre + range * Math.sin(pitch), range * Math.cos(pitch));
  camera.lookAt(0, centre, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
};

/** Bring the actual book out to the reader, using the same hinge and slide as the workers. */
export const readerOf = (
  scene: Scene,
  camera: PerspectiveCamera,
  shelf: ShelfModel,
  still: boolean,
) => {
  // Fade the case into the page, preserving the transparent sky in either theme. The
  // foreground book writes depth before this plane, so it keeps its own colours.
  const shade = new Mesh(
    new PlaneGeometry(20, 8),
    new MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendSrc: ZeroFactor,
      blendDst: OneMinusSrcAlphaFactor,
    }),
  );
  shade.renderOrder = 100;
  shade.frustumCulled = false;
  scene.add(shade);
  const held = new Object3D();
  const screen = new Vector3();
  let active: number | null = null;
  let progress = 0;

  return (selected: number | null, seconds: number) => {
    if (active === null || still) active = selected;
    const opening = active !== null && active === selected;
    const goal = opening ? 1 : 0;
    progress = still
      ? goal
      : MathUtils.clamp(progress + (opening ? seconds / 0.54 : -seconds / 0.36), 0, 1);
    const share = MathUtils.smootherstep(progress, 0, 1);
    shade.visible = share > 0;
    shade.material.opacity = 0.8 * share;

    if (active !== null) {
      const book = shelf.books[active];

      if (book !== undefined) {
        shade.position.copy(camera.localToWorld(screen.set(0, 0, -2.25)));
        shade.quaternion.copy(camera.quaternion);
        held.position.copy(camera.localToWorld(screen.set(-0.242, -0.236, -1.59)));
        held.quaternion.copy(camera.quaternion);
        held.rotateY(0.18);
        held.rotateZ(0.035);
        held.updateMatrixWorld();
        book.hold(held.matrixWorld, share, 0);
      }
    }

    if (progress === 0) active = null;
  };
};
