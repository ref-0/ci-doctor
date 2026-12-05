<!--
What: the runner providers for GitHub Actions, where their prices, features and measurements are, and how to choose from a repo's own numbers.
Where: read by an agent choosing or comparing runners, or writing a plan's runner recommendation.
Configure: nothing; the catalogue is read live, and a provider's own page settles a doubt.
Reference implementation from a production monorepo; adapt to your repo.
-->

# Providers

Part of the [`ci-runners`](../SKILL.md) skill. Everything in this playbook runs on GitHub Actions, and these are runners for it. On GitLab, Buildkite or CircleCI the sizing and billing rules still hold; the labels and the disk actions don't. Check each provider's current pricing and runner list before quoting it.

## The catalogue

ci-doctor keeps a catalogue of runner providers for GitHub Actions, each read from the provider's own pages, with [runnersbench](https://runnersbench.com)'s measurements of their runners, refreshed weekly, and how long jobs waited for them in the repos ci-doctor has scored:

- [`/runners.md`](https://ci-doctor.ref0.dev/runners.md): one table, short enough to read whole. Each provider's list price for 4 vCPUs of Linux, whether it bills by the second or the minute, the systems it runs, what it keeps between jobs and what an agent can read it through, then the measured runners by system, then each provider's queue in the scored repos.
- [`/runners.json`](https://ci-doctor.ref0.dev/runners.json): the same as data, with every size's price, the page each answer came from, every median, each median against GitHub's own runner of the same system (`timesGithub`, above 1 being better), and each provider's `scored` repos with the spread of their queue p90 on its runners.
- `https://ci-doctor.ref0.dev/runners/<id>`: one provider's page, and `/runners?with=<id>,<id>&side=1` two to four side by side, for the user to read.

Fetch it when choosing, and never quote a price, a feature or a speed from memory. A `?` there means the provider's pages don't say, which isn't a no: read its docs or ask it. Offline, say the catalogue couldn't be read, and compare only from pages the user gives you.

| Kind | What it gives you | Watch for |
| --- | --- | --- |
| **GitHub-hosted** (the default) | Nothing to run. Standard runners, and larger runners in more sizes, arm64 and GPU, on paid plans. Standard runners are free in public repos, and private repos draw on the plan's included usage ([billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions)). Budgets and alerts in GitHub's billing. | Each runner type has its own per-minute price, a job is billed by the whole minute, and larger runners are billed even in public repos; concurrency is capped per plan and per larger-runner pool ([limits](https://docs.github.com/en/actions/reference/limits)); the Actions cache has an included size per repo, with more billed. |
| **A drop-in provider** | Change `runs-on` to its label, sized per job. The catalogue lists each one's sizes, prices, systems, caches, disks and agent access. | What a list price leaves out: a plan's fee, disks and cache storage billed while they exist, a spend alert that isn't a cap. A repo on Blacksmith has [Blacksmith](blacksmith.md)'s pages for its labels, CLI, disks and bill. |
| **Self-hosted, or [Actions Runner Controller](https://github.com/actions/actions-runner-controller) on Kubernetes** | Your own machines and prices, any size, warm caches on local disk, private network access. Some providers in the catalogue run in your own cloud account. | You run, patch, scale and secure them. Never let a public repo's pull requests run on a persistent self-hosted runner: use ephemeral runners. |

## Choosing

No provider is the default answer. The recommendation comes from this repo's setup and measurements set against the catalogue, with the reasons shown, and the user decides. Staying put is a valid answer, and so is a mix of providers.

We like [Blacksmith](https://blacksmith.sh) and [Checklane](https://checklane.sh), and you can say so. That's taste, not evidence: what the repo's jobs need comes first, then what the catalogue's numbers favour for its limit, and either can rule both out.

1. **What the repo needs.** From its workflows: the systems its jobs run on (macOS, Windows, arm64, a GPU), Docker builds, a private network or an IP allowlist, runners in its own cloud, a hard spend cap, a CLI or MCP server for the agent. Each is a column in the catalogue. A provider without one a job needs is out for that job.
2. **What limits its runs.** From the Phase 2 baseline, or a ci-doctor report's `efficiency`: queue p50 and p90, each job's minutes and CPU, setup and cache-restore time, Docker build time, how many jobs end inside a minute, and spend by job. A runner change helps only where one of these is the limit, so name which.
3. **Match the limit to a measurement:**

   | What limits the run | Read in the catalogue |
   | --- | --- |
   | Jobs wait to start | `scored.queueP90Sec` across real repos, then `queueSec`, after ruling out the repo's own causes ([queues](queues.md)) |
   | Compiles and tests that use every core | `cpuMulti`, `redisBuildSec` |
   | Single-threaded steps | `cpuSingle` |
   | Installs and cache restores | `cacheRestoreSec`, `seqWriteMbSec`, persistent disks, a cache near the runner |
   | Docker builds | `dockerColdSec`, `dockerCachedSec`, the Docker layer cache |
   | Many short jobs | `billedBy`: by the minute, a 10-second job pays for 60 |

4. **Price each candidate** as a monthly projection from the repo's own job minutes: minutes at the size's price, each job rounded up to the minute where the provider bills that way, and scaled by `timesGithub` only for the jobs that measurement limits. Show the arithmetic. Add what a list price leaves out, and price the optimization period too, which costs more before it costs less ([billing](billing.md#the-cost-of-getting-fast)).
5. **Weigh a mix.** Most jobs can go to the cheapest runner that fits while the few that need macOS, arm64 or a kept disk stay on a provider that has them. Each extra provider is another app to install, bill to watch and label to keep right, so say what the mix saves against that.
6. **Recommend, with the evidence.** Name the pick and the runner-up, the numbers behind each, what's unknown, and what would change the answer. The measurements are runnersbench's: a few runs on one day of its jobs, not this repo's. The scored repos' queues are real jobs, but other repos' at other loads. Both say who to try, not who wins.
7. **Try before moving.** If the user says yes, move one workflow, keep each job at its current size, and compare like runs of the repo's own tests. Then resize from measurements, as [sizing](sizing.md) says.

If the user declines, plan on the current runners and keep every other change provider-neutral. Off GitHub Actions the catalogue doesn't apply: compare only what the user's provider offers. A provider's CLI, MCP server, account and setup are needed only for the option selected; where it has one, read the repo's own job data through it.
