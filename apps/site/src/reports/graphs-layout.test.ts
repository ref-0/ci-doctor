import { describe, expect, it } from 'vite-plus/test';

import type { PackagesGraph } from './graphs-data';
import {
  cpusOf,
  cut,
  entryLabel,
  exportsList,
  jobsFigure,
  packageLabel,
  packagesFigure,
  sharedPrefix,
  tasksFigure,
  tasksWorthDrawing,
} from './graphs-layout';

/** mo/kiln's packages: a hub most depend on, a chain three deep, and a cycle at the bottom. */
const kiln: PackagesGraph = {
  count: { nodes: 40, edges: 9 },
  nodes: [
    { id: '@mo/app', depth: 3, dependents: 0 },
    { id: '@mo/web', depth: 2, dependents: 1 },
    { id: '@mo/ui', depth: 1, dependents: 30 },
    { id: '@mo/glaze', depth: 0, dependents: 12 },
    { id: '@mo/clay', depth: 0, dependents: 12 },
    { id: '@mo/tools', depth: 0, dependents: 2 },
    { id: '@mo/docs', depth: 0, dependents: 1 },
    { id: 'apps/site/package.json', depth: 0, dependents: 0 },
  ],
  edges: [
    { from: '@mo/app', to: '@mo/web' },
    { from: '@mo/web', to: '@mo/ui' },
    { from: '@mo/ui', to: '@mo/glaze' },
    { from: '@mo/glaze', to: '@mo/clay' },
    { from: '@mo/clay', to: '@mo/glaze' },
  ],
  chain: ['@mo/app', '@mo/web', '@mo/ui', '@mo/glaze'],
  flags: [{ kind: 'package-cycle', subject: '@mo/glaze ↔ @mo/clay' }],
};

describe('packagesFigure', () => {
  it('draws the chain, the cycle and the hubs as boxes, what depends on none on top', () => {
    const figure = packagesFigure(kiln);
    const at = new Map(figure?.boxes.map((box) => [box.id, box]));

    expect(figure?.of).toBe(40);
    expect(at.get('@mo/glaze')?.row).toBeLessThan(at.get('@mo/ui')?.row ?? 0);
    expect(at.get('@mo/ui')?.row).toBeLessThan(at.get('@mo/app')?.row ?? 0);
    expect(at.get('@mo/clay')?.flagged).toBe(true);
    expect(at.get('@mo/web')?.onChain).toBe(true);
    expect(at.get('@mo/ui')).toMatchObject({ name: 'ui', meta: '30\u00a0dependents' });
  });

  it('gives a row a second line where a name runs past the 16 characters a line holds', () => {
    const named = (name: string) =>
      packagesFigure({
        nodes: [
          { id: name, depth: 0 },
          { id: 'soil', depth: 0 },
        ],
      })?.rowHeight;

    expect(named('a'.repeat(16))).toBe(60);
    expect(named('a'.repeat(17))).toBe(78);
  });

  it('keeps a row to its room, the chain taking its place first', () => {
    const figure = packagesFigure(kiln, { perRow: 1, limit: 15 });

    expect(figure?.boxes.filter((box) => box.row === 0).map((box) => box.id)).toEqual([
      '@mo/glaze',
    ]);
  });

  it('draws the chain’s links on the chain and the cycle’s both ways, from what’s needed', () => {
    const figure = packagesFigure(kiln);
    const links = figure?.links ?? [];

    expect(links.find((link) => link.from === '@mo/ui' && link.to === '@mo/web')?.onChain).toBe(
      true,
    );
    expect(figure?.arrows.flatMap((arrow) => (arrow.up ? [arrow.to] : [])).toSorted()).toEqual([
      '@mo/clay',
      '@mo/glaze',
    ]);
  });

  it('draws a link past a row only in words, under the box it leads to', () => {
    const figure = packagesFigure({
      ...kiln,
      edges: [...(kiln.edges ?? []), { from: '@mo/web', to: '@mo/tools' }],
    });
    const web = figure?.boxes.find((box) => box.id === '@mo/web');

    expect(figure?.links.some((link) => link.from === '@mo/tools')).toBe(false);
    expect(figure?.unlinked).toBe(1);
    expect(web?.after.toSorted()).toEqual(['tools', 'ui']);
  });

  it('draws nothing for one package, or none read', () => {
    expect(packagesFigure({ nodes: [{ id: '@mo/app' }] })).toBeUndefined();
    expect(packagesFigure(undefined)).toBeUndefined();
  });

  it('keeps every box in the grid’s columns, none on another', () => {
    const boxes = packagesFigure(kiln)?.boxes ?? [];
    const places = boxes.map((box) => `${box.row}:${box.column}`);

    expect(boxes.length).toBeGreaterThan(4);
    expect(boxes.every((box) => box.column >= 0 && box.column < 4)).toBe(true);
    expect(new Set(places).size).toBe(places.length);
  });
});

