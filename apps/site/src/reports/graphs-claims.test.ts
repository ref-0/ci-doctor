import { describe, expect, it } from 'vite-plus/test';

import { chainLine, claimText, flagTotal, graphGuide, graphViews } from './graphs-claims';
import type { Graphs } from './graphs-data';

/** pip/garden's graphs, shaped as the scorer writes them: a cycle, an overloaded root, a blocker. */
const garden: Graphs = {
  schema: 1,
  packages: {
    count: { nodes: 12, edges: 30 },
    nodes: [],
    edges: [],
    depth: 4,
    chain: [],
    flags: [
      {
        kind: 'package-cycle',
        subject: '@pip/soil ↔ @pip/roots',
        numbers: { packages: 2, packagesOf: 12 },
        threshold: null,
        detail: 'npm manifest dependencies',
      },
    ],
    flagCounts: { 'package-cycle': 1 },
    unknown: [],
  },
  exports: {
    count: { nodes: 14, edges: 30, packages: 12, packagesWithEntries: 9, filesRead: 80 },
    nodes: [],
    rootBarrels: 3,
    withStars: 4,
    flags: [
      {
        kind: 'root-barrel',
        subject: '@pip/soil#.',
        numbers: { stars: 2, reexports: 40, importerPackages: 6, packagesOf: 12 },
        threshold: null,
      },
      {
        kind: 'overloaded-entry',
        subject: '@pip/soil#.',
        numbers: {
          reexports: 40,
          importerPackages: 6,
          importerPackagesAtMost: 9,
          overload: 240,
          dependents: 9,
          packagesOf: 12,
        },
        threshold: { reexports: 20, importerPackages: 3 },
        detail: 'importers seen in the files read, so at least that many',
      },
    ],
    flagCounts: { 'overloaded-entry': 2, 'root-barrel': 3 },
    unknown: ['2 entries of 14 unknown'],
  },
  tasks: {
    count: { nodes: 0, edges: 0, cached: 0, trackedFiles: 400 },
    nodes: [],
    edges: [],
    flags: [],
    flagCounts: {},
    depth: 0,
    chain: [],
    runners: [],
    unknown: [],
  },
  jobs: {
    count: { nodes: 6, edges: 5, runs: 6, runsOf: 6 },
    nodes: [],
    chain: ['setup', 'build', 'test'],
    pathMinP50: 12.4,
    flags: [
      {
        kind: 'top-blocker',
        subject: 'build',
        numbers: { heldJobs: 4, jobs: 6, heldJobMin: 18.2, runs: 5, runsOf: 6 },
        threshold: null,
      },
      {
        kind: 'hidden-wait',
        subject: 'lint, test',
        numbers: { runs: 3, runsOf: 6 },
        threshold: { lateMin: 2 },
      },
    ],
    unknown: [],
  },
  thresholds: { overloadModules: 20, overloadPackages: 3, wideInputs: 0.5, deepChain: 6 },
  read: { files: 80, calls: 4 },
  unknown: [],
};

/** Words with `countOf`'s no-break spaces as plain ones, to compare. */
const plain = (text: string | undefined) => text?.replaceAll('\u00a0', ' ');

const view = (key: string) => graphViews(garden).find((each) => each.key === key);

