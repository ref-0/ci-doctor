import { CanvasTexture, MeshStandardMaterial, PlaneGeometry, RepeatWrapping } from 'three';

import { canvasOf, printGrain, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import {
  apart,
  bake,
  box,
  cylinder,
  groupOf,
  lampOf,
  type Materials,
  part,
  rounded,
} from '../kit/parts';
import type { Surface } from '../kit/surfaces';
import type { FixturePlaces } from './fixtures-model';

/** Five articulated pads per metre. Colour, height and gloss move as a single tread. */
const treadOf = (rubber: Surface, length: number, anisotropy: number) => {
  const ink = canvasOf(640, 480);
  const relief = canvasOf(640, 480);
  const { context: paint } = ink;
  const { context: finish } = relief;
  paint.fillStyle = '#303940';
  paint.fillRect(0, 0, 640, 480);
  printGrain(finish, rubber.bumpMap, undefined, 0, 'source-over');

  for (let edge = 0; edge < 640; edge += 128) {
    const shadow = paint.createLinearGradient(edge, 0, edge + 128, 0);
    shadow.addColorStop(0, '#0b1014');
    shadow.addColorStop(0.031, '#0b1014');
    shadow.addColorStop(0.04, '#657079');
    shadow.addColorStop(0.085, '#303940');
    shadow.addColorStop(0.91, '#2f383f');
    shadow.addColorStop(1, '#141b21');
    paint.fillStyle = shadow;
    paint.fillRect(edge, 0, 128, 480);
    finish.fillStyle = '#10f800';
    finish.fillRect(edge, 0, 5, 480);

    for (const context of [paint, finish]) {
      const colour = context === paint;
      context.lineCap = 'round';
      context.lineJoin = 'round';

      for (const side of [-1, 1]) {
        const y = 240 + 211 * side;
        context.fillStyle = colour ? '#161c22' : '#37f100';
        context.fillRect(edge, y - 14, 128, 28);
        context.fillStyle = colour ? '#424d54' : '#7dd800';
        context.fillRect(edge + 6, y - 11, 117, 22);

        for (const dx of [23, 104]) {
          context.beginPath();
          context.arc(edge + dx, y, 8, 0, Math.PI * 2);
          context.fillStyle = colour ? '#151b21' : '#40ec00';
          context.fill();
          context.beginPath();
          context.arc(edge + dx, y, 5, 0, Math.PI * 2);
          context.fillStyle = colour ? '#abb1ad' : '#b88000';
          context.fill();
        }

        // Broken diagonal cleats leave a smoother contact patch under the crate.
        for (const dx of [20, 49, 78]) {
          context.beginPath();
          context.moveTo(edge + dx, 240 + side * 178);
          context.lineTo(edge + dx + 32, 240 + side * 92);
          context.strokeStyle = colour ? '#151d23' : '#45ee00';
          context.lineWidth = 12;
          context.stroke();
          context.strokeStyle = colour ? '#414c52' : '#b2bf00';
          context.lineWidth = 7;
          context.stroke();
        }
      }

      if (edge === 0) {
        for (const dx of [28, 66]) {
          context.beginPath();
          context.moveTo(edge + dx, 175);
          context.lineTo(edge + dx + 34, 240);
          context.lineTo(edge + dx, 305);
          context.lineWidth = 14;
          context.strokeStyle = colour ? '#b1c7c2' : '#97a700';
          context.stroke();
        }
      }
    }
  }

  printGrain(paint, rubber.map);
  const map = textureOf(ink.canvas, anisotropy);
  const bumpMap = new CanvasTexture(relief.canvas);
  bumpMap.anisotropy = anisotropy;
  map.wrapS = bumpMap.wrapS = RepeatWrapping;
  map.repeat.set(length, 1);
  bumpMap.repeat.copy(map.repeat);
  bumpMap.offset = map.offset;

  return new MeshStandardMaterial({
    map,
    bumpMap,
    roughnessMap: bumpMap,
    bumpScale: 0.28,
    roughness: 0.97,
  });
};

/** One printed sheet for all the empty ports. The contacts match the three pins on the cartridge. */
const socketsOf = (
  m: Materials,
  inks: Inks,
  anisotropy: number,
  { across, y }: FixturePlaces['socket'],
  front: number,
) => {
  const rows = Math.ceil(across.length / 4);
  const { canvas, context: ctx } = canvasOf(4 * 192, rows * 128);
  const map = textureOf(canvas, anisotropy);
  const face = new MeshStandardMaterial({ map, metalness: 0.24, roughness: 0.65 });

  return across.map((x, index) => {
    const col = index % 4;
    const row = Math.floor(index / 4);
    ctx.save();
    ctx.translate(col * 192, row * 128);
    ctx.fillStyle = '#12191f';
    ctx.fillRect(0, 0, 192, 128);
    ctx.fillStyle = '#253039';
    ctx.fillRect(8, 8, 176, 112);
    ctx.fillStyle = '#11181e';
    ctx.beginPath();
    ctx.roundRect(22, 52, 148, 44, 8);
    ctx.fill();
    ctx.fillStyle = '#bbcdcc';
    ctx.font = 'bold 30px ' + inks.mono;
    ctx.textAlign = 'center';
    ctx.fillText(String(index + 1).padStart(2, '0'), 96, 41);

    for (const dx of [20, 132]) {
      ctx.fillStyle = '#71848b';
      ctx.fillRect(dx, 28, 40, 3);
    }

    ctx.fillStyle = '#e6aa60';

    for (let i = 0; i < 5; i++) ctx.fillRect(70 + 11 * i, 103, 7, 6);
    ctx.restore();

    const plane = new PlaneGeometry(0.24, 0.16);
    const uv = plane.getAttribute('uv');

    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, (col + uv.getX(i)) / 4, 1 - (row + 1 - uv.getY(i)) / rows);

    const label = part(plane, face, [0, 0, 0.027]);
    label.castShadow = false;
    const lamp = lampOf();
    const pieces = [
      part(rounded(0.296, 0.227, 0.032, 0.016), m.aluminium, [0, 0, 0.005]),
      part(rounded(0.267, 0.194, 0.019, 0.009), m.rubber, [0, 0, 0.016]),
      label,
      ...[-0.06, 0, 0.06].flatMap((dx) => [
        part(cylinder(0.017, 0.021, 0.007, 12), m.copper, [dx, -0.01, 0.03], [Math.PI / 2, 0, 0]),
        part(cylinder(0.011, 0.011, 0.003, 10), m.rubber, [dx, -0.01, 0.033], [Math.PI / 2, 0, 0]),
      ]),
      part(rounded(0.16, 0.014, 0.012, 0.005), lamp, [0, -0.094, 0.025]),
    ];

    // Keep every part of the port under the same pick, including the pins and bezel.
    const plate = apart(bake(groupOf(pieces, [x, y, front])));

    return { lamp, plate };
  });
};

