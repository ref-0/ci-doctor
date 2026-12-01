import { CanvasTexture, SRGBColorSpace } from 'three';

import type { Inks } from './inks';

/** What a robot's face shows on its visor. */
export type Face =
  | 'calm'
  | 'happy'
  | 'focus'
  | 'surprised'
  | 'dizzy'
  | 'annoyed'
  | 'curious'
  | 'proud'
  | 'lowBattery'
  | 'charging';

/** The mark that pops up over a robot's head for a moment, a light bulb among them, or none. */
export type Say = '!' | '?' | '♪' | '…' | '✓' | 'bulb' | null;

/** A canvas of the given size, with its 2D context. */
export const canvasOf = (width: number, height: number) => {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('No 2D canvas');

  return { canvas, context };
};

/** A texture drawn from a canvas, in sRGB, sharp at a slant. */
export const textureOf = (canvas: HTMLCanvasElement, anisotropy: number) => {
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = anisotropy;

  return texture;
};

/** The 64 letters light made of code is written in. */
const codeLetters = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ{}[]<>()/\\|=+-*#$%&@!?;:_~^"';

/** A sheet of the code's letters, eight by eight, white on black, for a shader to pick from. */
export const codeSheet = (mono: string) => {
  const { canvas, context } = canvasOf(512, 512);
  context.fillStyle = '#000';
  context.fillRect(0, 0, 512, 512);
  context.fillStyle = '#fff';
  context.font = `700 46px ${mono}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';

  for (let index = 0; index < codeLetters.length; index++)
    context.fillText(
      codeLetters.charAt(index),
      (index % 8) * 64 + 32,
      Math.floor(index / 8) * 64 + 34,
    );

  return canvas;
};

/** The ink every robot's eyes glow in, and the visor's glass behind them. */
const eyeInk = '#9fd0ff';

const glass = '#050708';

/** The ink a flat battery's last bar flashes in, and the ink charging thunderbolts glow in. */
const flatInk = '#ff6a55';

const boltInk = '#ffe27a';

/** A thunderbolt's corners round the middle of the left eye, the right eye's mirrored. */
const bolt = [
  [5, -30],
  [-16, 5],
  [-2, 5],
  [-6, 30],
  [16, -6],
  [2, -6],
] as const;

/**
 * Draws one eye as a flat battery, its nub to the `out` side: an outline with its last bar
 * flashing, lit while `beat`, its place in the loop from 0 to 1, is in the loop's first half.
 */
const drawFlat = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  out: number,
  beat: number,
) => {
  context.save();
  context.lineWidth = 7;
  context.roundRect(x - 23, y - 15, 46, 30, 7);
  context.stroke();
  context.beginPath();
  context.roundRect(x + out * 27 - 3, y - 7, 6, 14, 2);
  context.fill();

  if (beat < 0.5) {
    context.fillStyle = flatInk;
    context.shadowColor = flatInk;
    context.beginPath();
    context.roundRect(x - out * 13 - 6, y - 9, 12, 18, 3);
    context.fill();
  }

  context.restore();
};

/**
 * Draws one eye as a thunderbolt, mirrored by `out`, filling with light from its foot up as `beat`
 * goes from 0 to 1, and full for the loop's last fifth.
 */
const drawBolt = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  out: number,
  beat: number,
) => {
  const trace = () => {
    context.beginPath();
    bolt.forEach(([across, down]) => context.lineTo(x - across * out, y + down));
    context.closePath();
  };

  const full = Math.min(1, beat * 1.25);
  context.save();
  context.strokeStyle = boltInk;
  context.fillStyle = boltInk;
  context.shadowColor = boltInk;
  context.lineWidth = 5;
  context.globalAlpha = 0.5 + full * 0.5;
  trace();
  context.stroke();
  context.globalAlpha = 1;
  context.clip();
  context.fillRect(x - 20, y + 32 - 64 * full, 40, 64 * full);
  context.restore();
};

/**
 * Draws a robot's face on its visor's canvas: two big eyes, shaped by its face, half shut while it
 * blinks, glancing by `look` across and up, each from −1 to 1. A flat battery flashes, and
 * thunderbolts fill, by `beat`, their place in their loop from 0 to 1.
 */
export const drawFace = (
  context: CanvasRenderingContext2D,
  face: Face,
  blink: number,
  look: { readonly x: number; readonly y: number },
  beat = 0,
) => {
  const { width, height } = context.canvas;
  context.fillStyle = glass;
  context.fillRect(0, 0, width, height);
  context.strokeStyle = eyeInk;
  context.fillStyle = eyeInk;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.lineWidth = 15;
  context.shadowColor = eyeInk;
  context.shadowBlur = 22;

  const [cx, cy] = [width / 2 + look.x * 16, height / 2 - look.y * 12];
  const eyes = [cx - 50, cx + 50] as const;
  const open = Math.max(0.1, 1 - blink);

  eyes.forEach((x, side) => {
    const mirror = side === 0 ? 1 : -1;
    context.beginPath();

    switch (face) {
      case 'happy':
      case 'proud':
        context.arc(x, cy + 12, 22, Math.PI * 1.12, Math.PI * 1.88);
        context.stroke();
        break;
      case 'focus':
        context.roundRect(x - 24, cy - 9 * open, 48, 18 * open, 9);
        context.fill();
        break;
      case 'surprised':
        context.arc(x, cy, 24 * Math.max(0.15, open), 0, Math.PI * 2);
        context.stroke();
        break;
      case 'dizzy':
        context.moveTo(x - 18, cy - 18);
        context.lineTo(x + 18, cy + 18);
        context.moveTo(x + 18, cy - 18);
        context.lineTo(x - 18, cy + 18);
        context.stroke();
        break;
      case 'annoyed':
        context.moveTo(x - 24, cy - 10 - mirror * 10);
        context.lineTo(x + 24, cy - 10 + mirror * 10);
        context.stroke();
        context.beginPath();
        context.roundRect(x - 18, cy + 4, 36, 16 * open, 8);
        context.fill();
        break;
      case 'curious':
        context.roundRect(
          x - 16,
          cy - (side === 0 ? 28 : 19) * open,
          32,
          (side === 0 ? 56 : 38) * open,
          15,
        );
        context.fill();
        break;
      case 'lowBattery':
        drawFlat(context, x, cy, -mirror, beat);
        break;
      case 'charging':
        drawBolt(context, x, cy, -mirror, beat);
        break;
      case 'calm':
        context.roundRect(x - 16, cy - 23 * open, 32, 46 * open, 15);
        context.fill();
        break;
    }
  });

  if (face === 'proud') {
    context.beginPath();
    context.arc(cx, cy + 36, 18, Math.PI * 0.15, Math.PI * 0.85);
    context.stroke();
  }

  context.shadowBlur = 0;
};

/** A mark as an image, in the given colour, drawn from its icon on the page. */
export const markOf = async (icon: SVGSVGElement | null, color: string) => {
  if (icon === null) return null;

  const copy = icon.cloneNode(true);
  if (!(copy instanceof SVGSVGElement)) return null;

  copy.setAttribute('width', '128');
  copy.setAttribute('height', '128');
  copy.style.color = color;
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`;
  await image.decode().catch(() => undefined);

  return image;
};

