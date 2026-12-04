<!--
What: what's specific to Blacksmith: its CLI, labels, sticky disks, cache, billing, the move to it, and its billing adapter.
Where: read by an agent working on a repo whose GitHub Actions run on Blacksmith, or moving there once the user said yes.
Configure: your org (<org>), labels and disks in `.agents/repo/ci.md`; the shared actions in <actions-repo>.
Reference implementation from a production monorepo; adapt to your repo.
-->

# Blacksmith

Part of the [`ci-runners`](../SKILL.md) skill. [Blacksmith](https://blacksmith.sh) runs GitHub Actions jobs on its own runners: a job moves by changing its `runs-on` label. This page and the pages under [`blacksmith/`](blacksmith/) hold only what's specific to it. [Guide section 2](https://ci-doctor.ref0.dev/guide/docs/pages/02-runners-blacksmith-and-the-cost-of-getting-fast.md#setting-up-blacksmith) has the setup in order, and [its checks](blacksmith/checks.md) are here in short.

## Start here

- **The repo runs on Blacksmith and has `.agents/repo/ci.md`:** read its Runners, budgets and records, its Caches and its Spend watcher, then pick from "What to read". [Start here](blacksmith/setup.md#with-the-repos-facts-file) says what they hold.
- **No facts file:** ask once whether the repo keeps these facts elsewhere, and otherwise read the labels, disk actions and spend limit yourself, as [start here](blacksmith/setup.md#with-no-facts-file) says.
- **The repo isn't on Blacksmith yet:** choosing it is [providers](providers.md#choosing)' question, and a move needs the user's yes first, as a plan item with a monthly projection. Read [migrate](blacksmith/migrate.md) only once they agree.

## What to read

- **The CLI:** install, sign-in, spend by job, a job's CPU, comparing runners, logs, disks, cache entries, testbox and org tokens: [CLI](blacksmith/cli.md).
- **Labels, sticky disks, the Actions cache and the Docker disk:** [disks and caches](blacksmith/disks.md). Read it before changing a disk action, its key or who commits it.
- **How it bills,** a sticky disk's cost and the free allowance: [billing](blacksmith/billing.md).
- **Moving a repo from GitHub-hosted or self-hosted runners,** once the user said yes: [migrate](blacksmith/migrate.md).
- **`ci-time.ts --bill blacksmith`,** its adapter and running it from a skills-only install: [the billing adapter](blacksmith/billing.md#the-billing-adapter).
- **What the source repo leaned on it for,** when the user weighs a move: [what we leaned on](blacksmith/why.md).

## Rules

- **A person signs in.** `blacksmith auth login` opens a browser; ask the user to run it, and check with `blacksmith auth status`. Never read or print `~/.blacksmith/credentials`, and never put a token on a command line.
- **Never re-enable a workflow the team's spend watcher disabled,** and keep Blacksmith's own spend limit above the watcher's cap, so the watcher can act first; neither stops spend exactly at its cap ([billing](blacksmith/billing.md)).
- **Only main's runs commit a sticky disk.** Turn on Blacksmith's branch protection for sticky disks.
- **Run macOS only in a release, or by hand with a person's yes:** a Mac minute costs several Linux ones.
- **Check current pricing and labels** in [Blacksmith's docs](https://docs.blacksmith.sh) before quoting either; they change.
