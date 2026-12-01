# ref-0/ci-doctor's CI and deploys

What runs on a pull request and a merge to `main`, and what deploys where.

## Workflows

| Workflow                                         | Runs on                                                                                            | What it does                                                                                                                                                     |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`ci.yml`](../../.github/workflows/ci.yml)           | A pull request into `main`, or a push to it, that changes `apps/site/` or a root file the site reads | The site's format and lint, types, env types, tests and build, in one job on `ubuntu-latest`. `CI result` is the job to require                                   |
| [`release.yml`](../../.github/workflows/release.yml) | Every pull request into `main`, and every push to it                                                | The build checks and the scorer's tests; on a release's merge, publishes `@ref0/ci-doctor` to npm and tags it                                                    |
| [`title.yml`](../../.github/workflows/title.yml)     | A pull request's title                                                                              | Checks it against [`commits.md`](commits.md)                                                                                                                     |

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
| Deploy command    | `pnpm --filter @ref0/ci-doctor-site exec wrangler deploy`                |
| Build watch paths | `apps/site/*`, `pnpm-lock.yaml` and `pnpm-workspace.yaml`                |

The deploy keeps the Worker's name, domain, D1, R2 and `GUIDE` binding, all from `apps/site/wrangler.jsonc`. Workers Builds doesn't migrate D1: before a change that reads a new file in `apps/site/migrations/` merges, apply it with `wrangler d1 migrations apply ci-doctor-site --remote`, from `apps/site/`.

With `main` alone built, a branch has no preview. Check one by hand: `pnpm --filter @ref0/ci-doctor-site build`, then `pnpm --filter @ref0/ci-doctor-site exec wrangler dev`.

Worker `ci-doctor-guide`, behind the site's `/llms.txt`, is built from `scripts/site/`, as its README says.
