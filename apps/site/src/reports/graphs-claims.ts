import { countOf } from '@ref0/ui/lib';

import type { GraphFlag, Graphs } from './graphs-data';
import { packageLabel, tasksWorthDrawing } from './graphs-layout';
import { minutesWords } from './report-words';

/** A run of a claim's words: prose, or a name the system gave, such as a package or a task. */
export interface Piece {
  readonly text: string;
  readonly code?: true;
}

/** A flag as a claim with its numbers: its kind and its words. */
export interface Claim {
  readonly kind: string;
  readonly pieces: ReadonlyArray<Piece>;
}

/** The five graphs, by the scorer's names for them. */
export type GraphKey = 'jobs' | 'packages' | 'exports' | 'tasks';

/** A graph that has flags, and how many of each kind, which can be more than it lists. */
interface Flagged {
  readonly flags?: ReadonlyArray<GraphFlag>;
  readonly flagCounts?: Readonly<Partial<Record<string, number>>>;
}

/** Prose in a claim. */
const words = (text: string): Piece => ({ text });

/** A name the system gave, in a claim. */
const code = (text: string): Piece => ({ text, code: true });

/** The guide's chapter on graphs, as the scorer links it. */
const graphsChapter =
  'https://github.com/ref-0/ci-doctor/blob/main/docs/pages/21-optimize-all-of-your-graphs.md';

interface GraphName {
  readonly name: string;
  readonly about: string;
  readonly anchor: string;
}

/**
 * Each graph the page shows, most telling first: its title, what to look at in it, and the heading
 * of the guide's chapter on graphs that says how to fix it. Layers aren't here: they can't be read
 * from outside the repo, so they'd only say to run a script.
 */
export const graphNames = new Map<GraphKey, GraphName>([
  [
    'jobs',
    {
      name: 'CI jobs',
      about: 'Jobs sit below their dependencies. The marked chain is the critical path.',
      anchor: 'ci-jobs',
    },
  ],
  [
    'packages',
    {
      name: 'Packages',
      about: 'Packages sit below the ones they depend on. The marked chain is the longest.',
      anchor: 'package-dependencies-declared-and-checked',
    },
  ],
  [
    'exports',
    {
      name: 'Export paths',
      about:
        'An entry is an import path used by other packages. Editing any re-exported module retriggers checks for every importing package.',
      anchor: 'export-paths-what-an-edit-triggers',
    },
  ],
  [
    'tasks',
    {
      name: 'Workspace tasks',
      about: 'Tasks sit below their prerequisites. The marked chain runs sequentially.',
      anchor: 'workspace-tasks',
    },
  ],
]);

/** A graph's section of the guide, on this site. */
export const graphGuide = (graph: GraphKey) =>
  `${graphsChapter}#${graphNames.get(graph)?.anchor ?? ''}`;

/** The kinds of flag, most costly first, as the scorer ranks them. */
const order = [
  'overloaded-entry',
  'package-cycle',
  'no-inputs',
  'root-barrel',
  'wide-inputs',
  'deep-chain',
  'task-cycle',
  'top-blocker',
  'setup-in-path',
  'hidden-wait',
];

/** Names, each as code, joined by commas, with "…" where more weren't listed. */
const names = (subjects: ReadonlyArray<string>, total: number): ReadonlyArray<Piece> => [
  ...subjects.flatMap((subject, i) => (i === 0 ? [code(subject)] : [words(', '), code(subject)])),
  ...(total > subjects.length ? [words(', …')] : []),
];

/** A share as a whole percentage. */
const percent = (share: number) => `${Math.round(share * 100)}%`;

/** "at least " where the importers counted are those seen in the files read, not all of them. */
const atLeastOf = (flag: GraphFlag) =>
  flag.numbers?.importerPackagesAtMost !== undefined || flag.detail !== undefined
    ? 'at least '
    : '';

/** Words, or none where the numbers they need are missing. */
const when = (shown: boolean, text: string) => (shown ? [words(text)] : []);

