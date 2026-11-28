<!--
What: the work beside a slow test that other skills own, and how links out of this skill resolve.
Where: read by an agent when the task isn't a slow test's wait, fix or measurement, or when it follows a link out of this skill's folder.
Configure: nothing.
Reference implementation from a production monorepo; adapt to your repo.
-->

# Not here

Part of the [`speed-up-tests`](../SKILL.md) skill: what other skills own, and where links out of this skill's folder go. Read it when the task is a flaky test, shards, tiers, caches or selection, a test's worth or a PR's CI result, or when you follow a link out of this folder.

- A test that fails sometimes, or passes only on a retry: [`fix-flaky-test`](https://github.com/ref-0/ci-doctor/blob/v0.4.0/skills/fix-flaky-test/SKILL.md). A flake is a wrong answer, not a slow one.
- Shards, planned and run by measured time: [`ci-runners`](https://github.com/ref-0/ci-doctor/blob/v0.4.0/skills/ci-runners/references/shards.md). Tiers: [`ci-workflows`](https://github.com/ref-0/ci-doctor/blob/v0.4.0/skills/ci-workflows/SKILL.md); caches, [`cache-ci`](https://github.com/ref-0/ci-doctor/blob/v0.4.0/skills/cache-ci/SKILL.md); selection, [`optimize-graphs`](https://github.com/ref-0/ci-doctor/blob/v0.4.0/skills/optimize-graphs/references/selection.md); runner size, queues and cost, [`ci-runners`](https://github.com/ref-0/ci-doctor/blob/v0.4.0/skills/ci-runners/SKILL.md). How far an edit reaches through the workspace: `optimize-graphs`.
- Whether a test is worth keeping at all: [`test-audit`](https://github.com/ref-0/ci-doctor/blob/v0.4.0/skills/test-audit/SKILL.md); its authoring gate applies to any test you add.
- Taking a PR through CI: [`ci-merge-workflow`](https://github.com/ref-0/ci-doctor/blob/v0.4.0/skills/ci-merge-workflow/SKILL.md); [`review-gate`](https://github.com/ref-0/ci-doctor/blob/v0.4.0/skills/review-gate/SKILL.md) for its tests reviewer.

## Outside this skill

Every link that leaves this folder is a full link, so it reads the same with this skill installed alone: the guide at [ci-doctor.ref0.dev/guide/](https://ci-doctor.ref0.dev/guide/), and the hub, the other skills and the tools in [the ci-doctor repo](https://github.com/ref-0/ci-doctor) at the tag `v<version>`, the release this skill names in `metadata.version`.
