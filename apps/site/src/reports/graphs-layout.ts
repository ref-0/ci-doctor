import { countOf } from '@ref0/ui/lib';

import type {
  ExportsGraph,
  GraphFlag,
  JobNode,
  JobsGraph,
  PackagesGraph,
  TasksGraph,
} from './graphs-data';
import { type GridArrow, type GridCell, type GridLink, type GridNode, gridOf } from './graphs-grid';
import { reduced } from './graphs-dag';
import { jobUnits, shortName } from './graphs-jobs';
import { minutesWords } from './report-words';

/** A node that may be drawn: how deep it sits, what it weighs (its fan-in), and its words. */
export interface Candidate {
  readonly id: string;
  readonly label: string;
  readonly depth: number;
  readonly weight: number;
  readonly flagged: boolean;
  /** A few words under its name, such as how many depend on it. */
  readonly meta: string;
  /** Everything about it, for the readout and screen readers. */
  readonly readout: string;
}

/** When a job ran in the wait, as shares of it: when it could start, its queue and its work. */
export interface BoxBar {
  readonly start: number;
  readonly queue: number;
  readonly work: number;
}

/** A box as drawn: its row and column, its whole name, its words, and what it's part of. */
export interface FigureBox {
  readonly id: string;
  readonly row: number;
  readonly column: number;
  readonly name: string;
  /** How many jobs it folds, 1 for one. */
  readonly count: number;
  readonly meta: string;
  /** Quieter words after the meta, such as a queue. */
  readonly aside: string;
  /** Its jobs' runner vCPUs, "4" or "4–32", or empty where none is known. */
  readonly cpus: string;
  readonly readout: string;
  readonly onChain: boolean;
  readonly flagged: boolean;
  /** Whether it's a row's overflow, folded into one. */
  readonly more: boolean;
  /** When its job ran, or none where it isn't a job or wasn't timed. */
  readonly bar: BoxBar | null;
  /** What it runs or is built after, by name, for the list a narrow screen shows. */
  readonly after: ReadonlyArray<string>;
}

/** A link as drawn: its square-cornered path and whether it's the chain's. */
export interface FigureLink {
  readonly key: string;
  readonly from: string;
  readonly to: string;
  readonly d: string;
  readonly onChain: boolean;
}

/** A graph drawn top down on a grid: what runs or is built first on top, what needs it below. */
export interface GraphFigure {
  readonly columns: number;
  readonly rowHeight: number;
  /** Each row's top, in pixels. */
  readonly rowTops: ReadonlyArray<number>;
  readonly height: number;
  readonly boxes: ReadonlyArray<FigureBox>;
  readonly links: ReadonlyArray<FigureLink>;
  readonly arrows: ReadonlyArray<GridArrow>;
  /** What every name starts with, said once in the heading and dropped from the boxes. */
  readonly prefix: string;
  /** How many boxes are drawn, of how many nodes the graph has, and how many jobs they hold. */
  readonly shown: number;
  readonly of: number;
  readonly folded: number;
  /** The jobs left out at the graph's ends, each under a minute, by name. */
  readonly left: ReadonlyArray<string>;
  /** The wait the bars run across, in minutes, where they're drawn. */
  readonly wait: number | null;
  /** How many links between the boxes drawn run past a row and are only named, not drawn. */
  readonly unlinked: number;
}

/** How much a figure picks: the nodes a layer holds and the nodes it draws. */
export interface PickRoom {
  readonly perRow: number;
  readonly limit: number;
}

/** How many columns a graph's grid has, and so the most boxes a row holds. */
export const gridColumns = 4;

/** How much a box graph of packages or tasks draws. */
export const boxRoom: PickRoom = { perRow: gridColumns, limit: 16 };

/** How many characters of a name fit a box's line, on the narrowest screen that draws the grid. */
const lineChars = 16;

interface BoxContent {
  readonly bar: boolean;
  readonly words: (id: string) => string;
}

/**
 * A grid that fits its names: a row's height is a box's padding, its name on one line or on two
 * where any box's drawn name, as `words` gives it, runs past a line, its minutes or count, and a
 * job's bar under them.
 */
