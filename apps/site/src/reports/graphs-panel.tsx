import { Card, Link } from '@ref0/ui';
import { CpuIcon, WarnIcon } from '@ref0/ui/icons';
import { cn, countOf } from '@ref0/ui/lib';
import { type CSSProperties, type ReactNode, useState } from 'react';

import {
  claimText,
  flagTotal,
  type GraphKey,
  type GraphView,
  graphViews,
  type Piece,
} from './graphs-claims';
import { Info } from '../info';
import type { Graphs } from './graphs-data';
import {
  type BoxBar,
  exportsList,
  type FigureBox,
  type GraphFigure,
  jobsFigure,
  packagesFigure,
  tasksFigure,
} from './graphs-layout';
import type { StoredReport } from './report';
import { ReportCard } from './report-card';
import { dateWords } from './report-words';

/**
 * The flagged parts' colour: the attention signal's, as a warning is, never the score's, which a
 * high score would draw in green on what needs fixing.
 */
const flagTone: CSSProperties & { readonly '--tone': string } = {
  '--tone': 'var(--color-attention)',
};

/** A run bar's parts as the PR run replay draws them, so the page has one legend. */
const queuedPart = 'border border-dotted border-muted-foreground bg-transparent';

const workPart = 'bg-chart-1';

/** The gap between two columns' boxes, in pixels, where a link past a row runs down. */
const gutter = 20;

interface WordsProps {
  readonly pieces: ReadonlyArray<Piece>;
}

/** A claim's or a line's words, its names in mono. */
function Words({ pieces }: WordsProps) {
  return pieces.map((piece, i) =>
    piece.code === true ? (
      <code key={i} className="font-mono text-[0.92em] [overflow-wrap:anywhere]">
        {piece.text}
      </code>
    ) : (
      <span key={i}>{piece.text}</span>
    ),
  );
}

/** The chain's mark, as the replay marks the path: a small square of ink. */
function ChainMark() {
  return <span aria-hidden="true" className="size-1.5 shrink-0 bg-foreground" />;
}

interface BarProps {
  readonly bar: BoxBar;
}

/** When a job ran in the wait: its queue dotted, its work in blue, on a quiet track. */
function Bar({ bar }: BarProps) {
  const share = (value: number) => `${Math.max(0, Math.min(100, value * 100)).toFixed(2)}%`;

  return (
    <span aria-hidden="true" className="relative block h-1.5 bg-muted">
      {bar.queue > 0.002 && (
        <span
          className={cn('absolute inset-y-0', queuedPart)}
          style={{ left: share(bar.start), width: share(bar.queue) }}
        />
      )}
      <span
        className={cn('absolute inset-y-0 min-w-0.5', workPart)}
        style={{ left: share(bar.start + bar.queue), width: share(bar.work) }}
      />
    </span>
  );
}

interface BoxProps {
  readonly box: FigureBox;
}

/** A box's name, whole on up to two lines, its count of jobs after it, marked if on the chain. */
function BoxName({ box }: BoxProps) {
  return (
    <span className="flex min-w-0 items-start gap-1.5">
      {box.onChain && (
        <span className="flex h-[18px] items-center">
          <ChainMark />
        </span>
      )}
      {box.flagged && (
        <WarnIcon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-(--tone)" />
      )}
      <span
        className={cn(
          'line-clamp-2 min-w-0 font-mono text-mono-s [overflow-wrap:anywhere]',
          box.onChain ? 'font-medium text-foreground' : 'text-foreground',
          box.more && 'text-muted-foreground',
        )}
      >
        {box.name}
        {box.count > 1 && <span className="text-muted-foreground tabular-nums"> ×{box.count}</span>}
      </span>
    </span>
  );
}

/** A box's minutes or count, and its run bar where it's a job. */
function BoxFoot({ box }: BoxProps) {
  return (
    <>
      {box.meta !== '' && (
        <span className="flex items-baseline justify-between gap-2 font-mono text-caption tabular-nums">
          <span className="min-w-0">
            <span className={box.onChain ? 'text-foreground' : 'text-muted-foreground'}>
              {box.meta}
            </span>
            {box.aside !== '' && <span className="text-muted-foreground"> · {box.aside}</span>}
          </span>
          {box.cpus !== '' && (
            <span
              aria-hidden="true"
              className="inline-flex shrink-0 items-center gap-1 self-center text-muted-foreground"
            >
              <CpuIcon className="size-3.5" />
              {box.cpus}
            </span>
          )}
        </span>
      )}
      {box.bar !== null && (
        <span className="mt-auto block">
          <Bar bar={box.bar} />
        </span>
      )}
    </>
  );
}

