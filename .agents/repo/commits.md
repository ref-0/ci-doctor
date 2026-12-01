# ref-0/ci-doctor's commit messages

Every commit, and every pull request's title, starts `type(scope): subject`, or `type: subject` for a change across the repo. The types are every ref-0 repo's, as `@ref0/workspace`'s README lists them: `feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `build`, `ci`, `chore` and `revert`. A release's pull request is `chore: release <version>`.

| Scope    | Names                                                                              |
| -------- | ---------------------------------------------------------------------------------- |
| `skills` | `skills/`, the skills the plugin ships                                             |
| `scorer` | `scorer/`, `@ref0/ci-doctor`                                                       |
| `site` | `apps/site/`, the site at ci-doctor.ref0.dev, Worker `ci-doctor-site` |
| `guide`  | `docs/`, the guide, and `scripts/site/`, which builds it into Worker `ci-doctor-guide`, behind the site's `/llms.txt` |
| `evals`  | `evals/`                                                                           |
| `plugin` | the plugin's manifests: `plugin.json` and `.claude-plugin/`, `.codex-plugin/` and `.cursor-plugin/` |
| `ci`     | `.github/` and the scripts only CI runs                                            |
| `docs`   | the README, the CHANGELOG and `.agents/`                                           |

The root `package.json` names the scopes, as `"ref0-workspace"."commitScopes"`.

## Where it's checked

| When                | What checks it                                                                                                                                                                                 |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Each commit         | `.vite-hooks/commit-msg` runs `ref0-workspace commit-message` on the message. The root `prepare` script installs it, as `pnpm install` runs it. A commit may also carry git's own merge, autosquash and revert subjects. |
| Each pull request   | [`title.yml`](../../.github/workflows/title.yml) runs `ref0-workspace commit-message --title` on the title, on `opened`, `edited`, `synchronize` and `reopened`. A title takes none of git's own subjects, since it becomes main's. |