/** The hopper's screen on the wall: how many PRs wait to be checked, lit as a warning while they pile up, and a block for each. */
export const drawQueue = (context: CanvasRenderingContext2D, inks: Inks, waiting: number) => {
  const { width, height } = context.canvas;
  const ink = waiting > 8 ? inks.conflict : waiting > 3 ? inks.attention : inks.done;
  context.fillStyle = glass;
  context.fillRect(0, 0, width, height);
  context.textBaseline = 'middle';
  context.fillStyle = 'rgba(255,255,255,0.5)';
  context.font = `500 30px ${inks.mono}`;
  context.fillText('PRs waiting', 24, height * 0.3);
  context.fillStyle = ink;
  context.font = `600 58px ${inks.mono}`;
  context.fillText(String(waiting), 24, height * 0.68);

  const [size, gap, columns] = [14, 5, 6];
  context.fillStyle = ink;

  for (let block = 0; block < Math.min(waiting, 36); block++) {
    const [column, row] = [block % columns, Math.floor(block / columns)];
    context.globalAlpha = 0.85;
    context.fillRect(
      width - 24 - (columns - column) * (size + gap),
      height - 22 - (row + 1) * (size + gap),
      size,
      size,
    );
  }

  context.globalAlpha = 1;
};

/** An upgrade's face: dark glass with its skill's mark lit in the middle. */
export const drawUpgrade = (context: CanvasRenderingContext2D, mark: HTMLImageElement | null) => {
  const { width, height } = context.canvas;
  context.fillStyle = '#0b0d0e';
  context.fillRect(0, 0, width, height);
  context.strokeStyle = 'rgba(255,255,255,0.1)';
  context.lineWidth = 4;
  context.strokeRect(3, 3, width - 6, height - 6);

  if (mark === null) return;

  const size = height * 0.66;
  context.drawImage(mark, (width - size) / 2, (height - size) / 2, size, size);
};

/** The bin's display: how many builds have merged to main. */
export const drawCounter = (context: CanvasRenderingContext2D, inks: Inks, merged: number) => {
  const { width, height } = context.canvas;
  context.fillStyle = glass;
  context.fillRect(0, 0, width, height);
  context.textBaseline = 'middle';
  context.fillStyle = 'rgba(255,255,255,0.5)';
  context.font = `500 30px ${inks.mono}`;
  context.fillText('main', 24, height * 0.3);
  context.fillStyle = inks.merged;
  context.font = `600 58px ${inks.mono}`;
  context.fillText(merged.toLocaleString('en-US'), 24, height * 0.68);
};

/** A crate's side: its build's short hash, etched. */
export const drawHash = (context: CanvasRenderingContext2D, inks: Inks, hash: string) => {
  const { width, height } = context.canvas;
  context.fillStyle = '#d9d8d2';
  context.fillRect(0, 0, width, height);
  context.fillStyle = 'rgba(20,22,23,0.75)';
  context.font = `500 ${height * 0.3}px ${inks.mono}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(hash, width / 2, height * 0.58);
  context.fillRect(width * 0.12, height * 0.2, width * 0.76, height * 0.05);
  context.textAlign = 'start';
};

/** A machine's name plate: its words and a thin edge in one ink, on near-black, as a lit sign. */
export const drawNameplate = (
  context: CanvasRenderingContext2D,
  inks: Inks,
  { words, ink }: { readonly words: string; readonly ink: string },
) => {
  const { width, height } = context.canvas;
  const edge = Math.round(height * 0.07);
  context.fillStyle = '#0b0d0e';
  context.fillRect(0, 0, width, height);
  context.strokeStyle = ink;
  context.lineWidth = edge;
  context.strokeRect(edge * 1.5, edge * 1.5, width - edge * 3, height - edge * 3);
  context.fillStyle = ink;
  context.font = `500 ${Math.round(height * 0.46)}px ${inks.mono}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(words, width / 2, height * 0.54);
  context.textAlign = 'start';
  context.textBaseline = 'alphabetic';
};

