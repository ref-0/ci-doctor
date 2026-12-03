import { countOf } from '@ref0/ui/lib';

import { linesWords, type StoredReport } from './report';

/**
 * One line of a panel: its name, as the system names it, its value, short enough for one line,
 * and a note on it where the value needs one.
 */
export interface Fact {
  readonly name: string;
  readonly value: string;
  readonly note?: string;
}

/** A count GitHub gave as a floor, "≥125", or a number: either as the report wrote it. */
const counted = (value: number | string) => `${value}`;

/** A list in words, its names joined by a middle dot, or undefined for none. */
const listed = (names: ReadonlyArray<string> | null | undefined) =>
  names === null || names === undefined || names.length === 0 ? undefined : names.join(' · ');

/** A fact, or none where its value is unknown. */
const fact = (name: string, value: string | undefined): ReadonlyArray<Fact> =>
  value === undefined ? [] : [{ name, value }];

/** One of the repo's headline figures: its value, "349k", and the words after it. */
export interface Figure {
  readonly value: string;
  readonly words: string;
}

/** The repo's headline figures: how big, how much of it tests, and how busy. */
export const repoFigures = ({ profile }: StoredReport): ReadonlyArray<Figure> => [
  { value: linesWords(profile.linesOfCode), words: 'Lines of code' },
  { value: `${Math.round(profile.testShare * 100)}%`, words: 'Test code' },
  { value: counted(profile.commitsPerWeek), words: 'Commits per week' },
];

/** A note, where there is one, as a fact's optional field. */
const noted = (note: string | undefined) => (note === undefined ? {} : { note });

/** How many packages, in all, where the report counts some: a repo with none counted is one. */
const packageCount = (packages: Readonly<Record<string, number>>) =>
  Math.max(
    1,
    Object.values(packages).reduce((sum, count) => sum + Math.max(0, count), 0),
  );

/** Each package kind's short name, for the note under the count. */
const packageKinds = new Map([
  ['npm', 'npm'],
  ['cargo', 'Cargo'],
  ['go', 'Go'],
  ['python', 'Python'],
]);

/** The packages by kind, short: "140 npm · 3 Cargo", or none where the report counts none. */
const packageKindsWords = (packages: Readonly<Record<string, number>>) =>
  Object.entries(packages)
    .filter(([, count]) => count > 0)
    .map(([kind, count]) => `${count.toLocaleString('en')} ${packageKinds.get(kind) ?? kind}`)
    .join(' · ') || undefined;

/**
 * The rest of the repo, under its figures: its packages, with their kinds as a note, the people
 * who committed in 28 days, its pace against its year, and its PRs and runs, each a short value.
 * The report's Markdown keeps a note in brackets after its value.
 */
export const repoDetails = ({ profile }: StoredReport): ReadonlyArray<Fact> => [
  {
    name: 'Packages',
    value: packageCount(profile.packages).toLocaleString('en'),
    ...noted(packageKindsWords(profile.packages)),
  },
  { name: 'Contributors (28d)', value: counted(profile.activeAuthors28d) },
  ...(profile.pace === null || profile.pace === undefined
    ? []
    : [{ name: 'Pace', value: `${profile.pace}×`, note: 'vs. 1-year avg' }]),
  ...fact(
    'PRs merged per week',
    profile.prsMergedPerWeek === null ? undefined : profile.prsMergedPerWeek.toLocaleString('en'),
  ),
  ...fact(
    'PR runs per merge',
    profile.runsPerMergedPr === null ? undefined : `${profile.runsPerMergedPr}`,
  ),
];

/** The repo in facts, for its Markdown: its headline figures, then the rest, as the page has them. */
export const repoFacts = (report: StoredReport): ReadonlyArray<Fact> => [
  ...repoFigures(report).map(({ value, words }) => ({ name: words, value })),
  ...repoDetails(report),
];

/** One language of the repo, and its share in percent. */
export interface StackLanguage {
  readonly name: string;
  readonly share: number;
}

/** One tool, runner, library or file in a stack's group, with a note where it has one: "83 jobs". */
export interface StackItem {
  readonly name: string;
  readonly note?: string;
}

/** One group of a stack, such as its test runners, by the name the card gives it. */
export interface StackGroup {
  readonly name: string;
  readonly items: ReadonlyArray<StackItem>;
}

/** A stack in parts: its languages, each with a share worth naming, then its groups that have any. */
export interface StackParts {
  readonly languages: ReadonlyArray<StackLanguage>;
  readonly groups: ReadonlyArray<StackGroup>;
}

