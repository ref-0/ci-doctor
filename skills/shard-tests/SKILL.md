---
name: shard-tests
description: "Splits a run's tests into CI shards by measured time so the shards end together. Use when shards end unevenly, one shard runs long, splitting tests across jobs, packing container tests, or keeping test times current. Not for runner size or the bill (ci-runners); a slow test file (speed-up-tests)."
metadata:
  version: "0.4.0"
---

<!--
What: how to split a run's tests into shards by measured time, run them in lanes and a shared queue, pack container tests, and keep the times current, with the scripts that do it.
Where: read by a coding agent before it plans, wires or changes test shards, or when shards end unevenly.
Configure: the placeholders and constants in references/shards.md, measured on your runners; the shard script's place in `.agents/repo/ci.md`'s Runners, budgets and records.
Reference implementation from a production monorepo; adapt to your repo.
-->

# shard-tests

A run's tests end when its slowest shard does. Splitting files by count leaves one shard holding the slow ones; splitting by each file's recorded time, slowest first, onto the least-loaded shard makes them end together. This skill plans that split, runs each shard's files in lanes, lets a shard on a fast machine take more from a shared queue, packs container tests into jobs of a target length, and keeps the times fresh. Its scripts in [`scripts/`](scripts/) need Node 24 and nothing installed.

## Start here

- **The repo has `.agents/repo/ci.md`:** read its Runners, budgets and records for the shard script, its cap and where the times live. Read the repo's values from there, never from a copy.
- **No facts file:** read the test workflow, its shard count and how it splits, and the last full runs' per-file times.
- **Before approval, read-only:** model a split from the repo's own checkout with `node <skills-dir>/shard-tests/scripts/test-shards.ts <most> <file list> [<times.json>...]`, as [where the scripts live](references/shards.md#where-the-scripts-live) says. It writes nothing.

## What to read

- **The first split, or shards that end unevenly:** [a fixed split](references/shards.md#start-simple-a-fixed-split). It often gets most of the gain.
- **Tests as cached tasks, the plan job, lanes and the queue:** [wire it in](references/shards.md#wire-it-in), steps 1 to 3, with each script in [files](references/shards.md#files).
- **Container test jobs:** [container test jobs](references/shards.md#4-container-test-jobs).
- **Stale times, or how often to refresh them:** [keeping the times current](references/shards.md#5-keeping-the-times-current).
- **Copying the scripts into a repo:** [where the scripts live](references/shards.md#where-the-scripts-live) and [placeholders](references/shards.md#placeholders).

## Rules

- **Split by measured time, never by file count.** Files with no time get a cautious estimate, and run in a shard's own share.
- **Run the exact list** on each shard, as paths, and check the union of what the shards ran against the inventory.
- **No assignment beats the longest file.** Split or speed up a file that sets a shard's floor before tuning the layout.
- **Add work stealing only after a fixed split,** when the slowest shard still sits well past the median on runs of the same selection.
- **Wire scripts in only once the user approves the plan.** The repo then owns its copy and its values.

## Not here

- A runner's size, how many shards a size takes, the bill and queues for a runner: [`ci-runners`](https://github.com/ref-0/ci-doctor/blob/v0.4.0/skills/ci-runners/SKILL.md).
- A slow file that sets a shard's floor: [`speed-up-tests`](https://github.com/ref-0/ci-doctor/blob/v0.4.0/skills/speed-up-tests/SKILL.md). Which tests a change selects: [`optimize-graphs`](https://github.com/ref-0/ci-doctor/blob/v0.4.0/skills/optimize-graphs/SKILL.md).
- Editing the workflow around the shards: [`ci-workflows`](https://github.com/ref-0/ci-doctor/blob/v0.4.0/skills/ci-workflows/SKILL.md). Whether a speed-up holds up: [`prove-it`](https://github.com/ref-0/ci-doctor/blob/v0.4.0/skills/prove-it/SKILL.md).
- A whole CI plan: the [`ci-doctor`](https://github.com/ref-0/ci-doctor/blob/v0.4.0/skills/ci-doctor/SKILL.md) hub.

## Outside this skill

Every link that leaves this folder is a full link, so it reads the same with this skill installed alone: the guide at [ci-doctor.ref0.dev/guide/](https://ci-doctor.ref0.dev/guide/), and the hub, the other skills and the tools in [the ci-doctor repo](https://github.com/ref-0/ci-doctor) at the tag `v<version>`, the release this skill names in `metadata.version`.
