import { canvasOf, printGrain } from './drawings';
import type { Surface } from './surfaces';
import type { Inks } from './inks';

/**
 * A sheet's page, in the units its notes are laid out in: how wide and tall it is, where its
 * writing starts and ends across, where its first line starts, and how big printed and written
 * letters are and how far apart their lines.
 */
const page = {
  wide: 128,
  tall: 176,
  left: 13,
  right: 115,
  top: 15,
  print: 6.2,
  printLine: 9.2,
  hand: 8,
  handLine: 12,
} as const;

/** The inks the notes are printed and written in. */
const pens = {
  print: '#232528',
  faint: '#686c70',
  blue: '#22409a',
  red: '#c0392b',
  pencil: '#3b3d40',
} as const;

/** A printed line in mono, with a column set to its right edge, in an ink, heavy or not. */
interface Print {
  readonly kind: 'print';
  readonly text: string;
  readonly right: string;
  readonly ink: string;
  readonly bold: boolean;
}

/** A line written by hand, in a pen's ink, set in from the left by `indent`. */
interface Write {
  readonly kind: 'write';
  readonly text: string;
  readonly ink: string;
  readonly indent: number;
}

/** A box on a list, ticked or not, with the item written after it. */
interface Tick {
  readonly kind: 'tick';
  readonly done: boolean;
  readonly text: string;
  readonly ink: string;
}

/** A printed bar chart: a bar for each value, its label under it, the last bar in red. */
interface Bars {
  readonly kind: 'bars';
  readonly values: ReadonlyArray<number>;
  readonly labels: ReadonlyArray<string>;
}

/** What goes down a note, line by line: print, writing, a ticked box, a chart, a rule across or a gap. */
type Mark = Print | Write | Tick | Bars | { readonly kind: 'rule' } | { readonly kind: 'gap' };

/** The paper a note is on: a printer's fanfold with its holes and green bars, a yellow legal pad, squared paper, or ci-doctor's own memo paper. */
type Paper = 'fanfold' | 'legal' | 'grid' | 'memo';

/** What's on a sheet besides its writing: a rubber stamp, a coffee mug's ring, or a robot's tread across it. */
type Mess =
  | { readonly kind: 'stamp'; readonly text: string }
  | { readonly kind: 'ring' }
  | { readonly kind: 'tread' };

/** A note on the floor: its paper, what's on it, line by line, and any mess on it. */
interface Note {
  readonly paper: Paper;
  readonly marks: ReadonlyArray<Mark>;
  readonly mess: ReadonlyArray<Mess>;
}

/** A line printed in mono, with what's set against its right edge, in plain print or another ink. */
const print = (text: string, right = '', ink: string = pens.print): Print => ({
  kind: 'print',
  text,
  right,
  ink,
  bold: false,
});

/** A printed line in heavy mono: a sheet's heading. */
const heading = (text: string, right = '', ink: string = pens.print): Print => ({
  kind: 'print',
  text,
  right,
  ink,
  bold: true,
});

/** A line written by hand in a pen's ink, set in from the left by `indent`. */
const write = (text: string, ink: string, indent = 0): Write => ({
  kind: 'write',
  text,
  ink,
  indent,
});

/** A box on a pencilled list, ticked or not, and the item after it. */
const tick = (done: boolean, text: string): Tick => ({
  kind: 'tick',
  done,
  text,
  ink: pens.pencil,
});

/** A thin rule printed across the sheet. */
const rule: Mark = { kind: 'rule' };

/** A little space between lines. */
const gap: Mark = { kind: 'gap' };

/**
 * What the loose sheets say, in the order they lie on the floor: a failed build's log by the gate,
 * a robot's plea about node_modules, the slowest test files and a month of job-minutes by the
 * printer, ci-doctor's memo by the hub, and the night shift's handover by the assembly bench.
 * Each points at the skill's book on the shelf that would help.
 */
