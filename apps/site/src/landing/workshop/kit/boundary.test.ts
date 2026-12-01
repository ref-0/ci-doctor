import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { type ESTree, parseSync, Visitor } from 'vite';
import { describe, expect, it } from 'vite-plus/test';

/** The workshop's folder, whose root is the composition. */
const workshop = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * Each layer under the composition: its folder, and the folders it may import from besides
 * three.js. The kit draws, moves and sounds with no idea of the scene; the models build what the
 * scene shows from the kit, told where it stands.
 */
const layers: ReadonlyArray<{ readonly folder: string; readonly reads: ReadonlyArray<string> }> = [
  { folder: 'kit', reads: ['kit'] },
  { folder: 'models', reads: ['kit', 'models'] },
];

/** What an import names when it isn't a plain string: a module worked out as the code runs. */
const computed = '<computed>';

/** A module named by a quoted string or a plain template, else `computed`. */
const textOf = (node: ESTree.Expression | ESTree.SpreadElement | undefined) => {
  const quoted = node?.type === 'Literal' && /^['"]/.test(node.raw ?? '');
  if (quoted) return String(node.value);

  if (node?.type === 'TemplateLiteral' && node.expressions.length === 0)
    return node.quasis[0]?.value.cooked ?? computed;

  return computed;
};

/**
 * Every module a file's code loads, read from its syntax, not its text: static imports and
 * re-exports, type imports, side-effect imports, `import()`, `import x = require()` and
 * `require()`. Comments and strings load nothing.
 */
const importsOf = (path: string, code: string) => {
  const parsed = parseSync(path, code);
  const [error] = parsed.errors;
  if (error !== undefined) throw new Error(`Couldn't read ${path}: ${error.message}`);

  const found: Array<string> = [];
  new Visitor({
    ImportDeclaration: (node) => found.push(node.source.value),
    ExportAllDeclaration: (node) => found.push(node.source.value),
    ExportNamedDeclaration: (node) => {
      if (node.source !== null) found.push(node.source.value);
    },
    ImportExpression: (node) => found.push(textOf(node.source)),
    TSImportType: (node) => found.push(node.source.value),
    TSExternalModuleReference: (node) => found.push(node.expression.value),
    CallExpression: (node) => {
      if (node.callee.type === 'Identifier' && node.callee.name === 'require')
        found.push(textOf(node.arguments[0]));
    },
  }).visit(parsed.program);

  return found;
};

/** The modules a test may load besides its layer's: its runner, the parser, and Node's own. */
const testTools = (specifier: string) =>
  specifier === 'vite-plus/test' || specifier === 'vite' || specifier.startsWith('node:');

/**
 * Whether the file at `path`, from the workshop's folder, may import `specifier`: three.js, or a
 * module in a folder its layer reads; and, for a test, its tools.
 */
const allowed = (path: string, reads: ReadonlyArray<string>, specifier: string) => {
  if (specifier === 'three' || specifier.startsWith('three/')) return true;

  if (path.endsWith('.test.ts') && testTools(specifier)) return true;

  if (!specifier.startsWith('.')) return false;

  const target = relative(workshop, resolve(workshop, dirname(path), specifier));

  return reads.some((read) => target.startsWith(`${read}/`));
};

/** Each import across the boundary in files of a layer that reads `reads`, as `file: import`, each file by its path from the workshop's folder. */
const crossingsIn = (
  reads: ReadonlyArray<string>,
  files: ReadonlyArray<readonly [string, string]>,
) =>
  files.flatMap(([path, code]) =>
    importsOf(path, code)
      .filter((specifier) => !allowed(path, reads, specifier))
      .map((specifier) => `${path}: ${specifier}`),
  );

/** Every TypeScript file in a folder and its subfolders, by its path from `root`, the workshop's folder unless told, with its code. */
const filesIn = (folder: string, root = workshop): ReadonlyArray<readonly [string, string]> =>
  readdirSync(join(root, folder), { withFileTypes: true }).flatMap((entry) => {
    const path = `${folder}/${entry.name}`;
    if (entry.isDirectory()) return filesIn(path, root);

    return entry.name.endsWith('.ts')
      ? [[path, readFileSync(join(root, path), 'utf8')] as const]
      : [];
  });

describe("the workshop's layers", () => {
  it.each(layers)('keeps $folder/ to three.js and what it may read', ({ folder, reads }) => {
    expect(crossingsIn(reads, filesIn(folder))).toEqual([]);
  });

  it('reads every file of a layer, this test among the kit', () => {
    expect(filesIn('kit').map(([path]) => path)).toContain('kit/boundary.test.ts');
    expect(filesIn('models').map(([path]) => path)).toContain('models/robot-model.ts');
  });

  it("reads the TypeScript in a layer's subfolders, however deep, and nothing else", () => {
    const root = mkdtempSync(join(tmpdir(), 'layers-'));

    try {
      mkdirSync(join(root, 'kit/deep/deeper'), { recursive: true });
      writeFileSync(join(root, 'kit/top.ts'), "import '../layout';");
      writeFileSync(join(root, 'kit/deep/mid.ts'), '');
      writeFileSync(join(root, 'kit/deep/deeper/low.ts'), "import '../../../world';");
      writeFileSync(join(root, 'kit/deep/notes.md'), "import '../layout';");

      const files = filesIn('kit', root);

      expect(files.map(([path]) => path).toSorted()).toEqual([
        'kit/deep/deeper/low.ts',
        'kit/deep/mid.ts',
        'kit/top.ts',
      ]);
      expect(crossingsIn(['kit'], files).toSorted()).toEqual([
        'kit/deep/deeper/low.ts: ../../../world',
        'kit/top.ts: ../layout',
      ]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('names each file and import that crosses, however it loads', () => {
    const code = [
      "import { bench } from '../layout';",
      "import '../story';",
      "import/* a gap */type { Robot } from '../world';",
      "import { icons } from '@ref0/ui/icons';",
      "export { sun } from '../room-model';",
      "export * from '../upgrades';",
      "import hearing = require('../hearing');",
      "const limbo = require('../limbo');",
      'const model = () => import(`../models/robot-model`, {});',
      'const scene = (name: string) => import(`../${name}`);',
      "type Hauler = typeof import('../hauler');",
      "import { Vector3 } from 'three';",
      "import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';",
      "import { canvasOf } from './drawings';",
      "import { describe } from 'vite-plus/test';",
      "const said = `import '../uses'`; // import '../slow-time'",
    ].join('\n');
    const nested = [
      "import { bench } from '../../layout';",
      "import { canvasOf } from '../drawings';",
    ].join('\n');

    expect(
      crossingsIn(
        ['kit'],
        [
          ['kit/made-up.ts', code],
          ['kit/deep/nested.ts', nested],
        ],
      ),
    ).toEqual([
      'kit/made-up.ts: ../layout',
      'kit/made-up.ts: ../story',
      'kit/made-up.ts: ../world',
      'kit/made-up.ts: @ref0/ui/icons',
      'kit/made-up.ts: ../room-model',
      'kit/made-up.ts: ../upgrades',
      'kit/made-up.ts: ../hearing',
      'kit/made-up.ts: ../limbo',
      'kit/made-up.ts: ../models/robot-model',
      `kit/made-up.ts: ${computed}`,
      'kit/made-up.ts: ../hauler',
      'kit/made-up.ts: vite-plus/test',
      'kit/deep/nested.ts: ../../layout',
    ]);
  });
});