describe('tasksFigure', () => {
  const tasks = {
    count: { nodes: 300 },
    nodes: [
      { id: '@pip/garden#test', depth: 2 },
      { id: '@pip/garden#build', depth: 1 },
      { id: '@pip/soil#build', depth: 0 },
    ],
    edges: [
      { from: '@pip/garden#test', to: '@pip/garden#build' },
      { from: '@pip/garden#build', to: '@pip/soil#build' },
    ],
    chain: ['@pip/garden#test', '@pip/garden#build', '@pip/soil#build'],
  };

  it('draws a chain three tasks deep across packages, saying how many need each task', () => {
    const figure = tasksFigure(tasks);

    expect(tasksWorthDrawing(tasks)).toBe(true);
    expect(figure?.of).toBe(300);
    expect(figure?.boxes.find((box) => box.id === '@pip/soil#build')).toMatchObject({
      name: 'soil#build',
      meta: '1\u00a0dependent task',
      row: 0,
      onChain: true,
    });
  });

  it('leaves a chain in one package, or a short one, to a line of words', () => {
    const one = {
      nodes: [
        { id: 'dev-root#lint', depth: 2 },
        { id: 'dev-root#lint:docs', depth: 1 },
        { id: 'dev-root#create-api-json', depth: 0 },
      ],
      chain: ['dev-root#lint', 'dev-root#lint:docs', 'dev-root#create-api-json'],
    };

    expect(tasksFigure(one)).toBeUndefined();
    expect(tasksWorthDrawing({ ...tasks, chain: tasks.chain.slice(0, 2) })).toBe(false);
  });
});

describe('sharedPrefix', () => {
  it('lifts what every name starts with, up to a separator, where something is left', () => {
    expect(sharedPrefix(['dev-root#lint', 'dev-root#lint:docs'])).toBe('dev-root#');
    expect(sharedPrefix(['garden#test', 'soil#build'])).toBe('');
    expect(sharedPrefix(['dev-root#lint'])).toBe('');
  });
});

describe('jobsFigure', () => {
  /** A run like electron's: setup, a build, its matrix of tests, and a job that ends the run. */
  const run = {
    count: { nodes: 6 },
    nodes: [
      { id: 'setup', workMin: 0.2, blockedMin: 0, queueMin: 0 },
      {
        id: 'macos / build / build',
        needs: ['setup'],
        workMin: 23.5,
        blockedMin: 0.2,
        queueMin: 1.5,
      },
      ...[1, 2, 3].map((leg) => ({
        id: `macos / test / test (darwin, ${leg})`,
        needs: ['macos/build@macos'],
        workMin: 20 + leg,
        blockedMin: 23.7,
        queueMin: 2,
      })),
      { id: 'Completed', needs: ['setup', 'macos'], workMin: 0.1, blockedMin: 46.7 },
    ],
    chain: ['setup', 'macos / build / build', 'macos / test / test (darwin, 3)', 'Completed'],
    pathMinP50: 46.8,
    flags: [{ kind: 'setup-in-path', subject: 'setup → …' }],
  };

  it('lays the jobs out top down, the matrix folded, a job under a minute at an end left out', () => {
    const figure = jobsFigure(run);
    const row = Object.fromEntries(figure?.boxes.map((box) => [box.name, box.row]) ?? []);
    const tests = figure?.boxes.find((box) => box.count === 3);

    expect(row).toEqual({ 'macos / build': 0, 'macos / test (darwin)': 1 });
    expect(figure?.left).toEqual(['setup', 'Completed']);
    expect(tests).toMatchObject({ meta: 'up to 23 minutes', aside: '2 queued', onChain: true });
    expect(figure?.boxes.find((box) => box.row === 0)).toMatchObject({
      meta: '23.5 minutes',
      aside: '1.5 queued',
      after: [],
    });
    expect(tests?.after).toEqual(['macos / build']);
    expect(figure).toMatchObject({ shown: 2, of: 6, folded: 6 });
  });

  it('draws the chain’s link and one arrowhead into each box', () => {
    const figure = jobsFigure(run);

    expect(figure?.links.map((link) => link.onChain)).toEqual([true]);
    expect(figure?.arrows).toHaveLength(1);
  });

  it('draws a bar of when each job ran in the wait, which the slowest leg ends', () => {
    const build = jobsFigure(run)?.boxes.find((box) => box.name === 'macos / build');
    const wait = 23.7 + 2 + 23;

    expect(build?.bar?.start).toBeCloseTo(0.2 / wait);
    expect(build?.bar?.queue).toBeCloseTo(1.5 / wait);
    expect(build?.bar?.work).toBeCloseTo(23.5 / wait);
  });

  it('folds a row past four into one more box, keeping the chain and the slowest', () => {
    const figure = jobsFigure({
      nodes: [
        { id: 'build', workMin: 5 },
        ...[
          ['lint', 2],
          ['docs', 3],
          ['types', 4],
          ['unit', 10],
          ['e2e', 8],
          ['bench', 6],
        ].map(([id, workMin]) => ({ id: `${id}`, needs: ['build'], workMin: Number(workMin) })),
      ],
      chain: ['build', 'unit'],
    });
    const more = figure?.boxes.find((box) => box.more);

    expect(figure?.boxes.filter((box) => box.row === 1).map((box) => box.name)).toEqual(
      expect.arrayContaining(['unit', 'e2e', 'bench', '3 more jobs']),
    );
    expect(more).toMatchObject({
      meta: 'up to 4 minutes',
      readout: '3 more jobs: types; docs; lint',
    });
  });

  it('flags the job a top blocker names, and draws the chain alone for an older report', () => {
    const figure = jobsFigure({
      chain: ['setup', 'E2E: Build web', 'report'],
      flags: [{ kind: 'top-blocker', subject: 'E2E: Build …' }],
    });

    expect(figure?.boxes.map((box) => [box.name, box.flagged, box.meta])).toEqual([
      ['setup', false, 'not timed'],
      ['E2E: Build web', true, 'not timed'],
      ['report', false, 'not timed'],
    ]);
    expect(jobsFigure(null)).toBeUndefined();
  });
});

