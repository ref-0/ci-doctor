import { CanvasTexture, MeshPhysicalMaterial, Scene, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vite-plus/test';

import { testMaterials as materials } from './kit/test-materials';
import { irisOf } from './opening-drone';
import { keeperOf, stepKeepers } from './shelf-keepers';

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

describe('photos on the opening shelf', () => {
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
