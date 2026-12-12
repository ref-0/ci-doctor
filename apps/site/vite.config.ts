import { cloudflare } from '@cloudflare/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import { tanstackStart } from '@tanstack/react-start/plugin/vite';
import react from '@vitejs/plugin-react';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin, type PluginOption, type Rolldown } from 'vite-plus';

// TanStack Start's load-env plugin loads every environment variable, and Vite+ fingerprints each
// one a build loads, so a run ID that differs between runs misses the cache.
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

/** @ref0/brand's favicon folder, as installed. */
const favicons = join(
  dirname(fileURLToPath(import.meta.resolve('@ref0/brand/package.json'))),
  'favicon',
);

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

    // A hidden button is not a release boundary. Verify the actual emitted modules, including
    // dynamic imports, so a public visit cannot fetch the floor, the radio or the stop below.
    if (!server) {
      const modules = new Set(
        chunks.flatMap((chunk) =>
          Object.entries(chunk.modules)
            .filter(([, module]) => module.renderedLength > 0)
            .map(([id]) => id.split('?')[0]),
        ),
      );
      const full = this.environment.config.mode === 'workshop';
      const entry = full ? 'scene.ts' : 'opening.ts';
      if (!modules.has(join(workshop, entry)))
        this.error(`Missing the skills shelf's lazy entry ${entry}.`);

      const excluded = full
        ? ['opening.ts']
        : ['scene.ts', 'kit/audio.ts', 'models/limbo-model.ts', 'world.ts'];

      for (const file of excluded)
        if (modules.has(join(workshop, file)))
          this.error(`Unexpected workshop module ${file} in this build.`);
    }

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
  // @ref0/ui's tokens set each role once with light-dark(), so the CSS targets browsers that have
  // it. The favicons are @ref0/brand's, served at the root.
  publicDir: favicons,
  build: { cssTarget: ['chrome123', 'edge123', 'firefox120', 'safari17.5'] },
  server: { port: 5194, strictPort: true },
});
