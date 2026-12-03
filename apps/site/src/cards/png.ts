import hostGrotesk400 from '@fontsource/host-grotesk/files/host-grotesk-latin-400-normal.woff?inline';
import hostGrotesk500 from '@fontsource/host-grotesk/files/host-grotesk-latin-500-normal.woff?inline';
import hostGrotesk700 from '@fontsource/host-grotesk/files/host-grotesk-latin-700-normal.woff?inline';
import plexMono400 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff?inline';
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';
import type { ReactNode } from 'react';
import satori, { init } from 'satori/wasm';
import initYoga from 'yoga-wasm-web';
import yogaWasm from 'yoga-wasm-web/dist/yoga.wasm';

import { CARD_HEIGHT, CARD_WIDTH, MONO, SANS } from './draw';

/** A file Vite inlined as a `data:` URL, as its bytes. */
const bytesOf = (dataUrl: string) =>
  Uint8Array.from(atob(dataUrl.slice(dataUrl.indexOf(',') + 1)), (char) => char.charCodeAt(0))
    .buffer;

/** The site's two faces, the weights a card sets. Satori reads WOFF, not WOFF2. */
const fonts = [
  { name: SANS, data: bytesOf(hostGrotesk400), weight: 400 },
  { name: SANS, data: bytesOf(hostGrotesk500), weight: 500 },
  { name: SANS, data: bytesOf(hostGrotesk700), weight: 700 },
  { name: MONO, data: bytesOf(plexMono400), weight: 400 },
] as const;

let started: Promise<void> | undefined;

/**
 * Starts Satori's layout engine and resvg once an isolate. Both are WebAssembly modules the build
 * links, since a Worker can't compile one from bytes as it runs.
 */
const start = () => {
  started ??= (async () => {
    init(await initYoga(yogaWasm));
    // A module reloaded by the dev server starts again while resvg, which wasn't, is still up.
    await initWasm(resvgWasm).catch((error: Error) => {
      if (!error.message.includes('Already initialized')) throw error;
    });
  })();

  return started;
};

/** A card's elements as a PNG, 1200 × 630: Satori lays them out as SVG, and resvg draws that. */
export const pngOf = async (card: ReactNode): Promise<ArrayBuffer> => {
  await start();

  const svg = await satori(card, { width: CARD_WIDTH, height: CARD_HEIGHT, fonts: [...fonts] });

  const png = new Resvg(svg, { fitTo: { mode: 'width', value: CARD_WIDTH } }).render().asPng();
  const file = new ArrayBuffer(png.byteLength);
  new Uint8Array(file).set(png);

  return file;
};
