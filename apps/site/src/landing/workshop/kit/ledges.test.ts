import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vite-plus/test';

import { arcAt, type Box, type Frame, hop, hopAt, ledgeUnder, pointAt } from './ledges';
import { type Body, ledge, stepBodiesOn } from './physics';

/** A flat floor 52 across and 9.6 deep, its rim 0.14 wide. */
const stepBodies = stepBodiesOn({ halfWidth: 26, halfDepth: 4.8, rim: 0.14, groundAt: () => 0 });

/** The stage in these tests: 1600 by 600 pixels, the canvas reaching 400 up over the page above it. */
const frame: Frame = { width: 1600, height: 600, above: 400, below: 0 };

/** A camera framing the stage as the scene does: up in front of the bench, looking down at it, its picture reaching up over the page. */
const cameraOf = () => {
  const camera = new PerspectiveCamera(30, frame.width / frame.height, 0.1, 200);
  camera.position.set(0, 11, 19);
  camera.lookAt(0, 0, 0);
  camera.setViewOffset(
    frame.width,
    frame.height,
    0,
    -frame.above,
    frame.width,
    frame.height + frame.above,
  );
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  return camera;
};

/** What the camera sees through: its projection times its inverse world matrix. */
const viewOf = (camera: PerspectiveCamera) =>
  new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);

/** Where a point falls on the stage, in pixels from its top left corner, as the scene projects it. */
const pixelOf = (camera: PerspectiveCamera, point: Vector3) => {
  const seen = point.clone().project(camera);

  return {
    x: (seen.x * 0.5 + 0.5) * frame.width,
    y: (-seen.y * 0.5 + 0.5) * (frame.height + frame.above + frame.below) - frame.above,
  };
};

/** A headline over the stage, 200 pixels above its top edge, 600 wide in the middle. */
const headline: Box = { left: 500, right: 1100, top: -200, bottom: -150 };

/** A crate in these tests, free to fall. */
const crateAt = (x: number, y: number, z: number): Body => ({
  position: { x, y, z },
  velocity: { x: 0, y: 0, z: 0 },
  radius: 0.2,
  mass: 1,
  bounce: 0.3,
  free: true,
  grounded: false,
  perched: 0,
});