const notes: ReadonlyArray<Note> = [
  {
    paper: 'fanfold',
    marks: [
      heading('BUILD #4127', 'FAILED', pens.red),
      print('main · 3c9e1f2 · 21m 07s', '', pens.faint),
      rule,
      print('PASS  checkout', '4s'),
      print('PASS  install', '3m 12s'),
      print('PASS  lint', '41s'),
      print('PASS  unit', '4m 05s'),
      print('FAIL  e2e', '11m 48s', pens.red),
      print('  checkout.spec.ts > pays', '', pens.faint),
      print('  timeout: #pay-button', '', pens.faint),
      print('RETRY e2e 1 of 3', 'PASS'),
      gap,
      write('Passed on a retry, so', pens.red),
      write('it’s flaky, not fixed.', pens.red),
      write('→ fix-flaky-test', pens.red, 10),
    ],
    mess: [{ kind: 'stamp', text: 'FLAKY' }],
  },
  {
    paper: 'legal',
    marks: [
      write('To whoever keeps', pens.blue),
      write('reinstalling node_modules:', pens.blue),
      gap,
      write('every job downloads it,', pens.blue),
      write('1.2 GB, every time.', pens.blue),
      write('There’s a book on the', pens.blue),
      write('shelf called cache-ci.', pens.blue),
      write('Please read it.', pens.blue),
      write('— R-03', pens.blue, 58),
      gap,
      write('PS: the hauler is tired.', pens.blue),
    ],
    mess: [{ kind: 'ring' }],
  },
  {
    paper: 'fanfold',
    marks: [
      heading('SLOWEST TEST FILES'),
      print('median of the last 50 runs', '', pens.faint),
      rule,
      print('checkout.spec.ts', '6m 02s'),
      print('search.test.ts', '2m 47s'),
      print('sync.test.ts', '1m 58s'),
      print('billing.test.ts', '1m 31s'),
      print('auth.test.ts', '49s'),
      rule,
      print('waits on sleep(5000)', 'x14'),
      gap,
      write('70 seconds asleep,', pens.red),
      write('every run?!', pens.red),
      write('→ speed-up-tests', pens.red, 10),
    ],
    mess: [],
  },
  {
    paper: 'fanfold',
    marks: [
      heading('CI JOB-MINUTES'),
      print('the last 4 weeks', '', pens.faint),
      { kind: 'bars', values: [9410, 11880, 14250, 18730], labels: ['W1', 'W2', 'W3', 'W4'] },
      print('W4', '18,730 min', pens.red),
      gap,
      write('Agents opened 3x the PRs.', pens.red),
      write('The bill came with them.', pens.red),
      write('→ ci-runners', pens.red, 10),
    ],
    mess: [],
  },
  {
    paper: 'memo',
    marks: [
      print('How CI gets fixed here:'),
      gap,
      print('1. Measure it first.'),
      print('2. Write the plan.'),
      print('3. A person reviews it.'),
      print('4. Agents work through it.'),
      print('5. Prove every claim.'),
      gap,
      write('One book per skill on', pens.blue),
      write('the shelf. Start with', pens.blue),
      write('ci-doctor’s own.', pens.blue),
    ],
    mess: [],
  },
  {
    paper: 'grid',
    marks: [
      write('Night shift handover', pens.pencil),
      rule,
      tick(true, 'fed the hopper'),
      tick(true, 'Line 01 jammed twice'),
      write('(kicked it. it worked)', pens.pencil, 10),
      tick(false, 'tests still running'),
      write('(since 2:14 …)', pens.pencil, 10),
      tick(false, 'ask ci-doctor for a plan'),
      gap,
      write('— R-02', pens.pencil, 58),
    ],
    mess: [{ kind: 'tread' }],
  },
];

/** How many notes there are, one for each loose sheet. */
export const noteCount = notes.length;