const fittedGrid = (
  nodes: ReadonlyArray<GridNode>,
  links: ReadonlyArray<GridLink>,
  { bar, words }: BoxContent,
) => {
  const rowHeight = (lines: number) => lines * 18 + (bar ? 54 : 42);
  const once = gridOf(nodes, links, { columns: gridColumns, rowHeight: rowHeight(1) });
  const long = once.cells.some((cell) => !cell.more && words(cell.id).length > lineChars);

  return long ? gridOf(nodes, links, { columns: gridColumns, rowHeight: rowHeight(2) }) : once;
};

/** A job at an end of the graph shorter than this, in minutes, says nothing and isn't drawn. */
const trivialMinutes = 1;

/** Words cut to a length: from their end, their start, or their middle, keeping both ends. */
export const cut = (text: string, max: number, from: 'end' | 'start' | 'middle' = 'end') => {
  if (text.length <= max) return text;

  if (max < 2) return '…';

  if (from === 'middle') {
    const head = Math.ceil((max - 1) / 2);

    return `${text.slice(0, head).trimEnd()}…${text.slice(text.length - (max - 1 - head)).trimStart()}`;
  }

  return from === 'end' ? `${text.slice(0, max - 1)}…` : `…${text.slice(text.length - max + 1)}`;
};

