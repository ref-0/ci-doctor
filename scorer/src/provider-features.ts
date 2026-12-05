// What each runner provider offers beside a price: the systems it runs, what it keeps between jobs, how a
// team reaches it and limits its spend, and what an agent can read from it. Each entry was read from the
// provider's own pages on `FEATURES_READ`, with the page beside each answer. `providers.ts` holds the prices.
//
// An answer left out means the provider's pages don't say, which isn't "no": `false` is written only where
// a page says so. `FEATURE_MEANINGS` says what each answer claims, so two providers' answers compare. Change
// an answer only with its page open, and move `FEATURES_READ` with it.

/** An answer about one provider, with the page that gives it. */
export interface Fact<Value = boolean> {
  readonly value: Value;
  /** The provider's pages say it is coming and isn't there yet. */
  readonly soon?: true;
  /** How it works there or what it costs, in a sentence. */
  readonly how?: string;
  /** Where the thing itself is, for an agent to connect to or install. */
  readonly url?: string;
  readonly source: string;
}

/** Something a provider says of itself, in its own terms, with the page that says it. */
export interface Stated {
  readonly text: string;
  readonly source: string;
}

export interface Features {
  readonly docs?: string;
  readonly llmsTxt?: string;
  /** The systems its runners run. One left out isn't stated either way. */
  readonly systems: {
    readonly linuxX64?: boolean;
    readonly linuxArm64?: boolean;
    readonly windows?: boolean;
    readonly macos?: boolean;
    readonly gpu?: boolean;
  };
  readonly dockerLayerCache?: Fact;
  readonly persistentDisks?: Fact;
  readonly cacheBackend?: Fact;
  readonly staticIps?: Fact;
  readonly sshDebug?: Fact;
  readonly jobMetrics?: Fact;
  readonly spendLimit?: Fact<'cap' | 'alert' | 'none'>;
  readonly ownCloud?: Fact;
  readonly mcp?: Fact;
  readonly cli?: Fact;
  readonly api?: Fact;
  readonly freeTier?: Stated;
  readonly concurrency?: Stated;
  readonly regions?: Stated;
  readonly isolation?: Stated;
  readonly soc2?: Stated;
}

/** The answers a provider gives yes or no to, in the order a table shows them. */
export type FeatureKey =
  | 'dockerLayerCache'
  | 'persistentDisks'
  | 'cacheBackend'
  | 'staticIps'
  | 'sshDebug'
  | 'jobMetrics'
  | 'spendLimit'
  | 'ownCloud'
  | 'mcp'
  | 'cli'
  | 'api';

/** What each answer claims: its name in a table, and what has to hold for a yes. */
export const FEATURE_MEANINGS: ReadonlyArray<{
  readonly key: FeatureKey;
  readonly name: string;
  readonly means: string;
}> = [
  {
    key: 'dockerLayerCache',
    name: 'Docker layer cache',
    means:
      "Keeps Docker layers between jobs on its own storage, so a build reuses them without pulling a cache from a registry or from GitHub's cache. A faster backend for `type=gha` doesn't count.",
  },
  {
    key: 'persistentDisks',
    name: 'Persistent disks',
    means: 'A job can mount storage that keeps its content for later jobs.',
  },
  {
    key: 'cacheBackend',
    name: 'Cache near the runner',
    means:
      "`actions/cache` and the `setup-*` actions save to the provider's own storage beside the runner, with no change to the workflow or only a swap of the action.",
  },
  {
    key: 'staticIps',
    name: 'Static IPs',
    means: 'Jobs can leave from fixed IP addresses a team can allow-list.',
  },
  {
    key: 'sshDebug',
    name: 'SSH into a job',
    means: "A person can open a shell on a running job's runner.",
  },
  {
    key: 'jobMetrics',
    name: 'CPU and memory per job',
    means: 'Shows the CPU and memory each job used, which is what sizing a runner needs.',
  },
  {
    key: 'spendLimit',
    name: 'Spend limit',
    means: 'A cap stops or holds jobs once reached. An alert only sends a notice, and the jobs keep running.',
  },
  {
    key: 'ownCloud',
    name: 'In your own cloud',
    means: "The provider manages runners in the customer's own cloud account or on the customer's machines.",
  },
  {
    key: 'mcp',
    name: 'MCP server',
    means: 'Publishes an MCP server an agent can read its CI data through: jobs, logs, usage or cost.',
  },
  {
    key: 'cli',
    name: 'CLI',
    means: 'Publishes a command-line tool that reads its CI data.',
  },
  {
    key: 'api',
    name: 'API',
    means: 'Documents an HTTP API that reads its CI data.',
  },
];

/** The day the answers below were read. */
export const FEATURES_READ = '2026-12-02';