interface GridProps {
  readonly figure: GraphFigure;
  readonly pointed: string | undefined;
  readonly point: (id: string | undefined) => void;
}

/**
 * A graph on a grid of columns that fits the card, top down: links drawn square-cornered under
 * the boxes, each box's links meeting in one bus and one arrowhead. Pointing at a box draws its
 * links in ink and says all about it under the graph.
 */
function Grid({ figure, pointed, point }: GridProps) {
  const near = new Set(
    figure.links.flatMap((each) =>
      each.from === pointed || each.to === pointed ? [each.key] : [],
    ),
  );
  const links = figure.links.toSorted(
    (a, b) => Number(a.onChain || near.has(a.key)) - Number(b.onChain || near.has(b.key)),
  );
  const share = (column: number) => `${(column / figure.columns) * 100}%`;

  return (
    <div aria-hidden="true" className="relative hidden xl:block" style={{ height: figure.height }}>
      <svg
        viewBox={`0 0 ${figure.columns * 100} ${figure.height}`}
        preserveAspectRatio="none"
        className="absolute inset-0 size-full overflow-visible"
      >
        {links.map((each) => (
          <path
            key={each.key}
            d={each.d}
            fill="none"
            stroke="currentColor"
            vectorEffect="non-scaling-stroke"
            strokeWidth={each.onChain ? 2 : 1}
            className={each.onChain || near.has(each.key) ? 'text-line-strong' : 'text-line'}
          />
        ))}
      </svg>
      {figure.arrows.map((arrow) => (
        <svg
          key={`${arrow.to}${arrow.up}`}
          width="9"
          height="6"
          viewBox="0 0 9 6"
          className={cn(
            'absolute -translate-x-1/2',
            arrow.onChain || arrow.to === pointed ? 'text-line-strong' : 'text-line',
          )}
          style={{ left: share(arrow.x / 100), top: arrow.up ? arrow.y : arrow.y - 6 }}
        >
          <path d={arrow.up ? 'M0 6 L4.5 0 L9 6 Z' : 'M0 0 L4.5 6 L9 0 Z'} fill="currentColor" />
        </svg>
      ))}
      {figure.boxes.map((box) => (
        <Card
          key={box.id}
          className={cn('absolute gap-1.5 px-3 py-2.5', pointed === box.id && 'bg-muted')}
          style={{
            left: `calc(${share(box.column)} + ${gutter / 2}px)`,
            width: `calc(${share(1)} - ${gutter}px)`,
            top: figure.rowTops[box.row] ?? 0,
            height: figure.rowHeight,
          }}
          onPointerEnter={() => point(box.id)}
          onPointerLeave={() => point(undefined)}
        >
          <BoxName box={box} />
          <BoxFoot box={box} />
        </Card>
      ))}
    </div>
  );
}

interface ListProps {
  readonly figure: GraphFigure;
  readonly after: string;
}

/**
 * The same graph as a list, for a screen too narrow for its grid: each box in the order it runs or
 * is built, saying what it comes after. A screen reader hears this list on every screen.
 */
function List({ figure, after }: ListProps) {
  const boxes = figure.boxes.toSorted((a, b) => a.row - b.row || a.column - b.column);

  return (
    <ol className="flex flex-col gap-2 xl:sr-only">
      {boxes.map((box) => (
        <Card key={box.id} render={<li />} className="gap-1.5 px-3 py-2.5">
          <BoxName box={box} />
          <BoxFoot box={box} />
          {box.after.length > 0 && (
            <span className="text-body-s text-muted-foreground">
              {after}{' '}
              {box.after.map((name, i) => (
                <span key={name}>
                  {i > 0 && ', '}
                  <code className="font-mono text-[0.92em] [overflow-wrap:anywhere]">{name}</code>
                </span>
              ))}
            </span>
          )}
          <span className="sr-only">
            {box.readout}
            {box.onChain ? ' · on the chain' : ''}
          </span>
        </Card>
      ))}
    </ol>
  );
}

interface KeyProps {
  readonly mark: ReactNode;
  readonly words: string;
}

