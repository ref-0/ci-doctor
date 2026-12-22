# apps/site

Worker `ci-doctor-site` serves `ci-doctor.ref0.dev` as a server-rendered TanStack Start app. Guides and skills stay on GitHub, not in this app.

## Routes

- Keep each file in `src/routes/` thin so it declares only the route path, search params, loader, `head` and page component.
- Put page code in a folder under `src/` and pass route data as props. Never import a file from `src/routes/` back into a page.
- `src/server.ts` redirects `http:` requests on `ci-doctor.ref0.dev` to `https:` with a 308 status.
- `/llms.txt` and `/llms-full.txt` come from Worker `ci-doctor-guide` through the `GUIDE` binding. `scripts/site/` builds that Worker, and `src/docs-on-github.ts` rewrites its links to GitHub.
- Keep the 308 redirects for `/docs/` and `/guide/` in `src/docs-on-github.ts` because skills, prompts and older reports still link to them.
- `src/crawl.ts` serves `/robots.txt` and `/sitemap.xml`. Update `sitemap` in `src/crawl.ts` when you add a top-level public page.

## Pages

- Build every route's `head` with `pageHead` in `src/head.ts`. It formats the title through `titled` in `src/site.ts` and aligns the description, canonical URL, Open Graph and X tags.
- A path with no page returns 404 with the `Not found` title through `rootTitle` in `src/head.ts` and `NotFound` in `src/not-found.tsx`.
- Follow the `brand` and `ui-design` skills. Use `@ref0/ui` components and tokens and `@ref0/brand` favicons at the catalog versions in `pnpm-workspace.yaml`.
- Keep the browser's first render identical to the server's. Avoid reading the clock, random values, browser locale or `localStorage` during the first render.
- Return plain serializable data from loaders, shaped for the page, with no class instances, functions or private fields.

## Scores

- Show only measured reports from the D1 binding `DB` and the R2 binding `REPORTS` in `cloudflare.config.ts`, populated by `ci-doctor-db`'s `loop/site.ts`. `/<owner>/<repo>`, its `.md` and `.json` responses, `/badge/<owner>/<repo>.svg` and the Findings tiles all read from those bindings.
- Attribute reports sent with `ci-doctor --submit` from the report JSON's `submitted` field, read by `src/reports/submitted.ts`.
- Keep the 308 redirects from `/leaderboard`, `/findings` and `/how-it-works` to `/scores`, `/scores/findings` and `/scores/how-it-works` in `src/server.ts`.
- Score routes live in `src/leaderboard/`, `src/findings/`, `src/how-it-works/`, `src/reports/`, `src/compare/` and `src/history/`. Each page's rules live in its `*-page.tsx` doc comment.

## Runners

- Do not edit provider prices, labels or feature answers in `apps/site/`. Edit them in `scorer/src/providers.ts`, `scorer/src/provider-prices.ts` and `scorer/src/provider-features.ts`, which the site reads only through `src/runners/catalogue.ts`.
- Do not hand-edit `src/runners/bench/runnersbench.ts`. Refresh runnersbench medians with `src/runners/bench/refresh.ts`, which `.github/workflows/runnersbench.yml` also runs weekly.
- Read only scored-repo counts and repo lists from D1, through `src/runners/runners-store.ts`.
- Keep each provider's logo in `src/runners/logos/` and register it in `src/runners/logos.ts`. `src/runners/logos.test.ts` fails if a provider lacks a mark or if an SVG holds scripts, handlers, outside links or embedded files.
- Keep `/runners.json` and `/runners.md` in `src/runners/runners-file.ts` in step with the runner pages.

## Home

- When you add or remove a skill in `skills/`, update both `src/landing/skills.ts` and `src/landing/workshop/upgrades.ts`. `src/landing/workshop/upgrades.test.ts` fails if they drift.
- Keep `src/landing/workshop/` and `three` out of the Worker and the home page's initial browser load. `scenesStayLazy` in `vite.config.ts` fails `build:site` if 3D code leaks in.
- Read [`src/landing/AGENTS.md`](src/landing/AGENTS.md) before you edit the home page, skills grid, score cards, checks card or quickstart prompts.

## Social cards

- `src/landing/card.ts` serves committed 1200x630 PNGs from the external card renderer. Regenerate them with `render.mjs` using `home`, `scores`, `how` and `findings`, as `src/landing/card.ts` notes.
- `src/cards/card-file.tsx` renders `/runners.png`, `/runners.png?with=` and `/runners/<id>.png` in the Worker on demand and lazy-loads `src/cards/png.ts`.

## Running it

- Run `pnpm --filter @ref0/ci-doctor-site dev` to serve the site on port 5194.
- Add `--mode workshop` to `dev` or `build` to bundle the full workshop floor and audio locally.
- `/llms.txt` and `/llms-full.txt` return 503 locally unless `ci-doctor-guide` runs beside the site. Build the guide with `node scripts/site/build.ts` and, beside the site, run `CLOUDFLARE_DEV_REGISTRY_PATH=~/.config/cloudflare/dev-registry/v5 npx wrangler dev --name ci-doctor-guide --assets dist/site`. Wrangler keeps its own registry of local Workers, and that path is the one the site reads.
- Run the root scripts `check:site`, `test:site` and `build:site` to match `.github/workflows/ci.yml`.

## Deploying

- Cloudflare Workers Builds deploys `apps/site/` on merges to `main`, as [`.agents/repo/ci.md`](../../.agents/repo/ci.md) documents.
- Other branches get no preview builds. Check a branch locally with `pnpm --filter @ref0/ci-doctor-site build` and `pnpm --filter @ref0/ci-doctor-site exec vp preview`.
- Workers Builds does not migrate D1. Before you merge a change that reads a new file in `migrations/`, run `pnpm exec cf d1 migrations apply <DB's id> --dir migrations` from `apps/site/`, with the id in `cloudflare.config.ts`.
- `cloudflare.config.ts` binds `ci-doctor.ref0.dev` as a Custom Domain in `domains`, with `workersDev` off. `ci-doctor-guide` has no domain or `workers.dev` URL and answers only through the `GUIDE` binding.