/** A return channel under the moving run, with braced feet between the cartridges. */
export const beltModel = (
  m: Materials,
  inks: Inks,
  anisotropy: number,
  { belt, socket }: FixturePlaces,
) => {
  const length = belt.to - belt.from;
  const middle = (belt.from + belt.to) / 2;
  const depth = belt.halfDepth * 2;
  const tread = treadOf(m.surfaces.rubber, length, anisotropy);
  const front = belt.z + belt.halfDepth + 0.05;
  const sockets = socketsOf(m, inks, anisotropy, socket, front);
  const group = groupOf([
    part(rounded(length + 0.18, belt.top - 0.087, depth + 0.1, 0.026), m.graphite, [
      middle,
      (belt.top - 0.033) / 2,
      belt.z,
    ]),
    part(box(length + 0.054, 0.039, depth + 0.019), m.rubber, [middle, belt.top - 0.04, belt.z]),
    part(box(length, 0.02, depth - 0.06), tread, [middle, belt.top - 0.012, belt.z]),
    ...[-1, 1].flatMap((side) => [
      part(rounded(length + 0.2, 0.06, 0.055, 0.014), m.aluminium, [
        middle,
        belt.top + 0.01,
        belt.z + side * (belt.halfDepth + 0.01),
      ]),
      part(box(length + 0.07, 0.018, 0.022), m.steel, [
        middle,
        0.051,
        belt.z + side * (belt.halfDepth + 0.041),
      ]),
      part(box(length + 0.07, 0.012, 0.014), m.rubber, [
        middle,
        0.233,
        belt.z + side * (belt.halfDepth + 0.046),
      ]),
    ]),
    ...[belt.from, belt.to].flatMap((x) => [
      part(
        cylinder(0.09, 0.09, depth + 0.04, 24),
        m.steel,
        [x, belt.top - 0.08, belt.z],
        [Math.PI / 2, 0, 0],
      ),
      part(box(0.19, 0.038, depth + 0.015), m.rubber, [x, 0.019, belt.z]),
    ]),
    ...socket.across.flatMap((x, i) => {
      const next = socket.across[i + 1];
      if (next === undefined || next - x > 0.8) return [];
      const at = (x + next) / 2;

      return [
        part(
          cylinder(0.04, 0.04, 0.019, 12),
          m.rubber,
          [at, 0.232, front + 0.006],
          [Math.PI / 2, 0, 0],
        ),
        part(
          cylinder(0.024, 0.03, 0.016, 6),
          m.steel,
          [at, 0.232, front + 0.019],
          [Math.PI / 2, 0, 0],
        ),
        ...(i % 2 === 0
          ? [
              part(rounded(0.129, 0.186, depth + 0.13, 0.015), m.graphite, [at, 0.093, belt.z]),
              part(box(0.194, 0.037, depth + 0.15), m.rubber, [at, 0.019, belt.z]),
              part(box(0.087, 0.021, 0.015), m.copper, [at, 0.126, front + 0.015]),
            ]
          : []),
      ];
    }),
    ...sockets.map(({ plate }) => plate),
  ]);

  return {
    group,
    sockets,
    advance(metres: number) {
      if (tread.map !== null) tread.map.offset.x = (tread.map.offset.x - metres) % 1;
    },
  };
};
