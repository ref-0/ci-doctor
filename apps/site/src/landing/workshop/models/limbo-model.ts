import type { Group, InstancedMesh, Material, WebGLRenderer } from 'three';

import { canvasOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import { groupOf, type Materials } from '../kit/parts';
import type { Vec } from '../kit/physics';
import { keeperOf } from './keeper-model';
import { trainOf } from './train-model';
import { platformOf } from './platform-model';
import { card, drawnOf, poolOf, railFinishes } from './rail-kit';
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
  readonly train: {
    readonly x: number;
    readonly phase: TrainPhase;
    readonly doors: number;
    readonly calls: number;
  };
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
    readonly cab: { readonly x: number; readonly z: number };
    readonly rest: number;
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
  readonly show: (limbo: Seen, clock: number, eye: Vec) => boolean;
}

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
  const finishes = railFinishes(materials);
  const board = flapBoard(inks);
  const boardInk = drawnOf(board.canvas, anisotropy, 1.25);
  const wayOut = drawnOf(signOf(inks, 'WAY OUT ↑', inks.done, 640), anisotropy, 1);
  const platform = await platformOf(
    materials,
    finishes,
    inks,
    anisotropy,
    { stop, rail },
    boardInk,
    wayOut,
    pause,
  );
  const { room, fittings } = platform;
  await pause();
  const train = trainOf(materials, finishes, inks, anisotropy, rail);
  train.group.position.set(-rail.far, 0, stop.rails);
  await pause();
  const keeper = keeperOf(materials, finishes, inks, anisotropy, { stop, rail, shove });
  const yard = crateYardOf(renderer, materials, inks, stampInk, 16);
  const crates: ReadonlyArray<CrateModel> = Array.from({ length: 16 }, () => yard.crate());
  const shade = poolOf('#101419', 0.79);
  const shadows = crates.map(() => card(0.77, 0.645, shade, [0, 0.005, 0], [-Math.PI / 2, 0, 0]));
  fittings.add(...shadows);
  crates.forEach((crate) => {
    crate.stamp.visible = false;
    crate.group.visible = false;
  });

  await pause();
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
    show: (limbo, clock, eye) => {
      platform.show(limbo, clock, eye);
      const { rider } = limbo;
      train.show(limbo.train);

      keeper.show(limbo, clock);

      let relabelled = false;
      crates.forEach((crate, index) => {
        const freight = limbo.freight[index];
        const named = freight !== undefined && labelled.get(crate) === freight.merge.name;
        const onRack =
          index < 6 &&
          limbo.train.calls === 1 &&
          train.group.visible &&
          limbo.train.phase !== 'arriving';
        crate.group.visible = named && (freight.state !== 'aboard' || onRack);
        const shadow = shadows[index];

        if (shadow !== undefined) {
          shadow.visible =
            named &&
            freight.state !== 'aboard' &&
            freight.at.y < 0.37 &&
            freight.at.z > stop.edge + 0.1;

          if (shadow.visible && freight !== undefined)
            shadow.position.set(freight.at.x, 0.005, freight.at.z);
        }

        if (freight === undefined) return;

        crate.group.position.set(freight.at.x, freight.at.y, freight.at.z);

        if (freight.state === 'aboard') crate.group.position.x += limbo.train.x - rail.rest;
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