/** A wobble from -1 to 1 that's the same each time for the same `seed`, so a note's handwriting never changes. */
const wobble = (seed: number) => {
  const raw = Math.sin(seed * 12.9898) * 43758.5453;

  return (raw - Math.floor(raw)) * 2 - 1;
};

/** Lays down a note's paper: its colour, and the holes and bars, ruled lines, squares or header that paper has. */
const paperOf = (context: CanvasRenderingContext2D, paper: Paper, mono: string) => {
  const { wide, tall } = page;
  const colours: Record<Paper, string> = {
    fanfold: '#eceae1',
    legal: '#f2e6a2',
    grid: '#edefe9',
    memo: '#f1efe8',
  };
  context.fillStyle = colours[paper];
  context.fillRect(0, 0, wide, tall);

  if (paper === 'fanfold') {
    context.fillStyle = 'rgba(110,165,120,0.16)';

    for (let y = 9; y < tall; y += 16) context.fillRect(9, y, wide - 18, 8);

    context.fillStyle = '#c9c5b8';

    for (let y = 5; y < tall; y += 7)
      [4.5, wide - 4.5].forEach((x) => {
        context.beginPath();
        context.arc(x, y, 1.5, 0, Math.PI * 2);
        context.fill();
      });

    context.strokeStyle = 'rgba(0,0,0,0.12)';
    context.lineWidth = 0.4;
    context.setLineDash([1.2, 1.2]);
    [9, wide - 9].forEach((x) => {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, tall);
      context.stroke();
    });
    context.setLineDash([]);
  }

  if (paper === 'legal') {
    context.strokeStyle = 'rgba(90,120,190,0.45)';
    context.lineWidth = 0.45;

    for (let y = page.top + page.hand + 1.4; y < tall - 4; y += page.handLine) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(wide, y);
      context.stroke();
    }

    context.strokeStyle = 'rgba(205,90,90,0.6)';
    [9, 10.4].forEach((x) => {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, tall);
      context.stroke();
    });
  }

  if (paper === 'grid') {
    context.strokeStyle = 'rgba(110,160,190,0.32)';
    context.lineWidth = 0.35;

    for (let at = 3; at < Math.max(wide, tall); at += 5.25) {
      context.beginPath();
      context.moveTo(at, 0);
      context.lineTo(at, tall);
      context.moveTo(0, at);
      context.lineTo(wide, at);
      context.stroke();
    }
  }

  if (paper === 'memo') {
    context.fillStyle = '#1c1f23';
    context.fillRect(0, 0, wide, 22);
    context.fillStyle = '#f1efe8';
    context.font = `700 7px ${mono}`;
    context.textBaseline = 'alphabetic';
    context.textAlign = 'left';
    context.fillText('MEMO', page.left, 14);
    context.fillStyle = '#8ef0ff';
    context.font = `500 5px ${mono}`;
    context.textAlign = 'right';
    context.fillText('from ci-doctor', page.right, 13.5);
    context.textAlign = 'left';
  }
};

/** Squeezes what's drawn next across, so `width` fits in `room`, and says by how much. */
const squeezeTo = (width: number, room: number) => Math.min(1, room / Math.max(1, width));

/** Prints a line in mono at `y`, its right column against the right edge, squeezed to fit between. */
const printLine = (context: CanvasRenderingContext2D, mark: Print, y: number, mono: string) => {
  context.fillStyle = mark.ink;
  context.font = `${mark.bold ? 700 : 500} ${page.print}px ${mono}`;
  const base = y + page.print;
  const rightWidth = mark.right === '' ? 0 : context.measureText(mark.right).width + 4;
  const room = page.right - page.left - rightWidth;
  const squeeze = squeezeTo(context.measureText(mark.text).width, room);

  context.save();
  context.translate(page.left, base);
  context.scale(squeeze, 1);
  context.fillText(mark.text, 0, 0);
  context.restore();

  if (mark.right === '') return;

  context.textAlign = 'right';
  context.fillText(mark.right, page.right, base);
  context.textAlign = 'left';
};

