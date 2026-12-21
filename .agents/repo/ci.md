# ref-0/ci-doctor's CI and deploys

What runs on a pull request and a merge to `main`, and what deploys where.

## Workflows

| Workflow                                         | Runs on                                                                                            | What it does                                                                                                                                                     |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`ci.yml`](../../.github/workflows/ci.yml)           | Every pull request into `main`, and every push to it | The site's format and lint, types, env types, tests and build, in one job on `ubuntu-latest`, when the change touches `apps/site/`, the scorer's runner catalogue, which the site's runners pages read, or a root file the site reads; otherwise that job skips. `CI result` reports on every pull request, and is the job to require |
| [`release.yml`](../../.github/workflows/release.yml) | Every pull request into `main`, and every push to it                                                | On a release's pull request and its merge, the build checks, the scorer's tests and a dry-run publish; on the merge, publishes `@ref0/ci-doctor` to npm and tags it. On any other pull request or push it finds the version tagged and skips them, so `node scripts/check.ts` before pushing is what checks the skills and the scorer |
| [`title.yml`](../../.github/workflows/title.yml)     | A pull request's title                                                                              | Checks it against [`commits.md`](commits.md)                                                                                                                     |
| [`runnersbench.yml`](../../.github/workflows/runnersbench.yml) | Mondays at 06:17 UTC, or by hand | Copies runnersbench's newest medians into the site's runner catalogue with `refresh.ts`, runs the site's tests, and opens or updates a pull request from `runnersbench/refresh` saying whether they passed. It opens an issue, once, for each provider runnersbench measures that the catalogue doesn't hold, which the copy leaves out, each measured label it gives no price, and each price more than 5% apart from runnersbench's. A pull request it opens runs no other workflow; GitHub Actions must be allowed to create pull requests in the repo's settings |

ci-doctor is public, so its workflows are written out here: they call no private repo's workflow or action.

## The site's deploy

Cloudflare's Workers Builds deploys Worker `ci-doctor-site`, `apps/site/`, from this repo. GitHub runs no deploy. Its settings, in the Worker's Settings, Builds:

| Setting           | Value                                                                    |
| ----------------- | ------------------------------------------------------------------------ |
| Repository        | `ref-0/ci-doctor`                                                        |
| Production branch | `main`                                                                   |
| Other branches    | No builds                                                                |
| Root directory    | `/`                                                                      |
| Build command     | `pnpm --filter @ref0/ci-doctor-site build`                               |
| Deploy command    | `pnpm --filter @ref0/ci-doctor-site exec cf deploy --prebuilt`           |
| Build watch paths | `apps/site/*`, `scorer/src/*`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` and `tsconfig.base.json` |
| Build variables   | `NODE_VERSION` `24.22.3`, and `PNPM_VERSION` `12.30.1`, which moves with the root `package.json`'s `packageManager` |

The deploy keeps the Worker's name, domain, D1, R2 and `GUIDE` binding, all from `apps/site/cloudflare.config.ts`. Workers Builds doesn't migrate D1: before a change that reads a new file in `apps/site/migrations/` merges, apply it with `pnpm exec cf d1 migrations apply <the database's id, in that config> --dir migrations`, from `apps/site/`.

With `main` alone built, a branch has no preview. Check one by hand: `pnpm --filter @ref0/ci-doctor-site build`, then `pnpm --filter @ref0/ci-doctor-site exec vp preview`.

Worker `ci-doctor-guide`, behind the site's `/llms.txt`, is built from `scripts/site/`, as its README says.
