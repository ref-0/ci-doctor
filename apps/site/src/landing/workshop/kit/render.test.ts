import {
  BoxGeometry,
  DepthTexture,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  Scene,
  ShaderMaterial,
  Texture,
  Vector2,
} from 'three';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { disposeModels, Outline, warmTextures } from './render';

describe('the outline round what the pointer is on', () => {
  it('reads where a thing is hidden from the frame’s own depth, not a second render of the scene', () => {
    const scene = new Scene();
    const depth = new DepthTexture(1, 1);
    const outline = new Outline(new Vector2(8, 8), scene, new PerspectiveCamera(), depth);
    const { fragmentShader, uniforms } = outline.prepareMaskMaterial;

    expect(fragmentShader).toContain('texture2DProj( sceneDepth, projTexCoord ).x');
    expect(fragmentShader).not.toContain('unpackRGBAToDepth(');
    expect(uniforms['sceneDepth']?.value).toBe(depth);
  });

  it('gives three.js’s depth render an empty scene, and its mask render the shown one', () => {
    const scene = new Scene();
    const outline = new Outline(
      new Vector2(8, 8),
      scene,
      new PerspectiveCamera(),
      new DepthTexture(1, 1),
    );

    outline._changeVisibilityOfSelectedObjects(false);

    expect(outline.renderScene).not.toBe(scene);
    expect(outline.renderScene.children).toEqual([]);

    outline._changeVisibilityOfSelectedObjects(true);

    expect(outline.renderScene).toBe(scene);
  });
});

describe('loading models a frame at a time', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const setup = () => {
    const request = vi.fn<(run: FrameRequestCallback) => number>().mockReturnValue(23);
    const cancel = vi.fn<(frame: number) => void>();
    vi.stubGlobal('requestAnimationFrame', request);
    vi.stubGlobal('cancelAnimationFrame', cancel);
    const map = new Texture();
    const grain = new Texture();
    const material = new MeshStandardMaterial({ map, bumpMap: grain, roughnessMap: grain });
    const model = new Mesh(new BoxGeometry(), material);
    const initTexture = vi.fn<(texture: Texture) => void>();
    const loading = new AbortController();
    const start = () => warmTextures({ initTexture }, model, loading.signal);

    return { request, cancel, initTexture, loading, start, map, grain };
  };

  it('sends a shared map once and forgets each frame as it runs', async () => {
    const { request, cancel, initTexture, loading, start, map, grain } = setup();
    const ready = start();
    expect(initTexture.mock.calls).toEqual([[map]]);
    request.mock.calls[0]?.[0](16);
    await Promise.resolve();
    expect(initTexture.mock.calls).toEqual([[map], [grain]]);
    request.mock.calls[1]?.[0](32);
    await ready;

    loading.abort();
    expect(request).toHaveBeenCalledTimes(2);
    expect(cancel).not.toHaveBeenCalled();
  });

  it('stops an upload on close without waiting for another frame or touching the renderer again', async () => {
    const { request, cancel, initTexture, loading, start } = setup();
    const ready = start();
    loading.abort();

    await expect(ready).rejects.toBe(loading.signal.reason);
    await expect(start()).rejects.toBe(loading.signal.reason);
    expect(initTexture).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledTimes(1);
    expect(cancel).toHaveBeenCalledWith(23);
  });
});

describe('releasing the workshop', () => {
  it('disposes shared surfaces, drawings and geometry once, including pictures in shaders', () => {
    const scene = new Scene();
    const geometry = new BoxGeometry();
    const [ink, relief, letters, spare] = [
      new Texture(),
      new Texture(),
      new Texture(),
      new Texture(),
    ];
    const paint = new MeshStandardMaterial({
      map: ink,
      roughnessMap: relief,
      metalnessMap: relief,
      bumpMap: relief,
    });
    const sign = new MeshBasicMaterial({ map: ink });
    const projection = new ShaderMaterial({ uniforms: { letters: { value: letters } } });
    scene.add(
      new Mesh(geometry, paint),
      new Mesh(geometry, paint),
      new Mesh(geometry, [sign, projection]),
    );

    const disposed = [ink, relief, letters, spare, paint, sign, projection, geometry].map(
      (resource) => vi.spyOn(resource, 'dispose'),
    );
    disposeModels(scene, [spare, ink]);

    disposed.forEach((spy) => expect(spy).toHaveBeenCalledTimes(1));
  });
});
