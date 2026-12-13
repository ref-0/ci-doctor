import { CanvasTexture, MeshPhysicalMaterial, Scene, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vite-plus/test';

import { testMaterials as materials } from './kit/test-materials';
import { irisOf } from './opening-drone';
import { keeperOf, stepKeepers } from './shelf-keepers';
import { dragDepth, throwTrail } from './shelf-throw';

// Only the artwork needs a browser. Exercise the actual baked geometry and all its joints.
vi.mock(import('./models/drone-paint'), async (original) => ({
  ...(await original()),
  barrelOf: () => new MeshPhysicalMaterial(),
  lensOf: () => new CanvasTexture(),
}));

vi.mock(import('./models/camera-flash'), async (original) => ({
  ...(await original()),
  cameraFlash: () => () => undefined,
}));

describe('Iris on the opening shelf', () => {
  it('travels progressively farther on a soft toss, a wrist flick and a fast swipe', () => {
    const workers = { keepers: [], cast: [], models: [], pose: () => undefined };
    const iris = irisOf(new Scene(), materials, '#ffffff', workers, false);
    const viewer = new Vector3(0, 2, 5);
    const room = { side: 4, bottom: -1.8, top: 3.5 };
    const travel = (speed: number) => {
      const { flight } = iris;
      flight.mode = 'held';
      flight.position.set(0, 1.5, dragDepth);
      iris.release(new Vector3(speed, 0, 0));

      for (let frame = 1; frame <= 36; frame++)
        iris.pose(frame / 60, 1 / 60, null, viewer, false, room);

      return flight.position.x;
    };

    for (const side of [-1, 1]) {
      const short = side * travel(side * 2);
      const medium = side * travel(side * 4);
      const long = side * travel(side * 11);
      expect(short).toBeGreaterThan(0.5);
      expect(short).toBeLessThan(1.3);
      expect(medium).toBeGreaterThan(short + 0.6);
      expect(medium).toBeLessThan(2.6);
      expect(long).toBeGreaterThan(3.5);
    }
  });

  it('keeps the motion of a late release while the drone is still following the hand', () => {
    const workers = { keepers: [], cast: [], models: [], pose: () => undefined };
    const iris = irisOf(new Scene(), materials, '#ffffff', workers, false);
    const viewer = new Vector3(0, 2, 5);
    const { flight } = iris;
    const move = (frames: number) => {
      const aim = new Vector3(-0.17, 1.4, dragDepth);
      flight.mode = 'held';
      flight.position.set(0, aim.y, aim.z);

      for (let frame = 1; frame <= frames; frame++)
        iris.pose(frame / 24, 1 / 24, aim, viewer, false);

      return aim;
    };

    const target = move(2);
    const following = flight.velocity.x;
    expect(following).toBeLessThan(-0.75);
    iris.release(new Vector3(), target);
    expect(flight.velocity.x).toBeCloseTo(following);
    iris.release(new Vector3(-1, 0, 0), move(2));
    expect(flight.velocity.x).toBeCloseTo(following);
    iris.release(new Vector3(1, 0, 0), move(2));
    expect(flight.velocity.x).toBe(1);

    // An explicit cancellation and a release after holding still are gentle drops.
    move(2);
    iris.release(new Vector3());
    expect(flight.velocity.x).toBe(0);
    iris.release(new Vector3(), move(18));
    expect(flight.velocity.x).toBe(0);
    expect(flight.spin.length()).toBe(0);
  });

  it.each([24, 60, 120])('carries a fast flick across a wide screen and back at %i fps', (fps) => {
    const workers = { keepers: [], cast: [], models: [], pose: () => undefined };
    const iris = irisOf(new Scene(), materials, '#ffffff', workers, false);
    const viewer = new Vector3(0, 2, 5);
    const room = { side: 6.8, bottom: -1.8, top: 3.5 };

    for (const side of [-1, 1]) {
      const trail = throwTrail();
      const { flight } = iris;
      flight.mode = 'held';
      flight.position.set(-side * 1.35, 1.5, dragDepth);
      trail.record(0, new Vector3());
      trail.record(90, new Vector3(side * 0.4, 0, 0));
      iris.release(trail.speed(105));
      let clear = 0;
      let recoveryAt: number | undefined;

      for (let frame = 1; frame <= 8 * fps; frame++) {
        iris.pose(frame / fps, 1 / fps, null, viewer, false, room);

        if (iris.flight.mode === 'flying') recoveryAt ??= flight.position.x * side;

        if (flight.position.x * side >= room.side - 0.4) clear += 1 / fps;
      }

      expect(recoveryAt).toBeGreaterThanOrEqual(room.side);
      expect(clear).toBeGreaterThan(0.3);
      expect(flight.mode).toBe('flying');
      expect(Math.abs(flight.position.x)).toBeLessThan(2.2);
    }
  });

  it('can tumble out in any direction and fly back with the arms stowed', () => {
    const right = keeperOf(1, 'mechanic');
    const workers = { keepers: [right], cast: [], models: [], pose: () => undefined };
    const iris = irisOf(new Scene(), materials, '#ffffff', workers, false);
    const viewer = new Vector3(0, 2, 5);
    const room = { side: 3.4, bottom: -1.8, top: 3.5 };

    for (const [x, y] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const { flight } = iris;
      flight.mode = 'held';
      flight.position.set(0, 1.4, 0.79);
      iris.toggleArms();
      expect(iris.armAction).toBe('Retract arms');
      iris.release(new Vector3(x * 13, y * 13, 0));
      expect(iris.armAction).toBe('Extend arms');
      let outside = false;

      for (let frame = 1; frame <= 300; frame++) {
        iris.pose(frame / 60, 1 / 60, null, viewer, false, room);
        const at = flight.position;
        if (at.x * x >= room.side || at.y * y >= (y === 1 ? room.top : -room.bottom))
          outside = true;
      }

      expect(outside).toBe(true);
      expect(flight.mode).toBe('flying');
      expect(flight.steady).toBe(1);
      expect(Math.abs(flight.position.x)).toBeLessThan(2.2);
      expect(flight.position.y).toBeGreaterThan(1);
      expect(flight.position.y).toBeLessThan(2);
    }
  });

  it('surprises both keepers on a manual photo, then leaves only the near one seeing stars', () => {
    const left = keeperOf(-1, 'welder');
    const right = keeperOf(1, 'mechanic');
    const workers = { keepers: [left, right], cast: [], models: [], pose: () => undefined };
    const camera = irisOf(new Scene(), materials, '#ffffff', workers, false);
    const viewer = new Vector3(0, 2, 5);
    const held = new Vector3(-1.8, 1.6, 0.79);
    let clock = 0;
    const step = (seconds: number) => {
      for (let frame = 0; frame < seconds * 60; frame++) {
        clock += 1 / 60;
        camera.pose(clock, 1 / 60, camera.flight.mode === 'held' ? held : null, viewer, false);
        stepKeepers(workers.keepers, 1 / 60, clock, false, false);
      }
    };

    camera.snap();
    step(0.1);
    expect(left.motion).toBe('handsUp');
    expect(right.motion).toBe('hop');

    // Repositioning the camera and clicking again during exposure cannot restart the reaction.
    camera.flight.mode = 'held';
    step(0.15);
    camera.snap();
    step(0.25);
    expect([left.motion, left.face]).toEqual(['wave', 'happy']);
    expect([right.motion, right.face]).toEqual(['shake', 'dizzy']);
    step(0.9);
    expect([left.photo, right.photo]).toEqual([null, null]);
    camera.snap();
    step(0.05);
    expect(left.motion).toBe('hop');
    expect(right.motion).toBe('handsUp');
  });

  it('only reacts to a shutter that fires, including an automatic portrait', () => {
    for (const still of [false, true]) {
      const left = keeperOf(-1, 'welder');
      const right = keeperOf(1, 'mechanic');
      const workers = { keepers: [left, right], cast: [], models: [], pose: () => undefined };
      const camera = irisOf(new Scene(), materials, '#ffffff', workers, still);
      camera.pose(5.18, 1 / 60, null, new Vector3(0, 2, 5), false);
      expect(left.photo).toBeNull();
      expect(right.photo?.dazzled).toBe(still ? undefined : true);

      camera.snap();
      expect(left.photo).toBeNull();
      expect(right.photo?.dazzled).toBe(still ? undefined : true);
    }
  });
});