/** One key of a legend: its mark and its words. */
function Key({ mark, words }: KeyProps) {
  return (
    <li className="flex items-center gap-1.5">
      {mark}
      {words}
    </li>
  );
}

interface LegendProps {
  readonly figure: GraphFigure;
  readonly chain: string;
  readonly flagged: string;
}

/** A box graph's legend: the bar's parts where it has bars, the chain's mark, and a flag's. */
function Legend({ figure, chain, flagged }: LegendProps) {
  const bars = figure.boxes.some((box) => box.bar !== null);
  const queued = figure.boxes.some((box) => (box.bar?.queue ?? 0) > 0.002);

  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-body-s text-muted-foreground">
      {queued && (
        <Key
          mark={<span aria-hidden="true" className={cn('h-3 w-3 rounded-xs', queuedPart)} />}
          words="Queued"
        />
      )}
      {bars && (
        <Key
          mark={<span aria-hidden="true" className={cn('h-3 w-3 rounded-xs', workPart)} />}
          words="Work"
        />
      )}
      {figure.boxes.some((box) => box.cpus !== '') && (
        <Key mark={<CpuIcon aria-hidden="true" className="size-3.5" />} words="vCPUs" />
      )}
      {figure.boxes.some((box) => box.onChain) && <Key mark={<ChainMark />} words={chain} />}
      {figure.boxes.some((box) => box.flagged) && (
        <Key
          mark={<WarnIcon aria-hidden="true" className="size-3.5 text-(--tone)" />}
          words={flagged}
        />
      )}
    </ul>
  );
}

/** Who imports an entry, in words: its count, or its ceiling where only that is known, or a dash where nothing says. */
const importersWords = (importers: number | null, atMost: number | null) => {
  const packages = importers ?? atMost;

  return packages === null ? '–' : countOf(packages, 'package', 'packages');
};

interface BoxWords {
  readonly chain: string;
  readonly flagged: string;
  readonly after: string;
  /** What the boxes are, where lines join only those a row apart. */
  readonly lines: string;
}

/** What each box graph's legend and list call its parts. */
const boxWords = new Map<GraphKey, BoxWords>([
  ['jobs', { chain: 'Critical path', flagged: 'Flagged', after: 'After', lines: 'jobs' }],
  [
    'packages',
    { chain: 'Longest chain', flagged: 'In a cycle', after: 'Depends on', lines: 'packages' },
  ],
  ['tasks', { chain: 'Longest chain', flagged: 'Flagged', after: 'Runs after', lines: 'tasks' }],
]);

/** What a box graph shows, in words: what's drawn of how many. */
const drawnWords = new Map<GraphKey, (figure: GraphFigure) => string>([
  [
    'jobs',
    ({ shown, of, folded, wait }) =>
      `${folded >= of ? `All ${countOf(of, 'job', 'jobs')}` : `${folded} of ${countOf(of, 'job', 'jobs')}`} in ${countOf(shown, 'box', 'boxes')}${wait === null ? '' : `. Bars span the ${wait < 100 ? Math.round(wait * 10) / 10 : Math.round(wait)}-minute wait`}`,
  ],
  [
    'packages',
    ({ shown, of }) =>
      `Showing ${shown} of ${countOf(of, 'package', 'packages')}: longest chain, flagged and most depended-on`,
  ],
  [
    'tasks',
    ({ shown, of }) =>
      `Showing ${shown} of ${countOf(of, 'task', 'tasks')}: longest chain, flagged and most depended-on`,
  ],
]);

/** A graph's box figure, or none where it has too little to draw. */
const boxFigureOf = (key: GraphKey, graphs: Graphs) => {
  const figures = new Map<GraphKey, () => GraphFigure | undefined>([
    ['jobs', () => jobsFigure(graphs.jobs)],
    ['packages', () => packagesFigure(graphs.packages)],
    ['tasks', () => tasksFigure(graphs.tasks)],
  ]);

  return figures.get(key)?.();
};

/** A figure's label for a screen reader: what it shows, then its flags. */
const labelOf = (view: GraphView, caption: string) => {
  const flags = view.claims.map((claim) => claimText(claim.pieces)).join('. ');

  return `${view.name}: ${caption}.${flags === '' ? '' : ` Flagged: ${flags}.`}`;
};

interface GraphProps {
  readonly view: GraphView;
  readonly graphs: Graphs;
}

/**
 * Export paths as a ranked list: the entries that re-export the most modules, flagged first, each
 * a bar of its modules against the most, with the packages that import it.
 */