/** Cached tasks with no inputs declared, or with `inputs: []`: the two modes share a kind. */
const noInputsClaim = (flags: ReadonlyArray<GraphFlag>, total: number) => {
  const empty = flags.filter((flag) => flag.detail?.startsWith('inputs are empty') === true);
  const none = flags.filter((flag) => !empty.includes(flag));
  const listOf = (some: ReadonlyArray<GraphFlag>) =>
    names(
      some.slice(0, 3).map((flag) => flag.subject),
      some.length,
    );

  return [
    ...(none.length > 0
      ? [
          words(
            `${countOf(none.length, 'cached task declares', 'cached tasks declare')} no inputs (e.g. `,
          ),
          ...listOf(none),
          words('): hashes every file in the package, causing unnecessary cache misses'),
        ]
      : []),
    ...when(none.length > 0 && empty.length > 0, '; '),
    ...(empty.length > 0
      ? [
          words(`${countOf(empty.length, 'cached task has', 'cached tasks have')} empty inputs (`),
          ...listOf(empty),
          words('): only command and env are hashed, so source edits can cause stale cache hits'),
        ]
      : []),
    ...when(total > flags.length, ` (${total} total)`),
  ];
};

/**
 * Each kind of flag as one claim, from its first flag's numbers and up to three subjects, with the
 * kind's total from `flagCounts`. A kind this site doesn't know yet says its name and subject.
 */
const claimOf = (
  kind: string,
  flags: ReadonlyArray<GraphFlag>,
  total: number,
  wideShare: number,
): ReadonlyArray<Piece> => {
  const [flag = { kind, subject: '' }] = flags;
  const n = flag.numbers ?? {};
  const t = flag.threshold ?? {};
  const subjects = flags.slice(0, 3).map((each) => each.subject);
  const runs = `${n.runs ?? 0} of ${countOf(n.runsOf ?? 0, 'run', 'runs')}`;

  const builders = new Map<string, () => ReadonlyArray<Piece>>([
    [
      'overloaded-entry',
      () => [
        code(flag.subject),
        words(
          ` re-exports ${countOf(n.reexports ?? 0, 'module', 'modules')} to ${atLeastOf(flag)}${countOf(n.importerPackages ?? 0, 'package', 'packages')}, so any edit triggers checks across all of them`,
        ),
        ...when(
          n.dependents !== undefined && n.packagesOf !== undefined,
          `; ${n.dependents} of ${n.packagesOf} packages depend on it`,
        ),
        ...when(
          total > 1 && t.reexports !== undefined && t.importerPackages !== undefined,
          `; ${countOf(total - 1, 'other entry exceeds', 'other entries exceed')} ${t.reexports} modules × ${t.importerPackages} packages`,
        ),
      ],
    ],
    [
      'root-barrel',
      () => [
        words(`${countOf(total, 'root barrel', 'root barrels')} with `),
        code('export *'),
        words(' imported by other packages: '),
        ...names(subjects, total),
      ],
    ],
    [
      'package-cycle',
      () => [
        words('Circular package dependency: '),
        code(flag.subject),
        ...when(n.packagesOf !== undefined, ` (${n.packages ?? 2} of ${n.packagesOf} packages)`),
        ...when(total > 1, `, plus ${countOf(total - 1, 'more cycle', 'more cycles')}`),
      ],
    ],
    ['no-inputs', () => noInputsClaim(flags, total)],
    [
      'wide-inputs',
      () => [
        words(
          `${countOf(total, 'cached task hashes', 'cached tasks hash')} over ${percent(t.share ?? wideShare)} of the repo, e.g. `,
        ),
        code(flag.subject),
        ...when(
          n.files !== undefined && n.filesOf !== undefined,
          ` (${n.files} of ${countOf(n.filesOf ?? 0, 'file', 'files')})`,
        ),
      ],
    ],
    [
      'deep-chain',
      () => [words(`${n.tasks ?? 0}-task sequential chain on a cache miss: `), code(flag.subject)],
    ],
    [
      'task-cycle',
      () => [words(`${countOf(total, 'task cycle', 'task cycles')}: `), ...names(subjects, total)],
    ],
    [
      'top-blocker',
      () => [
        words(
          `“${flag.subject}” blocks ${n.heldJobs ?? 0} of ${countOf(n.jobs ?? 0, 'job', 'jobs')} (${minutesWords(n.heldJobMin ?? 0)} of job time past other dependencies) in ${runs}`,
        ),
      ],
    ],
    [
      'setup-in-path',
      () => [
        words(
          `${minutesWords(n.setupMin ?? 0)} of setup on the ${minutesWords(n.pathMin ?? 0)} critical path in jobs that wait on upstream jobs`,
        ),
      ],
    ],
    [
      'hidden-wait',
      () => [
        words(
          `In ${runs}, ${flag.subject.includes(', ') ? 'jobs' : 'a job'} queued over ${minutesWords(t.lateMin ?? 2)} after dependencies finished: “${flag.subject}”`,
        ),
      ],
    ],
  ]);

  return (builders.get(kind) ?? (() => [words(`${kind}: `), code(flag.subject)]))();
};

