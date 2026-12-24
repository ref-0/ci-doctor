import { base, merge } from '@ref0/workspace/lint/config';
import { antiSlop, antiSlopEffect, generic, t3code } from '@ref0/workspace/lint/plugins';
import { defaultExclude, defineConfig, type UserConfig } from 'vite-plus';

// Vitest runs the site's tests alone, `pnpm exec vp test run` from the root. The skills', the
// scorer's and the scripts' tests are `node --test`'s, which `scripts/check.ts` runs.
const test: NonNullable<UserConfig['test']> = {
  include: ['apps/**/*.test.ts'],
  exclude: [...defaultExclude, '**/dist/**', '**/.cloudflare/**'],
};
if (process.env.CI === undefined) test.maxWorkers = 4;

// The shared format and lint settings from `@ref0/workspace`, and `vp staged`'s, which the
// pre-commit hook runs: `vp fmt` on the staged files.
export default defineConfig({
  // The excerpts are generated word for word from the guide, and the site's `*.gen.ts` files by
  // TanStack Router, so formatting one makes it stale.
  fmt: {
    ...base.fmt,
    ignorePatterns: [
      ...base.fmt.ignorePatterns,
      'skills/ci-doctor/references/excerpts/**',
      '**/*.gen.ts',
    ],
  },
  // The shared rules name each of these plugins' rules, so each repo registers them. The site
  // imports only these of @ref0/ui's entries: its pages, not the kit's blocks, charts or cast.
  lint: merge(base.lint, {
    jsPlugins: [antiSlop, antiSlopEffect, t3code, generic],
    overrides: [
      {
        files: ['apps/site/**'],
        rules: {
          'no-restricted-imports': [
            'error',
            {
              patterns: [
                {
                  group: [
                    '@ref0/ui/*',
                    ...['brand', 'code', 'hooks', 'icons', 'inspect', 'lib'].map(
                      (entry) => `!@ref0/ui/${entry}`,
                    ),
                  ],
                  message:
                    "The site imports @ref0/ui's ., brand, code, hooks, icons, inspect and lib entries alone.",
                },
              ],
            },
          ],
        },
      },
      {
        files: ['apps/site/**/*.ts', 'apps/site/**/*.tsx', 'apps/site/**/*.mts'],
        excludeFiles: [
          '**/*.test.ts',
          '**/*.test.tsx',
          '**/*.test-d.ts',
          '**/test/**',
          '**/testing/**',
          '**/*.gen.ts',
        ],
        rules: { 'ref0-generic/no-inline-types': 'error' },
      },
    ],
  }),
  // `vp fmt` alone, not `base.staged`'s `vp check --fix`: the repo's lint errors that `--fix` can't
  // fix would refuse commits. A commit of only files fmt ignores, such as `.agents/`'s, has nothing
  // to format, and passes.
  staged: { '*': 'vp fmt --no-error-on-unmatched-pattern' },
  test,
});
