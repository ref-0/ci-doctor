import { CanvasTexture, NoColorSpace, RepeatWrapping, SRGBColorSpace } from 'three';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { loadGrain, separateGrain, tiled } from './surfaces';

describe('the workshop finishes', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('keeps height linear, makes raised fibres smoother and leaves the dye neutral', () => {
    const finish = new Uint8ClampedArray([40, 40, 40, 255, 128, 128, 128, 255, 240, 240, 240, 255]);
    const colour = new Uint8ClampedArray(finish.length);

    separateGrain(finish, colour, 0.5);

    expect([...finish]).toEqual([40, 250, 0, 255, 128, 211, 0, 255, 240, 162, 0, 255]);
    expect([...colour]).toEqual([148, 148, 148, 255, 192, 192, 192, 255, 248, 248, 248, 255]);
  });

  it('tiles a surface with independent transforms over the same two sources', () => {
    const map = new CanvasTexture();
    map.colorSpace = SRGBColorSpace;
    map.wrapS = map.wrapT = RepeatWrapping;
    const grain = new CanvasTexture();
    const slab = tiled({ map, roughnessMap: grain, bumpMap: grain, bumpScale: 0.18 }, 5, 3);

    expect(slab.map.source).toBe(map.source);
    expect(slab.bumpMap.source).toBe(grain.source);
    expect(slab.roughnessMap).toBe(slab.bumpMap);
    expect(slab.map.colorSpace).toBe(SRGBColorSpace);
    expect(slab.bumpMap.colorSpace).toBe(NoColorSpace);
    expect(slab.map.wrapS).toBe(RepeatWrapping);
    expect(slab.map.repeat.toArray()).toEqual([5, 3]);
    expect(slab.bumpMap.repeat.toArray()).toEqual([5, 3]);
    expect(map.repeat.toArray()).toEqual([1, 1]);
    expect(grain.repeat.toArray()).toEqual([1, 1]);
  });

  it('can still open the scene if the grain fails to decode or stalls', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('window', globalThis);
    vi.stubGlobal(
      'Image',
      class {
        decode = () => Promise.reject(new Error('unsupported image'));
      },
    );
    await expect(loadGrain()).resolves.toBeNull();
    expect(vi.getTimerCount()).toBe(0);

    vi.stubGlobal(
      'Image',
      class {
        decode = () => new Promise<void>(() => undefined);
      },
    );
    const result = loadGrain();
    await vi.advanceTimersByTimeAsync(3000);
    await expect(result).resolves.toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
});
