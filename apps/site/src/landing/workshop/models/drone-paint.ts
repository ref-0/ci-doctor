import { CanvasTexture, MeshPhysicalMaterial } from 'three';

import { canvasOf, printGrain, textureOf } from '../kit/drawings';
import { type Surface, tiled } from '../kit/surfaces';

/** The enamel, racing stripe and optical phosphor of each member of the fleet. */
export const liveries = {
  scanner: { name: 'Pip', id: '01', paint: '#19b9ac', stripe: '#f3fff6', glow: '#51fdea' },
  camera: { name: 'Iris', id: '02', paint: '#f06126', stripe: '#fff6db', glow: '#70dfff' },
  courier: { name: 'Zip', id: '03', paint: '#ffbc22', stripe: '#25324a', glow: '#ffb938' },
} as const;

export type DroneKind = keyof typeof liveries;

/**
 * The barrel unrolls from its belly, over the crown and back under. The top of the print
 * meets the exhaust and the bottom meets the lens. Score the same paths into the height
 * and roughness channels so the seams and letters catch light as the drone banks.
 */
export const barrelOf = (enamel: Surface, kind: DroneKind) => {
  const { name, id, paint, stripe } = liveries[kind];
  const { canvas, context } = canvasOf(1024, 320);
  const finish = canvasOf(canvas.width, canvas.height);
  const grain = tiled(enamel, 3, 1);
  const dark = '#172534';
  context.fillStyle = paint;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = stripe;
  context.fillRect(0, 46, 1024, 14);
  context.fillRect(0, 66, 1024, 4);
  context.fillRect(0, 282, 1024, 28);
  context.fillRect(0, 272, 1024, 4);
  printGrain(context, grain.map);
  printGrain(finish.context, grain.bumpMap, undefined, 0, 'source-over');

  const engraved = (c: CanvasRenderingContext2D, relief: boolean) => {
    const groove = relief ? '#49ed00' : '#40280d94';
    const edge = relief ? '#aca100' : '#fffbe4b0';
    const ink = relief ? '#639800' : dark;
    c.save();
    c.lineJoin = 'round';
    const seam = (path: Path2D) => {
      c.save();
      c.lineWidth = 1.8;
      c.translate(0, 2);
      c.strokeStyle = edge;
      c.stroke(path);
      c.translate(0, -2);
      c.strokeStyle = groove;
      c.stroke(path);
      c.restore();
    };

    seam(new Path2D('M0 27H1024 M0 250H122L140 232H352L370 250H654L672 232H884L902 250H1024'));
    seam(new Path2D('M384 0V91L399 106V216L364 251V320 M640 0V91L625 106V216L660 251V320'));

    for (const x of [123, 901]) {
      seam(new Path2D(`M${x} 0v320`));
    }

    c.textAlign = 'center';
    c.fillStyle = ink;
    c.font = '900 70px "Host Grotesk", sans-serif';
    c.fillText(id, 512, 165);
    c.font = 'bold 31px "IBM Plex Mono", monospace';
    c.fillText(name.toUpperCase(), 512, 205);

    for (const side of [-1, 1]) {
      c.save();
      c.translate(512, 0);
      c.scale(side, 1);
      c.fillStyle = ink;
      c.fillRect(67, 114, 4, 95);

      for (let i = 0; i < 9; i += 1) {
        c.fillRect(79, 118 + i * 10.5, i % 4 === 0 ? 15 : 7, 3);
      }

      for (let i = 0; i < 4; i += 1) {
        const x = 159 + i * 15;
        c.fill(new Path2D(`M${x} 31h8l-11 19h-8z`));
      }

      for (const x of [147, 354]) {
        for (const y of [94, 209]) {
          c.fillStyle = ink;
          c.beginPath();
          c.arc(x, y, 5, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = edge;
          c.fillRect(x - 3, y - 1, 6, 2);
        }
      }

      c.fillStyle = ink;

      for (let i = 0; i < 7; i += 1) {
        const x = 250 + i * 13;
        c.fill(new Path2D(`M${x} 282h7l-14 28h-7z`));
      }

      c.translate(137, 0);
      seam(new Path2D('M24 77h36l18 18v112l-18 18H33l-18 -18v-121z'));

      for (let i = 0; i < 6; i += 1) {
        c.fillRect(25, 113 + i * 14, 43, 7);
      }

      c.restore();
    }

    c.restore();
  };

  engraved(context, false);
  engraved(finish.context, true);
  const bumpMap = new CanvasTexture(finish.canvas);
  bumpMap.anisotropy = enamel.map.anisotropy;

  return new MeshPhysicalMaterial({
    map: textureOf(canvas, enamel.map.anisotropy),
    bumpMap,
    roughnessMap: bumpMap,
    bumpScale: 0.27,
    roughness: 0.38,
    metalness: 0.14,
    clearcoat: 0.6,
    clearcoatRoughness: 0.23,
  });
};

/** Iris's coated glass, projected onto its curved tracking eye. */
export const lensOf = (glow: string) => {
  const { canvas, context: c } = canvasOf(384, 384);
  c.translate(192, 192);
  const iris = c.createRadialGradient(0, 0, 0, 0, 0, 192);
  iris.addColorStop(0, '#08122a');
  iris.addColorStop(0.48, '#010719');
  iris.addColorStop(0.51, glow);
  iris.addColorStop(0.59, '#217296');
  iris.addColorStop(0.78, '#0b2444');
  iris.addColorStop(0.86, '#0c1224');
  iris.addColorStop(0.89, '#b1ffff');
  iris.addColorStop(0.93, glow);
  iris.addColorStop(0.98, '#071521');
  c.fillStyle = iris;
  c.fillRect(-192, -192, 384, 384);
  c.save();

  for (let i = 0; i < 72; i += 1) {
    c.rotate(Math.PI / 36);
    c.fillStyle = i % 6 === 0 ? '#b6fcffbc' : '#a4f4ff58';
    c.fillRect(-1, 126, 2, i % 6 === 0 ? 30 : 14);
  }

  c.restore();

  for (const [x, y, r] of [
    [-57, -68, 31],
    [-17, -98, 9],
    [68, 41, 13],
  ] as const) {
    c.fillStyle = '#f5ffff';
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.fill();
  }

  return textureOf(canvas, 4);
};
