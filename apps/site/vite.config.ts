import { cloudflare } from '@cloudflare/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  defaultClientConditions,
  defaultServerConditions,
  defineConfig,
  type Plugin,
  type PluginOption,
  type Rolldown,
} from 'vite-plus';

// The workspace's task tooling, which keys this package's cached build by its sources
// (`lint/task-sources.ts`), loaded as the config runs: imported, it would join the package's
// program, and its pack would write declarations for it into `lint/`.
const tooling: unknown = await import(new URL('../../lint/task-sources.ts', import.meta.url).href);

// SAFETY: the module imported is lint/task-sources.ts, which exports `builtFrom` with this type.
const { builtFrom } = tooling as { builtFrom: (config: string, command: string) => string };

// TanStack Start's load-env plugin loads every environment variable, as in apps/web, and Vite+
// fingerprints each one a build loads, so a run ID that differs between runs missed the cache.
const withoutLoadEnv = (plugins: ReadonlyArray<PluginOption>): Array<PluginOption> =>
  plugins.map((plugin) =>
    Array.isArray(plugin)
      ? withoutLoadEnv(plugin)
      : plugin && 'name' in plugin && plugin.name === 'tanstack-start-core:load-env'
        ? false
        : plugin,
  );

/** This app's folder, the home's 3D scenes, which only their lazy chunks may carry, and the home route. */
const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));

const [app, workshop, homeRoute] = [
  here('.'),
  here('src/landing/workshop/'),
  here('src/routes/index.tsx'),
];

/** Whether a module is 3D code: the workshop's, or three.js. */
const threeD = (id: string) => {
  const path = id.split('?')[0] ?? id;

  return path.startsWith(workshop) || path.includes('/node_modules/three/');
};

/**
 * Fails the build when 3D code would load with the home page or run in the Worker: a workshop
 * module with code in it, its types having none, or three.js, in any server output, or in the
 * chunks the browser's entry and the home route's chunk import statically. The scenes' lazy
 * chunks, imported dynamically, carry it. It reads the bundle's module and import lists.
 */
const scenesStayLazy = (): Plugin => ({
  name: 'ci-doctor:scenes-stay-lazy',
  apply: 'build',
  generateBundle(_options, bundle) {
    const chunks = Object.values(bundle).filter(
      (output): output is Rolldown.OutputChunk => output.type === 'chunk',
    );
    const server = this.environment.config.consumer === 'server';
    const home = (chunk: Rolldown.OutputChunk) =>
      chunk.moduleIds.some((id) => (id.split('?')[0] ?? id) === homeRoute);
    const roots = chunks.filter((chunk) => chunk.isEntry || home(chunk));
    if (!server && !chunks.some(home))
      this.error("Couldn't find the home route's chunk to check it carries no 3D code.");

    const first = new Set<Rolldown.OutputChunk>();
    const reach = (chunk: Rolldown.OutputChunk) => {
      if (first.has(chunk)) return;

      first.add(chunk);
      chunk.imports.forEach((file) => {
        const next = bundle[file];
        if (next?.type === 'chunk') reach(next);
      });
    };

    (server ? chunks : roots).forEach(reach);

    const found = [...first].flatMap((chunk) =>
      Object.entries(chunk.modules)
        .filter(([id, module]) => module.renderedLength > 0 && threeD(id))
        .map(([id]) => `${relative(app, id)} in ${chunk.fileName}`),
    );
    if (found.length === 0) return;

    const where = server ? "the Worker's build" : "the home page's first load";
    this.error(
      `3D code is in ${where}; import the workshop's modules only through the scenes' dynamic imports, or as types:\n${found.join('\n')}`,
    );
  },
});

export default defineConfig({
  plugins: [
    cloudflare({ viteEnvironment: { name: 'ssr' } }),
    withoutLoadEnv(tanstackStart()),
    react(),
    tailwindcss(),
    scenesStayLazy(),
  ],
  // Read workspace packages from source, as TypeScript does, in the browser and in the Worker.
  resolve: { conditions: ['@ref0/source', ...defaultClientConditions] },
  environments: {
    ssr: {
      resolve: { conditions: ['@ref0/source', 'workerd', 'worker', ...defaultServerConditions] },
    },
  },
  // @ref0/ui's tokens set each role once with light-dark(), as apps/web says, so the CSS targets
  // browsers that have it. The favicons are the brand kit's, served at the root.
  publicDir: '../../brand/kit/favicon',
  build: { cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'] },
  server: { port: 5194, strictPort: true },
  run: {
    tasks: {
      'build:cached': {
        command: builtFrom(import.meta.url, 'node node_modules/vite-plus/bin/vp build'),
        cache: {
          input: [
            'src/**',
            '!src/**/*.test.*',
            'package.json',
            'tsconfig.json',
            'vite.config.ts',
            'wrangler.jsonc',
            { pattern: 'brand/kit/favicon/**', base: 'workspace' },
            { pattern: 'packages/ui/src/**', base: 'workspace' },
            { pattern: '!packages/ui/src/**/*.test.*', base: 'workspace' },
            { pattern: 'packages/ui/package.json', base: 'workspace' },
            { pattern: 'packages/ui/tsconfig.json', base: 'workspace' },
            { pattern: 'pnpm-lock.yaml', base: 'workspace' },
            { pattern: 'pnpm-workspace.yaml', base: 'workspace' },
            { pattern: 'tsconfig.base.json', base: 'workspace' },
          ],
          output: ['dist/**'],
        },
      },
    },
  },
});