/**
 * Writes a line by hand from `x` at `y`: the line drifting a little off level, and each word a
 * little tipped and off the line, the same way each time, squeezed to fit before the right edge.
 */
const writeLine = (
  context: CanvasRenderingContext2D,
  text: string,
  [x, y]: readonly [number, number],
  ink: string,
  sans: string,
) => {
  context.fillStyle = ink;
  context.font = `italic 500 ${page.hand}px ${sans}`;
  const words = text.split(' ');
  const space = context.measureText(' ').width * 1.1;
  const widths = words.map((word) => context.measureText(word).width);
  const whole = widths.reduce((sum, width) => sum + width + space, -space);
  const squeeze = squeezeTo(whole, page.right - x);
  const seed = text.length * 7 + y;

  context.save();
  context.translate(x, y + page.hand);
  context.rotate(wobble(seed) * 0.012);
  context.scale(squeeze, 1);
  words.reduce((at, word, index) => {
    context.save();
    context.translate(at, wobble(seed + index) * 0.5);
    context.rotate(wobble(seed + index * 3.1) * 0.03);
    context.fillText(word, 0, 0);
    context.restore();

    return at + (widths[index] ?? 0) + space;
  }, 0);
  context.restore();
};

/** A pencil's tick in a box, drawn by hand. */
const tickBox = (context: CanvasRenderingContext2D, done: boolean, y: number, ink: string) => {
  const [x, top, size] = [page.left, y + 2.6, 6];
  context.strokeStyle = ink;
  context.lineWidth = 0.6;
  context.strokeRect(x, top, size, size);

  if (!done) return;

  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(x + 1.1, top + 3.1);
  context.lineTo(x + 2.7, top + 5.1);
  context.lineTo(x + 7.1, top - 1.3);
  context.stroke();
};

/** Prints a bar chart: a bar for each value, as tall as its share of the most, its value over it and its label under. */
const barChart = (context: CanvasRenderingContext2D, mark: Bars, y: number, mono: string) => {
  const [high, base] = [30, y + 38];
  const most = Math.max(...mark.values);
  const step = (page.right - page.left) / mark.values.length;
  context.font = `500 4.2px ${mono}`;
  context.textAlign = 'center';

  mark.values.forEach((value, index) => {
    const last = index === mark.values.length - 1;
    const tall = (value / most) * high;
    const middle = page.left + step * (index + 0.5);
    context.fillStyle = last ? pens.red : '#5f6a67';
    context.fillRect(middle - step * 0.3, base - tall, step * 0.6, tall);
    context.fillStyle = pens.print;
    context.fillText(`${(value / 1000).toFixed(1)}k`, middle, base - tall - 1.6);
    context.fillText(mark.labels[index] ?? '', middle, base + 5);
  });

  context.strokeStyle = pens.faint;
  context.lineWidth = 0.4;
  context.beginPath();
  context.moveTo(page.left, base);
  context.lineTo(page.right, base);
  context.stroke();
  context.textAlign = 'left';
};

/** Draws one mark of a note from `y` down, and says where the next starts: a gap on ruled paper skips a whole ruled line. */
const markAt = (
  context: CanvasRenderingContext2D,
  mark: Mark,
  [y, paper]: readonly [number, Paper],
  inks: Inks,
) => {
  switch (mark.kind) {
    case 'print':
      printLine(context, mark, y, inks.mono);

      return y + page.printLine;
    case 'write':
      writeLine(context, mark.text, [page.left + mark.indent, y], mark.ink, inks.sans);

      return y + page.handLine;
    case 'tick':
      tickBox(context, mark.done, y, mark.ink);
      writeLine(context, mark.text, [page.left + 10, y], mark.ink, inks.sans);

      return y + page.handLine;
    case 'bars':
      barChart(context, mark, y, inks.mono);

      return y + 48;
    case 'rule':
      context.strokeStyle = 'rgba(40,42,46,0.45)';
      context.lineWidth = 0.4;
      context.beginPath();
      context.moveTo(page.left, y + 2.5);
      context.lineTo(page.right, y + 2.5);
      context.stroke();

      return y + 5;
    case 'gap':
      return y + (paper === 'legal' ? page.handLine : 4);
  }
};

