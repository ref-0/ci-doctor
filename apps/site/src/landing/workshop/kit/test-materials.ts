import { CanvasTexture, MeshPhysicalMaterial } from 'three';

import type { Materials } from './parts';

const plain = new MeshPhysicalMaterial();

const grain = new CanvasTexture();

const flat = { map: grain, roughnessMap: grain, bumpMap: grain, bumpScale: 0 };

/** Plain finishes for joint and motion tests that run without a browser. */
export const testMaterials: Materials = {
  surfaces: {
    brushed: flat,
    enamel: flat,
    rubber: flat,
    walnut: flat,
    linen: flat,
    paper: flat,
    concrete: flat,
    carbon: flat,
    leather: flat,
  },
  leather: plain,
  aluminium: plain,
  graphite: plain,
  steel: plain,
  rubber: plain,
  glass: plain,
  clear: plain,
  blue: plain,
  trim: plain,
  carbon: plain,
  chrome: plain,
  copper: plain,
  ready: plain,
  amber: plain,
  fault: plain,
  shell: plain,
};