/** A graph's flags as claims, one a kind, the most costly kind first. */
export const claimsOf = (
  graph: Flagged | null | undefined,
  thresholds: Graphs['thresholds'],
): ReadonlyArray<Claim> => {
  const flags = graph?.flags ?? [];
  const rank = (kind: string) => (order.includes(kind) ? order.indexOf(kind) : order.length);
  const kinds = [...new Set(flags.map((flag) => flag.kind))].toSorted((a, b) => rank(a) - rank(b));

  return kinds.map((kind) => {
    const ofKind = flags.filter((flag) => flag.kind === kind);
    const total = graph?.flagCounts?.[kind] ?? ofKind.length;

    return { kind, pieces: claimOf(kind, ofKind, total, thresholds?.wideInputs ?? 0.5) };
  });
};

/** A claim's words as plain text, for a figure's label and for tests. */
export const claimText = (pieces: ReadonlyArray<Piece>) =>
  pieces.map((piece) => piece.text).join('');

/** One graph as the panel shows it: its name, guide section, claims, counts and what's unknown. */
export interface GraphView {
  readonly key: GraphKey;
  readonly name: string;
  /** What to look at in its drawing, in a line. */
  readonly about: string;
  readonly guide: string;
  readonly claims: ReadonlyArray<Claim>;
  /** Its counts in one line, where it was read. */
  readonly meta?: string;
  /** Why there's nothing to draw, in one line, where there isn't. */
  readonly empty?: ReadonlyArray<Piece>;
  /** What a graph too thin to draw comes to, in one line, in place of its drawing. */
  readonly line?: ReadonlyArray<Piece>;
  /** What couldn't be read, one reason a line. */
  readonly unknown: ReadonlyArray<string>;
}

/** 1 Packages' counts, or why there's nothing to draw. */
const packagesSummary = ({ packages }: Graphs) => {
  const nodes = packages?.count?.nodes;
  const edges = packages?.count?.edges ?? packages?.edges?.length ?? 0;
  if (nodes === null || nodes === undefined)
    return { empty: [words('Could not read package manifests.')] };

  if (nodes === 0) return { empty: [words('No package manifests found.')] };

  if (nodes === 1) return { empty: [words('Single package (no internal dependencies).')] };

  if (edges === 0)
    return {
      empty: [words(`${countOf(nodes, 'package', 'packages')} with no internal dependencies.`)],
    };

  return {
    meta: `${countOf(nodes, 'package', 'packages')} · ${countOf(edges, 'internal dependency', 'internal dependencies')} · depth ${packages?.depth ?? 0}`,
  };
};

/** 2 Export paths' counts, or why there's nothing to draw. */
const exportsSummary = ({ exports }: Graphs) => {
  const count = exports?.count;
  const packages = count?.packages ?? 0;
  if (packages === 0) return { empty: [words('No npm packages found.')] };

  if ((count?.nodes ?? 0) === 0)
    return {
      empty: [
        words(
          packages === 1
            ? 'The single npm package declares no '
            : `None of the ${countOf(packages, 'npm package', 'npm packages')} declare `,
        ),
        code('exports'),
        words(', '),
        code('main'),
        words(' or '),
        code('module'),
        words('.'),
      ],
    };

  return {
    meta: `${countOf(count?.nodes ?? 0, 'entry', 'entries')} in ${count?.packagesWithEntries ?? 0} of ${countOf(packages, 'npm package', 'npm packages')} · ${countOf(exports?.rootBarrels ?? 0, 'root barrel', 'root barrels')} · ${exports?.withStars ?? 0} with export *`,
  };
};