/** Each provider's answers, by the name `providers.ts` and a report give it, and GitHub's. */
export const FEATURES: Readonly<Record<string, Features>> = {
  GitHub: {
    docs: 'https://docs.github.com/en/actions',
    llmsTxt: 'https://github.com/llms.txt',
    systems: { linuxX64: true, linuxArm64: true, windows: true, macos: true, gpu: true },
    persistentDisks: {
      value: false,
      how: 'Ordinary hosted runners start a fresh VM for each job; cache and artifact services carry selected files between jobs.',
      source: 'https://docs.github.com/en/actions/reference/runners/github-hosted-runners',
    },
    cacheBackend: {
      value: true,
      how: 'GitHub Actions cache has a separate 10 GB allowance per repository; larger limits can incur storage charges.',
      source: 'https://docs.github.com/en/billing/concepts/product-billing/github-actions',
    },
    staticIps: {
      value: true,
      how: 'Larger runners offer static IP ranges; the hosted-runner reference excludes macOS larger runners from static IP support.',
      source: 'https://docs.github.com/en/actions/reference/runners/github-hosted-runners',
    },
    spendLimit: {
      value: 'cap',
      how: 'Enable Stop usage when budget limit is reached on an Actions budget to block further hosted-runner usage.',
      source: 'https://docs.github.com/en/billing/how-tos/set-up-budgets',
    },
    ownCloud: {
      value: false,
      how: 'Customer infrastructure uses self-hosted runners managed by the customer; it does not meet the provider-managed requirement.',
      source: 'https://docs.github.com/en/actions/concepts/runners/self-hosted-runners',
    },
    mcp: {
      value: true,
      how: 'Official GitHub MCP server covers repositories, workflow runs and jobs, logs and other GitHub resources; not documented here as per-job CPU/memory telemetry.',
      url: 'https://github.com/github/github-mcp-server',
      source: 'https://github.com/llms.txt',
    },
    cli: {
      value: true,
      how: 'GitHub CLI manages workflow runs and jobs; the docs index links the official CLI.',
      url: 'https://cli.github.com',
      source: 'https://docs.github.com/llms.txt',
    },
    api: {
      value: true,
      how: 'REST and GraphQL APIs; workflow/job operations are available through the Actions APIs.',
      url: 'https://docs.github.com/en/rest',
      source: 'https://docs.github.com/llms.txt',
    },
    freeTier: {
      text: 'Standard hosted runners are free in public repositories; private repositories draw from plan compute allowances. Larger runners are billed in public repositories.',
      source: 'https://docs.github.com/en/billing/concepts/product-billing/github-actions',
    },
    concurrency: {
      text: 'Plan- and runner-type-dependent; limits and approved increases vary.',
      source: 'https://docs.github.com/en/actions/reference/limits',
    },
    isolation: {
      text: 'Fresh VM per standard multi-core job; ubuntu-slim uses a container with hypervisor-level isolation.',
      source: 'https://docs.github.com/en/actions/reference/runners/github-hosted-runners',
    },
    soc2: {
      text: 'Type 2',
      source:
        'https://docs.github.com/en/enterprise-cloud@latest/admin/overview/accessing-compliance-reports-for-your-enterprise',
    },
  },
  Blacksmith: {
    docs: 'https://docs.blacksmith.sh',
    llmsTxt: 'https://docs.blacksmith.sh/llms.txt',
    systems: { linuxX64: true, linuxArm64: true, windows: true, macos: true },
    dockerLayerCache: {
      value: true,
      how: 'The setup-docker-builder action retains builder layers and cache mounts on persistent sticky disks, avoiding cache import and export.',
      source: 'https://docs.blacksmith.sh/blacksmith-caching/docker-builds',
    },
    persistentDisks: {
      value: true,
      how: 'useblacksmith/stickydisk mounts ext4 snapshots from a local-NVMe Ceph cluster; up to five disks per job, committed after jobs and evicted after seven inactive days; $0.50/GB/mo.',
      source: 'https://docs.blacksmith.sh/blacksmith-caching/dependencies-sticky-disks.md',
    },
    cacheBackend: {
      value: true,
      how: 'Official GitHub and popular third-party cache actions transparently use a colocated cache at no extra cost, with 25 GB free storage per repository per week; sccache and Docker type=gha are documented exceptions.',
      source: 'https://docs.blacksmith.sh/blacksmith-caching/dependencies-actions.md',
    },
    staticIps: {
      value: true,
      how: 'Dedicated runner static IPs are an add-on at $100/IP/mo.',
      source: 'https://www.blacksmith.sh/pricing',
    },
    sshDebug: {
      value: true,
      how: 'Built-in SSH access to active jobs is opt-in for organization admins; the job triggerer authenticates using their GitHub SSH keys.',
      source: 'https://docs.blacksmith.sh/blacksmith-observability/ssh-access.md',
    },
    jobMetrics: {
      value: true,
      how: 'Dashboard shows per-job CPU, memory, network and disk metrics. blacksmith jobs stats exposes CPU/memory timeseries and OOM events; aggregate commands group cross-run data.',
      source: 'https://docs.blacksmith.sh/blacksmith-cli/jobs.md',
    },
    spendLimit: {
      value: 'alert',
      how: 'Set a monthly spending threshold to receive an email alert; the documented control is a notification.',
      source: 'https://docs.blacksmith.sh/introduction/settings',
    },
    cli: {
      value: true,
      how: 'Jobs, logs, CPU/memory metrics, usage and cost, cache and disk management, and Testboxes.',
      source: 'https://docs.blacksmith.sh/blacksmith-cli/overview.md',
    },
    freeTier: {
      text: '3,000 x64 2-vCPU minutes per organization each month, consumed proportionally by size and OS/architecture.',
      source: 'https://docs.blacksmith.sh/blacksmith-runners/overview.md',
    },
    concurrency: {
      text: 'No provider cap on simultaneous jobs or vCPUs.',
      source: 'https://docs.blacksmith.sh/blacksmith-runners/overview.md',
    },
    regions: {
      text: 'us-east (Ashburn), us-west (Phoenix), eu-west (Amsterdam), eu-central (Frankfurt)',
      source: 'https://docs.blacksmith.sh/blacksmith-runners/overview.md',
    },
    isolation: {
      text: 'Ephemeral Firecracker microVMs for Linux and Windows according to the runner overview; macOS uses M4 hosts.',
      source: 'https://docs.blacksmith.sh/blacksmith-runners/overview.md',
    },
    soc2: { text: 'Type 2', source: 'https://www.blacksmith.sh/security' },
  },
  Checklane: {
    docs: 'https://checklane.sh/docs',
    llmsTxt: 'https://checklane.sh/llms.txt',
    systems: { linuxX64: true, linuxArm64: false, windows: false, macos: false },
    dockerLayerCache: {
      value: false,
      soon: true,
      how: 'The Docker guide uses external type=gha caching; persistent disks that could retain local state are not available.',
      source: 'https://checklane.sh/docs/caching/disks.md',
    },
    persistentDisks: {
      value: false,
      soon: true,
      how: 'Coming soon: checklane/disk warns and continues without a disk for now. The planned price is $0.35/GB/month, with 25 GB per repository at first.',
      source: 'https://checklane.sh/docs/caching/disks.md',
    },
    cacheBackend: {
      value: true,
      how: 'actions/cache and setup actions transparently use Checklane storage near runners; 10 GB/repository, LRU eviction and seven-day idle expiry.',
      source: 'https://checklane.sh/docs/caching.md',
    },
    jobMetrics: {
      value: true,
      how: 'CPU and memory are sampled each second and available in the Runners dashboard; MCP exposes job stats, runner summaries and size suggestions.',
      source: 'https://checklane.sh/docs/runners/right-sizing.md',
    },
    spendLimit: {
      value: 'cap',
      how: 'Daily, weekly or monthly spend limits let running jobs finish and hold new jobs until the limit rises or the period resets.',
      source: 'https://checklane.sh/docs/billing/spend.md',
    },
    mcp: {
      value: true,
      how: 'Overview, workflows, runs, jobs and stats, logs, runner utilization, size suggestions, caches/disks, billing and membership; also rerun/cancel and privileged cache operations.',
      url: 'https://mcp.checklane.sh',
      source: 'https://checklane.sh/docs/organization/mcp.md',
    },
    freeTier: {
      text: '3,000 minutes/month on 2 vCPUs; referrals can raise this to 15,000 minutes.',
      source: 'https://checklane.sh/pricing.md',
    },
    concurrency: {
      text: '64 concurrent vCPUs per organization, up to 16 vCPU per job; Enterprise limits are agreed separately.',
      source: 'https://checklane.sh/pricing.md',
    },
    regions: { text: 'Europe', source: 'https://checklane.sh/docs/runners/regions.md' },
    isolation: {
      text: 'One fresh isolated VM per job on rented bare-metal servers; VM is destroyed when the job ends.',
      source: 'https://checklane.sh/docs/security.md',
    },
  },
  Depot: {
    docs: 'https://depot.dev/docs',
    llmsTxt: 'https://depot.dev/llms.txt',
    systems: { linuxX64: true, linuxArm64: true, windows: true, macos: true },
    dockerLayerCache: {
      value: true,
      how: 'The separate container-build product persists BuildKit layers on NVMe; GitHub Actions invokes it through Depot build actions or CLI.',
      source: 'https://depot.dev/docs/container-builds/overview',
    },
    cacheBackend: {
      value: true,
      how: 'actions/cache transparently uses Depot distributed cache; repository-scoped; docs state cache is not branch-isolated by default. Plan storage allowances apply.',
      source: 'https://depot.dev/docs/github-actions/overview.md',
    },
    staticIps: {
      value: true,
      how: 'Dedicated infrastructure and NAT/static outbound IPs are available on Business.',
      source: 'https://depot.dev/docs/github-actions/how-to-guides/access-private-resources.md',
    },
    sshDebug: {
      value: true,
      how: 'Docs show mxschmitt/action-tmate sessions in GitHub Actions jobs.',
      source: 'https://depot.dev/docs/github-actions/troubleshooting.md',
    },
    jobMetrics: {
      value: true,
      how: 'CPU/memory and step-level job views in dashboard; depot jobs metrics exposes timeseries and OOM evidence; GitHub Actions API exposes analytics and recommendations.',
      source: 'https://depot.dev/docs/github-actions/observability/github-actions-metrics.md',
    },
    spendLimit: {
      value: 'cap',
      how: 'Set self-imposed monthly usage caps; builds stop until the month resets or the cap is raised.',
      source: 'https://depot.dev/pricing',
    },
    ownCloud: {
      value: true,
      how: 'Business deploys runner instances and cache into a dedicated sub-account in the customer AWS organization.',
      source: 'https://depot.dev/docs/github-actions/overview.md',
    },
    mcp: {
      value: true,
      how: 'Depot MCP exposes daily usage and GitHub Actions breakdowns by repository, runner and job.',
      source: 'https://depot.dev/docs/api/usage-analysis',
    },
    cli: {
      value: true,
      how: 'Jobs, per-execution CPU/memory/OOM metrics and aggregate analytics.',
      source: 'https://depot.dev/docs/cli/reference/github-actions.md',
    },
    api: {
      value: true,
      how: 'Organization-scoped job operations, logs, analytics, runner recommendations and per-job runs via Connect JSON.',
      url: 'https://api.depot.dev',
      source: 'https://depot.dev/docs/api/github-actions-api.md',
    },
    freeTier: { text: '7-day trial; no permanent free plan is listed.', source: 'https://depot.dev/pricing' },
    concurrency: {
      text: 'No concurrency limit for elastic runner types; macOS capacity is not fully elastic and may queue.',
      source: 'https://depot.dev/docs/github-actions/runner-types.md',
    },
    regions: { text: 'US, EU', source: 'https://depot.dev/pricing' },
    isolation: {
      text: 'Dedicated single-tenant VM per build or CI run.',
      source: 'https://depot.dev/security',
    },
    soc2: { text: 'Type 2', source: 'https://depot.dev/security' },
  },
  Namespace: {
    docs: 'https://namespace.so/docs',
    llmsTxt: 'https://namespace.so/llms.txt',
    systems: { linuxX64: true, linuxArm64: true, windows: true, macos: true },
    dockerLayerCache: {
      value: true,
      how: 'Remote Builders share cached state across builds; alternatively attach a Cache Volume and select Locally cached Docker builds.',
      source: 'https://namespace.so/docs/solutions/github-actions/docker-builds.md',
    },
    persistentDisks: {
      value: true,
      how: 'NVMe-backed Cache Volumes attach to runners and persist data between runs; minimum cache size 20 GB, automatic forks for concurrency.',
      source: 'https://namespace.so/docs/solutions/github-actions/caching.md',
    },
    cacheBackend: {
      value: true,
      how: 'Replace actions/cache with nscloud-cache-action and attach a Cache Volume; dependency directories live on persistent local NVMe.',
      source: 'https://namespace.so/docs/reference/github-actions/nscloud-cache-action.md',
    },
    staticIps: {
      value: true,
      how: 'Stable workspace egress IP ranges are shown in Networking; unique dedicated egress pools are Enterprise-only.',
      source: 'https://namespace.so/docs/architecture/networking/security.md',
    },
    sshDebug: {
      value: true,
      how: 'Breakpoint action supports pausing a job and connecting with SSH for live debugging.',
      source: 'https://namespace.so/docs/reference/github-actions/breakpoint.md',
    },
    jobMetrics: {
      value: true,
      how: 'Per-job dashboard correlates steps with CPU, memory and disk-I/O metrics and previous runs.',
      source: 'https://namespace.so/docs/solutions/github-actions/debugging/performance-metrics.md',
    },
    mcp: {
      value: true,
      how: 'Investigate builds and GitHub Actions jobs, analyze compute and CI usage, manage Devboxes; read-only endpoint also exists.',
      url: 'https://mcp.namespace.so/mcp',
      source: 'https://namespace.so/docs/reference/mcp/index.md',
    },
    cli: {
      value: true,
      how: 'nsc supports instances, jobs, runner profiles, caching, usage reports and debugging.',
      url: 'https://namespace.so/docs/reference/cli/index.md',
      source: 'https://namespace.so/docs/llms.txt',
    },
    api: {
      value: true,
      how: 'Public gRPC or Connect APIs, plus SDKs for compute and Devboxes.',
      url: 'https://namespace.so/docs/reference/api.md',
      source: 'https://namespace.so/docs/llms.txt',
    },
    concurrency: {
      text: 'Developer: 32 Linux vCPU / 12 macOS vCPU; Team: 64 / 24; Business: 160 / 48; Enterprise custom.',
      source: 'https://namespace.so/pricing.md',
    },
    soc2: { text: 'Type II', source: 'https://namespace.so/docs/workspaces/security.md' },
  },
  WarpBuild: {
    docs: 'https://www.warpbuild.com/docs',
    llmsTxt: 'https://www.warpbuild.com/llms.txt',
    systems: { linuxX64: true, linuxArm64: true, windows: true, macos: true },
    dockerLayerCache: {
      value: true,
      how: 'Remote builder profiles retain Docker layers on persistent disks; helpers start from saved cache copies, with a 10-day inactivity TTL.',
      source: 'https://www.warpbuild.com/docs/ci/docker-builders',
    },
    cacheBackend: {
      value: true,
      how: 'WarpBuilds/cache replaces actions/cache and stores archives in WarpBuild storage, with no stated size cap but storage and per-operation charges.',
      source: 'https://www.warpbuild.com/docs/ci/features/caching.mdx',
    },
    staticIps: {
      value: true,
      how: 'The feature matrix supports static IPs on BYOC AWS, GCP and Azure; WarpBuild Cloud does not offer them.',
      source: 'https://www.warpbuild.com/docs/ci/feature-matrix',
    },
    sshDebug: {
      value: true,
      how: 'Action-Debugger enables SSH sessions in live or failed jobs.',
      source: 'https://www.warpbuild.com/docs/ci/tools/action-debugger',
    },
    jobMetrics: {
      value: true,
      how: 'Dashboard Insights/Usage provides job CPU, memory, filesystem, disk-I/O and network telemetry and logs; Recommendations aggregates CPU/memory percentiles. Observability only collects for jobs longer than about one minute.',
      source: 'https://www.warpbuild.com/docs/ci/features/observability.mdx',
    },
    ownCloud: {
      value: true,
      how: 'Deploys into customer AWS, GCP or Azure VPCs; platform fee $0.002/min plus infrastructure charges.',
      source: 'https://www.warpbuild.com/pricing',
    },
    mcp: {
      value: true,
      how: 'Exposes WarpBuild API operations including runner and image management.',
      url: 'https://mcp.warpbuild.com/mcp',
      source: 'https://www.warpbuild.com/docs/ci/mcp.mdx',
    },
    api: {
      value: true,
      how: 'CI billing, jobs, queue timings, daywise costs and report exports.',
      url: 'https://www.warpbuild.com/docs/api',
      source: 'https://www.warpbuild.com/llms.txt',
    },
    freeTier: {
      text: '$10 signup credits.',
      source: 'https://www.warpbuild.com/answers/how-do-i-estimate-my-github-actions-bill.md',
    },
    concurrency: {
      text: 'Unlimited for GA Linux and Windows; beta features may have limits and high macOS concurrency requires contacting support.',
      source: 'https://www.warpbuild.com/docs/ci/cloud-runners',
    },
    isolation: {
      text: 'Fresh VM per build with encrypted storage, both destroyed after the build.',
      source: 'https://www.warpbuild.com/docs/ci/security.mdx',
    },
    soc2: {
      text: 'Type 2: Security, Availability, Confidentiality',
      source: 'https://www.warpbuild.com/docs/ci/security.mdx',
    },
  },
  Ubicloud: {
    docs: 'https://ubicloud.com/docs',
    llmsTxt: 'https://www.ubicloud.com/docs/llms.txt',
    systems: { linuxX64: true, linuxArm64: true },
    dockerLayerCache: {
      value: false,
      how: 'The documented Docker support accelerates the GitHub Actions cache backend; persistent builder state is not documented.',
      source: 'https://ubicloud.com/docs/github-actions-integration/ubicloud-cache.md',
    },
    persistentDisks: {
      value: false,
      how: 'Every runner is a clean ephemeral VM, and the associated block device is deleted at job completion; persistent caching is a separate archive service.',
      source: 'https://ubicloud.com/docs/github-actions-integration/security.md',
    },
    cacheBackend: {
      value: true,
      how: 'Transparent backend is enabled by default, supporting actions/cache, setup actions and Docker type=gha; 30 GB/repository or 100 GB with premium enabled; seven-day expiry and oldest-entry eviction.',
      source: 'https://ubicloud.com/docs/github-actions-integration/ubicloud-cache.md',
    },
    sshDebug: {
      value: true,
      how: 'ubicloud/ssh-runner enables SSH using a supplied public key and configurable debug wait.',
      source: 'https://ubicloud.com/docs/github-actions-integration/debug-workflow-with-ssh.md',
    },
    spendLimit: {
      value: 'cap',
      how: 'A cutoff rejects new runner requests; checks run every five minutes and active resources keep accruing costs.',
      source: 'https://ubicloud.com/docs/about/pricing.md',
    },
    api: {
      value: true,
      how: 'Beta REST resource APIs; index lists GitHub installations, repositories and cache listing/deletion endpoints.',
      url: 'https://api.ubicloud.com',
      source: 'https://ubicloud.com/docs/api-reference/overview.md',
    },
    freeTier: {
      text: '$2.5/month credit, described as equivalent to 1,250 runner minutes.',
      source: 'https://ubicloud.com/docs/about/pricing.md',
    },
    regions: {
      text: 'Germany (multiple data centers)',
      source: 'https://ubicloud.com/docs/about/pricing.md',
    },
    isolation: {
      text: 'Clean ephemeral VM per job; VM and block storage are deleted after completion.',
      source: 'https://ubicloud.com/docs/github-actions-integration/security.md',
    },
    soc2: { text: 'Type 2', source: 'https://ubicloud.com/docs/security/overview.md' },
  },
  Avrea: {
    docs: 'https://docs.avrea.com/',
    llmsTxt: 'https://avrea.com/llms.txt',
    systems: { linuxX64: true, linuxArm64: true, windows: true, macos: true },
    dockerLayerCache: {
      value: true,
      how: 'Enable Docker cache on a Linux persistent disk; local builders reuse retained state, billed at $0.50 per provisioned GB-month.',
      source: 'https://docs.avrea.com/cache/build-cache/docker/',
    },
    persistentDisks: {
      value: true,
      how: 'Repository settings enable Linux/macOS/Windows disks, 10–500 GB (50 GB default), with per-job copies and branch publication rules; named/shared disk labels also exist.',
      source: 'https://docs.avrea.com/persistent-disks/',
    },
    cacheBackend: {
      value: true,
      how: 'actions/cache v4+ and setup actions transparently use a colocated proxy; 25 GB per repository included, LRU eviction and 7-day idle retention.',
      source: 'https://docs.avrea.com/_llms-txt/cache.txt',
    },
    staticIps: {
      value: true,
      how: 'Paid fixed outbound IPs at $100 per IP/month.',
      source: 'https://avrea.com/pricing.md',
    },
    sshDebug: {
      value: true,
      how: 'avr job ssh connects to running jobs.',
      source: 'https://docs.avrea.com/cli/',
    },
    jobMetrics: {
      value: true,
      how: 'Per-step CPU and memory in observability; avr job metrics --watch provides live CPU, memory and I/O, and avr api exposes API endpoints.',
      source: 'https://docs.avrea.com/cli/',
    },
    spendLimit: {
      value: 'cap',
      how: 'An optional monthly limit blocks new jobs; running jobs finish, accounting can overshoot, and disk and IP charges continue.',
      source: 'https://docs.avrea.com/billing/',
    },
    ownCloud: {
      value: true,
      how: 'Avrea manages Linux x86-64 N2 runner hosts in your Google Cloud project; Google bills you for infrastructure.',
      source: 'https://docs.avrea.com/google-cloud-runners/',
    },
    cli: {
      value: true,
      how: 'avr reads runs, jobs, logs, CPU/memory/I/O metrics, tests and caches, with JSON and live watch modes.',
      source: 'https://docs.avrea.com/cli/',
    },
    api: {
      value: true,
      how: 'CLI supports avr api for Avrea API endpoints; documented examples read workflow right-sizing and job data.',
      source: 'https://docs.avrea.com/cli/',
    },
    freeTier: {
      text: '$12 monthly credit per organization, equivalent to 3,000 2-vCPU Linux x86 minutes; no card needed to start.',
      source: 'https://avrea.com/pricing.md',
    },
    concurrency: {
      text: 'Usage-dependent job and vCPU caps grow with paid usage; organizations on free allowance start lower; higher capacity by request.',
      source: 'https://docs.avrea.com/runners/',
    },
    isolation: {
      text: 'Ephemeral per-job VM on dedicated hardware, destroyed after each job.',
      source: 'https://docs.avrea.com/runners/',
    },
    soc2: { text: 'Type II attested', source: 'https://avrea.com/trust-security.md' },
  },
  Luxor: {
    docs: 'https://luxor.ai/docs',
    llmsTxt: 'https://luxor.ai/llms.txt',
    systems: { linuxX64: true, macos: true },
    dockerLayerCache: {
      value: false,
      how: 'Docker Hub pulls use a mirror; cross-job build layers require registry caching or actions/cache.',
      source: 'https://luxor.ai/docs/runners/caching.md',
    },
    persistentDisks: {
      value: true,
      how: 'LuxorLabs/stickydisk@v1 mounts Linux caches by key with immutable generations and private writable views; no container jobs or macOS support; 10 disks/job and 7-day idle expiry by default.',
      source: 'https://luxor.ai/docs/runners/sticky-disks.md',
    },
    cacheBackend: {
      value: true,
      how: 'Hosted Actions cache works unchanged, including container jobs; 100 GiB Starter / 1,000 GiB Team workspace pools, 10 GiB entry limit, 7-day expiry, LRU; storage charged separately.',
      source: 'https://luxor.ai/docs/runners/caching.md',
    },
    staticIps: {
      value: true,
      how: 'Fixed shared egress CIDR available on request; dedicated allocation $100/IP/month; PrivateLink and VPC peering not currently configured.',
      source: 'https://luxor.ai/docs/runners/networking.md',
    },
    spendLimit: {
      value: 'cap',
      how: 'Set a daily spending limit to cancel runs beyond it; new jobs are also rejected when the workspace has no usable credit.',
      source: 'https://luxor.ai/docs/runners/limits-and-concurrency.md',
    },
    mcp: {
      value: false,
      how: 'Documentation/blog search and full Markdown retrieval only: search_docs, get_page, search_blog, get_post; no CI job telemetry tools in the metadata.',
      url: 'https://luxor.ai/mcp',
      source: 'https://luxor.ai/.well-known/mcp',
    },
    cli: {
      value: false,
      how: 'luxor CLI documented for sandbox authentication, session lifecycle, commands, files, SSH, volumes and snapshots; CI-job read commands not found.',
      url: 'https://luxor.ai/docs/sandbox/cli.md',
      source: 'https://luxor.ai/llms.txt',
    },
    api: {
      value: false,
      how: 'Public documentation search GET /api/search; SDK/API keys are also documented for Sandbox, not verified as a CI-job management API.',
      url: 'https://luxor.ai/api/search',
      source: 'https://luxor.ai/llms.txt',
    },
    freeTier: {
      text: 'Starter includes $100 free credits when a payment method is added.',
      source: 'https://luxor.ai/docs/pricing.md',
    },
    concurrency: {
      text: 'Starter: 5 concurrent sessions; Team: 100, shared with Sandbox. macOS Team default: 4 concurrent jobs; higher concurrency on request.',
      source: 'https://luxor.ai/docs/runners/limits-and-concurrency.md',
    },
    isolation: {
      text: 'Fresh dedicated VM per Linux x64 or macOS job; VM destroyed at job end; macOS physical hardware is multi-tenant.',
      source: 'https://luxor.ai/docs/trust/security.md',
    },
    soc2: {
      text: 'Luxor Agent Cloud report in progress; parent Luxor maintains annually renewed SOC 2 Type II and SOC 1 Type II reports; scope available under NDA.',
      source: 'https://luxor.ai/docs/trust/security.md',
    },
  },
  Groundbox: {
    docs: 'https://groundbox.dev/docs',
    llmsTxt: 'https://groundbox.dev/llms.txt',
    systems: { linuxX64: true, linuxArm64: true, windows: true, macos: true },
    dockerLayerCache: {
      value: true,
      how: 'Linux runners keep layers on the same box as jobs, scoped by team and repository; macOS and Windows use GitHub caching.',
      source: 'https://groundbox.dev/docs/ci/caches.md',
    },
    cacheBackend: {
      value: true,
      how: 'Linux actions/cache and setup-action caches are on the same box as jobs and scoped per team/repository; package mirrors for public npm/PyPI/crates/apt/Docker Hub. Dedicated cache docs say macOS/Windows use GitHub cache; cache size limit not found.',
      source: 'https://groundbox.dev/docs/ci/caches.md',
    },
    sshDebug: {
      value: true,
      how: 'Dashboard terminal or groundbox ci ssh via API tunnel for running Linux jobs; failed job debug hold up to 30 minutes billed at runner rate; no macOS/Windows terminal.',
      source: 'https://groundbox.dev/docs/ci/terminal.md',
    },
    jobMetrics: {
      value: true,
      how: 'Per-job CPU/memory insights and right-sizing in dashboard; CI insights available through CLI, REST API, SDKs and MCP ci_stats (the docs do not specify whether every CPU/memory series is exposed on each interface).',
      source: 'https://groundbox.dev/llms.txt',
    },
    spendLimit: {
      value: 'cap',
      how: 'Daily and monthly team dollar caps hold new CI jobs; jobs already running finish, and held jobs resume after reset or a raised cap.',
      source: 'https://groundbox.dev/docs/api.md',
    },
    ownCloud: {
      value: false,
      how: 'Own-cloud deployment is listed as No.',
      source: 'https://groundbox.dev/compare/blacksmith.md',
    },
    mcp: {
      value: true,
      how: 'CI runs/logs/search/wait/diagnosis and ci_stats insights/flaky/timings/auto_sizes; also sandboxes, commands, files, templates, volumes, storage and account balance/caps.',
      url: 'https://mcp.groundbox.dev/mcp',
      source: 'https://groundbox.dev/docs/mcp.md',
    },
    cli: {
      value: true,
      how: 'groundbox CLI supports JSON, CI runs/logs/insights/search/job comparisons/wait, SSH and billing/caps.',
      url: 'https://groundbox.dev/docs/cli.md',
      source: 'https://groundbox.dev/docs/ci/insights.md',
    },
    api: {
      value: true,
      how: 'REST/OpenAPI covers CI jobs/runs/logs/insights/tests and account/billing/caps, alongside sandbox/storage operations.',
      url: 'https://api.groundbox.dev',
      source: 'https://groundbox.dev/docs/api.md',
    },
    freeTier: {
      text: '3,000 CI minutes/month counted as 2-vCPU minutes; $5 initial credit, $5 more for connecting GitHub and $10 for first CI job; 20 jobs at once. macOS minute consumes 15 free minutes (200 macOS minutes/month).',
      source: 'https://groundbox.dev/pricing',
    },
    concurrency: {
      text: '20 jobs by default, including Free; at most 2 runners with dedicated CPU threads (10+ vCPU) at once. Paid capacity-dependent increases are rolling out; higher fixed limits by request.',
      source: 'https://groundbox.dev/docs/ci/labels.md',
    },
    isolation: {
      text: 'New Firecracker VM per x64 Linux job; separate macOS VM on M6 and Windows Server 2025 VM per job; arm64 fresh Google Cloud Axion VM.',
      source: 'https://groundbox.dev/llms.txt',
    },
    soc2: { text: 'Explicitly says No SOC 2 report.', source: 'https://groundbox.dev/compare/blacksmith.md' },
  },
  Celesto: {
    docs: 'https://celesto.ai/docs',
    llmsTxt: 'https://celesto.ai/llms.txt',
    systems: { linuxX64: true, linuxArm64: false, windows: false, macos: false },
    dockerLayerCache: {
      value: false,
      how: 'Layers must be exported and restored through type=gha; this is an external cache service rather than retained builder storage.',
      source: 'https://celesto.ai/docs/ci/docker-cache.md',
    },
    cacheBackend: {
      value: true,
      how: 'Own Actions-cache store; existing actions/cache and setup caches work unchanged; paid/promotional 25 GiB/repository,100 GiB/workspace; trial 5/10 GiB; 10 GiB/entry; 7-day idle expiry and LRU; no customer-facing cache list/delete API.',
      source: 'https://celesto.ai/docs/ci/caching.md',
    },
    jobMetrics: {
      value: true,
      how: 'Dashboard Jobs → completed job → Metrics shows average CPU, peak CPU and peak memory; CLI CI docs list jobs/details/logs/sizes but no metrics command.',
      source: 'https://celesto.ai/docs/ci/runner-sizes.md',
    },
    mcp: {
      value: false,
      how: 'Hosted cloud_computer_* tools for sandbox creation, commands, files and published apps; CI job tools not found.',
      url: 'https://mcp.celesto.ai/mcp',
      source: 'https://celesto.ai/llms.txt',
    },
    cli: {
      value: true,
      how: 'Read-only celesto ci jobs list/show, ci logs (optional step), ci runners list; --json supported.',
      source: 'https://celesto.ai/docs/ci/cli.md',
    },
    api: {
      value: false,
      how: 'Cloud sandbox SDK/API documented; public CI job API reference not found.',
      url: 'https://celesto.ai/docs/cloud/overview.md',
      source: 'https://celesto.ai/docs/llms.txt',
    },
    freeTier: {
      text: 'One-time $5 trial, expires after 30 days, shared with sandboxes, up to Standard (2 vCPU/4 GB), equivalent to up to 20,000 Micro runtime minutes; two retained computers including stopped ones.',
      source: 'https://celesto.ai/docs/ci.md',
    },
    concurrency: {
      text: 'Capacity, workspace limits and usable credit govern concurrency; trial allows two retained computers, including stopped/failed ones.',
      source: 'https://celesto.ai/docs/ci.md',
    },
    isolation: {
      text: 'Hardware-isolated microVM per job, short-lived single-job JIT runner, machine deleted after cleanup.',
      source: 'https://celesto.ai/security',
    },
  },
  boat: {
    docs: 'https://docs.boat.dev',
    llmsTxt: 'https://boat.dev/llms.txt',
    systems: { linuxX64: true, linuxArm64: false, windows: false, gpu: false },
    dockerLayerCache: {
      value: false,
      how: 'No automatic cross-job Docker build-cache retention: snapshots exclude Docker build cache. BuildKit can export a cache into the home directory and reuse it through a saved snapshot.',
      source: 'https://docs.boat.dev/snapshots/whats-saved.md',
    },
    persistentDisks: {
      value: true,
      how: 'CI jobs can boot a user-saved disk snapshot with from=; each job sandbox is deleted afterward.',
      source: 'https://docs.boat.dev/snapshots/templates.md',
    },
    sshDebug: {
      value: true,
      how: 'boat ssh connects to a running CI sandbox; /debug keeps a failed job sandbox for 30 minutes.',
      source: 'https://docs.boat.dev/ci.md',
    },
    jobMetrics: {
      value: true,
      how: 'Each CI job is a sandbox. CPU utilization, memory usage/utilization, disk and I/O-pressure metrics can be exported per sandbox to an OTLP collector every 60 seconds; the CI dashboard and CLI separately show wait, runtime, cost and logs.',
      source: 'https://docs.boat.dev/opentelemetry.md',
    },
    spendLimit: {
      value: 'cap',
      how: 'Organizations can cap each member’s machine time and concurrent sandboxes; personal accounts have no dollar cap and wallets can accrue debt.',
      source: 'https://docs.boat.dev/organizations/seats-and-limits.md',
    },
    mcp: {
      value: false,
      how: 'Documentation search and page reads only; operational CI data is exposed through CLI/API.',
      url: 'https://docs.boat.dev/mcp',
      source: 'https://docs.boat.dev/ai-tools.md',
    },
    cli: {
      value: true,
      how: 'boat ci overview, repos, job details and streamed logs; sandbox lifecycle, SSH, usage and billing.',
      url: 'https://docs.boat.dev/cli-reference.md',
      source: 'https://docs.boat.dev/ci.md',
    },
    api: {
      value: true,
      how: 'CI overview, job details/logs, sandbox lifecycle and usage; account.read required to read CI.',
      url: 'https://boat.dev/api/v1',
      source: 'https://docs.boat.dev/ci.md',
    },
    freeTier: {
      text: 'A card-required 7-day sandbox trial includes 25 compute hours, but GitHub Actions CI is refused during the trial.',
      source: 'https://docs.boat.dev/pricing.md',
    },
    soc2: { text: 'In progress', source: 'https://docs.boat.dev/compliance.md' },
  },
  Homemade: {
    docs: 'https://docs.homemade.dev',
    llmsTxt: 'https://homemade.dev/llms.txt',
    systems: { linuxX64: true },
    persistentDisks: {
      value: false,
      how: 'A fresh machine is created per CI job and deleted when it ends; caches are separate.',
      source: 'https://docs.homemade.dev/ci-runners.md',
    },
    cacheBackend: {
      value: true,
      how: 'Caches are kept close to runners. Entries expire after 7 days without a restore; a 1 TB safety stop per repository evicts least-recently-used entries. Billing is free to 25 GB/repository, then $0.30/GB-month.',
      source: 'https://docs.homemade.dev/ci-runners.md',
    },
    mcp: {
      value: false,
      how: 'One tool per public API operation: projects, VM/sandbox state, command output and files; no CI-specific analytics tools documented.',
      url: 'https://api.homemade.dev/mcp',
      source: 'https://docs.homemade.dev/remote-mcp.md',
    },
    cli: {
      value: false,
      how: 'VM lifecycle, terminals, SSH, sandbox commands and files; JSON output is available.',
      source: 'https://docs.homemade.dev/cli.md',
    },
    api: {
      value: false,
      how: 'Projects, VMs, throwaway sandboxes, commands and files; no CI-specific metrics API documented.',
      url: 'https://api.homemade.dev/openapi.json',
      source: 'https://docs.homemade.dev/sandboxes.md',
    },
    freeTier: {
      text: 'Hobby is $0/month with 25 VM-hours/month, one running VM, and only nano/tiny sizes.',
      source: 'https://docs.homemade.dev/pricing.md',
    },
  },
  Instabox: {
    docs: 'https://instabox.sh/docs',
    llmsTxt: 'https://instabox.sh/llms.txt',
    systems: { linuxX64: true },
    persistentDisks: {
      value: true,
      how: 'Paid plans can boot CI jobs from user-prepared snapshots; each job gets an isolated copy and snapshot refresh is manual.',
      source: 'https://instabox.sh/docs/use-cases/ci/custom-setup.md',
    },
    cacheBackend: {
      value: false,
      how: 'actions/cache uses GitHub storage and GitHub cache-size/age limits; no cache is shared directly between machines.',
      source: 'https://instabox.sh/docs/use-cases/ci/dependencies.md',
    },
    jobMetrics: {
      value: true,
      how: 'Underlying machines expose CPU and memory samples every 30 seconds, at most 24 hours back, via the SDK and instabox metrics --json. A CI-specific post-deletion CPU/memory report is not documented.',
      source: 'https://instabox.sh/docs/reference/typescript/metrics.md',
    },
    spendLimit: {
      value: 'cap',
      how: 'A workspace monthly cap limits usage beyond its allowance; remainingUSD reports what remains before machines stop.',
      source: 'https://instabox.sh/docs/account/billing.md',
    },
    ownCloud: {
      value: true,
      how: 'Enterprise advertises a dedicated pool or BYOC for the sandbox platform; CI-specific BYOC deployment details are not documented.',
      source: 'https://instabox.sh/docs/pricing.md',
    },
    mcp: {
      value: true,
      how: 'List/get machines, execute commands/read files, list/save snapshots and read usage/limits; separate public docs MCP at https://instabox.sh/mcp.',
      url: 'https://api.instabox.sh/mcp',
      source: 'https://instabox.sh/docs/mcp.md',
    },
    cli: {
      value: true,
      how: 'instabox ci lists CI jobs, states, size, wait and runtime; metrics and usage commands expose machine resources and spend.',
      url: 'https://instabox.sh/docs/reference/cli.md',
      source: 'https://instabox.sh/docs/use-cases/ci/quickstart.md',
    },
    api: {
      value: true,
      how: 'Machine and snapshot lifecycle, execution/files, usage/billing and metrics; CI installation/jobs routes require a sign-in session rather than an API key.',
      url: 'https://api.instabox.sh',
      source: 'https://instabox.sh/llms.txt',
    },
    freeTier: {
      text: 'Free includes one concurrent 4-vCPU/8-GiB medium machine, 20 GiB disk, five snapshots and 100 GiB/month egress.',
      source: 'https://instabox.sh/docs/pricing.md',
    },
  },
  'Run Cloud': {
    docs: 'https://docs.run.cloud',
    llmsTxt: 'https://run.cloud/llms.txt',
    systems: { linuxX64: true, linuxArm64: false, windows: false, macos: false },
    persistentDisks: {
      value: false,
      how: 'Each Actions job gets a fresh sandbox, torn down when it ends. Persistent sandboxes and snapshots exist separately; the runner docs do not describe a shared persistent CI disk.',
      source: 'https://docs.run.cloud/ci/actions-runners.md',
    },
    spendLimit: {
      value: 'cap',
      how: 'An organization owner can lower the billing ceiling; reaching it blocks creates and stops active sandboxes and sessions.',
      source: 'https://docs.run.cloud/limits.md',
    },
    mcp: {
      value: false,
      how: 'Mobile simulator sessions, screenshots, device logs, app assets and Xcode build logs; documentation does not promise CI-job analytics or Linux-runner metrics through MCP.',
      url: 'https://mcp.run.cloud/mcp',
      source: 'https://docs.run.cloud/integrations/mcp.md',
    },
    cli: {
      value: false,
      how: 'runcloud manages sandbox/mobile lifecycle, commands, SSH, snapshots, account state and credits; no CI-specific CPU/memory analytics documented.',
      source: 'https://docs.run.cloud/cli/latest.md',
    },
    api: {
      value: false,
      how: 'REST API and @run-cloud/sdk cover microVM sandboxes, snapshots, account state, assets and mobile sessions. A CI-job observability API was not established.',
      source: 'https://docs.run.cloud/cli/typescript-sdk.md',
    },
    freeTier: {
      text: 'Start with $5 of usage without a card; adding a card gives the first $15 of metered usage free every month, shared across sandboxes and simulators.',
      source: 'https://run.cloud/pricing',
    },
  },
  Archil: {
    docs: 'https://docs.archil.com',
    llmsTxt: 'https://archil.com/llms.txt',
    systems: { linuxX64: true, linuxArm64: false, windows: true, macos: true },
    ownCloud: {
      value: true,
      how: 'Enterprise can run disks, persistent sandboxes and serverless execution fully managed in the customer cloud or bare-metal Kubernetes environment. Windows/macOS CI docs explicitly say those pools are Archil-operated.',
      source: 'https://docs.archil.com/reference/byoc.md',
    },
    cli: {
      value: false,
      how: 'archil npm CLI reads/manages sandboxes and disks, runs commands, SSH and port forwards; no CI-specific resource analytics documented.',
      source: 'https://docs.archil.com/reference/archil-npm-cli.md',
    },
    api: {
      value: true,
      how: 'Control-plane disk and sandbox state, commands and per-sandbox billed vCPU-hours/GiB-hours and cost; this is billing allocation rather than CPU/memory utilization.',
      url: 'https://docs.archil.com/api-reference/introduction.md',
      source: 'https://docs.archil.com/administration/billing.md',
    },
    freeTier: {
      text: 'Free has 1 vCPU-hour and 2 GiB-hours/month, five concurrent sandboxes, 30-minute sessions and a managed network allowlist. CI docs describe these Free Linux limits; Windows/macOS are outside the workspace and those sandbox limits do not apply.',
      source: 'https://docs.archil.com/administration/billing.md',
    },
    soc2: {
      text: 'SOC 2 Type II; ongoing audits and reports available through Archil Trust Center',
      source: 'https://docs.archil.com/details/security.md',
    },
  },
  StarSling: {
    docs: 'https://docs.starsling.dev',
    llmsTxt: 'https://starsling.dev/llms.txt',
    systems: { linuxX64: true, gpu: true },
    dockerLayerCache: {
      value: false,
      how: 'The documented Docker workflow exports and restores layers through GitHub cache; Disks exclude Docker’s data root.',
      source: 'https://starsling.dev/ci/docker.md',
    },
    persistentDisks: {
      value: true,
      how: 'StarSling Disks mount repository-scoped directories into jobs. Many readers can use a published generation, one publisher at a time; successful default-branch jobs publish, while other writes stay private. Docker data root and container jobs are outside its scope.',
      source: 'https://docs.starsling.dev/runners/disks.md',
    },
    cacheBackend: {
      value: false,
      how: 'actions/cache and artifact uploads remain in GitHub storage under repository retention rules. StarSling Disks are a separate persistence service.',
      source: 'https://docs.starsling.dev/security/faq.md',
    },
    cli: {
      value: true,
      how: 'sling reads runs/jobs/logs, deterministic failure diagnoses, phase timings, critical paths, usage/cost, bill snapshots and disk inventory.',
      url: 'https://docs.starsling.dev/sling-cli.md',
      source: 'https://docs.starsling.dev/api.md',
    },
    api: {
      value: true,
      how: 'HTTP API exposes runs, jobs/attempts, filtered logs, failure diagnoses, timing/critical paths, usage, billing, labels and Disks; origin is rendered as a component rather than shown in fetched Markdown.',
      source: 'https://docs.starsling.dev/api.md',
    },
    freeTier: {
      text: 'First month includes 2,000 2-vCPU-equivalent whole minutes, worth $8; no card required.',
      source: 'https://docs.starsling.dev/pricing.md',
    },
    soc2: {
      text: 'Type II in progress; expected Q1 2027',
      source: 'https://docs.starsling.dev/security/compliance.md',
    },
  },
  Runloft: {
    docs: 'https://runloft.dev/docs',
    llmsTxt: 'https://runloft.dev/llms.txt',
    systems: { linuxX64: true, linuxArm64: true, windows: true, macos: true, gpu: false },
    persistentDisks: {
      value: false,
      how: 'The VM disk is deleted after every job; no machine state carries over.',
      source: 'https://runloft.dev/docs/caching/',
    },
    cacheBackend: {
      value: false,
      how: 'actions/cache and setup actions work unchanged, but storage remains with GitHub rather than Runloft.',
      source: 'https://runloft.dev/docs/caching/',
    },
    staticIps: {
      value: false,
      how: 'Static outbound IP addresses are explicitly listed as not supported yet.',
      source: 'https://runloft.dev/docs/limits/',
    },
    spendLimit: {
      value: 'cap',
      how: 'Set a monthly spend limit in Settings; new jobs stop starting at the threshold and running jobs finish.',
      source: 'https://runloft.dev/docs/billing/',
    },
    api: {
      value: true,
      how: 'Read-only API tokens for usage export are advertised; endpoint URLs and any CPU/memory analytics API were not established.',
      source: 'https://runloft.dev/pricing/',
    },
    freeTier: {
      text: '3,000 Linux minutes/account/month, counted as 2-vCPU minutes; 4-vCPU minutes consume two. No card required; Windows/macOS excluded.',
      source: 'https://runloft.dev/pricing/',
    },
  },
  'Monk CI': {
    docs: 'https://monkci.com/docs',
    llmsTxt: 'https://monkci.com/llms.txt',
    systems: { linuxX64: true },
    dockerLayerCache: {
      value: true,
      how: 'Use both MonkCi-Inc/setup-docker-builder@v1 and MonkCi-Inc/build-push-action@v1; remove registry/GHA cache flags.',
      source: 'https://monkci.com/docs/performance/docker-builds',
    },
    cacheBackend: {
      value: true,
      how: "Transparent replacement for the GitHub Actions cache API; actions/cache and setup-* caches are served from Monk's co-located store without action changes. Includes 20 GB on trial/Pro and 100 GB on Max, per repository.",
      source: 'https://monkci.com/docs/performance/faster-cache',
    },
    staticIps: {
      value: true,
      how: 'Static outbound IPs, private linking and custom firewall rules are offered on Custom plans.',
      source: 'https://monkci.com/docs/faq',
    },
    freeTier: {
      text: 'One-off 14-day trial: 5,000 2-vCPU-equivalent minutes, no credit card required.',
      source: 'https://monkci.com/docs/pricing',
    },
    soc2: {
      text: 'SOC 2 Type I compliant; report available on request',
      source: 'https://monkci.com/docs/faq',
    },
  },
  FlameWill: {
    docs: 'https://flamewill.com/docs/',
    llmsTxt: 'https://flamewill.com/llms.txt',
    systems: { linuxX64: false, linuxArm64: true },
    dockerLayerCache: {
      value: true,
      how: 'setup-docker-builder restores provider-kept layers to local disk; default-branch builds save up to 10 GB per key with 7-day expiry.',
      source: 'https://flamewill.com/docs.md',
    },
    persistentDisks: {
      value: true,
      how: 'flamewill/sticky-disk@v1 restores and saves a repository-keyed directory; up to 5 per job, 50 GB each, deleted after 7 days without a save. Pull requests read; default-branch jobs save. Pricing page charges $0.50/GB/month billed hourly.',
      source: 'https://flamewill.com/docs.md',
    },
    cacheBackend: {
      value: true,
      how: "Transparent actions/cache and setup-* cache backend in the machine's region, including Docker type=gha; no size cap or storage charge, entries expire 30 days after save. Repository/branch cache rules apply.",
      source: 'https://flamewill.com/docs.md',
    },
    sshDebug: {
      value: false,
      how: 'No inbound network, no SSH port and no key pair.',
      source: 'https://flamewill.com/docs.md',
    },
    jobMetrics: {
      value: true,
      how: 'Each job log and run summary report CPU seconds, peak process memory, page-cache-inclusive peak, swap, OOM kills, disk, wall time and billed minutes; dashboard stores jobs and costs. PRO Fit recommends sizes from per-job measurements.',
      source: 'https://flamewill.com/docs.md',
    },
    api: {
      value: true,
      how: 'Read-only API tokens can list/download provider-hosted artifacts. Changelog also states the API returns jobs, minutes and charges; public documentation does not establish CPU/memory metric endpoints.',
      url: 'https://flamewill.com/api/artifacts',
      source: 'https://flamewill.com/docs.md',
    },
    freeTier: {
      text: 'No free tier (https://flamewill.com/llms.txt).',
      source: 'https://flamewill.com/pricing/',
    },
  },
  Jog: {
    docs: 'https://usejog.com/docs/',
    llmsTxt: 'https://usejog.com/llms.txt',
    systems: { linuxX64: true, linuxArm64: false, windows: false, macos: false, gpu: false },
    dockerLayerCache: {
      value: false,
      how: 'Docker build layers use GitHub Actions caching; host-local mirrors cache public image pulls rather than keeping built images.',
      source: 'https://usejog.com/docs/blacksmith.md',
    },
    persistentDisks: {
      value: false,
      how: 'Every job gets a fresh machine; files are not kept between runs, and sticky disks have no equivalent.',
      source: 'https://usejog.com/docs/runners.md',
    },
    cacheBackend: {
      value: false,
      how: 'Hosts mirror restored entries for later jobs on the same host; GitHub remains the cache save backend.',
      source: 'https://usejog.com/docs/runners.md',
    },
    staticIps: {
      value: false,
      how: 'Jobs requiring a fixed IP address are not supported.',
      source: 'https://usejog.com/docs/runners.md',
    },
    jobMetrics: {
      value: true,
      how: 'Advice API exposes per-run CPU load distribution and peak, memory peak, work-disk peak, I/O, network bytes and OOM kills, plus sizing recommendations. The published API is read-only and uses scoped personal access tokens.',
      source: 'https://usejog.com/docs/api.md',
    },
    api: {
      value: true,
      how: 'Read-only sizing advice over a 30-day window and per-run CPU, memory, disk, I/O/network metrics, runtime and charges via /advice/runs; Jog-Route-Version: 4 and a scoped Jog PAT required.',
      url: 'https://usejog.com/api/orgs/{org}/advice',
      source: 'https://usejog.com/docs/api.md',
    },
    freeTier: {
      text: "5,000 2-vCPU-equivalent minutes monthly while credit is loaded, consumed first; larger sizes multiply use 2×/4×/8×/16×, and Jog Max uses twice the same size's allowance.",
      source: 'https://usejog.com/docs/runners.md',
    },
  },
  FasterCI: {
    docs: 'https://fasterci.com/docs/',
    systems: {},
    ownCloud: {
      value: true,
      how: 'Homepage offers GitHub Actions runners managed or on-premise, with on-premise setup/custom hardware on Enterprise.',
      source: 'https://fasterci.com/',
    },
    freeTier: {
      text: 'Starter advertises up to $6 usage credit monthly; Pro advertises $15 credit for a one-month trial (homepage).',
      source: 'https://fasterci.com/docs/ephemeral-runners/',
    },
  },
  Latchkey: {
    docs: 'https://latchkey.dev/documentation',
    llmsTxt: 'https://latchkey.dev/llms.txt',
    systems: { linuxX64: true, linuxArm64: false, windows: false, macos: false, gpu: false },
    dockerLayerCache: {
      value: false,
      how: 'latchkey-dev/docker-cache-action@v1 wraps buildx with a layer cache in a container registry Latchkey runs for each organization; the runner keeps nothing.',
      source: 'https://latchkey.dev/documentation/docker-layer-caching',
    },
    persistentDisks: {
      value: false,
      how: 'Each runner and its disk are destroyed after its one job; nothing on the machine carries into the next.',
      source: 'https://latchkey.dev/documentation/runners-overview',
    },
    cacheBackend: {
      value: true,
      how: "Replace actions/cache with latchkey-dev/cache-action@v1's restore and save steps, stored in the runner's region; restore-keys isn't supported and entries expire after 14 days.",
      source: 'https://latchkey.dev/documentation/dependency-caching',
    },
    staticIps: {
      value: false,
      how: 'Each runner leaves from its own public IPv4 address, different for every machine, so there is no fixed address to allow-list.',
      source: 'https://latchkey.dev/documentation/security-architecture',
    },
    spendLimit: {
      value: 'cap',
      how: 'An owner or admin sets a monthly dollar limit on the Billing page; at it Latchkey refuses new jobs, holds queued ones and stops running ones.',
      source: 'https://latchkey.dev/documentation/runner-limits',
    },
    mcp: {
      value: true,
      how: 'Thirty tools behind a workspace API key: failed runs, failure bundles, run status, log tails, jobs with their cost, and one-off jobs.',
      url: 'https://latchkey.dev/mcp',
      source: 'https://latchkey.dev/documentation/connect-your-ai-agent',
    },
    cli: {
      value: true,
      how: '@latchkeydev/cli runs one-off jobs, reads their status, logs and list, and waits on the runs of a commit or pull request.',
      source: 'https://latchkey.dev/documentation/latchkey-cli-commands',
    },
    api: {
      value: true,
      how: "The Jobs API lists jobs and reads a job's status, logs and batch, with an OpenAPI 3.1 spec; it isn't said to cover GitHub Actions jobs.",
      url: 'https://latchkey.dev/openapi.json',
      source: 'https://latchkey.dev/llms.txt',
    },
    freeTier: {
      text: 'A 30-day trial of Launch with 4,000 small-equivalent minutes and no card; every plan after it is paid, with 2,000 to 6,000 minutes included.',
      source: 'https://latchkey.dev/documentation/plans-and-trial',
    },
    concurrency: {
      text: 'Busy runners per workspace: Developer 20, Launch 40, Scale 80, Enterprise by contract.',
      source: 'https://latchkey.dev/documentation/runner-limits',
    },
    regions: { text: 'AWS us-east-1', source: 'https://latchkey.dev/documentation/runner-limits' },
    isolation: {
      text: 'A dedicated EC2 VM per job with its own kernel and encrypted disk, terminated with its disk after the job.',
      source: 'https://latchkey.dev/security',
    },
  },
  Bitrise: {
    docs: 'https://docs.bitrise.io',
    llmsTxt: 'https://bitrise.io/llms.txt',
    systems: { linuxX64: true, macos: true },
    cacheBackend: {
      value: true,
      how: 'Pool option Use Bitrise for GitHub Actions caching routes cache requests to Bitrise infrastructure instead of GitHub; storage limits not found.',
      source:
        'https://docs.bitrise.io/bitrise-build-hub/build-hub-for-github-actions/creating-machine-pools-for-github-actions.md',
    },
    staticIps: {
      value: true,
      how: 'Dedicated and Private build infrastructure offers static exit IPs for allow-listing.',
      source: 'https://bitrise.io/security',
    },
    sshDebug: {
      value: true,
      how: 'Main-stage running machines support SSH and VNC on supported images through Remote access toggle; auto-stops connection after 4 hours.',
      source:
        'https://docs.bitrise.io/bitrise-build-hub/build-hub-for-github-actions/monitoring-machine-pools-for-github-actions.md',
    },
    jobMetrics: {
      value: true,
      how: 'If workspace resource monitoring is enabled, expanded machine Monitoring tab charts CPU, memory, load, swap, network, mounts and disk usage; CI-job metric APIs/CLI/MCP not verified.',
      source:
        'https://docs.bitrise.io/bitrise-build-hub/build-hub-for-github-actions/monitoring-machine-pools-for-github-actions.md',
    },
    spendLimit: {
      value: 'cap',
      how: 'Hobby PAYG has a $15 monthly cap that blocks new builds; the current page does not describe the earlier $5-to-unlimited setting.',
      source: 'https://bitrise.io/pricing',
    },
    ownCloud: {
      value: true,
      how: 'Bitrise on AWS runs in your AWS account; its AWS Controller manages EC2 instances and Bitrise maintains the AMIs.',
      source: 'https://bitrise.io/security',
    },
    mcp: {
      value: true,
      how: 'General Bitrise app/build/artifact/pipeline operations; a separate RDE MCP handles remote development sessions. Build Hub pool/job/CPU-memory tools were not verified.',
      url: 'https://mcp.bitrise.io',
      source: 'https://bitrise.io/llms.txt',
    },
    cli: {
      value: true,
      how: 'General Bitrise CLI runs/debugs bitrise.yml and manages Bitrise CI builds; direct Build Hub job commands not verified.',
      url: 'https://docs.bitrise.io/bitrise-ci/bitrise-cli/bitrise-cli-overview.md',
      source: 'https://docs.bitrise.io/llms.txt',
    },
    api: {
      value: true,
      how: 'General Bitrise REST API for apps, builds and artifacts; direct Build Hub pool/job metric endpoints not verified.',
      url: 'https://docs.bitrise.io/bitrise-api.md',
      source: 'https://bitrise.io/llms.txt',
    },
    freeTier: {
      text: '14-day Build Hub trial on Basic/Pro machine types; 30 macOS vCPU and 48 Linux vCPU concurrency.',
      source: 'https://bitrise.io/pricing',
    },
    concurrency: {
      text: 'Separate macOS/Linux vCPU caps by tier; Basic Tier 1: 10 macOS / 24 Linux, Basic Tier 4: 35 /136; Pro Tier 1:40/160, higher-tier values conflict between FAQ and tier table; Enterprise reserved capacity with burst.',
      source: 'https://bitrise.io/pricing',
    },
    isolation: {
      text: 'Per-workflow machines from managed VM pools; provisioned for the job and shut down at its end.',
      source:
        'https://docs.bitrise.io/bitrise-build-hub/build-hub-for-github-actions/build-hub-for-github-actions-overview.md',
    },
    soc2: { text: 'Type II, independently audited annually', source: 'https://bitrise.io/security' },
  },
  RunsOn: {
    docs: 'https://runs-on.com/docs/',
    llmsTxt: 'https://runs-on.com/llms.txt',
    systems: { linuxX64: true, linuxArm64: true, windows: true, macos: false, gpu: true },
    dockerLayerCache: {
      value: true,
      how: 'Sticky disks preserve BuildKit state between jobs through EBS snapshots; this qualifies independently of Magic Cache’s type=gha backend.',
      source: 'https://runs-on.com/docs/performance/caching/docker/',
    },
    persistentDisks: {
      value: true,
      how: 'Linux/Windows persistent EBS sticky disks on Flex/Fleet, selected by sticky= label and mapped with runs-on/action@v2; no container: jobs; snapshots carry cache lineage.',
      source: 'https://runs-on.com/docs/runners/capabilities/sticky-disks/',
    },
    cacheBackend: {
      value: true,
      how: 'Magic Cache changes Actions/setup/Docker gha backend to S3 in your own AWS account; no size cap, default 10-day retention, configurable; AWS storage costs apply.',
      source: 'https://runs-on.com/docs/performance/caching/',
    },
    staticIps: {
      value: true,
      how: 'Private subnets, NAT gateways and Elastic IPs provide static egress, within the customer AWS account.',
      source: 'https://runs-on.com/llms.txt',
    },
    sshDebug: {
      value: true,
      how: 'SSM and optional SSH connect to Flex/Fleet runner instances; SSH is opt-in; stack-level settings can prohibit it.',
      source: 'https://runs-on.com/docs/control-plane/security/',
    },
    jobMetrics: {
      value: true,
      how: 'Per-job CPU/memory/disk metrics and metadata in GitHub logs by default; optional CloudWatch charts via runs-on/action@v2 and OTLP export; roc can replay captured telemetry to your backend.',
      source: 'https://runs-on.com/docs/observability/',
    },
    spendLimit: {
      value: 'alert',
      how: 'A configurable $10/day AWS Budget sends SNS alerts; billing data may lag 24 hours, and the budget does not stop jobs.',
      source: 'https://runs-on.com/docs/costs/cost-control/',
    },
    ownCloud: {
      value: true,
      how: 'Control plane, EC2 runners, cache, logs and secrets all run in the customer’s own AWS account; one EC2 instance per job, terminated at completion.',
      source: 'https://runs-on.com/docs/control-plane/security/',
    },
    cli: {
      value: true,
      how: 'roc diagnoses installation, pulls per-job instance/control-plane/console logs, exports full diagnostics and replays captured OTLP traces/logs/metrics.',
      source: 'https://runs-on.com/docs/maintenance/troubleshooting/cli/',
    },
    freeTier: {
      text: '15-day commercial trial; full license free for nonprofit, open-source and personal noncommercial projects in exchange for a public link. AWS infrastructure remains payable.',
      source: 'https://runs-on.com/pricing/',
    },
    concurrency: {
      text: 'Limited by AWS/GitHub quotas and configurable control-plane throughput/fleet capacity, rather than a fixed SaaS job cap; AWS launch/API limits are paced and excess jobs deferred.',
      source: 'https://runs-on.com/docs/control-plane/rate-limits/',
    },
    isolation: {
      text: 'Fresh single-use EC2 instance per job inside the customer AWS account; no cross-customer control plane or runner resources.',
      source: 'https://runs-on.com/docs/control-plane/security/',
    },
  },
  RunJob: {
    docs: 'https://runjob.eu/docs',
    llmsTxt: 'https://runjob.eu/llms.txt',
    systems: { linuxX64: true, linuxArm64: false, windows: false, gpu: true },
    dockerLayerCache: {
      value: false,
      how: 'Docker jobs and Docker-in-Docker are supported, but local Docker layer cache is listed as Coming soon for Business/Enterprise.',
      source: 'https://runjob.eu/#Pricing',
    },
    persistentDisks: {
      value: true,
      how: 'Flexible Persistent File Storage shares persistent directories between jobs/runners in one integration using spec.jobs.sharedPersistentMountPoints; Business includes 10 GB.',
      source: 'https://runjob.eu/docs/api/github-actions/github-runner-claim',
    },
    cacheBackend: {
      value: true,
      how: 'Swap to puzl-cloud/github-actions-cache@v5; provider file storage holds archives, with configurable 30-day default expiry.',
      source: 'https://runjob.eu/docs/github-actions/github-actions-cache-and-persistent-storage',
    },
    api: {
      value: false,
      how: 'Declarative Kubernetes API for integrations, runner claims, desired configuration, persistent mount points and status; Terraform modules are also offered. No job-telemetry endpoint was established.',
      url: 'https://runjob.eu/docs/api',
      source: 'https://runjob.eu/docs/api/github-actions/github-runner-claim',
    },
    freeTier: {
      text: 'Free includes 400 vCPU-minutes and 800 GB-minutes monthly; Business includes 2000 vCPU-minutes and 4000 GB-minutes.',
      source: 'https://runjob.eu/#Pricing',
    },
    soc2: { text: 'SOC 2 Type II compliant; report on request', source: 'https://runjob.eu/docs/security' },
  },
  Blaze: {
    docs: 'https://runblaze.dev/docs',
    llmsTxt: 'https://runblaze.dev/llms.txt',
    systems: { linuxX64: true, linuxArm64: true, macos: true },
    freeTier: {
      text: 'Trial: 300 macOS minutes plus 1,000 Linux minutes, no credit card.',
      source: 'https://runblaze.dev/pricing',
    },
  },
  Incredibuild: {
    docs: 'https://docs.incredibuild.com',
    llmsTxt: 'https://www.incredibuild.com/llms.txt',
    systems: { linuxX64: true, linuxArm64: false, windows: false, macos: false },
    freeTier: {
      text: "Free for the first 3 months; marketing states '$0 / 3 months free then you decide'.",
      source: 'https://www.incredibuild.com/ci-runners',
    },
  },
  Heaven: {
    docs: 'https://heaven.dev/docs',
    llmsTxt: 'https://heaven.dev/llms.txt',
    systems: { linuxX64: true, linuxArm64: false, windows: false, macos: false, gpu: false },
    dockerLayerCache: {
      value: true,
      how: "Docker's data stays on a runner's machine between jobs, on its disk on the default image, while the machine is kept rather than made for each job.",
      source: 'https://heaven.dev/docs/ci-runners',
    },
    persistentDisks: {
      value: true,
      how: 'A machine keeps its disk until it is deleted, so a runner keeps its caches between runs.',
      source: 'https://heaven.dev/',
    },
    staticIps: {
      value: true,
      how: 'A static IPv4 address, $7.50 a month, attaches to a machine, a pool or the whole organization.',
      source: 'https://heaven.dev/docs/ports',
    },
    sshDebug: {
      value: true,
      how: 'Open a shell on a machine over SSH, from an editor or from a browser terminal.',
      source: 'https://heaven.dev/docs/connecting',
    },
    spendLimit: {
      value: 'cap',
      how: 'A monthly spending cap stops pay-as-you-go capacity once reached; monthly blocks still renew.',
      source: 'https://heaven.dev/docs/billing',
    },
    ownCloud: {
      value: false,
      how: 'Heaven runs the machines, only on its own servers in Montreal.',
      source: 'https://heaven.dev/compare/heaven-vs-northflank',
    },
    mcp: {
      value: true,
      how: "Hosted and local MCP servers read this month's cost and each machine's CPU and memory history; Heaven keeps no record of jobs.",
      url: 'https://heaven.dev/mcp',
      source: 'https://heaven.dev/docs/mcp',
    },
    cli: {
      value: true,
      how: "`heaven billing cost` reads this month's cost by day and pool, and the CLI reads each machine's usage history; there are no jobs to read.",
      source: 'https://heaven.dev/docs/cli',
    },
    api: {
      value: true,
      how: "An HTTP API reads this month's cost by day and pool and a machine's CPU, memory, disk and network history; there are no job endpoints.",
      url: 'https://heaven.dev/docs/reference/computers/usage',
      source: 'https://heaven.dev/docs/reference/billing/cost',
    },
    freeTier: {
      text: '$5 welcome credit, expiring after 30 days: one pool of 2 vCPUs and 8 GiB until funds are added.',
      source: 'https://heaven.dev/docs/billing',
    },
    concurrency: {
      text: 'A block runs as many machines as fit in it; a pool may use up to twice its vCPUs while the server is idle.',
      source: 'https://heaven.dev/pricing',
    },
    regions: { text: 'Montreal, Canada', source: 'https://heaven.dev/docs/performance' },
    isolation: {
      text: "Each machine is a hardware virtual machine with its own kernel; other accounts' machines never share a core at the same time.",
      source: 'https://heaven.dev/docs/security',
    },
    soc2: { text: 'No SOC 2 report or other certification yet', source: 'https://heaven.dev/docs/security' },
  },
};
