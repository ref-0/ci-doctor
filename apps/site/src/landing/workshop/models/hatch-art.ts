import { CanvasTexture, MeshStandardMaterial, PlaneGeometry } from 'three';

import { canvasOf, drawHazardBand, printGrain, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import type { Materials } from '../kit/parts';
import { tiled } from '../kit/surfaces';

/** A station's number follows the workbench. The lights have their own FL series. */
export interface BayId {
  readonly kind: 'bench' | 'lamp';
  readonly index: number;
}

const sheet = { width: 1024, height: 512, label: 164 } as const;

/** The pressed ribs stand proud of the pan, with the finish worn off the high spots. */
const faceOf = (c: CanvasRenderingContext2D, relief: boolean) => {
  const steel = relief ? '#89a2c5' : '#73828e';
  const crease = relief ? '#31d794' : '#222d35';
  const bright = relief ? '#d276dd' : '#cad0ce';
  c.fillStyle = relief ? '#78a477' : '#435362';
  c.fillRect(0, 0, sheet.width, sheet.height);
  const diamond = new Path2D('M-17 0L-4 -4H4L17 0L4 4H-4Z');

  for (const side of [-1, 1]) {
    c.save();
    c.translate(512, 128);
    c.scale(side, 1);
    const rim = new Path2D('M103 -62L130 -89H448L474 -63V63L448 89H130L103 62Z');
    c.lineWidth = 12;
    c.strokeStyle = crease;
    c.stroke(rim);
    c.lineWidth = 3;
    c.strokeStyle = bright;
    c.stroke(rim);
    c.fillStyle = steel;
    c.fill(rim);
    c.save();
    c.clip(rim);

    for (let row = 0; row < 6; row++) {
      for (let column = 0; column < 12; column++) {
        c.save();
        c.translate(118 + column * 31, -78 + row * 31);
        c.rotate((row + column) % 2 === 0 ? 0.7 : -0.7);
        c.fillStyle = crease;
        c.fill(diamond);
        c.translate(0, -2.3);
        c.fillStyle = bright;
        c.fill(diamond);
        c.restore();
      }
    }

    c.restore();
    c.fillStyle = relief ? '#8eb235' : '#ffac36';
    c.fill(new Path2D('M411 -89H448L474 -63V63L448 89H411L437 63V-63Z'));
    c.fillRect(116, 103, 338, 5);
    c.fillStyle = relief ? '#688bbd' : '#19262e';
    c.fillRect(116, -107, 338, 5);

    for (const y of [-103, 103]) {
      for (const x of [97, 474]) {
        c.beginPath();
        c.arc(x, y, 7.4, 0, 2 * Math.PI);
        c.fillStyle = crease;
        c.fill();
        c.fillStyle = bright;
        c.fillRect(x - 4, y - 1.5, 8, 2.5);
      }
    }

    c.restore();
  }
};

/** Six enamel ID plates, a lifting chevron, the sill tape and the deck share one pair of textures. */
const artOf = (materials: Materials, inks: Inks, anisotropy: number) => {
  const { canvas, context: c } = canvasOf(sheet.width, sheet.height);
  const relief = canvasOf(sheet.width, sheet.height);
  const brushed = tiled(materials.surfaces.brushed, 4, 2);
  const band = canvasOf(512, 54);
  drawHazardBand(band.context, '#f2b840');

  for (const layer of [c, relief.context]) {
    const depth = layer !== c;
    faceOf(layer, depth);

    if (depth) {
      layer.fillStyle = '#8bb83b';
      layer.fillRect(0, 272, 512, 54);
    } else layer.drawImage(band.canvas, 0, 272);
    layer.fillStyle = depth ? '#4ab093' : '#15212a';
    layer.fillRect(0, 352, sheet.width, 160);

    for (let i = 0; i < 6; i++) {
      const lamp = i >= 4;
      const x = i * sheet.label + 96;
      layer.fillStyle = depth ? '#759a39' : lamp ? '#88dde2' : '#ffb339';
      layer.fillRect(x - 74, 372, 148, 26);
      layer.textAlign = 'center';
      layer.textBaseline = 'middle';
      layer.fillStyle = depth ? '#53936a' : '#17232c';
      layer.font = `700 21px ${inks.mono}`;
      layer.fillText(lamp ? 'FL' : 'LIFT', x, 386);
      layer.font = `700 95px ${inks.mono}`;
      layer.fillStyle = depth ? '#a4a766' : '#efeada';
      layer.fillText(String((i % 4) + 1).padStart(2, '0'), x, 452);
    }

    layer.save();
    layer.translate(770, 297);
    layer.fillStyle = depth ? '#96a961' : '#f7bb54';

    for (const dx of [-50, 0, 50]) {
      layer.translate(dx, 0);
      layer.fill(new Path2D('M-20 18V1L0 -16L20 1V18L0 1Z'));
      layer.translate(-dx, 0);
    }

    layer.restore();
  }

  printGrain(c, brushed.map);
  relief.context.globalAlpha = 0.22;
  printGrain(relief.context, brushed.bumpMap, undefined, 0, 'source-over');
  const finish = new CanvasTexture(relief.canvas);
  finish.anisotropy = anisotropy;

  return new MeshStandardMaterial({
    map: textureOf(canvas, anisotropy),
    bumpMap: finish,
    roughnessMap: finish,
    metalnessMap: finish,
    roughness: 0.84,
    metalness: 1,
    bumpScale: 0.46,
  });
};

const sheets = new WeakMap<Materials, MeshStandardMaterial>();

/** Every hatch draws from the same sheet, including the narrow rims, laid along their own axes. */
export const hatchArt = (materials: Materials, inks: Inks, anisotropy: number) => {
  const art = sheets.get(materials) ?? artOf(materials, inks, anisotropy);
  sheets.set(materials, art);

  return art;
};

export type Mark = 'tread' | 'band' | 'chevrons' | BayId;

/** A sliver of the print on a plane facing up, with a gutter so the neighbouring inks stay out. */
export const plateOf = (wide: number, deep: number, mark: Mark) => {
  const area = () => {
    if (mark === 'tread') return [4, 4, 1016, 248] as const;

    if (mark === 'band') return [4, 275, 504, 48] as const;

    if (mark === 'chevrons') return [691, 271, 158, 55] as const;
    const slot = mark.kind === 'bench' ? mark.index - 1 : mark.index + 4;

    return [slot * sheet.label + 20, 366, 152, 135] as const;
  };

  const [x, y, w, h] = area();
  const panel = new PlaneGeometry(wide, deep).rotateX(-Math.PI / 2);
  const uv = panel.getAttribute('uv');

  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (x + w * uv.getX(i)) / sheet.width, 1 - (y + h * (1 - uv.getY(i))) / sheet.height);

  return panel;
};
