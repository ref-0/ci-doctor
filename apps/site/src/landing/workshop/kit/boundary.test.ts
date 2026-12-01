import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vite-plus/test';

/** The workshop's folder, whose root is the composition. */
const workshop = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Each layer under the composition: its folder, and the folders it may import from besides
 * three.js. The kit draws, moves and sounds with no idea of the scene.
 */
const layers: ReadonlyArray<{ readonly folder: string; readonly reads: ReadonlyArray<string> }> = [
  { folder: 'kit', reads: ['kit'] },
];

/** Every module a file's code imports: statically, for its side effects, dynamically, or re-exported. */
const importsOf = (code: string) => {
  const bare = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const found = [
    ...bare.matchAll(/(?:^|[\s;])(?:import|export)\b[^'";]*?\bfrom\s*['"]([^'"]+)['"]/gm),
    ...bare.matchAll(/(?:^|[\s;])import\s*['"]([^'"]+)['"]/gm),
    ...bare.matchAll(/\bimport\s*\(\s*['"]([^'"]+)['"]\s*\)/g),
  ];

  return found.map((match) => match[1] ?? '');
};

/**
 * Whether a file in `folder` may import `specifier`: three.js, or a module in a folder its layer
 * reads; and, for a test, the test runner and Node's own modules.
 */
const allowed = (
  folder: string,
  reads: ReadonlyArray<string>,
  specifier: string,
  test: boolean,
) => {
  if (specifier === 'three' || specifier.startsWith('three/')) return true;

  if (test && (specifier === 'vite-plus/test' || specifier.startsWith('node:'))) return true;

  if (!specifier.startsWith('.')) return false;

  const target = relative(workshop, resolve(workshop, folder, specifier));

  return reads.some((read) => target.startsWith(`${read}/`));
};

/** Each import across the boundary in a layer's files, as `file: import`. */
const crossingsIn = (
  folder: string,
  reads: ReadonlyArray<string>,
  files: ReadonlyArray<readonly [string, string]>,
) =>
  files.flatMap(([name, code]) =>
    importsOf(code)
      .filter((specifier) => !allowed(folder, reads, specifier, name.endsWith('.test.ts')))
      .map((specifier) => `${folder}/${name}: ${specifier}`),
  );

/** This file, which holds the rule's examples as text. */
const itself = 'kit/boundary.test.ts';

/** A layer's files, by name, with their code. */
const filesIn = (folder: string) =>
  readdirSync(join(workshop, folder))
    .filter((name) => name.endsWith('.ts') && `${folder}/${name}` !== itself)
    .map((name) => [name, readFileSync(join(workshop, folder, name), 'utf8')] as const);

describe("the workshop's layers", () => {
  it.each(layers)('keeps $folder/ to three.js and what it may read', ({ folder, reads }) => {
    const files = filesIn(folder);

    expect(files.length).toBeGreaterThan(0);
    expect(crossingsIn(folder, reads, files)).toEqual([]);
  });

  it('names each file and import that crosses, the scene, a page package or a model', () => {
    const code = [
      "import { bench } from '../layout';",
      "import '../story';",
      "import type { Robot } from '../world';",
      "import { icons } from '@ref0/ui/icons';",
      "const model = () => import('../models/robot-model');",
      "export { sun } from '../room-model';",
      "import { Vector3 } from 'three';",
      "import { canvasOf } from './drawings';",
      "import { describe } from 'vite-plus/test';",
    ].join('\n');

    expect(crossingsIn('kit', ['kit'], [['made-up.ts', code]])).toEqual([
      'kit/made-up.ts: ../layout',
      'kit/made-up.ts: ../world',
      'kit/made-up.ts: @ref0/ui/icons',
      'kit/made-up.ts: ../room-model',
      'kit/made-up.ts: vite-plus/test',
      'kit/made-up.ts: ../story',
      'kit/made-up.ts: ../models/robot-model',
    ]);
  });
});