function ExportsFigure({ view, graphs }: GraphProps) {
  const list = exportsList(graphs.exports);
  if (list === undefined) return null;

  const caption = `Showing ${list.rows.length < list.barrels ? `top ${list.rows.length} of ${list.barrels}` : `all ${list.barrels}`} re-exporting entries (out of ${countOf(list.of, 'entry', 'entries')})`;

  return (
    <figure aria-label={labelOf(view, caption)} className="m-0 flex flex-col gap-2">
      <div className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-x-3 gap-y-1.5 sm:grid-cols-[minmax(0,14rem)_1fr_auto_auto]">
        <span className="font-mono text-label text-muted-foreground uppercase">Entry</span>
        <span className="font-mono text-label text-muted-foreground uppercase">
          Re-exported modules
        </span>
        <span />
        <span className="text-right font-mono text-label text-muted-foreground uppercase max-sm:hidden">
          Imported by
        </span>
        {list.rows.map((row) => (
          <div key={row.id} className="contents">
            <span
              className={cn(
                'flex min-w-0 items-center gap-1.5 font-mono text-mono-s',
                row.flagged && 'font-medium',
              )}
            >
              {row.flagged && (
                <WarnIcon aria-label="Flagged" className="size-3.5 shrink-0 text-(--tone)" />
              )}
              <span className="truncate">{row.label}</span>
            </span>
            <span className="h-3 min-w-0">
              <span
                className={cn(
                  'block h-full rounded-r-md',
                  row.flagged ? 'bg-(--tone)' : 'bg-foreground/20',
                )}
                style={{ width: `${Math.max(1, (row.modules / list.most) * 100).toFixed(2)}%` }}
              />
            </span>
            <span className="text-right font-mono text-mono-s tabular-nums">
              {row.atLeast ? '≥' : ''}
              {row.modules}
            </span>
            <span className="text-right font-mono text-mono-s text-muted-foreground tabular-nums max-sm:hidden">
              {importersWords(row.importers, row.importersAtMost)}
            </span>
          </div>
        ))}
      </div>
      <figcaption className="text-body-s text-muted-foreground">{caption}.</figcaption>
    </figure>
  );
}

interface BoxGraphProps {
  readonly view: GraphView;
  readonly figure: GraphFigure;
}

/**
 * A graph drawn as boxes: its legend, the grid on a wide screen or the list on a narrow one, and
 * under it what's drawn, or, while a box is pointed at, all about that box.
 */
function BoxGraph({ view, figure }: BoxGraphProps) {
  const [pointed, setPointed] = useState<string | undefined>(undefined);
  const parts = boxWords.get(view.key) ?? {
    chain: 'On the chain',
    flagged: 'Flagged',
    after: 'After',
    lines: 'boxes',
  };
  const caption = drawnWords.get(view.key)?.(figure) ?? '';
  const shown = figure.boxes.find((box) => box.id === pointed);

  return (
    <figure aria-label={labelOf(view, caption)} className="flex flex-col gap-3">
      <Legend figure={figure} chain={parts.chain} flagged={parts.flagged} />
      <Grid figure={figure} pointed={pointed} point={setPointed} />
      <List figure={figure} after={parts.after} />
      <figcaption className="flex flex-col gap-1 text-body-s text-muted-foreground">
        <span className="min-h-[1lh]">
          <span className={shown === undefined ? undefined : 'sr-only'}>
            {caption}.
            {figure.unlinked > 0 && (
              <span aria-hidden="true" className="hidden xl:inline">
                {' '}
                Lines connect the marked chain and adjacent rows.
              </span>
            )}
          </span>
          {shown !== undefined && (
            <span aria-hidden="true" className="font-mono text-caption text-foreground">
              {shown.readout}
            </span>
          )}
        </span>
        {figure.left.length > 0 && (
          <span>
            Omitted (under 1 min at start/end):{' '}
            {figure.left.map((name, i) => (
              <span key={name}>
                {i > 0 && ', '}
                <code className="font-mono text-[0.92em]">{name}</code>
              </span>
            ))}
            .
          </span>
        )}
      </figcaption>
    </figure>
  );
}