/** The cache press's stamp on a build's lid: a rubber stamp's tick and CACHED in the done ink, a little askew, on a clear ground. */
export const drawCacheStamp = (context: CanvasRenderingContext2D, inks: Inks) => {
  const { width, height } = context.canvas;
  context.clearRect(0, 0, width, height);
  context.save();
  context.translate(width / 2, height / 2);
  context.rotate(-0.12);
  context.strokeStyle = inks.done;
  context.fillStyle = inks.done;
  context.lineWidth = height * 0.07;
  context.strokeRect(-width * 0.44, -height * 0.36, width * 0.88, height * 0.72);
  context.font = `700 ${Math.round(height * 0.34)}px ${inks.mono}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('✓ CACHED', 0, height * 0.03);
  context.restore();
};

/** The retry loop's belt: dark rubber with a faint amber chevron pointing back toward the loader, to tile and scroll as it runs. */
export const drawRetryBelt = (context: CanvasRenderingContext2D, ink: string) => {
  const { width, height } = context.canvas;
  context.fillStyle = '#151718';
  context.fillRect(0, 0, width, height);
  context.strokeStyle = ink;
  context.globalAlpha = 0.5;
  context.lineWidth = width * 0.12;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  context.moveTo(width * 0.62, height * 0.22);
  context.lineTo(width * 0.36, height * 0.5);
  context.lineTo(width * 0.62, height * 0.78);
  context.stroke();
  context.globalAlpha = 1;
};

/** How the LED signs are laid out: how many dot rows a letter stands on, and how much of a dot's cell it fills. */
const led = { rows: 13, fill: 0.62 } as const;

/**
 * Draws a word as a dot-matrix LED panel: every dot of the grid faintly visible when off, the
 * letters' dots lit in `ink` with a white-hot core and a soft glow, a thin bezel round the panel
 * and a rivet at each corner. The word is sampled from a small canvas, one pixel a dot. Each layer
 * of dots is one shape, so its glow is blurred once rather than once a dot.
 */
export const drawLedSign = (
  context: CanvasRenderingContext2D,
  word: string,
  inks: Inks,
  ink = inks.primary,
) => {
  const [width, height] = [context.canvas.width, context.canvas.height];
  const pitch = (height * 0.74) / led.rows;
  const columns = Math.floor((width - pitch * 4) / pitch);
  const [left, top] = [(width - columns * pitch) / 2, (height - led.rows * pitch) / 2];

  const { canvas: sample, context: mask } = canvasOf(columns, led.rows);
  mask.font = `800 ${led.rows + 2}px ${inks.sans}`;
  mask.textBaseline = 'middle';
  mask.textAlign = 'center';
  const spread = Math.min(1, (columns - 6) / (mask.measureText(word).width + word.length * 1.6));
  mask.letterSpacing = `${1.6 * spread}px`;
  mask.setTransform(spread, 0, 0, 1, columns / 2, led.rows / 2 + 1);
  mask.fillStyle = '#fff';
  mask.fillText(word, 0, 0);
  const lit = mask.getImageData(0, 0, sample.width, sample.height).data;

  context.fillStyle = '#06080a';
  context.fillRect(0, 0, width, height);
  context.strokeStyle = 'rgba(255,255,255,0.14)';
  context.lineWidth = 3;
  context.strokeRect(6, 6, width - 12, height - 12);
  context.fillStyle = '#8a9096';
  [
    [16, 16],
    [width - 16, 16],
    [16, height - 16],
    [width - 16, height - 16],
  ].forEach(([x = 0, y = 0]) => {
    context.beginPath();
    context.arc(x, y, 5, 0, Math.PI * 2);
    context.fill();
  });

  const radius = (pitch * led.fill) / 2;
  const dots = Array.from({ length: columns * led.rows }, (_, index) => index);
  const on = dots.filter((index) => (lit[index * 4 + 3] ?? 0) > 110);
  const fillDots = (indices: ReadonlyArray<number>, size: number) => {
    context.beginPath();
    indices.forEach((index) => {
      const [x, y] = [
        left + ((index % columns) + 0.5) * pitch,
        top + (Math.floor(index / columns) + 0.5) * pitch,
      ];
      context.moveTo(x + size, y);
      context.arc(x, y, size, 0, Math.PI * 2);
    });
    context.fill();
  };

  context.fillStyle = ink;
  context.globalAlpha = 0.09;
  fillDots(dots, radius);

  context.globalAlpha = 1;
  context.shadowColor = ink;
  context.shadowBlur = pitch * 1.4;
  fillDots(on, radius);
  context.shadowBlur = 0;
  context.fillStyle = '#eef6ff';
  fillDots(on, radius * 0.45);
};

/**
 * Draws a ticker strip to scroll sideways under an LED sign: small mono words in `ink`, spaced
 * along the strip with a dot between them, on near-black. The strip grows as wide as its words
 * need, so none overlaps the next, and repeats, so its ends meet.
 */
export const drawTicker = (
  context: CanvasRenderingContext2D,
  words: ReadonlyArray<string>,
  inks: Inks,
) => {
  const height = context.canvas.height;
  const font = `600 ${Math.round(height * 0.6)}px ${inks.mono}`;
  const gap = height * 1.4;
  context.font = font;
  const widths = words.map((word) => context.measureText(word).width);
  context.canvas.width = Math.ceil(widths.reduce((sum, each) => sum + each + gap, 0));

  context.fillStyle = '#06080a';
  context.fillRect(0, 0, context.canvas.width, height);

  context.font = font;
  context.textBaseline = 'middle';
  context.textAlign = 'left';
  context.fillStyle = inks.primary;
  let along = gap / 2;
  words.forEach((word, index) => {
    context.globalAlpha = 0.95;
    context.fillText(word, along, height / 2 + 1);
    along += (widths[index] ?? 0) + gap / 2;
    context.globalAlpha = 0.6;
    context.fillRect(along - 3, height / 2 - 3, 6, 6);
    along += gap / 2;
  });
  context.globalAlpha = 1;
};

/** A random source that gives the same numbers each time from the same seed, so a redrawn canvas looks the same. */
const seeded = (seed: number) => {
  let state = seed;

  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;

    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
};

/** A painted hazard band: diagonal stripes of the safety ink on near-black, inside a rectangle. */
const hazard = (
  context: CanvasRenderingContext2D,
  [x, y, width, height]: readonly [number, number, number, number],
  ink: string,
  alpha: number,
) => {
  context.save();
  context.beginPath();
  context.rect(x, y, width, height);
  context.clip();
  context.globalAlpha = alpha;
  context.fillStyle = '#121314';
  context.fillRect(x, y, width, height);
  context.fillStyle = ink;
  const stripe = Math.max(width, height) > 0 ? Math.min(width, height) * 1.1 : 0;

  for (let at = x - height * 2; at < x + width + height; at += stripe * 2) {
    context.beginPath();
    context.moveTo(at, y + height);
    context.lineTo(at + stripe, y + height);
    context.lineTo(at + stripe + height, y);
    context.lineTo(at + height, y);
    context.closePath();
    context.fill();
  }

  context.restore();
};

/** A strip of hazard stripes across the whole canvas, for an edge to warn of. */
export const drawHazardBand = (context: CanvasRenderingContext2D, ink: string) =>
  hazard(context, [0, 0, context.canvas.width, context.canvas.height], ink, 1);

/**
 * The workshop's own paint, the same by day and by night: sealed grey concrete for the floor, a
 * green-grey epoxy walkway, safety yellow for its lines and tape, stencil white, blue-grey steel
 * walls darker toward the top, and a near-black kick plate at their foot. Only the light on them
 * changes.
 */
const paint = {
  concrete: '#5b5a56',
  walkway: '#3f4b48',
  safety: '#f2c14e',
  stencil: 'rgb(226,224,214)',
  wallTop: '#47505a',
  wallFoot: '#56606a',
  kick: '#1f2225',
} as const;

/**
 * How rough each part of the floor is, as the grey its roughness canvas is drawn in, 0 glossy to
 * 255 matte: the sealed concrete, the epoxy and the paint on it, and the saw-cut joints.
 */
const roughness = { concrete: 115, paint: 70, joint: 235 } as const;

/**
 * Where the floor's paint goes, in the scene's units: the floor's size, the walkway in front of
 * the belt, as its back and front edges and its ends, and the taped square the money burns in.
 */
export interface FloorPlan {
  readonly bench: { readonly halfWidth: number; readonly halfDepth: number };
  readonly walkway: {
    readonly back: number;
    readonly front: number;
    readonly from: number;
    readonly to: number;
  };
  readonly burn: { readonly x: number; readonly z: number; readonly half: number };
}

/** A rectangle on a canvas, as its left, top, width and height, in pixels. */
type Area = readonly [number, number, number, number];

/**
 * Paints into a sheet the floor's size and wears it before laying it on the floor: flecks, chips
 * and scuffs along the floor's length are rubbed out of it, across `area`, so the concrete shows
 * through. Gives back the worn sheet, so the roughness canvas can follow its shape.
 */
const wornPaint = (
  context: CanvasRenderingContext2D,
  random: () => number,
  area: Area,
  draw: (sheet: CanvasRenderingContext2D) => void,
) => {
  const { canvas, context: sheet } = canvasOf(context.canvas.width, context.canvas.height);
  const [x, y, width, height] = area;
  const wear = (width * height) / 4000;
  draw(sheet);
  sheet.globalCompositeOperation = 'destination-out';

  for (let fleck = 0; fleck < wear * 45; fleck++) {
    sheet.fillStyle = `rgba(0,0,0,${0.3 + random() * 0.7})`;
    sheet.fillRect(x + random() * width, y + random() * height, 1 + random() * 4, 1 + random() * 2);
  }

  for (let chip = 0; chip < wear * 0.8; chip++) {
    sheet.fillStyle = `rgba(0,0,0,${0.6 + random() * 0.4})`;
    sheet.beginPath();
    sheet.ellipse(
      x + random() * width,
      y + random() * height,
      4 + random() * 18,
      3 + random() * 9,
      random() * Math.PI,
      0,
      Math.PI * 2,
    );
    sheet.fill();
  }

  sheet.lineCap = 'round';

  for (let scuff = 0; scuff < wear * 3; scuff++) {
    const [fromX, fromY] = [x + random() * width, y + random() * height];
    const length = 20 + random() * 120;
    sheet.strokeStyle = `rgba(0,0,0,${0.1 + random() * 0.4})`;
    sheet.lineWidth = 2 + random() * 8;
    sheet.beginPath();
    sheet.moveTo(fromX, fromY);
    sheet.lineTo(fromX + length, fromY + (random() - 0.5) * length * 0.2);
    sheet.stroke();
  }

  sheet.globalCompositeOperation = 'source-over';
  context.drawImage(canvas, 0, 0);

  return canvas;
};

/** Lays a worn sheet's shape on the roughness canvas, in one grey, scaled to it. */
const glossOf = (gloss: CanvasRenderingContext2D, sheet: HTMLCanvasElement, grey: number) => {
  const { canvas, context } = canvasOf(sheet.width, sheet.height);
  context.drawImage(sheet, 0, 0);
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = `rgb(${grey},${grey},${grey})`;
  context.fillRect(0, 0, canvas.width, canvas.height);
  gloss.drawImage(canvas, 0, 0, gloss.canvas.width, gloss.canvas.height);
};

/**
 * How the floor is dirtied and worn, in pixels of its drawing where it's a size: grime patches, as
 * clusters of blots, how many gather toward the back wall, how far in from the sides the rest
 * gather, and how far apart patches keep; dried spill rings; rubber scuffs and fine scratches, in
 * clusters where the robots turn, kept apart too; and hairline cracks, how long each runs, in
 * steps, how often one branches, and how far apart they start.
 */
const grime = {
  patches: 70,
  blots: [4, 9],
  backward: 0.55,
  sides: 0.2,
  apart: { patches: 170, scuffs: 220, cracks: 200 },
  rings: 14,
  scuffs: 34,
  scuffsEach: [4, 10],
  scratches: 420,
  cracks: 34,
  steps: [8, 26],
  branches: 0.14,
} as const;

/**
 * A spot `pick` gives, picked again, a few times at most, while it lands within `apart` pixels of
 * one already `taken`, which it then joins; so patches spread over the floor rather than heap up.
 */
const spreadOut = (
  pick: () => readonly [number, number],
  apart: number,
  taken: Array<readonly [number, number]>,
) => {
  const near = ([x, y]: readonly [number, number]) =>
    taken.some(([takenX, takenY]) => Math.hypot(x - takenX, y - takenY) < apart);
  let spot = pick();

  for (let tries = 0; tries < 12 && near(spot); tries++) spot = pick();

  taken.push(spot);

  return spot;
};

/** A whole number from `least` to `most`, from a random source. */
const between = (random: () => number, [least, most]: readonly [number, number]) =>
  least + Math.floor(random() * (most - least + 1));

/**
 * Draws a patch of grime at a point: a few brownish blots heaped together, darkest in the middle,
 * and a little rougher where it lies, as dried dirt is.
 */
const drawGrime = (
  look: CanvasRenderingContext2D,
  gloss: CanvasRenderingContext2D,
  shrink: number,
  random: () => number,
  [x, y]: readonly [number, number],
) => {
  const blots = between(random, grime.blots);

  for (let blot = 0; blot < blots; blot++) {
    const [atX, atY, r] = [
      x + (random() - 0.5) * 90,
      y + (random() - 0.5) * 60,
      12 + random() * 55,
    ];
    const alpha = 0.04 + random() * 0.09;
    const stain = look.createRadialGradient(atX, atY, 0, atX, atY, r);
    stain.addColorStop(0, `rgba(44,36,26,${alpha})`);
    stain.addColorStop(0.6, `rgba(44,36,26,${alpha * 0.6})`);
    stain.addColorStop(1, 'rgba(44,36,26,0)');
    look.fillStyle = stain;
    look.fillRect(atX - r, atY - r, r * 2, r * 2);

    const dull = gloss.createRadialGradient(
      atX * shrink,
      atY * shrink,
      0,
      atX * shrink,
      atY * shrink,
      r * shrink,
    );
    dull.addColorStop(0, `rgba(255,255,255,${alpha * 1.5})`);
    dull.addColorStop(1, 'rgba(255,255,255,0)');
    gloss.fillStyle = dull;
    gloss.fillRect((atX - r) * shrink, (atY - r) * shrink, r * 2 * shrink, r * 2 * shrink);
  }
};

/** Draws a dried spill's ring: a faint dark rim, a little lumpy, round a slightly lighter middle. */
const drawRing = (
  look: CanvasRenderingContext2D,
  random: () => number,
  [x, y]: readonly [number, number],
) => {
  const r = 14 + random() * 36;
  look.fillStyle = `rgba(236,230,218,${0.02 + random() * 0.03})`;
  look.beginPath();
  look.ellipse(x, y, r, r * (0.7 + random() * 0.3), random() * Math.PI, 0, Math.PI * 2);
  look.fill();
  look.strokeStyle = `rgba(40,33,24,${0.12 + random() * 0.14})`;
  look.lineWidth = 1.5 + random() * 2.5;
  look.beginPath();
  look.ellipse(x, y, r, r * (0.7 + random() * 0.3), random() * Math.PI, 0, Math.PI * 2);
  look.stroke();
};

/**
 * Draws a cluster of scuffs where a robot turned: short black rubber marks, curving a little, soft
 * at their edges and darker down their middle.
 */
const drawScuffs = (
  look: CanvasRenderingContext2D,
  random: () => number,
  [x, y]: readonly [number, number],
) => {
  const marks = between(random, grime.scuffsEach);
  const turn = random() * Math.PI * 2;
  look.lineCap = 'round';

  for (let mark = 0; mark < marks; mark++) {
    const along = turn + (random() - 0.5) * 1.4;
    const length = 18 + random() * 70;
    const [fromX, fromY] = [x + (random() - 0.5) * 70, y + (random() - 0.5) * 50];
    const [toX, toY] = [fromX + Math.cos(along) * length, fromY + Math.sin(along) * length];
    const bend = (random() - 0.5) * length * 0.4;
    const [wide, alpha] = [3 + random() * 6, 0.06 + random() * 0.12];
    const [throughX, throughY] = [
      (fromX + toX) / 2 - Math.sin(along) * bend,
      (fromY + toY) / 2 + Math.cos(along) * bend,
    ];

    [
      [wide, alpha],
      [wide * 0.4, alpha * 1.3],
    ].forEach(([lineWidth = 0, strength = 0]) => {
      look.strokeStyle = `rgba(20,20,22,${strength})`;
      look.lineWidth = lineWidth;
      look.beginPath();
      look.moveTo(fromX, fromY);
      look.quadraticCurveTo(throughX, throughY, toX, toY);
      look.stroke();
    });
  }
};

/**
 * Draws a hairline crack from a point: a jagged line wandering on in short steps, now and then
 * branching off a shorter one, up to `branches` of them, which don't branch again; dark in its gap
 * with a faint chipped edge beside it, and matte where it runs.
 */
const drawCrack = (
  look: CanvasRenderingContext2D,
  gloss: CanvasRenderingContext2D,
  shrink: number,
  random: () => number,
  from: readonly [number, number],
  heading: number,
  steps: number,
  branches: number,
) => {
  const points: Array<readonly [number, number]> = [from];
  let [x, y, way, left] = [from[0], from[1], heading, branches];

  for (let step = 0; step < steps; step++) {
    way += (random() - 0.5) * 0.9;
    const length = 6 + random() * 12;
    [x, y] = [x + Math.cos(way) * length, y + Math.sin(way) * length];
    points.push([x, y]);

    if (left > 0 && random() < grime.branches) {
      left -= 1;
      drawCrack(
        look,
        gloss,
        shrink,
        random,
        [x, y],
        way + (random() < 0.5 ? -1 : 1) * (0.6 + random() * 0.6),
        Math.floor(steps / 3),
        0,
      );
    }
  }

  const trace = (context: CanvasRenderingContext2D, scale: number, offset: number) => {
    context.beginPath();
    points.forEach(([pointX, pointY], index) => {
      if (index === 0) context.moveTo(pointX * scale + offset, pointY * scale + offset);
      else context.lineTo(pointX * scale + offset, pointY * scale + offset);
    });
    context.stroke();
  };

  look.lineCap = 'round';
  look.lineJoin = 'round';
  look.strokeStyle = 'rgba(236,230,218,0.08)';
  look.lineWidth = 1;
  trace(look, 1, 1.2);
  look.strokeStyle = `rgba(14,13,12,${0.4 + random() * 0.3})`;
  look.lineWidth = 0.9 + random() * 0.8;
  trace(look, 1, 0);
  gloss.strokeStyle = `rgb(${roughness.joint},${roughness.joint},${roughness.joint})`;
  gloss.lineWidth = 1;
  trace(gloss, shrink, 0);
};

/**
 * The workshop's floor, the bench's top, as sealed concrete: grey, clouded lighter and darker, with
 * aggregate specks and the faint arcs of the trowel that finished it, cut into slabs two tiles
 * square by saw-cut joints; grimy toward the back wall and the sides, with dried spill rings,
 * scuffed with rubber marks and scratches, and crazed with hairline cracks, some running off the
 * joints; a green-grey epoxy walkway along the belt, edged in safety yellow with
 * hazard tape on its belt side and stencilled LINE 01 → main; worn hazard tape round the square
 * the money burns in; and a ruler painted along the front edge, marked ref0. All the paint is worn
 * where feet and wheels pass. `look` is drawn in colour, and `gloss`, any size, in how rough each
 * spot is, so the sealer and the paint catch the lamps and the joints don't.
 */
export const drawFloor = (
  look: CanvasRenderingContext2D,
  gloss: CanvasRenderingContext2D,
  inks: Inks,
  { bench, walkway, burn }: FloorPlan,
) => {
  const { width, height } = look.canvas;
  const unit = width / (bench.halfWidth * 2);
  const shrink = gloss.canvas.width / width;
  const toX = (x: number) => (x + bench.halfWidth) * unit;
  const toY = (z: number) => (z + bench.halfDepth) * unit;
  const random = seeded(7);

  look.fillStyle = paint.concrete;
  look.fillRect(0, 0, width, height);
  gloss.fillStyle = `rgb(${roughness.concrete},${roughness.concrete},${roughness.concrete})`;
  gloss.fillRect(0, 0, gloss.canvas.width, gloss.canvas.height);

  for (let cloud = 0; cloud < 260; cloud++) {
    const [x, y, r] = [random() * width, random() * height, 40 + random() * 260];
    const light = random() < 0.5;
    const alpha = light ? 0.015 + random() * 0.04 : 0.02 + random() * 0.06;
    const tone = light ? '236,230,218' : '18,17,15';
    const blot = look.createRadialGradient(x, y, 0, x, y, r);
    blot.addColorStop(0, `rgba(${tone},${alpha})`);
    blot.addColorStop(1, `rgba(${tone},0)`);
    look.fillStyle = blot;
    look.fillRect(x - r, y - r, r * 2, r * 2);

    const shine = gloss.createRadialGradient(
      x * shrink,
      y * shrink,
      0,
      x * shrink,
      y * shrink,
      r * shrink,
    );
    const grey = light ? 255 : 0;
    shine.addColorStop(0, `rgba(${grey},${grey},${grey},${alpha * 2.5})`);
    shine.addColorStop(1, `rgba(${grey},${grey},${grey},0)`);
    gloss.fillStyle = shine;
    gloss.fillRect((x - r) * shrink, (y - r) * shrink, r * 2 * shrink, r * 2 * shrink);
  }

  look.lineCap = 'round';

  for (let arc = 0; arc < 70; arc++) {
    const [x, y, r] = [random() * width, random() * height, 60 + random() * 180];
    const from = random() * Math.PI * 2;
    look.strokeStyle = `rgba(236,230,218,${0.015 + random() * 0.025})`;
    look.lineWidth = 6 + random() * 14;
    look.beginPath();
    look.arc(x, y, r, from, from + 0.6 + random() * 1.2);
    look.stroke();
  }

  for (let speck = 0; speck < 9000; speck++) {
    const light = random() < 0.45;
    look.fillStyle = light
      ? `rgba(205,200,190,${0.12 + random() * 0.25})`
      : `rgba(28,26,24,${0.18 + random() * 0.3})`;
    const size = 1 + random() * 1.6;
    look.fillRect(random() * width, random() * height, size, size);
  }

  const slab = 2.4 * unit;
  const [offsetX, offsetY] = [(width / 2) % slab, (height / 2) % slab];
  const anywhere = (): readonly [number, number] => [random() * width, random() * height];
  const backward = (): readonly [number, number] => [random() * width, random() ** 2 * height];
  const edgeward = (): readonly [number, number] => {
    const across = random() * grime.sides;

    return [(random() < 0.5 ? across : 1 - across) * width, random() * height];
  };

  const patches: Array<readonly [number, number]> = [];
  const clusters: Array<readonly [number, number]> = [];

  for (let patch = 0; patch < grime.patches; patch++) {
    const pick = random() < grime.backward ? backward : edgeward;
    drawGrime(look, gloss, shrink, random, spreadOut(pick, grime.apart.patches, patches));
  }

  for (let ring = 0; ring < grime.rings; ring++) drawRing(look, random, anywhere());

  for (let cluster = 0; cluster < grime.scuffs; cluster++)
    drawScuffs(look, random, spreadOut(anywhere, grime.apart.scuffs, clusters));

  look.lineCap = 'round';

  for (let scratch = 0; scratch < grime.scratches; scratch++) {
    const [x, y] = anywhere();
    const [along, length] = [random() * Math.PI, 10 + random() * 60];
    look.strokeStyle = `rgba(236,230,218,${0.05 + random() * 0.08})`;
    look.lineWidth = 0.6 + random() * 0.7;
    look.beginPath();
    look.moveTo(x, y);
    look.lineTo(x + Math.cos(along) * length, y + Math.sin(along) * length);
    look.stroke();
  }

  const cracks: Array<readonly [number, number]> = [];
  const onAJoint = (): readonly [number, number] => [
    offsetX + Math.floor(random() * (width / slab)) * slab,
    random() * height,
  ];

  for (let crack = 0; crack < grime.cracks; crack++) {
    const onJoint = random() < 0.5;
    const start = spreadOut(onJoint ? onAJoint : anywhere, grime.apart.cracks, cracks);
    const heading = onJoint
      ? (random() < 0.5 ? 0 : Math.PI) + (random() - 0.5) * 0.8
      : random() * Math.PI * 2;
    drawCrack(look, gloss, shrink, random, start, heading, between(random, grime.steps), 2);
  }

  const joint = `rgb(${roughness.joint},${roughness.joint},${roughness.joint})`;

  for (let x = offsetX; x <= width; x += slab) {
    look.fillStyle = 'rgba(16,15,14,0.7)';
    look.fillRect(x - 1.5, 0, 3, height);
    look.fillStyle = 'rgba(236,230,218,0.07)';
    look.fillRect(x + 1.5, 0, 1, height);
    gloss.fillStyle = joint;
    gloss.fillRect((x - 2) * shrink, 0, 4 * shrink, gloss.canvas.height);
  }

  for (let y = offsetY; y <= height; y += slab) {
    look.fillStyle = 'rgba(16,15,14,0.7)';
    look.fillRect(0, y - 1.5, width, 3);
    look.fillStyle = 'rgba(236,230,218,0.07)';
    look.fillRect(0, y + 1.5, width, 1);
    gloss.fillStyle = joint;
    gloss.fillRect(0, (y - 2) * shrink, gloss.canvas.width, 4 * shrink);
  }

  const [left, right, top, bottom] = [
    toX(walkway.from),
    toX(walkway.to),
    toY(walkway.back),
    toY(walkway.front),
  ];
  const path: Area = [left, top - 4, right - left, bottom - top + 8];
  const coat = wornPaint(look, random, path, (sheet) => {
    sheet.fillStyle = paint.walkway;
    sheet.fillRect(left, top, right - left, bottom - top);
    hazard(sheet, [left, top, right - left, 16], paint.safety, 1);
    sheet.fillStyle = paint.safety;
    sheet.fillRect(left, bottom - 12, right - left, 10);
    sheet.font = `700 64px ${inks.mono}`;
    sheet.textBaseline = 'alphabetic';
    sheet.fillStyle = paint.stencil;
    sheet.fillText('LINE 01', left + 40, bottom - 26);
    sheet.textAlign = 'right';
    sheet.fillText('→ main', right - 40, bottom - 26);
  });
  glossOf(gloss, coat, roughness.paint);

  const [middleX, middleY, half, tape] = [toX(burn.x), toY(burn.z), burn.half * unit, 14];
  const zone: Area = [
    middleX - half - tape,
    middleY - half - tape,
    (half + tape) * 2,
    (half + tape) * 2,
  ];
  const taped = wornPaint(look, random, zone, (sheet) => {
    hazard(sheet, [middleX - half, middleY - half - tape, half * 2, tape], paint.safety, 1);
    hazard(sheet, [middleX - half, middleY + half, half * 2, tape], paint.safety, 1);
    hazard(
      sheet,
      [middleX - half - tape, middleY - half - tape, tape, half * 2 + tape * 2],
      paint.safety,
      1,
    );
    hazard(
      sheet,
      [middleX + half, middleY - half - tape, tape, half * 2 + tape * 2],
      paint.safety,
      1,
    );
  });
  glossOf(gloss, taped, roughness.paint);

  const step = width / 90;
  const ruler = wornPaint(look, random, [0, height - 80, width, 80], (sheet) => {
    sheet.fillStyle = 'rgba(226,224,214,0.45)';

    for (let x = step; x < width - step; x += step / 2) {
      const mark = Math.round(x / (step / 2));
      const tall = mark % 10 === 0 ? 22 : 7 + 5 * Number(mark % 2 === 0);
      sheet.fillRect(x, height - 10 - tall, 2, tall);
    }

    sheet.font = `500 26px ${inks.mono}`;
    sheet.textBaseline = 'alphabetic';
    sheet.textAlign = 'right';
    sheet.fillText('ref0', width - step * 1.4, height - 48);
  });
  glossOf(gloss, ruler, roughness.paint);
};

/**
 * A wall's painted steel face, `span` units wide: tall panels with seams and
 * rivets, a dark kick plate at the foot topped by a hazard band, and, given `words`, stencilled
 * signs, each at its place across in units from the wall's middle and its height.
 */
export const drawWall = (
  context: CanvasRenderingContext2D,
  inks: Inks,
  {
    span,
    words,
  }: {
    readonly span: number;
    readonly words: ReadonlyArray<readonly [string, number, number, number]>;
  },
) => {
  const { width, height } = context.canvas;
  const unit = width / span;
  const random = seeded(span * 13);
  const [ink, shade] = ['255,255,255', '0,0,0'];
  const ground = context.createLinearGradient(0, 0, 0, height);
  ground.addColorStop(0, paint.wallTop);
  ground.addColorStop(1, paint.wallFoot);
  context.fillStyle = ground;
  context.fillRect(0, 0, width, height);

  for (let streak = 0; streak < 120; streak++) {
    const [x, y] = [random() * width, random() * height * 0.7];
    const long = 30 + random() * 160;
    const drip = context.createLinearGradient(x, y, x, y + long);
    drip.addColorStop(0, `rgba(${shade},0)`);
    drip.addColorStop(0.5, `rgba(${shade},${0.05 + random() * 0.06})`);
    drip.addColorStop(1, `rgba(${shade},0)`);
    context.fillStyle = drip;
    context.fillRect(x, y, 2 + random() * 5, long);
  }

  const panel = 1.2 * unit;

  for (let x = (width / 2) % panel; x <= width; x += panel) {
    context.fillStyle = `rgba(${shade},0.5)`;
    context.fillRect(x - 1.5, 0, 3, height);
    context.fillStyle = `rgba(${ink},0.08)`;
    context.fillRect(x + 1.5, 0, 1.5, height);

    for (let y = 18; y < height - 0.3 * unit; y += 34) {
      [-1, 1].forEach((side) => {
        context.fillStyle = `rgba(${shade},0.45)`;
        context.beginPath();
        context.arc(x + side * 10, y, 2.6, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = `rgba(${ink},0.14)`;
        context.beginPath();
        context.arc(x + side * 10 - 0.7, y - 0.7, 1.2, 0, Math.PI * 2);
        context.fill();
      });
    }
  }

  const seam = height - 0.62 * unit;
  context.fillStyle = `rgba(${shade},0.45)`;
  context.fillRect(0, seam, width, 3);
  context.fillStyle = `rgba(${ink},0.07)`;
  context.fillRect(0, seam + 3, width, 1.5);

  const kick = 0.3 * unit;
  context.fillStyle = paint.kick;
  context.fillRect(0, height - kick, width, kick);
  hazard(context, [0, height - kick - 0.07 * unit, width, 0.07 * unit], inks.attention, 0.8);

  words.forEach(([text, x, y, size]) => {
    context.font = `700 ${Math.round(size * unit)}px ${inks.mono}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillStyle = `rgba(${ink},0.12)`;
    context.fillText(text, width / 2 + x * unit, height - y * unit);
  });
  context.textAlign = 'start';
  context.textBaseline = 'alphabetic';
};

