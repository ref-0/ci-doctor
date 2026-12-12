import { CanvasTexture, MeshStandardMaterial, RepeatWrapping } from 'three';

import { canvasOf, printGrain, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import { tiled, type Surfaces } from '../kit/surfaces';

/** Stable flecks. Painting a new station never advances the workshop simulation. */
const speck = (a: number, b: number) => {
  const mixed = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;

  return mixed - Math.floor(mixed);
};

type Paper = CanvasRenderingContext2D;

const shine = (context: Paper, x: number, y: number, wide: number, high: number, color: string) => {
  context.save();
  context.translate(x, y);
  context.scale(wide, high);
  const wash = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  wash.addColorStop(0, color);
  wash.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = wash;
  context.fillRect(-1, -1, 2, 2);
  context.restore();
};

/** Two staggered courses. Red rounds the ceramic lip, green keeps the grout matte. */
const bevelOf = (anisotropy: number) => {
  const { canvas, context } = canvasOf(128, 128);
  context.fillStyle = '#08ff00';
  context.fillRect(0, 0, 128, 128);
  [0, 1].forEach((row) => {
    for (let col = -1; col < 1; col++) {
      for (let rim = 1; rim < 7; rim++) {
        context.fillStyle =
          'rgb(' +
          Math.round(190 - 115 * Math.exp(-(rim - 1) * 0.88)) +
          ', ' +
          (148 + rim * 7) +
          ', 0)';
        context.beginPath();
        context.roundRect(
          (col + row / 2) * 128 + rim,
          row * 64 + rim,
          128 - 2 * rim,
          64 - 2 * rim,
          Math.max(1, 6 - rim),
        );
        context.fill();
      }
    }
  });
  const bevel = new CanvasTexture(canvas);
  bevel.wrapS = bevel.wrapT = RepeatWrapping;
  bevel.anisotropy = anisotropy;

  return bevel;
};

/** Cream crackle glaze, a bottle-green dado and a dark station band on every wall. */
export const tileWorks = (surfaces: Surfaces, anisotropy: number) => {
  const relief = bevelOf(anisotropy);

  return (wide: number, high: number, base: number, lamps: readonly number[] = []) => {
    const dots = 192;
    const { canvas, context: c } = canvasOf(Math.round(wide * dots), Math.round(high * dots));
    const across = dots * 0.3;
    const up = across / 2;
    const top = high + base;
    const yAt = (y: number) => (top - y) * dots;
    c.fillStyle = '#63675f';
    c.fillRect(0, 0, canvas.width, canvas.height);

    for (let row = 0; row * up < canvas.height; row++) {
      const y = row * up;
      const dark = top - (row + 0.5) * 0.15 < 0.69;

      for (let col = -1; col * across < canvas.width; col++) {
        const x = (col + (row % 2) * 0.5) * across;
        const seed = speck(col + 26, row);
        c.fillStyle = dark ? '#267869' : '#f8efdc';
        c.beginPath();
        c.roundRect(x + 0.85, y + 0.85, across - 1.7, up - 1.7, 1.65);
        c.fill();
        c.fillStyle = 'rgba(16,52,48,' + (dark ? 0.25 : 0.097) * seed + ')';
        c.fill();
        c.fillStyle = 'rgba(255,255,255,' + (0.18 + seed * 0.24) + ')';
        c.fillRect(x + 2, y + 1, across - 4, 1.55);
        c.fillStyle = 'rgba(35,32,26,0.16)';
        c.fillRect(x + 1.7, y + up - 3, across - 3.4, 2);

        if (seed < 0.07) {
          c.fillStyle = '#2d323126';
          c.fillRect(x + 3, y + up - 3, 1 + speck(col + 91, row) * 4, 1.5);
        }
      }
    }

    const stripe = (height: number, thick: number, color: string) => {
      c.fillStyle = color;
      c.fillRect(0, yAt(height), canvas.width, dots * thick);
    };

    stripe(1.22, 0.24, '#123e3b');
    stripe(1.2, 0.009, '#edbe62');
    stripe(1.01, 0.009, '#edbe62');
    stripe(0.715, 0.047, '#12423e');
    stripe(0.71, 0.009, '#ebcf86');
    stripe(0.094, 0.56, '#112f32');
    stripe(2.5, 0.186, '#165a54');
    stripe(2.366, 0.019, '#deb766');

    for (let x = 0; x < canvas.width; x += across * 0.5) {
      c.fillStyle = '#f9d794';
      c.beginPath();
      c.moveTo(x - 3.5, yAt(1.1));
      c.lineTo(x, yAt(1.1) - 4);
      c.lineTo(x + 3.5, yAt(1.1));
      c.lineTo(x, yAt(1.1) + 4);
      c.fill();
    }

    printGrain(c, tiled(surfaces.enamel, wide / 1.5, high / 1.5).map);
    const shade = c.createLinearGradient(0, 0, 0, canvas.height);
    shade.addColorStop(0, '#011c28c4');
    shade.addColorStop(0.18, '#08273548');
    shade.addColorStop(0.52, '#0c272627');
    shade.addColorStop(0.84, '#0327354d');
    shade.addColorStop(1, '#06161fe3');
    c.fillStyle = shade;
    c.fillRect(0, 0, canvas.width, canvas.height);

    for (const x of lamps) {
      shine(c, (x + wide / 2) * dots, yAt(1.77), dots * 1.37, dots * 1.7, '#ffe6a8be');
      shine(c, (x + wide / 2) * dots, yAt(1.83), dots * 0.43, dots * 0.64, '#fff7d8e8');
    }

    for (const end of [0, canvas.width]) {
      shine(c, end, canvas.height / 2, dots * 0.53, canvas.height, '#07202c8c');
    }

    const bump = relief.clone();
    bump.repeat.set(wide / 0.3, high / 0.3);
    bump.offset.y = -bump.repeat.y;
    const map = textureOf(canvas, anisotropy);

    return new MeshStandardMaterial({
      map,
      bumpMap: bump,
      bumpScale: 0.31,
      roughnessMap: bump,
      roughness: 0.54,
      emissiveMap: map,
      emissive: '#aaaaaa',
      emissiveIntensity: 0.74,
    });
  };
};

/** Pale terrazzo poured in squares, dark inlays, worn brass strips and studded nosing. */
export const terrazzoOf = (
  wide: number,
  deep: number,
  doors: readonly number[],
  surfaces: Surfaces,
  inks: Inks,
  anisotropy: number,
) => {
  const dots = 200;
  const { canvas, context: c } = canvasOf(wide * dots, Math.round(deep * dots));
  const { width: w, height: h } = canvas;
  c.fillStyle = '#b2bdb3';
  c.fillRect(0, 0, w, h);
  const size = dots * 0.5;

  for (let row = 0; row * size < h; row++) {
    for (let col = 0; col * size < w; col++) {
      const [x, y] = [col * size, row * size];
      const shade = speck(col, row + 17);
      c.fillStyle = 'rgba(255,244,205,' + (0.12 + shade * 0.24) + ')';
      c.fillRect(x, y, size, size);
      c.strokeStyle = '#37494b9c';
      c.lineWidth = 1.8;
      c.strokeRect(x, y, size, size);

      if (row >= 1 && row < 5) {
        c.fillStyle = '#34565b';
        c.beginPath();
        c.moveTo(x - 6, y);
        c.lineTo(x, y - 6);
        c.lineTo(x + 6, y);
        c.lineTo(x, y + 6);
        c.fill();
      }
    }
  }

  const line = (y: number, thickness: number, ink: string) => {
    c.fillStyle = ink;
    c.fillRect(0, y, w, thickness);
  };

  for (const y of [55, h - 68]) {
    line(y, 22, '#164645');
    line(y + 2, 2, '#dfb060');
    line(y + 18, 2, '#dfb060');
  }

  const flecks = ['#fdfbf14a', '#fff2be52', '#28343142', '#6f352e38', '#ffffff65'];

  for (let i = 0; i < 19000; i++) {
    c.fillStyle = flecks[i % flecks.length] ?? '#ffffff55';
    c.fillRect(speck(i, 5) * w, speck(i, 6) * h, speck(i, 7) * 3 + 0.75, 1 + speck(i, 8) * 1.7);
  }

  line(0, 9, '#fff0d2');
  line(9, 5, '#5f431e');
  line(14, 40, '#f5b93c');
  const stud = c.createLinearGradient(0, -4, 0, 5);
  stud.addColorStop(0, '#fff2a9');
  stud.addColorStop(0.38, '#f6c147');
  stud.addColorStop(1, '#874019');

  for (let x = 8; x < w; x += 16) {
    for (const y of [21, 34, 47]) {
      c.save();
      c.translate(x, y);
      c.fillStyle = stud;
      c.beginPath();
      c.arc(0, 0, 3.9, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = '#ffe5a0';
      c.beginPath();
      c.arc(-1, -1.7, 1.12, 0, Math.PI * 2);
      c.fill();
      c.restore();
    }
  }

  c.font = '700 15px ' + inks.mono;
  c.textAlign = 'center';
  c.textBaseline = 'middle';

  for (const door of doors) {
    const x = (door + wide / 2) * dots;
    c.fillStyle = '#173d3e';
    c.fillRect(x - 86, 56, 172, 23);
    c.fillStyle = '#fff4cd';
    c.fillText('MIND THE GAP', x, 68);

    for (const offset of [-72, 72]) {
      c.beginPath();
      c.moveTo(x + offset - 5, 71);
      c.lineTo(x + offset, 62);
      c.lineTo(x + offset + 5, 71);
      c.fill();
    }

    shine(c, x, 140, dots * 0.64, dots, '#fff3c74f');
  }

  const surface = tiled(surfaces.concrete, wide / 2, deep / 2);
  printGrain(c, surface.map);

  for (const x of [0.8, 2.55, 4.25, 5.77, 7.43, 9.24])
    shine(c, x * dots, h * 0.52, dots * 1.3, h * 0.8, '#fff1c78d');
  const shade = c.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, '#06171a40');
  shade.addColorStop(0.38, '#081e2400');
  shade.addColorStop(0.75, '#071b2414');
  shade.addColorStop(1, '#041113cb');
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
  shine(c, (wide / 2 - 2.6) * dots, h - 35, dots * 1.36, dots * 0.6, '#030c13dd');
  const map = textureOf(canvas, anisotropy);

  return new MeshStandardMaterial({
    ...surface,
    map,
    roughness: 0.63,
    emissiveMap: map,
    emissive: '#666666',
  });
};

/** A fluted enamel nameplate and a tiled sunburst at each end. */
export const nameplateOf = (inks: Inks) => {
  const { canvas, context: c } = canvasOf(864, 192);
  c.fillStyle = '#071d22';
  c.fillRect(0, 0, 864, 192);
  c.strokeStyle = '#dea959';
  c.lineWidth = 5;
  c.strokeRect(10, 10, 844, 172);
  c.fillStyle = '#fff1ce';
  c.fillRect(22, 22, 820, 148);
  c.fillStyle = '#102f31';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '800 102px ' + inks.sans;
  c.fillText('NAIM AVE', 432, 103, 582);

  for (const x of [92, 772]) {
    c.save();
    c.translate(x, 96);

    for (let i = 0; i < 8; i++) {
      c.rotate(Math.PI / 4);
      c.fillStyle = i % 2 ? '#216c60' : '#b7542e';
      c.beginPath();
      c.moveTo(-12, 23);
      c.lineTo(0, 49);
      c.lineTo(12, 23);
      c.fill();
    }

    c.fillStyle = '#083739';
    c.beginPath();
    c.arc(0, 0, 18, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  return canvas;
};

/** Screen-printed travel posters on opposite walls. The first dawn over the line and the last step. */
export const posterOf = (inks: Inks, original: boolean) => {
  const { canvas, context: c } = canvasOf(480, 656);
  const paper = original ? '#efe0bd' : '#fff0cb';
  const dark = original ? '#243c52' : '#122f35';
  const red = original ? '#b75532' : '#c34120';
  c.fillStyle = paper;
  c.fillRect(0, 0, 480, 656);
  c.fillStyle = dark;
  c.fillRect(20, 20, 440, 510);
  c.fillStyle = red;
  c.fillRect(20, 207, 440, 320);
  c.save();
  c.beginPath();
  c.rect(20, 205, 440, 320);
  c.clip();
  c.translate(original ? 288 : 197, 365);

  for (let i = 0; i < 24; i++) {
    c.fillStyle = original ? '#eda752' : '#eb6333';
    c.rotate(Math.PI / 12);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-33, -368);
    c.lineTo(18, -368);
    c.fill();
  }

  c.fillStyle = paper;
  c.beginPath();
  c.arc(0, 0, 88, 0, Math.PI * 2);
  c.fill();
  c.fillStyle = dark;

  for (let i = -12; i <= 12; i++) {
    const y = -Math.abs(i) * 10 - speck(i, 83) * 54;
    c.fillRect(i * 28, y + 55, 30, 260);

    if (i % 3 === 0) c.fillRect(i * 28 + 8, y + 29, 6, 38);
    c.fillStyle = paper;
    c.fillRect(i * 28 + 4, y + 64, 5, 6);
    c.fillStyle = dark;
  }

  for (const dir of [-1, 1]) {
    c.beginPath();
    c.moveTo(0, 14);
    c.lineTo(dir * 42, 39);
    c.lineTo(dir * 223, 181);
    c.lineTo(dir * 135, 181);
    c.fillStyle = dir < 0 ? red : paper;
    c.fill();
  }

  c.restore();
  c.fillStyle = paper;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 81px ' + inks.sans;
  c.fillText(original ? 'INITIAL' : 'MIND THE', 240, 76, 397);
  c.fillText(original ? 'COMMIT' : 'GAP', 240, 155, 397);
  c.fillStyle = dark;
  c.font = '700 36px ' + inks.sans;
  c.fillText(original ? 'It all started here.' : 'between merge and main.', 240, 566, 425);
  c.fillStyle = red;
  c.font = '700 20px ' + inks.mono;
  c.fillText(original ? 'M  /  0000000' : 'CHECKS FIRST. REVIEW FIRST.', 240, 614);

  return canvas;
};

/** Basalt ballast under the timber sleepers. */
export const ballastOf = (long: number, track: number) => {
  const { canvas, context: c } = canvasOf(Math.round(long * 84), Math.round(track * 84));
  c.fillStyle = '#131d20';
  c.fillRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < 14000; i++) {
    const light = speck(i, 9);
    c.fillStyle = 'rgba(130,144,131,' + light * 0.45 + ')';
    c.fillRect(
      speck(i, 5) * canvas.width,
      speck(i, 6) * canvas.height,
      2 + speck(i, 7) * 5,
      2 + speck(i, 8) * 3,
    );
  }

  for (const x of [0, canvas.width]) {
    shine(c, x, canvas.height / 2, 300, 400, '#010306ff');
  }

  return canvas;
};
