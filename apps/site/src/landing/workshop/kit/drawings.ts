import { CanvasTexture, SRGBColorSpace, type Texture } from 'three';

import type { Inks } from './inks';
import { pourSlabs, sealSlabs } from './slabs';
import type { Surface } from './surfaces';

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

/**
 * Fills a patch, including its gutter, with a texture. Repeats line up with the inside of the
 * patch, where the UVs point. Use multiply for colour over paint, and copy data as it is.
 */
export const printGrain = (
  context: CanvasRenderingContext2D,
  texture: Texture | null,
  [x, y, width, height]: readonly [number, number, number, number] = [
    0,
    0,
    context.canvas.width,
    context.canvas.height,
  ],
  margin = 0,
  mode: 'multiply' | 'source-over' = 'multiply',
) => {
  const image: unknown = texture?.image;
  if (texture === null || !(image instanceof HTMLCanvasElement)) return;

  const pattern = context.createPattern(image, 'repeat');
  if (pattern === null) return;

  const tileWidth = (width * (1 - margin * 2)) / texture.repeat.x;
  const tileHeight = (height * (1 - margin * 2)) / texture.repeat.y;
  pattern.setTransform(
    new DOMMatrix()
      .translate(x + width * margin, y + height * margin)
      .scale(tileWidth / image.width, tileHeight / image.height),
  );
  context.save();
  context.globalCompositeOperation = mode;
  context.fillStyle = pattern;
  context.fillRect(x, y, width, height);
  context.restore();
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

/** Each display's phosphor and the shape of its eyes at rest, in canvas pixels. */
export interface Eyes {
  readonly ink: string;
  readonly width: number;
  readonly height: number;
  readonly corner: number;
}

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

interface Look {
  readonly x: number;
  readonly y: number;
}

/**
 * Draws a robot's face on its visor's canvas: two big eyes, shaped by its face, half shut while it
 * blinks, glancing by `look` across and up, each from −1 to 1. A flat battery flashes, and
 * thunderbolts fill, by `beat`, their place in their loop from 0 to 1.
 */
export const drawFace = (
  context: CanvasRenderingContext2D,
  face: Face,
  blink: number,
  look: Look,
  eyes: Eyes,
  beat = 0,
) => {
  const { width, height } = context.canvas;
  context.save();
  const visor = context.createLinearGradient(0, 0, 0, height);
  visor.addColorStop(0, '#223444');
  visor.addColorStop(0.35, '#09111b');
  visor.addColorStop(0.65, glass);
  visor.addColorStop(1, '#101823');
  context.fillStyle = visor;
  context.fillRect(0, 0, width, height);

  const cx = width / 2 + look.x * 22;
  const cy = height / 2 - look.y * 15 - 3;
  const open = Math.max(0.1, 1 - blink);
  const phosphor = context.createLinearGradient(0, cy - 28, 0, cy + 23);
  phosphor.addColorStop(0, '#ecffff');
  phosphor.addColorStop(0.38, eyes.ink);
  phosphor.addColorStop(1, eyes.ink);
  context.strokeStyle = phosphor;
  context.fillStyle = phosphor;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.lineWidth = 13;
  context.shadowColor = eyes.ink;
  context.shadowBlur = 14;

  [cx - 51, cx + 51].forEach((x, side) => {
    const mirror = side === 0 ? 1 : -1;
    context.beginPath();

    switch (face) {
      case 'happy':
      case 'proud':
        context.moveTo(x - 21, cy + 6);
        context.bezierCurveTo(x - 16, cy - 23 * open, x + 16, cy - 23 * open, x + 21, cy + 6);
        context.stroke();
        break;
      case 'focus':
        context.roundRect(x - 23, cy - 8 * open, 46, 18 * open, 7);
        context.fill();
        break;
      case 'surprised':
        context.ellipse(x, cy, 22, 26 * open, 0, 0, Math.PI * 2);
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
          x - 17,
          cy - (side === 0 ? 28 : 17) * open,
          34,
          (side === 0 ? 56 : 34) * open,
          16,
        );
        context.fill();

        if (side === 0) {
          context.beginPath();
          context.lineWidth = 6;
          context.moveTo(x - 13, cy - 37);
          context.lineTo(x + 8, cy - 42);
          context.stroke();
        }

        break;
      case 'lowBattery':
        drawFlat(context, x, cy, -mirror, beat);
        break;
      case 'charging':
        drawBolt(context, x, cy, -mirror, beat);
        break;
      case 'calm':
        context.roundRect(
          x - eyes.width / 2,
          cy - (eyes.height * open) / 2,
          eyes.width,
          eyes.height * open,
          eyes.corner,
        );
        context.fill();
        break;
    }
  });

  context.shadowBlur = 6;
  context.lineWidth = 7;
  context.beginPath();

  if (face === 'happy' || face === 'proud' || face === 'calm') {
    const span = { proud: 21, happy: 14, calm: 9 }[face];
    context.moveTo(cx - span, cy + 24);
    context.quadraticCurveTo(cx, cy + 24 + span, cx + span, cy + 24);
    context.stroke();
  } else if (face === 'surprised' || face === 'curious') {
    context.arc(cx, cy + 28, face === 'surprised' ? 8 : 4, 0, 2 * Math.PI);
    context.stroke();
  } else if (face === 'annoyed') {
    context.moveTo(cx - 12, cy + 34);
    context.quadraticCurveTo(cx, cy + 23, cx + 12, cy + 34);
    context.stroke();
  }

  if (face === 'happy') {
    context.strokeStyle = '#ffa08c';
    context.shadowColor = '#ff8569';
    context.lineWidth = 5;

    for (const x of [cx - 72, cx - 62, cx + 62, cx + 72]) {
      context.beginPath();
      context.moveTo(x - 2, cy + 29);
      context.lineTo(x + 2, cy + 20);
      context.stroke();
    }
  }

  context.restore();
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

/** Thermal transfer label. Its registration bars encode the same short ID printed
 * below them, so two parcels keep distinct markings even seen from a distance. */
export const drawHash = (context: CanvasRenderingContext2D, inks: Inks, hash: string) => {
  const { width, height } = context.canvas;
  context.save();
  context.scale(width / 224, height / 128);
  context.fillStyle = '#f4f0d9';
  context.fillRect(0, 0, 224, 128);
  context.fillStyle = '#202932';
  context.fillRect(0, 0, 224, 44);
  context.fillStyle = '#edb147';
  context.fillRect(0, 0, 61, 44);
  context.font = `900 29px ${inks.mono}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillStyle = '#14222b';
  const commit = /^[a-f0-9]{7}$/i.test(hash);
  context.fillText(commit ? 'PR' : 'ID', 30, 24);
  context.fillStyle = '#ebe9da';

  for (let i = 0; i < 7; i++) {
    const digit = commit ? Number.parseInt(hash.charAt(i), 16) : hash.charCodeAt(i) || 0;

    for (let bit = 0; bit < 4; bit++) {
      context.fillRect(71 + 20 * i + 5 * bit, 8, digit & (1 << bit) ? 4 : 2, 27);
    }
  }

  context.fillStyle = '#101b23';
  context.font = `800 45px ${inks.mono}`;
  context.fillText(hash, 112, 84, 206);
  context.fillStyle = '#7c8c89';
  context.fillRect(12, 115, 200, 3);
  context.restore();
};

interface Nameplate {
  readonly words: string;
  readonly ink: string;
}

/** A machine's name plate: its words and a thin edge in one ink, on near-black, as a lit sign. */
export const drawNameplate = (
  context: CanvasRenderingContext2D,
  inks: Inks,
  { words, ink }: Nameplate,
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
  concrete: '#73797a',
  walkway: '#374e4d',
  safety: '#f2c14e',
  stencil: 'rgb(226,224,214)',
  wallTop: '#566473',
  wallFoot: '#667381',
  kick: '#1f2225',
} as const;

/** Red is height, green is roughness. The epoxy sits proud of the sealer. */
const finish = { concrete: '#ffbb00', paint: '#9d6300', crack: '#33e900' } as const;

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
  readonly hauler: {
    readonly park: { readonly x: number; readonly z: number };
    readonly heading: number;
    readonly halfWidth: number;
    readonly halfLength: number;
  };
  readonly burn: { readonly x: number; readonly z: number; readonly half: number };
}

/** A rectangle on a canvas, as its left, top, width and height, in pixels. */
type Area = readonly [number, number, number, number];

/** Wear a local patch once. Its surviving pigment also masks the raised, glossier epoxy. */
const wornPaint = (
  context: CanvasRenderingContext2D,
  gloss: CanvasRenderingContext2D,
  random: () => number,
  [x, y, width, height]: Area,
  draw: (sheet: CanvasRenderingContext2D) => void,
) => {
  const { canvas, context: sheet } = canvasOf(Math.ceil(width), Math.ceil(height));
  sheet.translate(-x, -y);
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

  context.drawImage(canvas, x, y);
  sheet.resetTransform();
  sheet.globalCompositeOperation = 'source-in';
  sheet.fillStyle = finish.paint;
  sheet.fillRect(0, 0, canvas.width, canvas.height);
  gloss.save();
  gloss.scale(
    gloss.canvas.width / context.canvas.width,
    gloss.canvas.height / context.canvas.height,
  );
  gloss.globalAlpha = 0.87;
  gloss.drawImage(canvas, x, y);
  gloss.restore();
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
  rings: 9,
  scuffs: 22,
  scuffsEach: [3, 7],
  scratches: 420,
  cracks: 20,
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
    dull.addColorStop(0, `rgba(124,242,0,${alpha * 1.5})`);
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
    const [wide, alpha] = [3 + random() * 6, 0.034 + random() * 0.068];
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
  gloss.strokeStyle = finish.crack;
  gloss.lineWidth = 1;
  trace(gloss, shrink, 0);
};

/** Unmarked concrete for the shelf and the rest of the floor. Seal the joints after painting. */
export const drawSlabs = (
  look: CanvasRenderingContext2D,
  gloss: CanvasRenderingContext2D,
  unit: number,
  concrete: Surface,
) => {
  const { width, height } = look.canvas;
  const shrink = gloss.canvas.width / width;
  const random = seeded(7);

  look.fillStyle = paint.concrete;
  look.fillRect(0, 0, width, height);
  gloss.fillStyle = finish.concrete;
  gloss.fillRect(0, 0, gloss.canvas.width, gloss.canvas.height);

  printGrain(look, concrete.map);
  printGrain(gloss, concrete.bumpMap);

  const slab = 2.4 * unit;
  const [offsetX, offsetY] = [(width / 2) % slab, (height / 2) % slab];
  const grid = { colour: look, finish: gloss, slab, offsetX, offsetY, random: seeded(94) };
  pourSlabs(grid);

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
    shine.addColorStop(0, `rgba(128,${grey},0,${alpha * 2.5})`);
    shine.addColorStop(1, `rgba(128,${grey},0,0)`);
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

  return { grid, random };
};

/**
 * The workshop's floor, the bench's top, as sealed concrete: grey, clouded lighter and darker, with
 * aggregate specks and the faint arcs of the trowel that finished it, cut into slabs two tiles
 * square by saw-cut joints; grimy toward the back wall and the sides, with dried spill rings,
 * scuffed with rubber marks and scratches, and crazed with hairline cracks, some running off the
 * joints; a green-grey epoxy walkway along the belt, edged in safety yellow with
 * hazard tape on its belt side, stencilled directions and a numbered hauler bay; worn hazard tape round the square
 * the money burns in; and a ruler painted along the front edge, marked ref0. All the paint is worn
 * where feet and wheels pass. The second map pairs relief with roughness, so the sealer, worn
 * paint and sunken joints all catch a passing lamp differently.
 */
export const drawFloor = (
  look: CanvasRenderingContext2D,
  gloss: CanvasRenderingContext2D,
  inks: Inks,
  { bench, walkway, burn, hauler }: FloorPlan,
  concrete: Surface,
) => {
  const { width, height } = look.canvas;
  const unit = width / (bench.halfWidth * 2);
  const shrink = gloss.canvas.width / width;
  const toX = (x: number) => (x + bench.halfWidth) * unit;
  const toY = (z: number) => (z + bench.halfDepth) * unit;
  const { grid, random } = drawSlabs(look, gloss, unit, concrete);
  const { slab, offsetX } = grid;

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

  const [left, right, top, bottom] = [
    toX(walkway.from),
    toX(walkway.to),
    toY(walkway.back),
    toY(walkway.front),
  ];
  const path: Area = [left, top - 4, right - left, bottom - top + 8];
  wornPaint(look, gloss, random, path, (sheet) => {
    sheet.fillStyle = paint.walkway;
    sheet.fillRect(left, top, right - left, bottom - top);
    hazard(sheet, [left, top, right - left, 16], paint.safety, 1);
    sheet.fillStyle = paint.safety;
    sheet.fillRect(left, bottom - 12, right - left, 10);
    sheet.globalAlpha = 0.84;
    sheet.font = `700 54px ${inks.mono}`;
    sheet.textBaseline = 'alphabetic';
    sheet.fillStyle = paint.stencil;
    sheet.fillText('LINE 01', left + 38, bottom - 29);
    sheet.textAlign = 'right';
    sheet.fillText('main', right - 40, bottom - 29);
    sheet.globalAlpha = 0.5;
    sheet.lineWidth = 7;
    sheet.strokeStyle = paint.stencil;

    for (let x = left + 2.98 * unit; x < right - 1.42 * unit; x += 2.4 * unit) {
      for (const dx of [0, 17]) {
        sheet.beginPath();
        sheet.moveTo(x + dx, top + 38);
        sheet.lineTo(x + dx + 15, top + 53);
        sheet.lineTo(x + dx, top + 68);
        sheet.stroke();
      }
    }
  });

  const [middleX, middleY, half, tape] = [toX(burn.x), toY(burn.z), burn.half * unit, 14];
  const zone: Area = [
    middleX - half - tape,
    middleY - half - tape,
    (half + tape) * 2,
    (half + tape) * 2,
  ];
  wornPaint(look, gloss, random, zone, (sheet) => {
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

  const step = width / 90;
  wornPaint(look, gloss, random, [0, height - 80, width, 80], (sheet) => {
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

  // The hauler parks nose-out. The alignment bars and swept patches turn with the bay.
  const bayX = toX(hauler.park.x);
  const bayY = toY(hauler.park.z);
  const bay = (c: CanvasRenderingContext2D) => {
    c.translate(bayX, bayY);
    c.rotate(-hauler.heading);
    c.scale(unit, unit);
  };

  const room = 1.24 * unit;
  wornPaint(look, gloss, random, [bayX - room, bayY - room, 2 * room, 2 * room], (sheet) => {
    sheet.save();
    bay(sheet);
    sheet.globalAlpha = 0.74;
    sheet.fillStyle = paint.stencil;
    sheet.strokeStyle = paint.safety;
    sheet.lineWidth = 0.046;
    const across = hauler.halfWidth + 0.19;
    const along = hauler.halfLength + 0.17;

    for (const side of [-1, 1]) {
      for (const end of [-1, 1]) {
        sheet.beginPath();
        sheet.moveTo(side * across, end * (along - 0.32));
        sheet.lineTo(side * across, end * along);
        sheet.lineTo(side * (across - 0.22), end * along);
        sheet.stroke();
      }

      for (let mark = -2; mark <= 2; mark++)
        sheet.fillRect(side * across, mark * 0.13 - 0.02, side * (mark === 0 ? 0.13 : 0.055), 0.04);
    }

    sheet.textAlign = 'center';
    sheet.font = `700 0.28px ${inks.mono}`;
    sheet.fillText('07', 0, along + 0.083);
    sheet.restore();
  });

  for (const c of [look, gloss]) {
    c.save();

    if (c === gloss) c.scale(shrink, shrink);
    bay(c);
    c.lineCap = 'round';

    for (const side of [-1, 1]) {
      c.strokeStyle = c === look ? 'rgba(31,28,24,0.10)' : 'rgba(120,52,0,0.28)';
      c.lineWidth = 0.14;
      c.beginPath();
      c.moveTo(side * 0.28, -0.38);
      c.quadraticCurveTo(side * 0.28, 0.63, side * 0.28 + 0.17, 1.22);
      c.stroke();
    }

    c.restore();
  }

  sealSlabs(grid);
};

interface WallLettering {
  readonly span: number;
  readonly words: ReadonlyArray<readonly [string, number, number, number]>;
}

/**
 * A wall's painted steel face, `span` units wide: tall panels with seams and
 * rivets, a dark kick plate at the foot topped by a hazard band, and, given `words`, stencilled
 * signs, each at its place across in units from the wall's middle and its height.
 */
export const drawWall = (
  context: CanvasRenderingContext2D,
  inks: Inks,
  coating: CanvasTexture,
  { span, words }: WallLettering,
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

  printGrain(context, coating);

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
