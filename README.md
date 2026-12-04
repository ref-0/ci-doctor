<h1>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg" />
    <img alt="ref0 ci-doctor" src="assets/logo-light.svg" />
  </picture>
</h1>

Make CI faster and cost less, without weakening your tests. ci-doctor pairs a local GitHub Actions scorer with 14 skills your coding agents use to measure, fix and maintain CI.

It's what we learned taking CI in two monorepos of over 1M lines each to a median of about 3 minutes ([how we got here](docs/pages/19-how-we-got-here.md)). We folded in research shared on X, what measuring 219 public repos showed ([ci-doctor-db](https://github.com/ref-0/ci-doctor-db)) and OpenAI's [Maintaining software with the GPT-6 family](https://developers.openai.com/blog/maintaining-software-with-the-gpt-6-family), which took their CI's median from about 10 minutes to 4.5.

## AI Quickstart

Paste this prompt into your coding agent from your repo's root. It installs the skills for your agent and starts a CI improvement plan:

```text
Install the ci-doctor skills using one method. In Claude Code, run `claude plugin marketplace add ref-0/ci-doctor`, then `claude plugin install ci-doctor@ref0`, and start a new session or run `/reload-plugins`. In Codex, run `codex plugin marketplace add ref-0/ci-doctor`, then `codex plugin add ci-doctor@ref0`, and start a new session. In VS Code or Cursor, install `https://github.com/ref-0/ci-doctor` as a plugin from source. For another agent, run `npx skills add https://github.com/ref-0/ci-doctor` and select the agent. Then use the ci-doctor skill to start its plan for this repo.
```

To try it without installing anything, paste this instead:

```text
Clone https://github.com/ref-0/ci-doctor.git into a folder outside this repo, check out its newest release tag, read its skills/ci-doctor/SKILL.md, and follow it for this repo, starting at the beginning.
```

Already have a score from `npx @ref0/ci-doctor` or [ci-doctor.ref0.dev](https://ci-doctor.ref0.dev)? Append `Start from this CI report:` and paste the `<ci-report>` block after either prompt.

**Read-only until you approve.** Your agent maps your stack, measures your CI's median and p90, and writes a plan for you to review. Nothing installs, runs tests, triggers CI, sets up accounts or adds schedules until you say yes.

## Score your CI

> [!NOTE]
> **Experimental.** Scores may change as the scoring and the data behind it do.

Run the scorer from any GitHub repo checkout (needs Node 24+ and `gh` signed in):

```sh
npx @ref0/ci-doctor
```

It reads your GitHub Actions history locally through `gh`, scores your CI from 0 to 100, lists what to fix first and prints a `<ci-report>` block you can hand to an agent. You can also browse public scores at [ci-doctor.ref0.dev](https://ci-doctor.ref0.dev).

## Compare runners

[ci-doctor.ref0.dev/runners](https://ci-doctor.ref0.dev/runners) compares GitHub Actions runner providers side by side:

- **Pricing & features:** per-minute prices, billing, platforms, caching and agent tooling.
- **Benchmarks:** queue time, CPU, memory, disk, network, package installs, cache save and restore, and Docker builds, each ranked across providers.

Each provider has its own page. To pick a runner size or provider for your repo, use the [`ci-runners`](skills/ci-runners/SKILL.md) skill.

## Skills

| Skill                                                    | Use it for                                                                              |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [`ci-doctor`](skills/ci-doctor/SKILL.md)                 | The full plan (measure CI, write a plan, work through it) and triaging failed PR checks |
| [`ci-runners`](skills/ci-runners/SKILL.md)               | High bills or runner queues: runner size, shards, spend caps and providers              |
| [`blacksmith`](skills/blacksmith/SKILL.md)               | Running on Blacksmith, or moving there                                                  |
| [`speed-up-tests`](skills/speed-up-tests/SKILL.md)       | Slow tests: find what they wait on without proving less                                 |
| [`cache-ci`](skills/cache-ci/SKILL.md)                   | Slow installs and caches that miss                                                      |
| [`optimize-graphs`](skills/optimize-graphs/SKILL.md)     | Edits that rerun most of the workspace                                                  |
| [`fix-flaky-test`](skills/fix-flaky-test/SKILL.md)       | Tests that fail sometimes or pass only on retry                                         |
| [`ci-workflows`](skills/ci-workflows/SKILL.md)           | Editing workflows without slowing CI or raising cost                                    |
| [`test-audit`](skills/test-audit/SKILL.md)               | Weak tests and duplicate coverage                                                       |
| [`proof-tiers`](skills/proof-tiers/SKILL.md)             | Model checks and property tests that stay honest                                        |
| [`prove-it`](skills/prove-it/SKILL.md)                   | Checking a claim that something got faster, costs less or is fixed                      |
| [`review-gate`](skills/review-gate/SKILL.md)             | Reviewing a PR while it's a draft                                                       |
| [`ci-merge-workflow`](skills/ci-merge-workflow/SKILL.md) | Taking a PR from draft to merged on one CI run                                          |
| [`agent-knowledge`](skills/agent-knowledge/SKILL.md)     | Keeping `AGENTS.md`, `CLAUDE.md` and skills current                                     |

## Installation

Prefer to let your agent install it? Paste the first prompt in [AI Quickstart](#ai-quickstart), or run `npx @ref0/ci-doctor agents skills` to print these steps in your terminal.

### Claude Code

```sh
claude plugin marketplace add ref-0/ci-doctor  # add the marketplace
claude plugin install ci-doctor@ref0           # install the skills
```

Start a new session, or run `/reload-plugins` in an open one. Inside Claude Code, the same commands are `/plugin marketplace add ref-0/ci-doctor` and `/plugin install ci-doctor@ref0`. Skills are namespaced (for example, `/ci-doctor:review-gate`).

Update with `claude plugin marketplace update ref0`, then `claude plugin update ci-doctor@ref0`.

### Codex

```sh
codex plugin marketplace add ref-0/ci-doctor  # add the marketplace
codex plugin add ci-doctor@ref0               # install the skills
```

Start a new Codex session after installing. Update with `codex plugin marketplace upgrade ref0`.

### VS Code / GitHub Copilot

1. Enable `chat.plugins.enabled` in VS Code settings.
2. Run **Chat: Install Plugin From Source** from the Command Palette.
3. Enter `https://github.com/ref-0/ci-doctor`.

### Cursor

Open **Customize**, select **Plugins**, choose **From GitHub Repository**, and enter `https://github.com/ref-0/ci-doctor`.

### Any other agent

```sh
npx skills add https://github.com/ref-0/ci-doctor
```

Select your agent when it asks. Update with `npx skills update`. This copies `skills/` only; the guide and reference scripts stay in this repo at the release tag.

### By hand

Clone this repo at its newest release tag and copy each folder in `skills/` into your agent's skills folder:

| Agent       | Skills folder                                       |
| ----------- | --------------------------------------------------- |
| Claude Code | `~/.claude/skills/`, or `.claude/skills/` in a repo |
| Codex       | `~/.agents/skills/`, or `.agents/skills/` in a repo |
| Cursor      | `~/.cursor/skills/`                                 |
| OpenCode    | `~/.config/opencode/skills/`                        |
| Pi          | `~/.pi/agent/skills/`                               |

[`docs/harnesses.md`](docs/harnesses.md#skills-folder-and-instruction-file) covers repo paths, instruction files and T3 Code.

## Updating

Releases are git tags. Plugin installs track `main`, which can include unreleased work between releases. To stay on releases only, clone or copy at the newest release tag.

When you upgrade, read [`CHANGELOG.md`](CHANGELOG.md) from your current tag to the newest, complete any **Action** lines that apply, then update your install or pin.

## License

[MIT](LICENSE)
