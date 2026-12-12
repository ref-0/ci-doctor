import { type Group, Mesh, MeshBasicMaterial, PlaneGeometry, RepeatWrapping } from 'three';

import { canvasOf, drawLedSign, drawTicker, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import {
  box,
  cylinder,
  everyFrame,
  glowOf,
  groupOf,
  type Materials,
  part,
  rounded,
} from '../kit/parts';

/** An LED sign and its poke, which flashes the panel and races the ticker for a moment. */
export interface LedSignModel {
  readonly group: Group;
  readonly poke: () => void;
}

/** What an LED sign shows and how big its housing is, in metres. */
export interface LedSign {
  readonly word: string;
  readonly ticker: ReadonlyArray<string>;
  readonly width: number;
  readonly height: number;
}

/** How a sign moves: the ticker's speed in strips a second, and how long a poke's flash lasts, in seconds. */
const motion = { scroll: 0.035, rush: 0.5, flash: 0.9 } as const;

/** How many canvas pixels a metre of sign face takes. */
const pixels = 560;

/**
 * Builds an LED sign about its middle, facing +z: a graphite housing with a machined steel lip,
 * a bolt at each corner and an edge-lit blue line along its foot, the word as a dot-matrix panel, a ticker strip under it that scrolls sideways, and a soft blue glow round it.
 * Two steel posts carry it from below. `poke` flashes the panel and races the ticker.
 */
export const ledSignOf = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  sign: LedSign,
): LedSignModel => {
  const { width, height } = sign;
  const [faceWidth, faceHeight] = [width - 0.08, height * 0.66];
  const strip = height * 0.15;
  const faceY = height / 2 - 0.035 - faceHeight / 2;
  const stripY = -height / 2 + 0.03 + strip / 2;

  const face = canvasOf(Math.round(faceWidth * pixels), Math.round(faceHeight * pixels));
  drawLedSign(face.context, sign.word, inks);
  const panel = new MeshBasicMaterial({
    map: textureOf(face.canvas, anisotropy),
    toneMapped: false,
  });
  panel.color.setScalar(1.6);

  const tape = canvasOf(1024, 40);
  drawTicker(tape.context, sign.ticker, inks);
  const tickerTexture = textureOf(tape.canvas, anisotropy);
  tickerTexture.wrapS = RepeatWrapping;
  tickerTexture.repeat.set(faceWidth / ((tape.canvas.width / tape.canvas.height) * strip), 1);
  const ticker = new MeshBasicMaterial({ map: tickerTexture, toneMapped: false });
  ticker.color.setScalar(1.3);

  const halo = glowOf(width + 0.5, height + 0.4, inks.primary, 0.22, 0.32);
  halo.position.z = -0.03;
  const tickerMesh = new Mesh(new PlaneGeometry(faceWidth, strip), ticker);
  tickerMesh.position.set(0, stripY, 0.027);
  const bolt = cylinder(0.011, 0.011, 0.008, 8);
  const group = groupOf([
    halo,
    part(rounded(width, height, 0.05, 0.016), materials.graphite),
    part(box(width - 0.02, 0.008, 0.054), materials.steel, [0, height / 2 - 0.004, 0]),
    part(box(width - 0.02, 0.008, 0.054), materials.steel, [0, -height / 2 + 0.004, 0]),
    part(box(width - 0.12, 0.006, 0.006), materials.trim, [0, -height / 2 + 0.012, 0.027]),
    part(new PlaneGeometry(faceWidth, faceHeight), panel, [0, faceY, 0.026]),
    tickerMesh,
    part(box(width - 0.08, 0.004, 0.004), materials.steel, [0, stripY + strip / 2 + 0.005, 0.026]),
    ...[-1, 1].flatMap((across) =>
      [-1, 1].map((up) =>
        part(
          bolt,
          materials.steel,
          [across * (width / 2 - 0.022), up * (height / 2 - 0.022), 0.028],
          [Math.PI / 2, 0, 0],
        ),
      ),
    ),
    ...[-1, 1].map((side) =>
      part(cylinder(0.014, 0.014, 0.14, 10), materials.steel, [
        side * width * 0.32,
        -height / 2 - 0.03,
        -0.01,
      ]),
    ),
  ]);

  let pokedAt = -10;
  let flowed = 0;
  let last = 0;
  everyFrame(tickerMesh, (time) => {
    const since = time - pokedAt;
    const flash = since < motion.flash ? 1 - since / motion.flash : 0;
    const step = Math.min(0.1, Math.max(0, time - last));
    last = time;
    flowed = (flowed + step * (motion.scroll + flash * motion.rush)) % 1;
    tickerTexture.offset.x = flowed;
    panel.color.setScalar(1.6 + flash * 1.6 * (0.6 + 0.4 * Math.sin(since * 40)));
    halo.material.color.set(inks.primary).multiplyScalar(0.22 + flash * 0.5);
  });

  return {
    group,
    poke: () => {
      pokedAt = performance.now() / 1000;
    },
  };
};