describe('the page as the camera sees it', () => {
  it('finds the point whose picture falls on a pixel, at a depth or a height', () => {
    const camera = cameraOf();
    const view = viewOf(camera);
    const point = { x: 0, y: 0, z: 0 };

    expect(pointAt(view, frame, 950, -120, 'z', 2, point)).toBe(true);
    expect(point.z).toBe(2);
    expect(pixelOf(camera, new Vector3(point.x, point.y, point.z)).x).toBeCloseTo(950, 3);
    expect(pixelOf(camera, new Vector3(point.x, point.y, point.z)).y).toBeCloseTo(-120, 3);

    expect(pointAt(view, frame, 300, 760, 'y', -0.1, point)).toBe(true);
    expect(point.y).toBe(-0.1);
    expect(point.z).toBeGreaterThan(4);
    expect(pixelOf(camera, new Vector3(point.x, point.y, point.z)).y).toBeCloseTo(760, 3);
  });

  it('puts a ledge where a body’s picture meets a box’s top edge, solid only from above', () => {
    const camera = cameraOf();
    const view = viewOf(camera);
    const edge = { x: 0, y: 0, z: 0 };
    pointAt(view, frame, 820, headline.top, 'z', 1, edge);

    const landing = ledgeUnder(view, frame, [headline], edge.x, 1, edge.y + 0.3, edge.y - 0.1);
    expect(landing?.height).toBeCloseTo(edge.y, 5);
    expect(landing?.off).toBe(1);

    expect(ledgeUnder(view, frame, [headline], edge.x, 1, edge.y - 0.1, edge.y + 0.3)).toBeNull();
    expect(ledgeUnder(view, frame, [headline], edge.x, 1, edge.y + 0.6, edge.y + 0.3)).toBeNull();

    const aside = { x: 0, y: 0, z: 0 };
    pointAt(view, frame, 300, headline.top, 'z', 1, aside);
    expect(
      ledgeUnder(view, frame, [headline], aside.x, 1, aside.y + 0.3, aside.y - 0.1),
    ).toBeNull();
  });

  it('lands a crate dropped over the headline on it, rests it a few seconds, then tips it off back to the stage', () => {
    const camera = cameraOf();
    const view = viewOf(camera);
    const edge = { x: 0, y: 0, z: 0 };
    pointAt(view, frame, 560, headline.top, 'z', 0.5, edge);
    const crate = crateAt(edge.x, edge.y + 1.5, 0.5);
    const ledges = (x: number, z: number, from: number, to: number) =>
      ledgeUnder(view, frame, [headline], x, z, from, to);
    const step = 1 / 120;
    let rested = 0;

    for (let frameAt = 0; frameAt < 2 * 120; frameAt++) stepBodies([crate], [], step, ledges);
    expect(crate.position.y).toBeCloseTo(edge.y + crate.radius, 2);
    expect(crate.grounded).toBe(true);

    for (let frameAt = 0; frameAt < 12 * 120; frameAt++) {
      stepBodies([crate], [], step, ledges);

      if (crate.perched > 0) rested = Math.max(rested, crate.perched);
    }

    expect(rested).toBeGreaterThan(ledge.rest);
    expect(rested).toBeLessThan(ledge.rest + 2);
    expect(crate.perched).toBe(0);
    expect(crate.position.x).toBeLessThan(edge.x);
    expect(crate.position.y).toBeLessThan(crate.radius + 0.01);
  });
  it('tips a crate off one button past the next one beside it, back to the stage', () => {
    const camera = cameraOf();
    const view = viewOf(camera);
    const buttons: ReadonlyArray<Box> = [
      { left: 640, right: 800, top: -64, bottom: -24 },
      { left: 812, right: 960, top: -64, bottom: -24 },
    ];
    const edge = { x: 0, y: 0, z: 0 };
    pointAt(view, frame, 830, -64, 'z', 0.5, edge);
    const crate = crateAt(edge.x, edge.y + 1, 0.5);
    const ledges = (x: number, z: number, from: number, to: number) =>
      ledgeUnder(view, frame, buttons, x, z, from, to);
    let back: number | null = null;

    for (let frameAt = 0; frameAt < 10 * 120 && back === null; frameAt++) {
      stepBodies([crate], [], 1 / 120, ledges);

      if (crate.position.y < crate.radius + 0.01) back = frameAt / 120;
    }

    expect(back).not.toBeNull();
    expect(back ?? Infinity).toBeLessThan(ledge.rest + 1.5);
  });
});

describe('a robot’s hop down to the card below', () => {
  it('hops down, sits its longest, hops back up and is done', () => {
    expect(hopAt(0.2, null).leg).toBe('down');
    expect(hopAt(hop.down + 1, null).leg).toBe('sit');
    expect(hopAt(hop.down + hop.sit + 0.1, null).leg).toBe('up');
    expect(hopAt(hop.down + hop.sit + hop.up + 0.01, null).leg).toBe('done');
  });

  it('hops back up at once when called back, and never before it has landed', () => {
    expect(hopAt(hop.down + 2.1, hop.down + 2).leg).toBe('up');
    expect(hopAt(0.3, 0.1)).toEqual({ leg: 'down', share: 0.3 / hop.down });
    expect(hopAt(hop.down + 2 + hop.up + 0.01, hop.down + 2).leg).toBe('done');
  });

  it('arcs from where it jumps to where it lands, over the line between them', () => {
    const [from, to, at] = [
      { x: 1, y: 0.34, z: 4.3 },
      { x: 3, y: 0.2, z: 9 },
      { x: 0, y: 0, z: 0 },
    ];
    arcAt(from, to, 0, at);
    expect(at).toEqual(from);
    arcAt(from, to, 1, at);
    expect(at).toEqual(to);
    arcAt(from, to, 0.5, at);
    expect(at.y).toBeCloseTo((from.y + to.y) / 2 + hop.rise, 5);
  });
});
