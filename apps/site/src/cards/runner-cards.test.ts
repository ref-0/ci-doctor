import hostGrotesk400 from '@fontsource/host-grotesk/files/host-grotesk-latin-400-normal.woff?inline';
import hostGrotesk700 from '@fontsource/host-grotesk/files/host-grotesk-latin-700-normal.woff?inline';
import plexMono400 from '@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff?inline';
import { createElement } from 'react';
import satori from 'satori';
import { describe, expect, it } from 'vite-plus/test';

import { runners } from '../runners/runners';
import { CARD_HEIGHT, CARD_WIDTH, MONO, PAD, SANS } from './draw';
import { ComparedCard } from './runner-cards';

const bytesOf = (dataUrl: string) => Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64');

const fonts = [
  { name: SANS, data: bytesOf(hostGrotesk400), weight: 400 as const },
  { name: SANS, data: bytesOf(hostGrotesk700), weight: 700 as const },
  { name: MONO, data: bytesOf(plexMono400), weight: 400 as const },
];

/** How far right each box of the card reaches, less the card's own ground. */
const rightEdges = async (picked: Parameters<typeof ComparedCard>[0]['picked']) => {
  const edges: Array<number> = [];

  await satori(createElement(ComparedCard, { picked }), {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
    fonts,
    onNodeDetected: ({ left, width }) => {
      if (width < CARD_WIDTH) edges.push(left + width);
    },
  });

  return edges;
};

describe('providers side by side', () => {
  it('keep the card’s right margin with four wide names', async () => {
    const wide = ['homemade', 'namespace', 'groundbox', 'incredibuild'];
    const picked = runners.filter(({ id }) => wide.includes(id));
    expect(picked).toHaveLength(4);

    expect(Math.max(...(await rightEdges(picked)))).toBeLessThanOrEqual(CARD_WIDTH - PAD);
  });
});