/** What each ecosystem's libraries are called in the stack, by the scorer's name for it. */
const ecosystemNames = new Map([
  ['npm', 'npm'],
  ['cargo', 'Rust'],
  ['go', 'Go'],
  ['python', 'Python'],
]);

/** Each tool as the stack names it, by the file or word an older report's practices gave. */
const practiceNames = new Map([
  ['turbo.json', 'Turborepo'],
  ['nx.json', 'Nx'],
  ['MODULE.bazel', 'Bazel'],
  ['WORKSPACE', 'Bazel'],
  ['vite-plus', 'Vite+'],
  ['bun', 'Bun'],
  ['yarn berry', 'Yarn Berry'],
  ['yarn 1', 'Yarn 1'],
  ['vitest', 'Vitest'],
  ['jest', 'Jest'],
  ['nextest', 'cargo nextest'],
  ['pytest-xdist', 'pytest'],
]);

/** A practice's tool as an item, by the stack's name for it, or none where it named none. */
const practice = (value: string | false | null | undefined): ReadonlyArray<StackItem> =>
  value === false || value === null || value === undefined
    ? []
    : [{ name: practiceNames.get(value) ?? value }];

/** Names as items, with no notes. */
const items = (names: ReadonlyArray<string> | null | undefined): ReadonlyArray<StackItem> =>
  (names ?? []).map((name) => ({ name }));

/** A group, or none where it has no items. */
const group = (name: string, items: ReadonlyArray<StackItem>): ReadonlyArray<StackGroup> =>
  items.length === 0 ? [] : [{ name, items }];

/**
 * What the repo is built with, in parts: from the report's stack where its scorer read one, and
 * otherwise from what its practices named, so an older report still says its package manager and
 * runners. Every library is here, the most used first, each noted with its ecosystem but npm's.
 */
export const stackParts = ({ stack, practices, profile }: StoredReport): StackParts => {
  const workspace = [
    ...items(stack?.workspace?.packageManagers),
    ...items(stack?.workspace?.tools),
  ];
  const libraries = (stack?.libraries ?? []).map(({ name, ecosystem }): StackItem =>
    ecosystem === 'npm' ? { name } : { name, note: ecosystemNames.get(ecosystem) ?? ecosystem },
  );
  const runners = (stack?.runners ?? []).map(([name, jobs]): StackItem => ({
    name,
    note: countOf(jobs, 'job', 'jobs'),
  }));

  return {
    languages: (stack?.languages ?? profile.languages).flatMap(([name, share]) =>
      share >= 1 ? [{ name, share }] : [],
    ),
    groups: [
      ...group(
        'Workspace',
        workspace.length > 0
          ? workspace
          : [...practice(practices?.packageManager), ...practice(practices?.taskRunner)],
      ),
      ...group(
        'Tests',
        stack?.testRunners === undefined || stack.testRunners === null
          ? practice(practices?.testRunner)
          : items(stack.testRunners),
      ),
      ...group('Lint and format', items(stack?.lintFormat)),
      ...group('CI runners', runners),
      ...group('Libraries', libraries),
      ...group('Agent files', items(stack?.agentFiles ?? practices?.agentsMd)),
    ],
  };
};

/** How many libraries the stack's facts name: the most used. */
const LIBRARIES = 8;

/** An item in words, its note after it: "tokio (Rust)". */
const itemWords = ({ name, note }: StackItem) => (note === undefined ? name : `${name} (${note})`);

/** What the repo is built with, as facts: its languages, then each group's items in a line. */
export const stackFacts = (report: StoredReport): ReadonlyArray<Fact> => {
  const { languages, groups } = stackParts(report);

  return [
    ...fact('Languages', listed(languages.map(({ name, share }) => `${name} ${share}%`))),
    ...groups.map(({ name, items }) => ({
      name,
      value: (name === 'Libraries' ? items.slice(0, LIBRARIES) : items).map(itemWords).join(' · '),
    })),
  ];
};

/** Seconds in words, to one decimal under 10: "88.8 seconds", "4.2 seconds". */
export const testSeconds = (seconds: number) => {
  const shown = seconds < 100 ? Math.round(seconds * 10) / 10 : Math.round(seconds);

  return `${shown} second${shown === 1 ? '' : 's'}`;
};

/** The file's name alone, the folders before it given separately, so a long path wraps sanely. */
export const fileParts = (path: string) => {
  const cut = path.lastIndexOf('/');

  return cut < 0
    ? { folder: '', name: path }
    : { folder: path.slice(0, cut + 1), name: path.slice(cut + 1) };
};