/** A graph's drawing, or the line it comes to where it's too thin to draw. */
function Figure({ view, graphs }: GraphProps) {
  if (view.key === 'exports') return <ExportsFigure view={view} graphs={graphs} />;

  const figure = boxFigureOf(view.key, graphs);
  if (figure !== undefined) return <BoxGraph view={view} figure={figure} />;

  return view.line === undefined ? null : (
    <p className="text-body-m">
      <Words pieces={view.line} />
    </p>
  );
}

interface ReasonProps {
  readonly text: string;
}

/** A reason the scorer couldn't read something, its `code` in backticks set as code. */
function Reason({ text }: ReasonProps) {
  return (
    <>
      {text.split('`').map((part, i) =>
        i % 2 === 1 ? (
          <code key={i} className="font-mono text-[0.92em]">
            {part}
          </code>
        ) : (
          part
        ),
      )}
    </>
  );
}

/** Whether a graph draws a figure, so its heading says what to look at in it. */
const drawn = (view: GraphView, graphs: Graphs) => {
  if (view.empty !== undefined) return false;

  if (view.key !== 'exports') return boxFigureOf(view.key, graphs) !== undefined;

  return exportsList(graphs.exports) !== undefined;
};

/** One graph: its title, what to look at, its counts, its flags first, then its drawing. */
function GraphRow({ view, graphs }: GraphProps) {
  const figure = drawn(view, graphs);

  return (
    <section
      aria-labelledby={`graph-${view.key}`}
      className="flex flex-col gap-4 border-t border-border pt-6 first:border-t-0 first:pt-0"
    >
      <header className="flex flex-col gap-1">
        <div className="flex items-center gap-1">
          <h3 id={`graph-${view.key}`} className="text-h4">
            {view.name}
          </h3>
          {figure && <Info label={`About ${view.name}`}>{view.about}</Info>}
        </div>
        {view.meta !== undefined && (
          <p className="text-body-s tabular-nums text-muted-foreground">{view.meta}</p>
        )}
        {view.empty !== undefined && (
          <p className="text-body-s text-muted-foreground">
            <Words pieces={view.empty} />
          </p>
        )}
      </header>
      {view.claims.length > 0 && (
        <ul className="flex flex-col gap-2">
          {view.claims.map((claim) => (
            <li key={claim.kind} className="flex gap-2 text-body-m">
              <WarnIcon aria-hidden="true" className="mt-[0.2em] size-4 shrink-0 text-(--tone)" />
              <span className="min-w-0">
                <Words pieces={claim.pieces} />. <Link href={view.guide}>Guide</Link>
              </span>
            </li>
          ))}
        </ul>
      )}
      {view.empty === undefined && <Figure view={view} graphs={graphs} />}
      {view.unknown.length > 0 && (
        <ul className="flex flex-col gap-1 text-body-s text-muted-foreground">
          {view.unknown.map((reason) => (
            <li key={reason}>
              <b className="font-medium text-foreground">Unknown:</b> <Reason text={reason} />.
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

interface GraphsPanelProps {
  readonly report: StoredReport;
}

/**
 * Your graphs: CI jobs, packages, export paths and workspace tasks, each with its
 * flags first as claims with their numbers, each linked to the guide's section on it, then the
 * graph drawn top down as boxes: what matters of it, the chain in ink, its flagged parts in the
 * attention colour.
 * A report from a scorer before graphs shows nothing.
 */
export function GraphsPanel({ report }: GraphsPanelProps) {
  const { graphs } = report;
  if (graphs === null || graphs === undefined || graphs.schema === undefined) return null;

  const views = graphViews(graphs);
  const flags = flagTotal(graphs);
  const files = graphs.read?.files;

  return (
    <ReportCard
      id="graphs"
      title="Graphs"
      description={`${flags === 0 ? 'No flags' : countOf(flags, 'flag', 'flags')} in the dependency graphs that control change blast radius and CI wait (read ${dateWords(report.date)}${files === undefined ? '' : ` from ${countOf(files, 'file', 'files')} and manifests`}).`}
    >
      <div className="flex flex-col gap-6" style={flagTone}>
        {views.map((view) => (
          <GraphRow key={view.key} view={view} graphs={graphs} />
        ))}
      </div>
      {(graphs.unknown ?? []).length > 0 && (
        <ul className="flex flex-col gap-1 text-body-s text-muted-foreground">
          {(graphs.unknown ?? []).map((reason) => (
            <li key={reason}>
              <b className="font-medium text-foreground">Unknown:</b> <Reason text={reason} />.
            </li>
          ))}
        </ul>
      )}
    </ReportCard>
  );
}
