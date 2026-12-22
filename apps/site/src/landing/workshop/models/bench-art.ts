import { MeshStandardMaterial } from 'three';

import { canvasOf, printGrain, textureOf } from '../kit/drawings';
import type { Surface } from '../kit/surfaces';

interface SurfaceFinish {
  readonly roughness: number;
  readonly metalness: number;
}

/** A bench top's canvas: drawn by `draw` on a canvas `width` by `height`, as a material. */
export const surfaceOf = (
  surface: Surface,
  [width, height]: readonly [number, number],
  draw: (context: CanvasRenderingContext2D, width: number, height: number) => void,
  options: SurfaceFinish,
) => {
  const { canvas, context } = canvasOf(width, height);
  draw(context, width, height);
  printGrain(context, surface.map);

  return new MeshStandardMaterial({
    ...surface,
    map: textureOf(canvas, surface.map.anisotropy),
    ...options,
  });
};

/** Worn rims catch the light, leaving the threaded holes dark. */
const bore = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  for (const [offset, colour] of [
    [1.7, '#fff1ce88'],
    [0, '#122027cc'],
  ] as const) {
    c.beginPath();
    c.arc(x, y + offset, r, 0, Math.PI * 2);
    c.fillStyle = colour;
    c.fill();
  }
};

/** Grazes from dragging steel across the top. Each bench keeps its own pattern between visits. */
const scuffs = (c: CanvasRenderingContext2D, width: number, height: number, count: number) => {
  c.save();
  c.lineWidth = 1.3;

  for (let i = 0; i < count; i++) {
    const x = (i * 173.42) % width;
    const y = (i * 99.463) % height;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + 24 + 44 * Math.sin(i * 3.47), y + 17 * Math.cos(i * 5.02));
    c.strokeStyle = i % 2 === 0 ? '#2320242f' : '#ffeec33b';
    c.stroke();
  }

  c.restore();
};

/** A heat-tinted steel plate, as welding leaves it: straw, bronze, violet and blue rings round dark soot. */
export const scorchedPlate = (context: CanvasRenderingContext2D, width: number, height: number) => {
  context.fillStyle = '#85878a';
  context.fillRect(0, 0, width, height);

  [
    [0.38, 0.5, 0.42],
    [0.7, 0.35, 0.26],
    [0.2, 0.25, 0.18],
  ].forEach(([x = 0, y = 0, size = 0]) => {
    const [cx, cy, r] = [x * width, y * height, size * width];
    const heat = context.createRadialGradient(cx, cy, 0, cx, cy, r);
    heat.addColorStop(0, 'rgba(22,18,14,0.92)');
    heat.addColorStop(0.22, 'rgba(70,45,22,0.8)');
    heat.addColorStop(0.38, 'rgba(160,110,50,0.6)');
    heat.addColorStop(0.55, 'rgba(110,70,140,0.5)');
    heat.addColorStop(0.72, 'rgba(60,100,170,0.38)');
    heat.addColorStop(1, 'rgba(60,100,170,0)');
    context.fillStyle = heat;
    context.fillRect(0, 0, width, height);
  });

  context.lineWidth = 4;
  context.strokeStyle = '#272328a0';
  context.strokeRect(3, 3, width - 6, height - 6);

  for (let row = 0; row < 7; row++) {
    for (let i = 0; i < 11; i++) {
      if (row > 1 && row < 5 && i > 0 && i < 10) continue;
      bore(context, 28 + (i * (width - 56)) / 10, 26 + (row * (height - 52)) / 6, 7);
    }
  }

  scuffs(context, width, height, 184);
};

/** A repair mat with a centreline, angle guides, numbered probe pads and a grounding stud. */
export const matSurface = (c: CanvasRenderingContext2D, w: number, h: number) => {
  c.fillStyle = '#12676c';
  c.fillRect(0, 0, w, h);

  for (let i = 0; i < w; i += 24) {
    c.fillStyle = i % 120 === 0 ? '#aff8d562' : '#bbf7df36';
    c.fillRect(i, 0, 1.8, h);
    c.fillRect(0, i, w, 1.8);
  }

  c.strokeStyle = '#cdf0cd99';
  c.lineWidth = 3;
  c.strokeRect(12, 12, w - 24, h - 24);
  c.beginPath();
  c.moveTo(w / 2 - 186, h / 2);
  c.lineTo(w / 2 + 186, h / 2);
  c.moveTo(w / 2, 70);
  c.lineTo(w / 2, h - 70);
  c.stroke();

  for (const radius of [67, 124]) {
    c.beginPath();
    c.arc(w / 2, h / 2, radius, 0, Math.PI * 2);
    c.stroke();
  }

  c.font = 'bold 23px monospace';
  c.fillStyle = '#dcfbdc';
  c.fillText('ESD SAFE', w - 174, h - 32);

  for (let i = 0; i < 4; i++) {
    const x = 291 + i * 72;
    c.beginPath();
    c.roundRect(x, 28, 62, 52, 9);
    c.fillStyle = '#042b347a';
    c.fill();
    c.stroke();
    c.fillStyle = '#c4e5c7';
    c.fillText('0' + String(i + 1), x + 16, 61);
  }

  bore(c, w - 37, 37, 14);
};

/** A gridded, heat-resistant build surface. The four corner marks move with the bed. */
export const printBed = (c: CanvasRenderingContext2D, width: number, height: number) => {
  c.fillStyle = '#413327';
  c.fillRect(0, 0, width, height);

  for (let i = 0; i < width; i += 24) {
    c.fillStyle = '#ffd39a59';
    c.fillRect(i, 0, 1, height);
    c.fillRect(0, i, width, 1);
  }

  c.strokeStyle = '#f9bb6f';
  c.lineWidth = 4;
  c.strokeRect(14, 14, width - 28, height - 28);

  for (const x of [27, width - 27]) {
    for (const y of [27, height - 27]) bore(c, x, y, 7);
  }

  c.font = 'bold 18px monospace';
  c.fillStyle = '#ffcc6c';
  c.fillText('HOT', width / 2 - 17, height - 22);
};

/** A matt splashback with holes for tool hooks and a shallow folded top edge. */
export const pegboard = (c: CanvasRenderingContext2D, width: number, height: number) => {
  c.fillStyle = '#2d4353';
  c.fillRect(0, 0, width, height);

  for (let x = 16; x < width; x += 31) {
    for (let y = 16; y < height; y += 31) bore(c, x, y, 5);
  }

  c.fillStyle = '#111d2777';
  c.fillRect(0, 0, width, 12);
};

/** Laminated hardwood with two rows of dog holes and cut marks from the assembly fixtures. */
export const butcherBlock = (context: CanvasRenderingContext2D, width: number, height: number) => {
  const tones = ['#ffce88', '#dc9c66', '#ffe2b6', '#cb8f61', '#efb17a', '#faca8f'];
  const strips = 10;
  const each = height / strips;

  for (let strip = 0; strip < strips; strip++) {
    context.fillStyle = tones[strip % tones.length] ?? '#ffce88';
    context.fillRect(0, strip * each, width, each);
    context.fillStyle = 'rgba(70,40,16,0.5)';
    context.fillRect(0, strip * each, width, 1.5);
  }

  for (const front of [0.2, 0.825]) {
    for (let x = 32; x < width; x += 58) bore(context, x, height * front, 5);
  }

  scuffs(context, width, height, 65);
};
