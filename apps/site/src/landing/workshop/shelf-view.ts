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

import type { BookModel } from './models/shelf-model';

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

/** Keep the shelf in exactly the same pixels when we draw above and below it.
 * The shelf camera stays unchanged for casting rays, book labels and speech. */
export const framePage = (
  view: PerspectiveCamera,
  shelf: PerspectiveCamera,
  bounds: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>,
  width: number,
  height: number,
) => {
  view.copy(shelf, false);
  view.setViewOffset(bounds.width, bounds.height, -bounds.left, -bounds.top, width, height);
};

/** Bring the actual book out to the reader, using the same hinge and slide as the workers. */
export const readerOf = (
  scene: Scene,
  camera: PerspectiveCamera,
  books: ReadonlyArray<Pick<BookModel, 'hold'>>,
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
  let turn = 0;
  let direction = 1;

  return (selected: number | null, seconds: number) => {
    if (active === null || still) active = selected;
    const opening = selected !== null;
    progress = still
      ? Number(opening)
      : MathUtils.clamp(progress + (opening ? seconds / 0.54 : -seconds / 0.36), 0, 1);
    const share = MathUtils.smootherstep(progress, 0, 1);
    shade.visible = share > 0;
    shade.material.opacity = 0.8 * share;

    if (active !== null) {
      // Change covers edge-on. Keep the shelf dim and pick up the latest request at
      // the midpoint, so holding an arrow never queues a trip back to every ledge.
      if (selected !== null && (active !== selected || turn > 0)) {
        if (turn === 0) {
          const delta = selected - active;
          const wrap = Math.abs(delta) === books.length - 1;
          direction = Math.sign(delta) * (wrap ? -1 : 1);
        }

        const before = turn;
        turn = Math.min(1, turn + seconds / 0.23);

        if (before < 0.5 && turn >= 0.5) active = selected;

        if (turn === 1) turn = 0;
      } else {
        turn = 0;
      }

      const book = books[active];

      if (book !== undefined) {
        shade.position.copy(camera.localToWorld(screen.set(0, 0, -2.25)));
        shade.quaternion.copy(camera.quaternion);
        const sweep = MathUtils.smoothstep(turn, 0, 1);
        const tilt = direction * Math.PI * (turn < 0.5 ? sweep : sweep - 1);
        held.position.copy(camera.localToWorld(screen.set(-0.242, -0.2, -1.59)));
        held.quaternion.copy(camera.quaternion);
        held.rotateY(0.18 + tilt);
        held.rotateZ(0.035);
        // The book's origin is on the cover. Turn around the middle of its pages.
        held.translateZ(0.03);
        held.updateMatrixWorld();
        book.hold(held.matrixWorld, share, 0);
      }
    }

    if (progress === 0) active = null;
  };
};
