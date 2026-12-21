# apps/site/src/landing

Rules for the home page that the component code does not state on its own.

## Skills

- Write each skill's summary in `skills.ts` instead of copying its `SKILL.md` description. `skills.test.ts` checks that every entry links to `SKILL.md` on `main`.
- Give each skill in `skills.ts` a distinct icon from `@ref0/ui/icons`. `../findings/finding-tiles.tsx` reuses `skills` for each tile's icon and `SKILL.md` link.

## Workshop

- Load the 3D scene only after the window loads and the browser is idle, through `afterLoad` in `after-load.ts`.
- Pause the workshop through `restWorkshop` in `workshop-rest.ts` whenever a dialog covers it.

## Score cards

- `score-cards.tsx` and `score-colour.ts` port the scores social card's layout and colour scale to HTML. Update them together when the scores card design changes.
- `../score-colour.test.ts` pins the example score colours on light and dark grounds.
- Label the score numbers as an example until replaced with a measured adopter's before and after.

## Checks card

- Keep the `Example` tag visible in `checks-card.tsx` because its numbers are not measured.
- Keep row positions and header widths fixed so text updates never shift surrounding layout during playback.
- Reserve red for a failing lamp and the flaky test, and amber for slow tests.
- Compute each run's total in `checks.ts` as its critical path end, not the sum of its job durations.
- Keep all steps and holds under `prefers-reduced-motion`, without movement.

## Quickstart and score commands

- Keep each agent's prompt in `quickstart.ts` aligned with the install steps in the root `README.md` at the release tag that the `quickstarts` doc comment names, not with `main`. When a release changes those steps, update the prompts, that tag and `quickstart.test.ts` together.
- Test the npm, pnpm and Bun commands in `scoreCommands` in `quickstart.ts` against the published `@ref0/ci-doctor` release when you change them.
- Keep `defaultAgent` as `claude-code` and `defaultPackageManager` as `npm` for the server and first-visit renders. Apply `localStorage` picks only after hydration through `useKeptPick` in `picker.tsx`.
- `../leaderboard/leaderboard-page.tsx` reuses `ScoreCommand` from `score-command.tsx` and `RepoField` from `repo-field.tsx`. Check `/scores` when you change either.