/** 4 Workspace tasks' counts, or why there's nothing to draw. */
const tasksSummary = ({ tasks }: Graphs) => {
  const nodes = tasks?.count?.nodes ?? 0;
  if (nodes === 0) return { empty: [words('No package scripts or task runner config found.')] };

  const runners = (tasks?.runners ?? []).join(', ');
  const cached = tasks?.count?.cached ?? 0;

  const meta = {
    meta: [
      `${runners === '' ? '' : `${runners}: `}${countOf(nodes, 'task', 'tasks')}`,
      cached === 0 ? 'none cached' : `${cached} cached`,
      `depth ${tasks?.depth ?? 0}`,
    ].join(' · '),
  };

  return tasksWorthDrawing(tasks) ? meta : { ...meta, line: chainLine(tasks?.chain ?? []) };
};

/**
 * A chain of tasks too short or too narrow to draw, in a line, in the order they run, their
 * package said once where it's one: "Longest chain (4 sequential tasks in `dev-root`): …".
 */
export const chainLine = (chain: ReadonlyArray<string>): ReadonlyArray<Piece> => {
  const packages = new Set(chain.map((task) => task.split('#')[0] ?? task));
  const [only] = packages;
  const one = packages.size === 1 && only !== undefined;
  const run = chain.toReversed().map((task) => (one ? task.slice(only.length + 1) : task));
  if (chain.length < 2) return [words('No task dependencies found.')];

  return [
    words(`Longest chain (${chain.length} sequential tasks${one ? ' in ' : ''}`),
    ...(one ? [code(packageLabel(only))] : []),
    words('): '),
    ...run.flatMap((task, i) => (i === 0 ? [code(task)] : [words(' → '), code(task)])),
    words('.'),
  ];
};

/**
 * 5 CI jobs' counts, or why there's nothing to draw: its jobs, the more of the workflow's jobs and
 * the runs' jobs sampled, as a matrix's legs are many jobs of one.
 */
const jobsSummary = ({ jobs }: Graphs) => {
  if (jobs === null || jobs === undefined)
    return { empty: [words('No sampled runs to build a job graph.')] };

  const runs = jobs.count?.runs ?? 0;
  const runsOf = jobs.count?.runsOf ?? runs;
  if ((jobs.chain ?? []).length === 0)
    return {
      empty: [
        words(
          `None of the ${countOf(runsOf, 'sampled run', 'sampled runs')} produced a job chain.`,
        ),
      ],
    };

  return {
    meta: [
      countOf(Math.max(jobs.count?.nodes ?? 0, jobs.nodes?.length ?? 0), 'job', 'jobs'),
      jobs.pathMinP50 === null || jobs.pathMinP50 === undefined
        ? undefined
        : `critical path ${minutesWords(jobs.pathMinP50)} p50`,
      `${runs} of ${countOf(runsOf, 'run', 'runs')}`,
    ]
      .filter((part) => part !== undefined)
      .join(' · '),
  };
};

interface GraphSummary {
  readonly meta?: string;
  readonly empty?: ReadonlyArray<Piece>;
  readonly line?: ReadonlyArray<Piece>;
}

/** The summaries, by graph. */
const summaries = new Map<GraphKey, (graphs: Graphs) => GraphSummary>([
  ['packages', packagesSummary],
  ['exports', exportsSummary],
  ['tasks', tasksSummary],
  ['jobs', jobsSummary],
]);

/** Each graph, in order, as the panel shows it. */
export const graphViews = (graphs: Graphs): ReadonlyArray<GraphView> =>
  [...graphNames].map(([key, { name, about }]) => {
    const graph = graphs[key];
    const unknown =
      graph !== null && graph !== undefined && 'unknown' in graph ? graph.unknown : [];

    return {
      key,
      name,
      about,
      guide: graphGuide(key),
      claims: claimsOf(graph, graphs.thresholds),
      ...summaries.get(key)?.(graphs),
      unknown: unknown ?? [],
    };
  });

/** How many flags the graphs raise in all, each kind by its count where the scorer capped it. */
export const flagTotal = (graphs: Graphs) =>
  [...graphNames.keys()].reduce((total, key) => {
    const graph = graphs[key];
    const counts =
      graph !== null && graph !== undefined && 'flagCounts' in graph ? graph.flagCounts : undefined;
    const counted = Object.values(counts ?? {}).reduce((sum = 0, n = 0) => sum + n, 0);

    return total + Math.max(counted ?? 0, graph?.flags?.length ?? 0);
  }, 0);