/** Leaves a mess on a note: a red rubber stamp, tipped; a coffee mug's ring; or a robot's tread rolled across it. */
const messOn = (context: CanvasRenderingContext2D, mess: Mess, mono: string) => {
  context.save();

  switch (mess.kind) {
    case 'stamp':
      context.translate(92, 163);
      context.rotate(-0.22);
      context.globalAlpha = 0.78;
      context.strokeStyle = pens.red;
      context.lineWidth = 1.3;
      context.strokeRect(-19, -8, 38, 14);
      context.fillStyle = pens.red;
      context.font = `800 9px ${mono}`;
      context.textAlign = 'center';
      context.fillText(mess.text, 0, 3);
      break;
    case 'ring':
      context.strokeStyle = 'rgba(130,82,36,0.3)';
      context.lineWidth = 1.6;
      context.beginPath();
      context.arc(100, 146, 13, 0.3, Math.PI * 2.1);
      context.stroke();
      context.fillStyle = 'rgba(130,82,36,0.06)';
      context.fill();
      break;
    case 'tread':
      context.translate(64, 128);
      context.rotate(0.55);
      context.fillStyle = 'rgba(38,40,44,0.16)';

      for (let along = -90; along < 90; along += 6)
        [-9, 3].forEach((across) => context.fillRect(along, across, 3.6, 6));
      break;
  }

  context.restore();
};

/** Ages a note: its edges a touch darker, and a fold across its middle. */
const ageOf = (context: CanvasRenderingContext2D) => {
  const { wide, tall } = page;
  const edges = context.createRadialGradient(
    wide / 2,
    tall / 2,
    tall * 0.35,
    wide / 2,
    tall / 2,
    tall * 0.7,
  );
  edges.addColorStop(0, 'rgba(90,78,56,0)');
  edges.addColorStop(1, 'rgba(90,78,56,0.16)');
  context.fillStyle = edges;
  context.fillRect(0, 0, wide, tall);
  context.fillStyle = 'rgba(0,0,0,0.05)';
  context.fillRect(0, tall / 2 - 0.4, wide, 0.5);
  context.fillStyle = 'rgba(255,255,255,0.35)';
  context.fillRect(0, tall / 2 + 0.1, wide, 0.5);
};

/**
 * Draws the note on sheet `index` into a canvas `scale` times its page's units: its paper, what's
 * printed and written on it line by line, any mess on it, and its age. Small, on the floor, it
 * reads only as print; large, held up close, every word reads.
 */
const drawNote = (context: CanvasRenderingContext2D, index: number, scale: number, inks: Inks) => {
  const note = notes[index % notes.length];
  if (note === undefined) return;

  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.textBaseline = 'alphabetic';
  context.textAlign = 'left';
  paperOf(context, note.paper, inks.mono);

  note.marks.reduce(
    (y, mark) => markAt(context, mark, [y, note.paper], inks),
    note.paper === 'memo' ? 32 : page.top,
  );
  note.mess.forEach((mess) => messOn(context, mess, inks.mono));
  ageOf(context);
};

/** A note's canvas, drawn `scale` times its page's units. */
export const noteCanvasOf = (index: number, scale: number, inks: Inks, paper: Surface) => {
  const { canvas, context } = canvasOf(
    Math.round(page.wide * scale),
    Math.round(page.tall * scale),
  );
  drawNote(context, index, scale, inks);
  context.resetTransform();
  context.globalAlpha = 0.52;
  printGrain(context, paper.map);

  return canvas;
};