/** The charging pad's top: a ring and a bolt, etched. */
export const drawPad = (context: CanvasRenderingContext2D, inks: Inks, glow: number) => {
  const { width, height } = context.canvas;
  context.clearRect(0, 0, width, height);
  context.fillStyle = '#121415';
  context.beginPath();
  context.arc(width / 2, height / 2, width / 2 - 2, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = glow > 0 ? inks.primary : 'rgba(255,255,255,0.25)';
  context.globalAlpha = 0.4 + glow * 0.6;
  context.lineWidth = 6;
  context.beginPath();
  context.arc(width / 2, height / 2, width / 2 - 18, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = context.strokeStyle;
  context.beginPath();
  const [cx, cy, s] = [width / 2, height / 2, width / 9];
  context.moveTo(cx + s * 0.2, cy - s * 1.6);
  context.lineTo(cx - s * 0.9, cy + s * 0.2);
  context.lineTo(cx - s * 0.05, cy + s * 0.2);
  context.lineTo(cx - s * 0.3, cy + s * 1.6);
  context.lineTo(cx + s * 0.9, cy - s * 0.25);
  context.lineTo(cx + s * 0.05, cy - s * 0.25);
  context.closePath();
  context.fill();
  context.globalAlpha = 1;
};

/** The ink a mark over a robot's head is drawn in: an alarm in attention, a tick in done, the rest in white. */
const sayInk = (say: Exclude<Say, null>, inks: Inks) => {
  switch (say) {
    case '!':
    case 'bulb':
      return inks.attention;
    case '✓':
      return inks.done;
    default:
      return '#f0efe9';
  }
};

/** A lit light bulb, for a robot that has just seen the answer: its glass, its screw base, and three rays over it. */
const drawBulb = (context: CanvasRenderingContext2D, ink: string, x: number, y: number) => {
  context.fillStyle = ink;
  context.strokeStyle = ink;
  context.lineWidth = 6;
  context.lineCap = 'round';
  context.beginPath();
  context.arc(x, y - 4, 22, 0, Math.PI * 2);
  context.fill();
  context.fillRect(x - 12, y + 14, 24, 9);
  context.fillRect(x - 9, y + 27, 18, 7);
  context.beginPath();

  for (const turn of [-0.75, 0, 0.75]) {
    context.moveTo(x + Math.sin(turn) * 31, y - 4 - Math.cos(turn) * 31);
    context.lineTo(x + Math.sin(turn) * 41, y - 4 - Math.cos(turn) * 41);
  }

  context.stroke();
};

/** A mark over a robot's head: the glyph in a small dark bubble. */
export const drawSay = (context: CanvasRenderingContext2D, inks: Inks, say: Exclude<Say, null>) => {
  const { width, height } = context.canvas;
  context.clearRect(0, 0, width, height);
  context.fillStyle = 'rgba(12,13,13,0.88)';
  context.beginPath();
  context.roundRect(8, 8, width - 16, height - 28, 26);
  context.moveTo(width / 2 - 12, height - 21);
  context.lineTo(width / 2, height - 6);
  context.lineTo(width / 2 + 12, height - 21);
  context.fill();

  if (say === 'bulb') {
    drawBulb(context, sayInk(say, inks), width / 2, (height - 20) / 2 + 12);

    return;
  }

  context.fillStyle = sayInk(say, inks);
  context.font = `600 ${say === '♪' || say === '✓' ? 54 : 60}px ${inks.sans}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(say, width / 2, (height - 20) / 2 + 4);
  context.textAlign = 'start';
};

/** A small four-pointed star, for the ring that spins round a dazed robot's head. */
export const drawStar = (context: CanvasRenderingContext2D, ink: string) => {
  const { width, height } = context.canvas;
  const [cx, cy, r] = [width / 2, height / 2, width / 2 - 4];
  context.clearRect(0, 0, width, height);
  context.fillStyle = ink;
  context.beginPath();

  for (let point = 0; point < 8; point++) {
    const reach = point % 2 === 0 ? r : r * 0.32;
    const angle = (point / 8) * Math.PI * 2 - Math.PI / 2;
    context.lineTo(cx + Math.cos(angle) * reach, cy + Math.sin(angle) * reach);
  }

  context.closePath();
  context.fill();
};