describe('cpusOf', () => {
  it('gives one count where legs agree, the range where they differ, nothing where none is known', () => {
    expect(
      cpusOf([
        { id: 'a', vcpus: 4 },
        { id: 'b', vcpus: 4 },
      ]),
    ).toBe('4');
    expect(
      cpusOf([
        { id: 'a', vcpus: 4 },
        { id: 'b', vcpus: 32 },
        { id: 'c', vcpus: null },
      ]),
    ).toBe('4–32');
    expect(cpusOf([{ id: 'a' }])).toBe('');
  });
});

describe('exportsList', () => {
  it('ranks the entries that re-export a module, flagged first, with who imports each', () => {
    const list = exportsList({
      count: { nodes: 4 },
      nodes: [
        { id: '@pip/seed#./grow', reexports: 50, importedBy: { packages: 1 } },
        { id: '@pip/soil#.', reexports: 40, importedBy: { packages: null, atMost: 6 } },
        { id: '@pip/root#.', reexports: null, reexportsAtLeast: 3 },
        { id: '@pip/leaf#.', reexports: 0 },
      ],
      flags: [{ kind: 'overloaded-entry', subject: '@pip/soil#.' }],
    });

    expect(list).toMatchObject({ most: 50, barrels: 3, of: 4 });
    expect(list?.rows).toEqual([
      {
        id: '@pip/soil#.',
        label: 'soil',
        modules: 40,
        atLeast: false,
        importers: null,
        importersAtMost: 6,
        flagged: true,
      },
      {
        id: '@pip/seed#./grow',
        label: 'seed/grow',
        modules: 50,
        atLeast: false,
        importers: 1,
        importersAtMost: null,
        flagged: false,
      },
      {
        id: '@pip/root#.',
        label: 'root',
        modules: 3,
        atLeast: true,
        importers: null,
        importersAtMost: null,
        flagged: false,
      },
    ]);
  });

  it('keeps the 8 that re-export the most, a flagged one first however few it re-exports', () => {
    const modules = [5, 90, 20, 70, 10, 60, 30, 80, 40, 50];
    const list = exportsList({
      nodes: [
        ...modules.map((reexports, i) => ({ id: `@pip/bed${i}#.`, reexports })),
        { id: '@pip/root#.', reexports: 1 },
      ],
      flags: [{ kind: 'root-barrel', subject: '@pip/root#.' }],
    });

    expect(list?.rows.map((row) => row.id)).toEqual([
      '@pip/root#.',
      '@pip/bed1#.',
      '@pip/bed7#.',
      '@pip/bed3#.',
      '@pip/bed5#.',
      '@pip/bed9#.',
      '@pip/bed8#.',
      '@pip/bed6#.',
    ]);
    expect(list).toMatchObject({ most: 90, barrels: 11, of: 11 });
  });

  it('lists nothing where no entry re-exports a module', () => {
    expect(exportsList({ nodes: [{ id: '@pip/soil#.', reexports: 0 }] })).toBeUndefined();
  });
});

describe('labels', () => {
  it('drops a package’s scope, a manifest’s file and a root entry’s key', () => {
    expect(packageLabel('@mo/kiln')).toBe('kiln');
    expect(packageLabel('apps/site/package.json')).toBe('apps/site');
    expect(entryLabel('@mo/kiln#.')).toBe('kiln');
    expect(entryLabel('@mo/kiln#./fire')).toBe('kiln/fire');
  });

  it('cuts a long label at its end, its start, or its middle', () => {
    expect(cut('jetpack-webpack-config', 10)).toBe('jetpack-w…');
    expect(cut('external-connections#build-js', 12, 'start')).toBe('…ns#build-js');
    expect(cut('macos-x64 / test (darwin, 1)', 15, 'middle')).toBe('macos-x…win, 1)');
  });
});