/** A package's name without its scope, or its manifest's folder where it has no name. */
export const packageLabel = (id: string) =>
  id.replace(/^@[^/]+\//, '').replace(/\/[^/]+\.(json|toml|mod|txt|cfg|py)$/, '');

/** An entry's label: its package's, then its subpath, the root entry as the package alone. */
export const entryLabel = (id: string) => packageLabel(id.replace(/#\.$/, '').replace('#./', '/'));

/**
 * What every name starts with, up to and with a `#`, `/` or `:` that ends it, such as `dev-root#`
 * in every task of one package: none where any name differs, or would be left empty.
 */
export const sharedPrefix = (names: ReadonlyArray<string>) => {
  const [first = ''] = names;
  const ends = [...first.matchAll(/[#/:]/g)].map((match) => (match.index ?? 0) + 1).toReversed();
  const prefix = ends.find((end) =>
    names.every((name) => name.startsWith(first.slice(0, end)) && name.length > end),
  );

  return names.length < 2 || prefix === undefined ? '' : first.slice(0, prefix);
};

/**
 * The nodes worth drawing, most worth first: the chain, then what's flagged, then the heaviest, at
 * most `perRow` a depth and `limit` in all, the chain and the flagged taking their places first.
 */
const pick = (
  candidates: ReadonlyArray<Candidate>,
  chain: ReadonlyArray<string>,
  room: PickRoom,
) => {
  const byId = new Map(candidates.map((node) => [node.id, node]));
  const onChain = chain.flatMap((id) => byId.get(id) ?? []);
  const flagged = candidates.filter((node) => node.flagged);
  const heaviest = candidates.toSorted((a, b) => b.weight - a.weight || a.id.localeCompare(b.id));
  const picked = new Map<string, Candidate>();
  const inRow = new Map<number, number>();

  for (const node of [...onChain, ...flagged, ...heaviest]) {
    const row = inRow.get(node.depth) ?? 0;
    if (picked.has(node.id) || row >= room.perRow || picked.size >= room.limit) continue;

    picked.set(node.id, node);
    inRow.set(node.depth, row + 1);
  }

  return [...picked.values()];
};

/** The names of what each box comes after, by the links down into it from the boxes drawn. */
const afterOf = (
  cells: ReadonlyArray<GridCell>,
  links: ReadonlyArray<GridLink>,
  name: (id: string) => string,
) => {
  const rowOf = new Map(cells.map((cell) => [cell.id, cell.row]));

  return (id: string) => [
    ...new Set(
      links.flatMap((link) => {
        const from = rowOf.get(link.from);

        return link.to === id && from !== undefined && from < (rowOf.get(id) ?? 0)
          ? [name(link.from)]
          : [];
      }),
    ),
  ];
};

/** What a box figure of picked nodes counts, and whether its chain is flagged. */
interface PickedOptions {
  readonly of?: number;
  /** Names drawn shorter, as a task's without its package where all are one package's. */
  readonly label?: (node: Candidate) => string;
}

interface GraphEdge {
  readonly from: string;
  readonly to: string;
}

/**
 * A graph of packages or tasks as boxes on a grid, top down by depth, what's needed on top: the
 * chain, the flagged nodes and the heaviest. Lines join the chain, the flagged boxes, and boxes a
 * row apart; a link past a row is only named, in each box's list of what it comes after. `edges` run from what needs to what's needed, as the scorer writes
 * them, and the chain from the first that needs to the last needed.
 */
export const pickedFigure = (
  candidates: ReadonlyArray<Candidate>,
  edges: ReadonlyArray<GraphEdge>,
  chain: ReadonlyArray<string>,
  room: PickRoom,
  { of = candidates.length, label = (node: Candidate) => node.label }: PickedOptions = {},
): GraphFigure | undefined => {
  const picked = pick(candidates, chain, room);
  if (picked.length < 2) return undefined;

  const prefix = sharedPrefix(picked.map(label));

  const links: ReadonlyArray<GridLink> = [
    ...chain.slice(1).map((needed, i) => ({ from: needed, to: chain[i] ?? '', onChain: true })),
    ...edges.map((edge) => ({ from: edge.to, to: edge.from })),
  ];
  const chainIds = new Set(chain);
  const depths = [...new Set(picked.map((node) => node.depth))].toSorted((a, b) => a - b);
  const rowOf = new Map(picked.map((node) => [node.id, depths.indexOf(node.depth)]));
  const flaggedIds = new Set(picked.flatMap((node) => (node.flagged ? [node.id] : [])));
  const drawn = links.filter(
    (link) =>
      link.onChain === true ||
      (flaggedIds.has(link.from) && flaggedIds.has(link.to)) ||
      (rowOf.get(link.to) ?? 0) - (rowOf.get(link.from) ?? 0) === 1,
  );
  const byLabel = new Map(picked.map((node) => [node.id, label(node).slice(prefix.length)]));
  const grid = fittedGrid(
    picked.map((node, i) => ({
      id: node.id,
      row: node.depth,
      rank: (chainIds.has(node.id) ? 0 : node.flagged ? 1 : 2) * 1e6 + i,
      pinned: chainIds.has(node.id) || node.flagged,
    })),
    drawn,
    { bar: false, words: (id) => `${chainIds.has(id) ? '  ' : ''}${byLabel.get(id) ?? id}` },
  );
  const byId = new Map(picked.map((node) => [node.id, node]));
  const nameOf = (id: string) => {
    const node = byId.get(id);

    return node === undefined ? id : label(node).slice(prefix.length);
  };

  const after = afterOf(
    grid.cells,
    reduced(
      links.flatMap((link) =>
        rowOf.has(link.from) && rowOf.has(link.to)
          ? [{ ...link, keep: link.onChain === true }]
          : [],
      ),
    ),
    nameOf,
  );

  return {
    ...grid,
    boxes: grid.cells.map((cell) => {
      const nodes = cell.members.flatMap((id) => byId.get(id) ?? []);
      const [node] = nodes;

      return {
        id: cell.id,
        row: cell.row,
        column: cell.column,
        name: cell.more || node === undefined ? `${nodes.length} more` : nameOf(node.id),
        count: 1,
        meta: cell.more || node === undefined ? '' : node.meta,
        aside: '',
        cpus: '',
        readout: nodes.map((each) => each.readout).join('; '),
        onChain: nodes.some((each) => chainIds.has(each.id)),
        flagged: nodes.some((each) => each.flagged),
        more: cell.more,
        bar: null,
        after: after(cell.id),
      };
    }),
    links: grid.routes,
    prefix,
    shown: picked.length,
    of,
    folded: picked.length,
    left: [],
    wait: null,
    unlinked: new Set(
      links.flatMap((link) =>
        rowOf.has(link.from) && rowOf.has(link.to) && !drawn.includes(link)
          ? [`${link.from}\u0000${link.to}`]
          : [],
      ),
    ).size,
  };
};

/** The subjects a flag names: one, or a cycle's or a list's parts. */
const subjectsOf = (flags: ReadonlyArray<GraphFlag> | undefined, kinds: ReadonlyArray<string>) =>
  new Set(
    (flags ?? []).flatMap((flag) => (kinds.includes(flag.kind) ? flag.subject.split(/ ↔ /) : [])),
  );

/** 1 Packages as boxes: what depends on none on top, each saying how many depend on it. */
export const packagesFigure = (graph: PackagesGraph | null | undefined, room = boxRoom) => {
  const cycle = subjectsOf(graph?.flags, ['package-cycle']);
  const candidates = (graph?.nodes ?? []).map((node): Candidate => {
    const dependents = node.dependents ?? 0;

    return {
      id: node.id,
      label: packageLabel(node.id),
      depth: node.depth ?? 0,
      weight: dependents,
      flagged: cycle.has(node.id),
      meta: dependents === 0 ? '0 dependents' : countOf(dependents, 'dependent', 'dependents'),
      readout: [
        node.id,
        `${countOf(dependents, 'dependent', 'dependents')}`,
        ...(node.dependencies === undefined
          ? []
          : [`depends on ${countOf(node.dependencies, 'package', 'packages')}`]),
        ...(cycle.has(node.id) ? ['in a cycle'] : []),
      ].join(' · '),
    };
  });

  return pickedFigure(candidates, graph?.edges ?? [], graph?.chain ?? [], room, {
    of: graph?.count?.nodes ?? candidates.length,
  });
};

/** The package a task is in: its id before `#`. */
const packageOf = (task: string) => task.split('#')[0] ?? task;

/**
 * Whether a tasks graph is worth drawing: its chain runs three tasks or more across two packages
 * or more. Short of that, a line says the chain.
 */
export const tasksWorthDrawing = (graph: TasksGraph | null | undefined) => {
  const chain = graph?.chain ?? [];

  return chain.length >= 3 && new Set(chain.map(packageOf)).size >= 2;
};

/** 4 Workspace tasks as boxes: what runs first on top, each saying how many tasks need it. */
export const tasksFigure = (graph: TasksGraph | null | undefined, room = boxRoom) => {
  if (!tasksWorthDrawing(graph)) return undefined;

  const flagged = subjectsOf(graph?.flags, ['no-inputs', 'wide-inputs', 'task-cycle']);
  const edges = graph?.edges ?? [];
  const needed = new Map<string, number>();

  for (const edge of edges) needed.set(edge.to, (needed.get(edge.to) ?? 0) + 1);

  const candidates = (graph?.nodes ?? []).map((node): Candidate => {
    const needing = needed.get(node.id) ?? 0;

    return {
      id: node.id,
      label: packageLabel(node.id),
      depth: node.depth ?? 0,
      weight: needing,
      flagged: flagged.has(node.id),
      meta: needing === 0 ? '0 dependents' : countOf(needing, 'dependent task', 'dependent tasks'),
      readout: [
        node.id,
        `required by ${countOf(needing, 'task', 'tasks')}`,
        ...(node.cached === undefined ? [] : [node.cached ? 'cached' : 'not cached']),
        ...(flagged.has(node.id) ? ['flagged'] : []),
      ].join(' · '),
    };
  });

  return pickedFigure(candidates, edges, graph?.chain ?? [], room, {
    of: graph?.count?.nodes ?? candidates.length,
  });
};

/** When a job ended in its run, in minutes. */
const endOf = (job: JobNode) => (job.blockedMin ?? 0) + (job.queueMin ?? 0) + (job.workMin ?? 0);

/** The leg that ended last: a matrix's slowest, which held its dependents longest. */
const slowestOf = (legs: ReadonlyArray<JobNode>) =>
  legs.reduce<JobNode | undefined>(
    (slowest, leg) => (slowest === undefined || endOf(leg) > endOf(slowest) ? leg : slowest),
    undefined,
  );

/** A box's words of its jobs' minutes: work, then its queue where there was one to speak of. */
const jobWords = (legs: ReadonlyArray<JobNode>) => {
  const slowest = slowestOf(legs);
  const work = slowest?.workMin;
  const queue = slowest?.queueMin ?? 0;

  return {
    meta:
      work === undefined ? 'not timed' : `${legs.length > 1 ? 'up to ' : ''}${minutesWords(work)}`,
    aside: queue >= 0.5 ? `${minutesWords(queue).replace(/ minutes?$/, '')} queued` : '',
  };
};

/** A box's jobs' runner vCPUs: one count where they agree, the range where they don't, empty where none is known. */
export const cpusOf = (legs: ReadonlyArray<JobNode>) => {
  const known = legs.flatMap((leg) =>
    leg.vcpus === undefined || leg.vcpus === null ? [] : [leg.vcpus],
  );
  if (known.length === 0) return '';

  const [least, most] = [Math.min(...known), Math.max(...known)];

  return least === most ? `${least}` : `${least}–${most}`;
};

/** Everything a job box says, in words: its jobs, its minutes, its queue and when it could start. */
const jobReadout = (name: string, legs: ReadonlyArray<JobNode>) => {
  const slowest = slowestOf(legs);
  const listed = legs.slice(0, 4).map((leg) => leg.id);
  const more = legs.length - listed.length;
  const who =
    legs.length === 1
      ? (legs[0]?.id ?? name)
      : `${name}, ${legs.length} jobs: ${listed.join('; ')}${more > 0 ? `; and ${more} more` : ''}`;
  const times = [
    ...(slowest?.workMin === undefined
      ? []
      : [`${legs.length > 1 ? 'slowest ' : ''}${minutesWords(slowest.workMin)} of work`]),
    ...(slowest?.queueMin === undefined || slowest.queueMin === 0
      ? []
      : [`${minutesWords(slowest.queueMin)} queued`]),
    ...(slowest?.blockedMin === undefined || slowest.blockedMin === 0
      ? []
      : [`could start ${minutesWords(slowest.blockedMin)} in`]),
    ...(cpusOf(legs) === '' ? [] : [`on ${cpusOf(legs)} vCPUs`]),
  ];

  return [who, ...times].join(' · ');
};

/**
 * 5 CI jobs as a graph on a grid, top down: what's needed on top, what needs it below, a matrix's
 * legs folded into one box with their count, a row past four folded into one more, each box with
 * its minutes and a bar of when it ran in the wait. A job at either end under a minute, such as a
 * setup or a last "completed" job, says nothing and is left out, by name.
 */
export const jobsFigure = (graph: JobsGraph | null | undefined): GraphFigure | undefined => {
  const { units, links, jobs } = jobUnits(graph);
  const work = (unit: (typeof units)[number]) => slowestOf(unit.legs)?.workMin ?? 0;
  const ends = units.filter((unit) => {
    const fed = links.some((link) => link.to === unit.id);
    const feeds = links.some((link) => link.from === unit.id);

    return !unit.flagged && work(unit) < trivialMinutes && (!fed || !feeds);
  });
  const dropped =
    units.length - ends.length >= 2 ? new Set(ends.map((unit) => unit.id)) : new Set();
  const kept = units.filter((unit) => !dropped.has(unit.id));
  if (kept.length < 2) return undefined;

  const wait = Math.max(graph?.pathMinP50 ?? 0, ...units.flatMap((unit) => unit.legs.map(endOf)));
  const byId = new Map(kept.map((unit) => [unit.id, unit]));
  const grid = fittedGrid(
    kept.map((unit, i) => ({
      id: unit.id,
      rank: (unit.onChain ? 0 : unit.flagged ? 1 : 2) * 1e6 - work(unit) * 100 + i / 1000,
      pinned: unit.onChain || unit.flagged,
    })),
    links,
    {
      bar: true,
      words: (id) => {
        const unit = byId.get(id);
        const count = (unit?.legs.length ?? 1) > 1 ? ` ×${unit?.legs.length}` : '';

        return `${unit?.onChain === true ? '  ' : ''}${shortName(unit?.name ?? id)}${count}`;
      },
    },
  );
  const nameOf = (id: string) => shortName(byId.get(id)?.name ?? `${id}`);
  const legsOf = (cell: GridCell) => cell.members.flatMap((id) => byId.get(id)?.legs ?? []);
  const boxName = (cell: GridCell) =>
    cell.more ? `${legsOf(cell).length} more jobs` : nameOf(cell.members[0] ?? cell.id);
  const names = new Map(grid.cells.map((cell) => [cell.id, boxName(cell)]));
  const after = afterOf(grid.cells, grid.routes, (id) => names.get(id) ?? nameOf(id));
  const barOf = (legs: ReadonlyArray<JobNode>) => {
    const slowest = slowestOf(legs);

    return slowest?.workMin === undefined || wait <= 0
      ? null
      : {
          start: (slowest.blockedMin ?? 0) / wait,
          queue: (slowest.queueMin ?? 0) / wait,
          work: slowest.workMin / wait,
        };
  };

  return {
    ...grid,
    boxes: grid.cells.map((cell) => {
      const members = cell.members.flatMap((id) => byId.get(id) ?? []);
      const legs = legsOf(cell);
      const name = boxName(cell);

      return {
        id: cell.id,
        row: cell.row,
        column: cell.column,
        name,
        count: cell.more ? 1 : legs.length,
        ...jobWords(legs),
        cpus: cpusOf(legs),
        readout: cell.more
          ? `${name}: ${members.map((each) => shortName(each.name)).join('; ')}`
          : jobReadout(name, legs),
        onChain: members.some((each) => each.onChain),
        flagged: members.some((each) => each.flagged),
        more: cell.more,
        bar: barOf(legs),
        after: after(cell.id),
      };
    }),
    links: grid.routes,
    prefix: '',
    shown: grid.cells.length,
    of: Math.max(graph?.count?.nodes ?? 0, jobs),
    folded: jobs,
    left: units.flatMap((unit) => (dropped.has(unit.id) ? [shortName(unit.name)] : [])),
    wait: wait > 0 ? wait : null,
    unlinked: 0,
  };
};

/** An entry as the export paths list shows it: what it re-exports and who imports it. */
export interface ExportRow {
  readonly id: string;
  readonly label: string;
  /** The modules it re-exports, a floor where `atLeast`. */
  readonly modules: number;
  readonly atLeast: boolean;
  /** The packages importing it, or null where only a ceiling is known, or nothing is. */
  readonly importers: number | null;
  readonly importersAtMost: number | null;
  readonly flagged: boolean;
}

/**
 * 2 Export paths as a ranked list: the entries that re-export the most modules, flagged ones
 * first, each a bar as long as its modules against the most.
 */
export interface ExportsList {
  readonly rows: ReadonlyArray<ExportRow>;
  readonly most: number;
  /** How many entries re-export a module, of how many entries in all. */
  readonly barrels: number;
  readonly of: number;
}

/** How many entries the list shows. */
export const EXPORT_ROWS = 8;

/** The export paths list, or none where no entry re-exports a module. */
export const exportsList = (graph: ExportsGraph | null | undefined): ExportsList | undefined => {
  const flagged = subjectsOf(graph?.flags, ['overloaded-entry', 'root-barrel']);
  const entries = (graph?.nodes ?? []).flatMap((node): ReadonlyArray<ExportRow> => {
    const modules = node.reexports ?? node.reexportsAtLeast ?? 0;
    if (modules <= 0) return [];

    return [
      {
        id: node.id,
        label: entryLabel(node.id),
        modules,
        atLeast: (node.reexports ?? null) === null,
        importers: node.importedBy?.packages ?? null,
        importersAtMost: node.importedBy?.atMost ?? null,
        flagged: flagged.has(node.id),
      },
    ];
  });
  if (entries.length === 0) return undefined;

  const rows = entries
    .toSorted(
      (a, b) =>
        Number(b.flagged) - Number(a.flagged) ||
        b.modules - a.modules ||
        (b.importers ?? 0) - (a.importers ?? 0) ||
        a.id.localeCompare(b.id),
    )
    .slice(0, EXPORT_ROWS);

  return {
    rows,
    most: Math.max(...rows.map((row) => row.modules)),
    barrels: entries.length,
    of: graph?.count?.nodes ?? entries.length,
  };
};
