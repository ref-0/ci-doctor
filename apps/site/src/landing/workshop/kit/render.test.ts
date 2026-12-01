import { DepthTexture, PerspectiveCamera, Scene, Vector2 } from 'three';
import { describe, expect, it } from 'vite-plus/test';

import { Outline } from './render';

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
