import { MeshStandardMaterial, PlaneGeometry } from 'three';

import { canvasOf, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import { box, crisp, groupOf, type Materials, part, rounded } from '../kit/parts';

/** Glazed instrument common to the two ends of the conveyor. Refresh the texture
 * only if the legend, colour or a whole segment of the progress bar changed. */
export const terminalPanel = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  width: number,
  height: number,
) => {
  const { canvas, context: c } = canvasOf(448, 124);
  const map = textureOf(canvas, anisotropy);
  const glass = crisp(
    new MeshStandardMaterial({
      map,
      emissiveMap: map,
      emissive: '#ffffff',
      emissiveIntensity: 0.83,
      metalness: 0.18,
      roughness: 0.21,
    }),
  );
  const group = groupOf([
    part(rounded(width + 0.054, height + 0.053, 0.037, 0.014), materials.aluminium),
    part(rounded(width + 0.034, height + 0.033, 0.024, 0.01), materials.rubber, [0, 0, 0.013]),
    part(box(width + 0.008, height + 0.008, 0.012), materials.glass, [0, 0, 0.021]),
    part(new PlaneGeometry(width, height), glass, [0, 0, 0.028]),
  ]);
  let code = '';
  let line = '';
  let tint = '';
  let count = -1;

  const write = (tag: string, value: string, colour: string, share: number) => {
    const lit = Math.round(share * 12);
    if (code === tag && line === value && tint === colour && lit === count) return;

    code = tag;
    line = value;
    tint = colour;
    count = lit;
    c.fillStyle = '#081824';
    c.fillRect(0, 0, 448, 124);
    c.fillStyle = colour;
    c.beginPath();
    c.roundRect(13, 13, 145, 74, 10);
    c.fill();
    c.font = `800 49px ${inks.mono}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#071420';
    c.fillText(tag, 85, 52, 130);
    c.fillStyle = '#edf9fe';
    c.font = `bold 62px ${inks.mono}`;
    c.fillText(value, 298, 54, 254);

    for (let i = 0; i < 12; i++) {
      c.fillStyle = i < lit ? colour : '#294150';
      c.fillRect(14 + i * 35.5, 99, 29.5, 12);
    }

    map.needsUpdate = true;
  };

  return { group, write };
};
