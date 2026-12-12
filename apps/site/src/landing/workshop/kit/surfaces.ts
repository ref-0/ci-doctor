import { CanvasTexture, type MeshStandardMaterial, RepeatWrapping } from 'three';

import { canvasOf, printGrain, textureOf } from './drawings';
import grain from './grain.avif';

/**
 * Nine seamless samples, drawn by Gemini Nano Banana 3 for the workshop, in reading order.
 * Each is a field of relief centred on mid-grey. Keeping colour out of the file lets steel and
 * copper share the brushing, and every book take its own dye over the same linen.
 */
const side = 3;

/** Load with the workshop. A missing sheet, or one too slow to arrive, leaves smooth finishes. */
export const loadGrain = async () => {
  const image = new Image();
  image.src = grain;
  let timer: number | undefined;

  try {
    return await Promise.race([
      image.decode().then(() => image),
      new Promise<null>((resolve) => {
        timer = window.setTimeout(() => resolve(null), 3000);
      }),
    ]);
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
};

/** The colour and relief of a material. Height and roughness share one linear texture. */
export interface Surface {
  readonly map: CanvasTexture;
  readonly bumpMap: CanvasTexture;
  readonly roughnessMap: CanvasTexture;
  readonly bumpScale: number;
}

/** Retains the same texture sources when a long piece needs more repeats along one axis. */
export const tiled = (surface: Surface, across: number, down: number): Surface => {
  const map = surface.map.clone();
  const bumpMap = surface.bumpMap.clone();
  map.repeat.set(across, down);
  bumpMap.repeat.copy(map.repeat);

  return { map, bumpMap, roughnessMap: bumpMap, bumpScale: surface.bumpScale };
};

/**
 * The high points catch the light and wear smoother, the low points hold darker pigment.
 * Red is height, green is roughness. Neither goes through the colour texture's sRGB transfer.
 */
export const separateGrain = (
  finish: Uint8ClampedArray,
  colour: Uint8ClampedArray,
  depth: number,
) => {
  for (let at = 0; at < finish.length; at += 4) {
    const high = finish[at] ?? 128;
    const tint = 255 - (255 - high) * depth;
    colour[at] = tint;
    colour[at + 1] = tint;
    colour[at + 2] = tint;
    colour[at + 3] = 255;
    finish[at + 1] = 211 + (128 - high) * 0.44;
    finish[at + 2] = 0;
  }
};

/** Cuts the sheet into repeating textures once per workshop, before any units are baked. */
export const surfacesOf = (sheet: HTMLImageElement | null, anisotropy: number) => {
  const size = sheet === null ? 1 : sheet.naturalWidth / side;
  const sample = (index: number, depth: number, bumpScale: number): Surface => {
    const finish = canvasOf(size, size);
    const colour = canvasOf(size, size);

    if (sheet === null) {
      finish.context.fillStyle = '#808080';
      finish.context.fillRect(0, 0, size, size);
    } else {
      const x = (index % side) * size;
      const y = Math.floor(index / side) * size;
      finish.context.drawImage(sheet, x, y, size, size, 0, 0, size, size);
    }

    const data = finish.context.getImageData(0, 0, size, size);
    const tint = colour.context.createImageData(size, size);
    separateGrain(data.data, tint.data, depth);
    finish.context.putImageData(data, 0, 0);
    colour.context.putImageData(tint, 0, 0);
    const map = textureOf(colour.canvas, anisotropy);
    const bumpMap = new CanvasTexture(finish.canvas);
    bumpMap.anisotropy = anisotropy;
    [map, bumpMap].forEach((texture) => {
      texture.wrapS = RepeatWrapping;
      texture.wrapT = RepeatWrapping;
    });

    return { map, bumpMap, roughnessMap: bumpMap, bumpScale };
  };

  return {
    brushed: sample(0, 0.22, 0.34),
    enamel: sample(1, 0.09, 0.11),
    rubber: sample(2, 0.28, 0.48),
    walnut: sample(3, 0.65, 0.27),
    linen: sample(4, 0.32, 0.42),
    paper: sample(5, 0.13, 0.17),
    concrete: sample(6, 0.33, 0.18),
    carbon: sample(7, 0.92, 0.28),
    leather: sample(8, 0.48, 0.41),
  };
};

export type Surfaces = ReturnType<typeof surfacesOf>;

/**
 * Packs one finish for a shared material. Red carries the relief at the shared bump scale, green
 * the final roughness and blue the metalness. A smooth patch stays flat beside a textured one.
 */
export const finishOf = (
  finish: MeshStandardMaterial,
  size: number,
  margin: number,
  scale: number,
) => {
  const { context } = canvasOf(size, size);
  context.fillStyle = '#80ff00';
  context.fillRect(0, 0, size, size);
  printGrain(context, finish.roughnessMap, [0, 0, size, size], margin, 'source-over');

  const image = context.getImageData(0, 0, size, size);
  const { data } = image;
  const relief = finish.bumpMap === null || scale === 0 ? 0 : finish.bumpScale / scale;

  for (let at = 0; at < data.length; at += 4) {
    data[at] = 128 + ((data[at] ?? 128) - 128) * relief;
    data[at + 1] = (data[at + 1] ?? 255) * finish.roughness;
    data[at + 2] = finish.metalness * 255;
  }

  return image;
};
