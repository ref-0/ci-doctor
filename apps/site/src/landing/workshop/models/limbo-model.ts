import {
  Color,
  CylinderGeometry,
  type Group,
  type InstancedMesh,
  type Material,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  type WebGLRenderer,
} from 'three';

import { canvasOf, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import type { Vec } from '../kit/physics';
import {
  apart,
  bake,
  box,
  cylinder,
  groupOf,
  type Materials,
  onePass,
  part,
  ring,
  rounded,
} from '../kit/parts';
import { type CrateModel, crateYardOf } from './things-model';

/**
 * What the robot down in the stop is doing: falling down the chute, down where it landed, led to
 * wait for the first train, charging its door, flung back by the keeper, floored, free to walk,
 * held still for the keeper's stamp, or rising back up the chute.
 */
export type RiderAct =
  | 'falling'
  | 'down'
  | 'led'
  | 'charging'
  | 'flung'
  | 'floored'
  | 'free'
  | 'still'
  | 'rising';

/** What the train to main is doing: away, pulling in, standing with its doors open, standing with them shut, or pulling out. */
export type TrainPhase = 'away' | 'arriving' | 'boarding' | 'shut' | 'leaving';

/**
 * What the stop's keeper is doing: aboard, stepping off, telling the rider why it's held, bracing
 * for the rider's run at the door, shoving it back and warning it, coming over to it, stamping
 * it, or stepping back on.
 */
export type KeeperAct =
  | 'aboard'
  | 'alighting'
  | 'telling'
  | 'bracing'
  | 'warning'
  | 'coming'
  | 'stamping'
  | 'boarding';

/** Whether a build on the platform waits, slides aboard, or is aboard. */
export type FreightState = 'waiting' | 'boarding' | 'aboard';

/** A line on the stop's board: what merged, a remark on it, and what became of it. */
export interface BoardLine {
  readonly name: string;
  readonly words: string;
  readonly state: 'boarding' | 'departed' | 'held' | 'reverted';
}

/**
 * The stop as its model shows it: the robot down there, if any, where it is and what it's doing;
 * the train, where its middle is along the track, what it's doing and how open its doors are;
 * the keeper, where it stands and faces, what it's doing and for how long; the builds on the
 * platform, each by its merge's name and whether its checks failed, where it stands and whether
 * it's aboard; and whether the keeper has stamped the rider.
 */
export interface Below {
  readonly rider: { readonly position: Vec; readonly act: RiderAct } | null;
  readonly train: { readonly x: number; readonly phase: TrainPhase; readonly doors: number };
  readonly keeper: {
    readonly position: Vec;
    readonly heading: number;
    readonly act: KeeperAct;
    readonly for: number;
  };
  readonly freight: ReadonlyArray<{
    readonly merge: { readonly name: string; readonly red: boolean };
    readonly at: Vec;
    readonly state: FreightState;
  }>;
  readonly stamped: boolean;
}

/**
 * The stop's plan, as the scene tells it once: where the stop is and how it's laid out; the
 * train, half its length, its doors' places along it and how far off it starts; the keeper's
 * shove, how long its arms stay out and how long after it speaks, in seconds; and the board's
 * lines for the stop as it is, the given number of them.
 */
export interface StopPlan<Seen extends Below> {
  readonly stop: {
    readonly at: Vec;
    readonly halfLength: number;
    readonly front: number;
    readonly edge: number;
    readonly wall: number;
    readonly bed: number;
    readonly rails: number;
    readonly arch: number;
    readonly tunnel: number;
    readonly ceiling: number;
    readonly chute: { readonly x: number; readonly z: number };
  };
  readonly rail: {
    readonly halfCar: number;
    readonly doors: ReadonlyArray<number>;
    readonly far: number;
  };
  readonly shove: { readonly arms: number; readonly speaks: number };
  readonly boardOf: (limbo: Seen, lines: number) => ReadonlyArray<BoardLine>;
}

/**
 * The stop under the workshop and what the scene moves in it: `group` holds the room, placed
 * where the stop is; `yard` draws the builds on its platform; and `show` sets the train, its
 * doors, the keeper, the builds, the board and the way out's sign from the stop as it is now, and
 * says whether the board's flaps turned, which they do a letter at a time once the rider is down.
 * It labels one build a frame, each showing once it has its label, since a label is sent to the
 * graphics card on its own.
 */
export interface LimboModel<Seen extends Below> {
  readonly group: Group;
  readonly yard: InstancedMesh;
  readonly show: (limbo: Seen, clock: number) => boolean;
}

/** How many dots of a drawing make one unit of the room, on its long walls and floor, and on its signs. */
const fine = { wall: 200, sign: 320 } as const;

/** The room's colours: its tiles and their grout, the dark band along its walls, its floor, the track's bed, and the warm light in the train. */
const tones = {
  tile: '#f3f5f1',
  grout: 'rgba(96,108,104,0.5)',
  band: '#0d1110',
  floor: '#e6e8e3',
  bed: '#1c1d1f',
  warm: '#ffd9a0',
} as const;

/** How much brighter than white the room's tiles are drawn, so the stop is the brightest place on the page. */
const bright = 1.35;

/** A number from 0 to 1 that looks random and is the same for the same two whole numbers. */
const speck = (a: number, b: number) => {
  const mixed = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;

  return mixed - Math.floor(mixed);
};

/** A flat, unlit material drawn from a canvas, lit by nothing, as bright as it's drawn. */
const drawnOf = (canvas: HTMLCanvasElement, anisotropy: number, lift: number = bright) =>
  new MeshBasicMaterial({
    map: textureOf(canvas, anisotropy),
    color: new Color(lift, lift, lift),
  });

/** A flat card facing +z, placed and turned. */
const card = (
  width: number,
  height: number,
  material: Material,
  at: readonly [number, number, number],
  turn: readonly [number, number, number] = [0, 0, 0],
) => {
  const mesh = part(new PlaneGeometry(width, height), material, at, turn);
  mesh.castShadow = false;
  mesh.receiveShadow = false;

  return mesh;
};

/**
 * A wall of white glazed tiles, `wide` by `high`: bricks laid in rows, each a shade of its own,
 * with a gleam along its top, grout between, a dark band with a thin line of the page's green
 * either side of it at `band` up from its foot, and shade gathering at its foot and its top, as
 * where a wall meets a floor and a ceiling.
 */
const tiledOf = (wide: number, high: number, band: number | null, inks: Inks, dots: number) => {
  const { canvas, context } = canvasOf(Math.round(wide * dots), Math.round(high * dots));
  const [across, up] = [dots * 0.3, dots * 0.15];
  context.fillStyle = tones.tile;
  context.fillRect(0, 0, canvas.width, canvas.height);

  for (let row = 0; row * up < canvas.height; row++)
    for (let column = -1; column * across < canvas.width; column++) {
      const x = (column + (row % 2) * 0.5) * across;
      const shade = speck(column, row);
      context.fillStyle = `rgba(${shade > 0.5 ? '255,255,255' : '70,84,80'},${Math.abs(shade - 0.5) * 0.16})`;
      context.fillRect(x, row * up, across, up);
      context.fillStyle = 'rgba(255,255,255,0.55)';
      context.fillRect(x + 2, row * up + 2, across - 4, Math.max(1, up * 0.08));
      context.strokeStyle = tones.grout;
      context.lineWidth = Math.max(1, dots * 0.008);
      context.strokeRect(x, row * up, across, up);
    }

  if (band !== null) {
    const top = canvas.height - (band + 0.11) * dots;
    context.fillStyle = tones.band;
    context.fillRect(0, top, canvas.width, 0.22 * dots);
    context.fillStyle = inks.done;
    context.fillRect(0, top - dots * 0.03, canvas.width, dots * 0.012);
    context.fillRect(0, top + dots * 0.238, canvas.width, dots * 0.012);
  }

  const shade = context.createLinearGradient(0, 0, 0, canvas.height);
  shade.addColorStop(0, 'rgba(20,30,28,0.3)');
  shade.addColorStop(0.16, 'rgba(20,30,28,0)');
  shade.addColorStop(0.8, 'rgba(20,30,28,0)');
  shade.addColorStop(1, 'rgba(20,30,28,0.38)');
  context.fillStyle = shade;
  context.fillRect(0, 0, canvas.width, canvas.height);

  return canvas;
};

/**
 * The platform's floor, seen from above with the track along its top edge: big pale flags, each
 * a shade of its own and speckled, a yellow strip of studs and a white line along the edge over
 * the track, and shade gathering along the walls.
 */
const flagsOf = (wide: number, deep: number) => {
  const dots = fine.wall;
  const { canvas, context } = canvasOf(Math.round(wide * dots), Math.round(deep * dots));
  const flag = dots * 0.5;
  context.fillStyle = tones.floor;
  context.fillRect(0, 0, canvas.width, canvas.height);

  for (let row = 0; row * flag < canvas.height; row++)
    for (let column = 0; column * flag < canvas.width; column++) {
      const shade = speck(column + 31, row + 7);
      context.fillStyle = `rgba(${shade > 0.5 ? '255,255,255' : '60,70,68'},${Math.abs(shade - 0.5) * 0.14})`;
      context.fillRect(column * flag, row * flag, flag, flag);
      context.strokeStyle = 'rgba(90,100,98,0.45)';
      context.lineWidth = 2;
      context.strokeRect(column * flag, row * flag, flag, flag);
    }

  for (let dot = 0; dot < 2600; dot++) {
    context.fillStyle = `rgba(40,48,46,${0.05 + speck(dot, 3) * 0.12})`;
    context.fillRect(speck(dot, 1) * canvas.width, speck(dot, 2) * canvas.height, 2, 2);
  }

  context.fillStyle = '#f4f6f2';
  context.fillRect(0, 0, canvas.width, dots * 0.05);
  context.fillStyle = '#f0b81c';
  context.fillRect(0, dots * 0.07, canvas.width, dots * 0.2);
  context.fillStyle = 'rgba(120,84,0,0.5)';

  for (let x = dots * 0.04; x < canvas.width; x += dots * 0.08)
    for (let row = 0; row < 3; row++) {
      context.beginPath();
      context.arc(x, dots * (0.105 + row * 0.065), dots * 0.018, 0, Math.PI * 2);
      context.fill();
    }

  const shade = context.createLinearGradient(0, 0, 0, canvas.height);
  shade.addColorStop(0.7, 'rgba(20,30,28,0)');
  shade.addColorStop(1, 'rgba(20,30,28,0.3)');
  context.fillStyle = shade;
  context.fillRect(0, 0, canvas.width, canvas.height);

  return canvas;
};

/** The track's bed, seen from above: dark ballast, speckled, with a sleeper every so often across it. */
const bedOf = (wide: number, deep: number) => {
  const dots = 64;
  const { canvas, context } = canvasOf(Math.round(wide * dots), Math.round(deep * dots));
  context.fillStyle = tones.bed;
  context.fillRect(0, 0, canvas.width, canvas.height);

  for (let dot = 0; dot < 5000; dot++) {
    context.fillStyle = `rgba(${speck(dot, 9) > 0.5 ? '120,120,118' : '0,0,0'},${0.1 + speck(dot, 4) * 0.25})`;
    context.fillRect(speck(dot, 5) * canvas.width, speck(dot, 6) * canvas.height, 3, 3);
  }

  context.fillStyle = '#3a2e26';

  for (let x = dots * 0.2; x < canvas.width; x += dots * 0.55)
    context.fillRect(x, canvas.height * 0.2, dots * 0.16, canvas.height * 0.6);

  return canvas;
};

/** The ceiling, seen from below: pale panels with seams between them. */
const panelsOf = (wide: number, deep: number) => {
  const dots = 64;
  const { canvas, context } = canvasOf(Math.round(wide * dots), Math.round(deep * dots));
  context.fillStyle = '#dfe3df';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = 'rgba(70,80,78,0.35)';
  context.lineWidth = 2;

  for (let x = 0; x < canvas.width; x += dots) context.strokeRect(x, 0, dots, canvas.height);

  return canvas;
};

/** The stop's name plate: its name in bold black capitals on white, in a black frame, as on a station's wall. The name is main's letters, shuffled. */
const plateOf = (inks: Inks) => {
  const { canvas, context } = canvasOf(640, 150);
  context.fillStyle = '#0b0d0c';
  context.fillRect(0, 0, 640, 150);
  context.fillStyle = '#f6f6f2';
  context.fillRect(10, 10, 620, 130);
  context.fillStyle = '#0b0d0c';
  context.font = `800 92px ${inks.sans}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('NAIM AVE', 320, 80);

  return canvas;
};

/** A poster in a thin frame: a headline, lines under it and small print at its foot, each line of which fits its width, in an ink, on paper; `faded` washes it out, as one that's hung there since the first commit. */
const posterOf = (
  inks: Inks,
  {
    head,
    under,
    small,
    ink,
    faded,
  }: Readonly<Record<'head' | 'under' | 'small' | 'ink', string>> & {
    readonly faded: boolean;
  },
) => {
  const { canvas, context } = canvasOf(384, 512);
  context.fillStyle = '#2a2c2b';
  context.fillRect(0, 0, 384, 512);
  context.fillStyle = faded ? '#e9e3d2' : '#f4f1e8';
  context.fillRect(10, 10, 364, 492);
  context.globalAlpha = faded ? 0.42 : 1;
  context.fillStyle = ink;
  context.fillRect(34, 40, 316, 190);
  context.fillStyle = '#f4f1e8';
  context.font = `800 54px ${inks.sans}`;
  context.textBaseline = 'middle';
  head.split('\n').forEach((line, index) => {
    context.fillText(line, 52, 96 + index * 62);
  });
  context.fillStyle = '#1a1c1b';
  context.font = `600 30px ${inks.sans}`;
  under.split('\n').forEach((line, index) => {
    context.fillText(line, 36, 286 + index * 40);
  });
  context.font = `500 22px ${inks.mono}`;
  const lines = small.split('\n');
  lines.forEach((line, index) => {
    context.fillText(line, 36, 462 - (lines.length - 1 - index) * 30, 312);
  });
  context.globalAlpha = 1;

  if (!faded) return canvas;

  context.fillStyle = 'rgba(120,96,60,0.16)';
  context.fillRect(10, 10, 364, 492);

  return canvas;
};

/** A lit sign: words in an ink on near-black, with a thin edge. */
const signOf = (inks: Inks, words: string, ink: string, width: number) => {
  const { canvas, context } = canvasOf(width, 128);
  context.fillStyle = '#060807';
  context.fillRect(0, 0, width, 128);
  context.strokeStyle = ink;
  context.lineWidth = 4;
  context.strokeRect(6, 6, width - 12, 116);
  context.fillStyle = ink;
  context.font = `700 68px ${inks.sans}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(words, width / 2, 68);

  return canvas;
};

/** The colour a board's line ends in, by what became of its merge. */
const stateInk = (inks: Inks, state: BoardLine['state']) => {
  switch (state) {
    case 'boarding':
      return inks.attention;
    case 'departed':
      return inks.done;
    case 'held':
    case 'reverted':
      return inks.conflict;
  }
};

/** The keeper's face on its visor: two stern amber eyes under a straight brow, and a moustache. */
const keeperFace = (inks: Inks) => {
  const { canvas, context } = canvasOf(256, 128);
  context.fillStyle = '#050708';
  context.fillRect(0, 0, 256, 128);
  context.fillStyle = inks.attention;
  context.fillRect(54, 30, 148, 10);
  [84, 172].forEach((x) => {
    context.beginPath();
    context.arc(x, 62, 15, 0, Math.PI * 2);
    context.fill();
  });
  context.beginPath();
  context.ellipse(128, 100, 52, 12, 0, Math.PI, Math.PI * 2);
  context.fill();

  return canvas;
};

/** The train's sizes, from half its length: its length, its width, how high its body stands over the platform, and its doorway's width and height. */
const carOf = (halfCar: number) => ({
  long: halfCar * 2,
  wide: 1.5,
  high: 1.26,
  door: 0.62,
  doorHigh: 1,
});

/** A box with round corners on a canvas, filled. */
const plaque = (
  context: CanvasRenderingContext2D,
  [x, y, wide, high]: readonly [number, number, number, number],
  radius: number,
  ink: string,
) => {
  context.fillStyle = ink;
  context.beginPath();
  context.roundRect(x, y, wide, high, radius);
  context.fill();
};

/**
 * The departures board's flaps: how many rows it has and how many flaps across, the letters a flap
 * turns through, in order, how long one turn takes, in seconds, how long it rests between sending
 * a row round again, at least and at most, how many letters back that row's first flap starts,
 * and its columns, each with its first flap, how many it has and what's painted over it. A gap of
 * one flap parts the columns.
 */
const flaps = {
  rows: 6,
  across: 35,
  letters: ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-',
  turns: 0.055,
  every: [3, 5],
  ripples: 5,
  columns: [
    { from: 0, holds: 7, says: 'BUILD' },
    { from: 8, holds: 4, says: 'TO' },
    { from: 13, holds: 13, says: 'REMARKS' },
    { from: 27, holds: 8, says: 'STATUS' },
  ],
} as const;

/** The board's sheet, in dots: its size, the margin at its sides, where its first row starts, a row's height with its gap, and the gap between flaps. */
const flapSheet = { wide: 1280, high: 420, side: 28, top: 94, row: 53, gap: 4 } as const;

/** Where a flap is on the board's sheet: its left, its top, its width and its height. */
const flapAt = (row: number, across: number) => {
  const pitch = (flapSheet.wide - flapSheet.side * 2 + flapSheet.gap) / flaps.across;

  return [
    flapSheet.side + across * pitch,
    flapSheet.top + row * flapSheet.row,
    pitch - flapSheet.gap,
    flapSheet.row - flapSheet.gap - 3,
  ] as const;
};

/** A board's line as its row of flaps reads, a letter a flap: the build's name, where it goes, the remark and what became of it, each in its column, in capitals; blanks for no line. */
const rowOf = (line: BoardLine | undefined) => {
  const fields = line === undefined ? [] : [line.name, 'main', line.words, line.state];

  return flaps.columns
    .map((column, index) =>
      (fields[index] ?? '').toUpperCase().slice(0, column.holds).padEnd(column.holds),
    )
    .join(' ');
};

/** Draws one flap: a dark tile, its letter in `ink`, the lower leaf a shade darker, and the split across its middle. */
const drawFlap = (
  context: CanvasRenderingContext2D,
  inks: Inks,
  [x, y, wide, high]: readonly [number, number, number, number],
  letter: string,
  ink: string,
) => {
  plaque(context, [x, y, wide, high], 4, '#1b1e20');
  context.fillStyle = ink;
  context.font = `700 ${high * 0.76}px ${inks.mono}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(letter, x + wide / 2, y + high * 0.54);
  context.fillStyle = 'rgba(0,0,0,0.24)';
  context.fillRect(x, y + high / 2, wide, high / 2);
  context.fillStyle = '#050706';
  context.fillRect(x, y + high / 2 - 1, wide, 2);
};

/**
 * The departures board, a split-flap display: the stop's heading and each column's name painted
 * over rows of flaps, a letter a flap, all blank at first. `set` gives it the lines to read, and
 * `turn` turns every flap that doesn't yet show its letter one letter on, as such a board does,
 * and says whether any turned. `ripple` sends one of the rows that read something round again,
 * the row picked by a number from 0 to 1, its flaps settling from the left. What became of a
 * build is lettered in its state's colour.
 */
const flapBoard = (inks: Inks) => {
  const { canvas, context } = canvasOf(flapSheet.wide, flapSheet.high);
  const cells = Array.from({ length: flaps.rows * flaps.across }, (_, index) => ({
    row: Math.floor(index / flaps.across),
    across: index % flaps.across,
    shown: 0,
    wanted: 0,
  }));
  const tints = Array.from({ length: flaps.rows }, () => '#e8e6dc');
  const [, , , status] = flaps.columns;
  const real = cells.filter((cell) =>
    flaps.columns.some(
      (column) => cell.across >= column.from && cell.across < column.from + column.holds,
    ),
  );
  const draw = (cell: (typeof cells)[number]) => {
    const tinted = cell.across >= status.from ? tints[cell.row] : undefined;
    drawFlap(
      context,
      inks,
      flapAt(cell.row, cell.across),
      flaps.letters[cell.shown] ?? ' ',
      tinted ?? '#e8e6dc',
    );
  };

  context.fillStyle = '#050706';
  context.fillRect(0, 0, flapSheet.wide, flapSheet.high);
  context.textBaseline = 'middle';
  context.textAlign = 'start';
  context.fillStyle = inks.attention;
  context.font = `700 34px ${inks.mono}`;
  context.fillText('DEPARTURES', flapSheet.side, 32);
  context.fillStyle = 'rgba(232,230,220,0.6)';
  context.font = `500 19px ${inks.mono}`;
  flaps.columns.forEach((column) => {
    context.fillText(column.says, flapAt(0, column.from)[0] + 1, 74);
  });
  real.forEach(draw);

  return {
    canvas,
    set: (lines: ReadonlyArray<BoardLine>) => {
      Array.from({ length: flaps.rows }, (_, row) => row).forEach((row) => {
        const line = lines[row];
        const reads = rowOf(line);
        const tint = line === undefined ? '#e8e6dc' : stateInk(inks, line.state);
        const retinted = tint !== tints[row];
        tints[row] = tint;
        real.forEach((cell) => {
          if (cell.row !== row) return;

          cell.wanted = Math.max(0, flaps.letters.indexOf(reads[cell.across] ?? ' '));

          if (retinted && cell.across >= status.from) draw(cell);
        });
      });
    },
    ripple: (pick: number) => {
      const rows = [...new Set(real.flatMap((cell) => (cell.wanted === 0 ? [] : [cell.row])))];
      const row = rows[Math.floor(pick * rows.length)];
      if (row === undefined) return;

      real.forEach((cell) => {
        if (cell.row !== row) return;

        const back = flaps.ripples + Math.floor(cell.across * 0.4);
        cell.shown = (cell.wanted + flaps.letters.length - back) % flaps.letters.length;
      });
    },
    turn: () => {
      const turning = real.filter((cell) => cell.shown !== cell.wanted);
      turning.forEach((cell) => {
        cell.shown = (cell.shown + 1) % flaps.letters.length;
        draw(cell);
      });

      return turning.length > 0;
    },
  };
};

/**
 * The train's side, as its doors' side shows it: cream panels with seams over a dark skirt, a
 * stripe in the page's blue, three windows lit warm from inside, the builds aboard showing in the
 * middle one, two dark doorways with a lit strip over each saying where it goes, and a plate
 * saying who may ride.
 */
const sideOf = (inks: Inks, rail: StopPlan<Below>['rail']) => {
  const car = carOf(rail.halfCar);
  const dots = 400;
  const { canvas, context } = canvasOf(car.long * dots, Math.round(car.high * dots));
  const across = (x: number) => (x + car.long / 2) * dots;
  const up = (y: number) => canvas.height - (y + 0.02) * dots;
  const body = context.createLinearGradient(0, 0, 0, canvas.height);
  body.addColorStop(0, '#f1ede1');
  body.addColorStop(1, '#d9d4c6');
  context.fillStyle = body;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#2f3134';
  context.fillRect(0, up(0.14), canvas.width, canvas.height);
  context.fillStyle = inks.primary;
  context.fillRect(0, up(0.36), canvas.width, 0.09 * dots);
  context.fillStyle = 'rgba(60,56,48,0.28)';

  for (let x = -car.long / 2 + 0.6; x < car.long / 2; x += 0.6)
    context.fillRect(across(x), 0, 3, up(0.14));

  [
    [0, 1.5],
    [-car.long / 2 + 0.42, 0.5],
    [car.long / 2 - 0.42, 0.5],
  ].forEach(([x = 0, wide = 0]) => {
    const [left, top] = [across(x - wide / 2), up(1.08)];
    plaque(context, [left - 10, top - 10, wide * dots + 20, 0.46 * dots + 20], 26, '#1d1f21');
    const lit = context.createLinearGradient(0, top, 0, top + 0.46 * dots);
    lit.addColorStop(0, '#fff0cf');
    lit.addColorStop(1, '#f2bd72');
    plaque(context, [left, top, wide * dots, 0.46 * dots], 18, '#000000');
    context.fillStyle = lit;
    context.fill();

    if (wide < 1) return;

    context.fillStyle = 'rgba(40,32,24,0.55)';
    [0.08, 0.28, 0.5, 0.86, 1.08].forEach((at, index) => {
      const tall = (index % 2 === 0 ? 0.2 : 0.3) * dots;
      context.fillRect(left + at * dots, top + 0.46 * dots - tall, 0.17 * dots, tall);
    });
  });

  rail.doors.forEach((door) => {
    const left = across(door - car.door / 2);
    const inside = context.createLinearGradient(0, up(car.doorHigh), 0, up(0));
    inside.addColorStop(0, '#6b4a26');
    inside.addColorStop(1, '#1c140c');
    context.fillStyle = inside;
    context.fillRect(left, up(car.doorHigh + 0.02), car.door * dots, car.doorHigh * dots);
    plaque(context, [left, up(car.doorHigh + 0.2), car.door * dots, 0.13 * dots], 8, '#060807');
    context.fillStyle = inks.attention;
    context.font = `700 ${0.085 * dots}px ${inks.mono}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText('→ main', across(door), up(car.doorHigh + 0.133));
  });

  plaque(context, [across(-0.66), up(0.57), 1.32 * dots, 0.12 * dots], 6, '#060807');
  context.fillStyle = '#eceae0';
  context.font = `700 ${0.072 * dots}px ${inks.sans}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('REVIEWED BUILDS ONLY', across(0), up(0.508));

  return canvas;
};

/** One leaf of a train's door: cream, with a narrow window lit warm, a dark rubber edge and a kick plate. */
const leafOf = () => {
  const { canvas, context } = canvasOf(124, 400);
  context.fillStyle = '#e9e5d8';
  context.fillRect(0, 0, 124, 400);
  context.fillStyle = '#1d1f21';
  context.fillRect(0, 0, 124, 6);
  context.fillRect(0, 0, 5, 400);
  context.fillRect(119, 0, 5, 400);
  plaque(context, [22, 44, 80, 150], 12, '#1d1f21');
  plaque(context, [28, 50, 68, 138], 8, '#f6d49a');
  context.fillStyle = '#9a9c9a';
  context.fillRect(5, 344, 114, 50);

  return canvas;
};

/**
 * The train to main, its middle on the origin at the platform's height, its doors toward +z: a
 * cream car on dark bogies with a graphite roof, its doors' side drawn, and two doorways, each
 * with a pair of leaves that slide apart: `open` sets them, 0 shut to 1 open.
 */
const trainOf = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  rail: StopPlan<Below>['rail'],
) => {
  const car = carOf(rail.halfCar);
  const cream = new MeshStandardMaterial({ color: '#e9e4d6', roughness: 0.32, metalness: 0.1 });
  const drawn = drawnOf(sideOf(inks, rail), anisotropy, 1.15);
  const door = drawnOf(leafOf(), anisotropy, 1.15);
  const lamp = new MeshBasicMaterial({ color: new Color('#fff4d8').multiplyScalar(2.4) });
  const tail = new MeshBasicMaterial({ color: new Color('#ff3020').multiplyScalar(1.8) });
  const side = car.wide / 2;
  const leaves = rail.doors.flatMap((at) =>
    [-1, 1].map((way) => ({
      leaf: apart(
        card(car.door / 2, car.doorHigh, door, [
          at + (way * car.door) / 4,
          car.doorHigh / 2,
          side + 0.012,
        ]),
      ),
      at,
      way,
    })),
  );
  const group = groupOf([
    part(rounded(car.long, car.high, car.wide, 0.12), cream, [0, car.high / 2 - 0.02, 0]),
    part(rounded(car.long - 0.12, 0.18, car.wide - 0.14, 0.08), materials.graphite, [
      0,
      car.high + 0.05,
      0,
    ]),
    part(box(car.long - 0.5, 0.2, car.wide - 0.3), materials.graphite, [0, -0.13, 0]),
    ...[-1, 1].map((end) =>
      part(box(1, 0.2, car.wide - 0.16), materials.rubber, [end * (rail.halfCar - 0.9), -0.28, 0]),
    ),
    card(car.long - 0.22, car.high - 0.2, drawn, [0, car.high / 2 - 0.02, side + 0.004]),
    ...[-0.4, 0.4].flatMap((z) => [
      card(0.16, 0.12, lamp, [rail.halfCar + 0.003, 0.3, z], [0, Math.PI / 2, 0]),
      card(0.16, 0.1, tail, [-rail.halfCar - 0.003, 0.3, z], [0, -Math.PI / 2, 0]),
    ]),
    ...leaves.map((each) => each.leaf),
  ]);

  return {
    group: bake(
      group,
      leaves.map((each) => each.leaf),
    ),
    open: (share: number) => {
      leaves.forEach(({ leaf, at, way }) => {
        leaf.position.x = at + way * (car.door / 4 + (share * car.door) / 2);
      });
    },
  };
};

/**
 * The stop's keeper, its foot on the origin, facing +z: a squat robot in a navy coat with brass
 * buttons and a peaked cap, a stern face on its visor, a rubber stamp in its right hand and a
 * lantern in its left. `pose` sets how far its stamp arm is raised and brought down, how far its
 * other arm lifts its lantern, which way its head turns, and how it bobs.
 */
const keeperOf = (materials: Materials, inks: Inks, anisotropy: number) => {
  const navy = new MeshStandardMaterial({ color: '#1b2a4a', roughness: 0.5, metalness: 0.05 });
  const face = drawnOf(keeperFace(inks), anisotropy, 1.5);
  const red = new MeshStandardMaterial({ color: '#b3261e', roughness: 0.6 });
  const wood = new MeshStandardMaterial({ color: '#8a5a32', roughness: 0.7 });
  const flame = new MeshBasicMaterial({ color: new Color('#ffb648').multiplyScalar(2.2) });
  const head = groupOf(
    [
      part(rounded(0.3, 0.22, 0.24, 0.07), materials.shell),
      card(0.22, 0.11, face, [0, 0, 0.1215]),
      part(cylinder(0.15, 0.16, 0.07, 20), navy, [0, 0.14, 0]),
      part(box(0.22, 0.014, 0.12), materials.graphite, [0, 0.108, 0.14]),
      part(box(0.06, 0.04, 0.01), materials.copper, [0, 0.14, 0.158]),
    ],
    [0, 0.64, 0],
  );
  const stamp = groupOf(
    [
      part(cylinder(0.035, 0.035, 0.26, 12), navy, [0, -0.13, 0]),
      part(cylinder(0.022, 0.022, 0.1, 10), wood, [0, -0.3, 0]),
      part(box(0.11, 0.045, 0.08), wood, [0, -0.36, 0]),
      part(box(0.1, 0.012, 0.07), red, [0, -0.388, 0]),
    ],
    [-0.2, 0.46, 0],
  );
  const lantern = groupOf(
    [
      part(cylinder(0.035, 0.035, 0.24, 12), navy, [0, -0.12, 0]),
      part(ring(0.04, 0.006), materials.copper, [0, -0.27, 0]),
      part(cylinder(0.035, 0.04, 0.09, 10), materials.clear, [0, -0.34, 0]),
      part(cylinder(0.018, 0.018, 0.05, 8), flame, [0, -0.34, 0]),
      part(cylinder(0.045, 0.045, 0.014, 10), materials.copper, [0, -0.29, 0]),
      part(cylinder(0.045, 0.045, 0.014, 10), materials.copper, [0, -0.39, 0]),
    ],
    [0.2, 0.46, 0],
  );
  const body = groupOf([
    part(cylinder(0.15, 0.19, 0.12, 20), materials.rubber, [0, 0.06, 0]),
    part(rounded(0.34, 0.38, 0.26, 0.09), navy, [0, 0.32, 0]),
    part(box(0.35, 0.04, 0.27), materials.graphite, [0, 0.2, 0]),
    ...[0.26, 0.34, 0.42].map((y) =>
      part(cylinder(0.014, 0.014, 0.01, 10), materials.copper, [0, y, 0.132], [Math.PI / 2, 0, 0]),
    ),
    head,
    stamp,
    lantern,
  ]);
  const dark = new MeshBasicMaterial({
    color: '#000000',
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    ...onePass,
  });
  const blob = card(0.62, 0.62, dark, [0, 0.006, 0], [-Math.PI / 2, 0, 0]);
  const group = groupOf([body, blob]);
  bake(body, [bake(head), bake(stamp), bake(lantern)]);

  return {
    group,
    pose: (raised: number, lifts: number, turn: number, bob: number) => {
      stamp.rotation.x = -raised * 2.3;
      lantern.rotation.x = -lifts * 2.6;
      head.rotation.y = turn;
      body.position.y = bob;
    },
  };
};

/** How far the keeper's stamp arm is raised through a stamp: up, held, brought down hard, then lowered. */
const stampArm = (played: number) => {
  if (played < 0.4) return (played / 0.4) * 1.1;

  if (played < 0.55) return 1.1 - ((played - 0.4) / 0.15) * 0.5;

  return Math.max(0, 0.6 - (played - 0.75) * 1.4);
};

/** How far out the keeper's arms are through its shove: thrust out at once, held, then let down. */
const shoveArms = (played: number, arms: number) => {
  if (played < 0.07) return played / 0.07;

  return Math.max(0, Math.min(1, 1 - (played - arms) / 0.35));
};

/**
 * Builds the stop under the workshop: a white tiled room with a platform, a track behind it and
 * a tunnel's mouth at each end, lit as bright as day whatever the workshop's hour, with its name
 * on the walls, a departures board across the track, posters, a bench, the chute down from the
 * bin's shaft, the train to main, the keeper who rides it, and room for the builds that wait on
 * the platform. Its walls face inward only, so the camera sees in from outside on the
 * way down. It draws its walls, floor and train a piece at a time, waiting on `pause` between
 * them, so building it holds no frame up for long.
 */
export const limboModel = async <Seen extends Below>(
  renderer: WebGLRenderer,
  materials: Materials,
  inks: Inks,
  stampInk: Material,
  pause: () => Promise<void>,
  { stop, rail, shove, boardOf }: StopPlan<Seen>,
): Promise<LimboModel<Seen>> => {
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const { halfLength, front, edge, wall, bed, ceiling, tunnel, arch } = stop;
  const long = halfLength * 2;
  const [deep, track] = [front - edge, edge - wall];
  const tall = ceiling - bed;
  const portal = bed + arch;
  const tiles = (wide: number, high: number, band: number | null, dots: number = fine.wall) =>
    drawnOf(tiledOf(wide, high, band, inks, dots), anisotropy);
  const dark = new MeshBasicMaterial({ color: '#000000' });
  const murk = new MeshBasicMaterial({ color: '#0c0d0d' });
  const strip = new MeshBasicMaterial({ color: new Color(2.6, 2.7, 2.8) });
  const plate = drawnOf(plateOf(inks), anisotropy, 1.1);
  const endTiles = tiles(deep, ceiling, 1.1, 128);
  const overTiles = tiles(track, ceiling - portal, null, 128);
  await pause();
  const flags = drawnOf(flagsOf(long, deep), anisotropy);
  await pause();
  const ballast = drawnOf(bedOf(long + tunnel * 2, track), anisotropy, 1);
  const panels = drawnOf(panelsOf(long, front - wall), anisotropy);
  await pause();
  const behind = tiles(long, tall, 1.1 - bed);
  await pause();
  const before = tiles(long, ceiling, 1.1);
  await pause();

  const room = groupOf([
    card(long, deep, flags, [0, 0, (front + edge) / 2], [-Math.PI / 2, 0, 0]),
    card(long, -bed, new MeshBasicMaterial({ color: '#8d928e' }), [0, bed / 2, edge]),
    card(long + tunnel * 2, track, ballast, [0, bed, (edge + wall) / 2], [-Math.PI / 2, 0, 0]),
    card(long, tall, behind, [0, bed + tall / 2, wall]),
    card(long, ceiling, before, [0, ceiling / 2, front], [0, Math.PI, 0]),
    card(long, front - wall, panels, [0, ceiling, (front + wall) / 2], [Math.PI / 2, 0, 0]),
    ...[-0.75, 0.75].map((z) =>
      card(long - 0.8, 0.14, strip, [0, ceiling - 0.004, z], [Math.PI / 2, 0, 0]),
    ),
    ...[-1, 1].flatMap((end) => [
      card(
        deep,
        ceiling,
        endTiles,
        [end * halfLength, ceiling / 2, (front + edge) / 2],
        [0, -end * (Math.PI / 2), 0],
      ),
      card(
        track,
        ceiling - portal,
        overTiles,
        [end * halfLength, (ceiling + portal) / 2, (edge + wall) / 2],
        [0, -end * (Math.PI / 2), 0],
      ),
      card(tunnel, arch, murk, [end * (halfLength + tunnel / 2), bed + arch / 2, wall]),
      card(
        tunnel,
        arch,
        murk,
        [end * (halfLength + tunnel / 2), bed + arch / 2, edge],
        [0, Math.PI, 0],
      ),
      card(
        tunnel,
        track,
        murk,
        [end * (halfLength + tunnel / 2), portal, (edge + wall) / 2],
        [Math.PI / 2, 0, 0],
      ),
      card(
        track,
        arch,
        dark,
        [end * (halfLength + tunnel), bed + arch / 2, (edge + wall) / 2],
        [0, -end * (Math.PI / 2), 0],
      ),
      part(box(0.1, arch, 0.12), materials.graphite, [
        end * halfLength,
        bed + arch / 2,
        wall + 0.06,
      ]),
      part(box(0.1, arch, 0.12), materials.graphite, [
        end * halfLength,
        bed + arch / 2,
        edge - 0.06,
      ]),
      part(box(0.1, 0.12, track), materials.graphite, [
        end * halfLength,
        portal - 0.06,
        (edge + wall) / 2,
      ]),
    ]),
    ...[-0.5, 0.5].map((z) =>
      part(box(long + tunnel * 2, 0.07, 0.06), materials.steel, [0, bed + 0.035, stop.rails + z]),
    ),
  ]);

  const board = flapBoard(inks);
  const boardInk = drawnOf(board.canvas, anisotropy, 1.25);
  const wayOut = drawnOf(signOf(inks, 'WAY OUT ↑', inks.done, 640), anisotropy, 1);
  const fittings = groupOf([
    part(rounded(3.5, 1.24, 0.08, 0.03), materials.graphite, [1.4, 1.02, wall + 0.05]),
    card(3.38, 1.11, boardInk, [1.4, 1.02, wall + 0.092]),
    ...[-3.4, -1.2, 4.1].map((x) => card(1.28, 0.3, plate, [x, 1.1, wall + 0.004])),
    ...[-2.6, 2.6].map((x) => card(1.28, 0.3, plate, [x, 1.1, front - 0.004], [0, Math.PI, 0])),
    card(
      0.75,
      1,
      drawnOf(
        posterOf(inks, {
          head: 'initial\ncommit',
          under: 'It all started here.',
          small: '0000000',
          ink: '#35506e',
          faded: true,
        }),
        anisotropy,
        1,
      ),
      [-2.3, 1.75, wall + 0.004],
    ),
    card(
      0.75,
      1,
      drawnOf(
        posterOf(inks, {
          head: 'MIND\nTHE GAP',
          under: 'between merge\nand main.',
          small: 'Checks first.\nReview first.',
          ink: '#b3261e',
          faded: false,
        }),
        anisotropy,
        1,
      ),
      [0, 1.72, front - 0.004],
      [0, Math.PI, 0],
    ),
    part(rounded(1.7, 0.05, 0.4, 0.02), materials.copper, [-2.6, 0.3, front - 0.3]),
    part(rounded(1.7, 0.3, 0.04, 0.02), materials.copper, [-2.6, 0.5, front - 0.08]),
    ...[-3.3, -1.9].map((x) =>
      part(box(0.05, 0.3, 0.34), materials.graphite, [x, 0.15, front - 0.3]),
    ),
    part(new CylinderGeometry(0.44, 0.44, 0.3, 28, 1, true), materials.steel, [
      stop.chute.x,
      ceiling - 0.14,
      stop.chute.z,
    ]),
    part(
      ring(0.44, 0.03),
      materials.chrome,
      [stop.chute.x, ceiling - 0.29, stop.chute.z],
      [Math.PI / 2, 0, 0],
    ),
    card(0.88, 0.88, dark, [stop.chute.x, ceiling - 0.006, stop.chute.z], [Math.PI / 2, 0, 0]),
    part(rounded(1.1, 0.26, 0.05, 0.02), materials.graphite, [
      stop.chute.x,
      ceiling - 0.5,
      stop.chute.z - 0.5,
    ]),
    card(1.02, 0.2, wayOut, [stop.chute.x, ceiling - 0.5, stop.chute.z - 0.472]),
  ]);
  await pause();
  const train = trainOf(materials, inks, anisotropy, rail);
  train.group.position.set(-rail.far, 0, stop.rails);
  await pause();
  const keeper = keeperOf(materials, inks, anisotropy);
  const yard = crateYardOf(renderer, materials, inks, stampInk, 16);
  const crates: ReadonlyArray<CrateModel> = Array.from({ length: 16 }, () => yard.crate());
  crates.forEach((crate) => {
    crate.stamp.visible = false;
    crate.group.visible = false;
  });

  await pause();
  bake(room);
  await pause();
  bake(fittings);
  const group = groupOf(
    [room, fittings, train.group, keeper.group, ...crates.map((crate) => crate.group)],
    [stop.at.x, stop.at.y, stop.at.z],
  );
  let drawn = '';
  let turned = 0;
  let rippleAt = 0;
  const labelled = new Map<CrateModel, string>();

  return {
    group,
    yard: yard.mesh,
    show: (limbo, clock) => {
      const { rider } = limbo;
      train.group.position.x = limbo.train.x;
      train.group.visible = limbo.train.phase !== 'away';
      train.open(limbo.train.doors);

      const { act } = limbo.keeper;
      const walking = act === 'alighting' || act === 'coming' || act === 'boarding';
      const toRider =
        rider === null
          ? 0
          : Math.atan2(
              rider.position.x - limbo.keeper.position.x,
              rider.position.z - limbo.keeper.position.z,
            ) - limbo.keeper.heading;
      const turn = Math.atan2(Math.sin(toRider), Math.cos(toRider));
      keeper.group.visible = act !== 'aboard';
      keeper.group.position.set(limbo.keeper.position.x, 0, limbo.keeper.position.z);
      keeper.group.rotation.y = limbo.keeper.heading;
      const thrust = act === 'warning' ? shoveArms(limbo.keeper.for, shove.arms) : 0;
      const spoken = act === 'warning' ? limbo.keeper.for - shove.speaks : limbo.keeper.for;
      const speaks = act === 'telling' || act === 'warning';
      keeper.pose(
        act === 'stamping' ? stampArm(limbo.keeper.for) : thrust * 0.68,
        Math.max(thrust * 0.6, speaks ? Math.max(0, Math.min(1, spoken * 3)) * 0.42 : 0),
        Math.max(-1.3, Math.min(1.3, turn)),
        walking ? Math.abs(Math.sin(clock * 9)) * 0.025 : Math.sin(clock * 1.6) * 0.006,
      );

      let relabelled = false;
      crates.forEach((crate, index) => {
        const freight = limbo.freight[index];
        const named = freight !== undefined && labelled.get(crate) === freight.merge.name;
        crate.group.visible = named && freight.state !== 'aboard';

        if (freight === undefined) return;

        crate.group.position.set(freight.at.x, freight.at.y, freight.at.z);
        crate.light(freight.merge.red ? inks.conflict : inks.done, freight.merge.red ? 1 : 0.7);

        if (named || relabelled) return;

        relabelled = true;
        labelled.set(crate, freight.merge.name);
        crate.redraw(freight.merge.name);
      });

      wayOut.color.setScalar(limbo.stamped ? 2.2 : 0.35);

      const lines = boardOf(limbo, flaps.rows);
      const told = lines.map((line) => `${line.name}:${line.state}`).join('|');

      if (told !== drawn) {
        drawn = told;
        board.set(lines);
      }

      if (rider?.act === 'falling' || clock - turned < flaps.turns) return false;

      turned = clock;

      if (clock >= rippleAt) {
        rippleAt = clock + flaps.every[0] + Math.random() * (flaps.every[1] - flaps.every[0]);
        board.ripple(Math.random());
      }

      const flapped = board.turn();
      if (flapped && boardInk.map !== null) boardInk.map.needsUpdate = true;

      return flapped;
    },
  };
};
