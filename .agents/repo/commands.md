# ref-0/ci-doctor's commands

What the shared skills read for how to check and test `ref-0/ci-doctor`. Run everything from the root.

## Install

pnpm runs the root and its workspace, `apps/*`, which is the site, `apps/site/`: `pnpm install --frozen-lockfile`. The workspace's dependencies are `pnpm-workspace.yaml`'s catalog, one version each. The scorer keeps its own npm lock under `scorer/`, and so does `scripts/site/`, outside the workspace.

## Pre-push set

Before every push, from the root. The pre-push hook runs these, as the root `package.json`'s `"ref0-workspace"."prePush"` names them, each through `vp run --cache`. The scorer's own install comes first: `npm ci --prefix scorer`. When a push changes `scorer/`, `apps/site/` or a root file the site reads (`package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `vite.config.ts`), the hook also runs `test:scorer`, `check:site`, `test:site` and `build:site`, all four, since the hook takes one set of paths.

1. Format and lint: the site's, `pnpm run check:site`, whose first step is `vp check apps/site`. None of the rest of the repo's. The pre-commit hook runs `vp fmt` on the staged files, not `vp check --fix`: 1,279 lint errors outside `apps/site/` that `--fix` can't fix (measured 28 Nov) would refuse commits.
2. Types: `pnpm run check:types`, the scorer's `tsc`, and the site's in `pnpm run check:site`: its `tsc`, which also holds `env.d.ts` to the bindings in `cloudflare.config.ts`. Nothing else has a type check.
3. Type coverage: none.
4. Docs budget: `pnpm run check`, which is `node scripts/check.ts`; its step 7 checks it. `pnpm run test:docs-budget` holds that copyable script to `@ref0/workspace`'s own `docs-budget` on the cases in `scripts/docs-budget-parity.test.ts`, whose tests named "differs" list the known differences. It needs the root's install, so `check` doesn't run it; the pre-push hook does.
5. The changed tests: `pnpm run check`; its step 10 runs every test file under `skills/`, `scorer/test/` and `scripts/`. When the push touches `scorer/`, also `pnpm run test:scorer`, the scorer's build and tests. When it touches `apps/site/`, `pnpm run test:site`, the site's Vitest files, and `pnpm run build:site`, whose `scenesStayLazy` fails a build that loads the 3D workshop with the home page. One site test: `pnpm exec vp test run apps/site/src/<file>`. Vitest runs at most four workers unless `CI` is set; override it in a direct run with `--maxWorkers <n>` or `VITEST_MAX_WORKERS=<n>`; the pre-push hook passes neither.
6. Lint and size tests: none. When the push touches `.github/workflows/`, run `node --test 'scripts/budgets/**/*.test.ts'` by hand, as `ci-budgets.test.ts` asks.

Report the commands and their results with the head SHA they ran on. `REF0_SKIP_PUSH_CHECKS=1` skips the push checks, and says so.

## The site

`pnpm --filter @ref0/ci-doctor-site dev` runs it on port 5194. Workers Builds builds only `main`, so a branch has no preview: check one with `pnpm --filter @ref0/ci-doctor-site build`, then `pnpm --filter @ref0/ci-doctor-site exec vp preview`. [`ci.md`](ci.md) says how it's deployed.