describe('graphViews', () => {
  it('shows the four graphs in order, CI jobs first, each with what it shows and its guide', () => {
    expect(graphViews(garden).map((each) => [each.name, each.guide])).toEqual([
      [
        'CI jobs',
        'https://github.com/ref-0/ci-doctor/blob/main/docs/pages/21-optimize-all-of-your-graphs.md#ci-jobs',
      ],
      [
        'Packages',
        'https://github.com/ref-0/ci-doctor/blob/main/docs/pages/21-optimize-all-of-your-graphs.md#package-dependencies-declared-and-checked',
      ],
      [
        'Export paths',
        'https://github.com/ref-0/ci-doctor/blob/main/docs/pages/21-optimize-all-of-your-graphs.md#export-paths-what-an-edit-triggers',
      ],
      [
        'Workspace tasks',
        'https://github.com/ref-0/ci-doctor/blob/main/docs/pages/21-optimize-all-of-your-graphs.md#workspace-tasks',
      ],
    ]);
    expect(view('jobs')?.about).toBe(
      'Each job sits under the jobs it waits for. Follow the marked chain: it sets the wait.',
    );
    expect(graphGuide('jobs')).toBe(
      'https://github.com/ref-0/ci-doctor/blob/main/docs/pages/21-optimize-all-of-your-graphs.md#ci-jobs',
    );
  });

  it('says each flag as a claim with its numbers, the most costly kind first', () => {
    expect(view('exports')?.claims.map((claim) => plain(claimText(claim.pieces)))).toEqual([
      '@pip/soil#. re-exports 40 modules to at least 6 packages, so an edit to any of them reaches all of those packages’ checks; 9 of 12 packages depend on it; 1 more entry over 20 modules × 3 packages',
      '3 root barrels with export * that other packages import: @pip/soil#., …',
    ]);
    expect(view('packages')?.claims.map((claim) => plain(claimText(claim.pieces)))).toEqual([
      'Packages depend on each other in a cycle, @pip/soil ↔ @pip/roots, 2 of 12 packages',
    ]);
  });

  it('gives a job flag its minutes in words and its runs', () => {
    expect(view('jobs')?.claims.map((claim) => plain(claimText(claim.pieces)))).toEqual([
      '“build” holds up 4 of 6 jobs, 18.2 minutes of job time past their other needs, in 5 of 6 runs',
      'In 3 of 6 runs, jobs sat queued over 2 minutes after their needs finished: “lint, test”',
    ]);
  });

  it('counts what was read, or says in one line why there is nothing to draw', () => {
    expect(plain(view('packages')?.meta)).toBe(
      '12 packages · 30 dependencies between them · depth 4',
    );
    expect(plain(view('jobs')?.meta)).toBe(
      '6 jobs · the chain takes 12.4 minutes at p50 · 6 of 6 runs',
    );
    expect(claimText(view('tasks')?.empty ?? [])).toBe(
      'No tasks: no package scripts or task runner config.',
    );
    expect(view('exports')?.unknown).toEqual(['2 entries of 14 unknown']);
  });

  it('says why a graph the scorer couldn’t read is empty', () => {
    const unread = graphViews({
      ...garden,
      packages: { count: { nodes: null, edges: null }, unknown: ['the manifests were cut short'] },
      exports: { count: { packages: 1, nodes: 0 } },
      jobs: null,
    });

    expect(
      unread.map((each) => plain(each.empty === undefined ? '' : claimText(each.empty))),
    ).toEqual([
      'No sampled runs, so no job graph.',
      'The packages couldn’t be read.',
      'The one npm package declares no exports, main or module.',
      'No tasks: no package scripts or task runner config.',
    ]);
    expect(unread[1]?.unknown).toEqual(['the manifests were cut short']);
  });

  it('reads a graph with every field missing without throwing', () => {
    expect(graphViews({ schema: 1 }).map((each) => each.claims.length)).toEqual([0, 0, 0, 0]);
  });
});

describe('flagTotal', () => {
  it('counts each kind by its count where the scorer capped the list', () => {
    expect(flagTotal(garden)).toBe(1 + 5 + 2);
  });
});

describe('chainLine', () => {
  it('says a short chain of tasks in one line, in the order they run, one package lifted out', () => {
    const line = chainLine(['dev-root#lint', 'dev-root#lint:docs', 'dev-root#create-api-json']);

    expect(claimText(line)).toBe(
      'Its longest chain, 3 tasks one after another in dev-root: create-api-json → lint:docs → lint.',
    );
    expect(line.filter((piece) => piece.code === true).map((piece) => piece.text)).toEqual([
      'dev-root',
      'create-api-json',
      'lint:docs',
      'lint',
    ]);
  });

  it('says the tasks graph as that line where its chain stays in one package', () => {
    const tasks = graphViews({
      ...garden,
      tasks: {
        ...garden.tasks,
        count: { nodes: 38 },
        nodes: [{ id: 'dev-root#lint' }, { id: 'dev-root#build' }],
        chain: ['dev-root#lint', 'dev-root#build'],
      },
    }).find((each) => each.key === 'tasks');

    expect(claimText(tasks?.line ?? [])).toBe(
      'Its longest chain, 2 tasks one after another in dev-root: build → lint.',
    );
  });
});
