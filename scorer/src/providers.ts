// The runner providers for GitHub Actions that ci-doctor knows: how to tell a provider's runner from a job's
// labels, how big it is, and what a minute on it costs at list price. Each entry was read from the provider's
// own pages on its `read` date; `page` is the one its prices were read from. A plan's included minutes, a
// discount, a prepaid rate's overage and storage aren't in a list price.
//
// The scorer prices a job from here (`runners.ts`), so a wrong entry is a wrong bill on every report: change a
// price only with its page open, and move `read` with it. An entry is data, with no function in it, so the
// site and the skills can show the same table.

/**
 * What a minute costs on one system: a price per vCPU, a price for each size by its vCPUs where the sizes
 * aren't in proportion, or one price whatever the size.
 */
export type Rate =
  | number
  | { readonly flat: number }
  | { readonly byVcpus: Readonly<Record<number, number>> };

export interface Provider {
  /** The name a report gives it. */
  readonly name: string;
  readonly site: string;
  /** The page its prices were read from. */
  readonly page: string;
  /** The day they were read. */
  readonly read: string;
  /**
   * The lowercase starts of its `runs-on` labels. A label is this provider's when it is one of these, or
   * starts with one followed by `-`, `=`, `/` or `,`.
   */
  readonly labels: ReadonlyArray<string>;
  /**
   * The seconds a job's time is rounded up to: 60 where each job is billed by the whole minute, 1 where it is
   * billed as run, and null where the provider's pages name no rounding, which counts as run.
   */
  readonly incrementSeconds: 1 | 60 | null;
  /** Where a job is billed by the whole minute, the seconds past one it may run before the next is billed. */
  readonly graceSeconds?: number;
  /** What a vCPU-minute, a size or any runner costs, by system. A system left out has no list price here. */
  readonly rates?: {
    readonly linux?: Rate;
    readonly linuxArm?: Rate;
    readonly windows?: Rate;
    readonly macos?: Rate;
  };
  /** Labels with a size and a price of their own, as `[vCPUs, US dollars a minute]`: null where no price is published. */
  readonly sizes?: Readonly<Record<string, readonly [number, number | null]>>;
  /** A pattern whose first group is the vCPUs a label of this provider names, where the usual ones miss it. */
  readonly size?: string;
  /**
   * The vCPUs of a Linux or Windows label that names no size: the provider's bare label, or one that names
   * Ubuntu, Linux or Windows. Any other label with no size has none, so a runner someone named after the
   * provider isn't billed as one.
   */
  readonly defaultVcpus?: number;
  /**
   * Namespace's unit minute. A Linux shape is the larger of its vCPUs and half its GB of memory in units, and
   * a Windows one `windows` times that, but for the shapes `linux` names with units of their own; a macOS
   * shape has the units `macos` gives it and no others. A shape is written as its label writes it: "4x8".
   */
  readonly units?: {
    readonly usd: number;
    readonly windows: number;
    readonly linux: Readonly<Record<string, number>>;
    readonly macos: Readonly<Record<string, number>>;
  };
  /** A pattern for labels the rates don't hold for, which stay unpriced. */
  readonly unpriced?: string;
  /**
   * A pattern for labels a customer names, a profile or a pool of machines: they give the provider and
   * nothing else, so a size read from one would be the customer's word for it. No size and no price.
   */
  readonly custom?: string;
  /** What a list price leaves out, or why there is none: a plan it needs, a default, a rate that changed. */
  readonly note?: string;
}

const READ = '2026-12-02';

/** Apple silicon runners at Blacksmith and WarpBuild, by vCPUs. */
const APPLE_SILICON: Rate = { byVcpus: { 6: 0.08, 12: 0.16 } };

/** Every provider but GitHub, whose own runners `runners.ts` prices from GitHub's tables. */
export const PROVIDERS: ReadonlyArray<Provider> = [
  {
    name: 'Blacksmith',
    site: 'https://www.blacksmith.sh',
    page: 'https://www.blacksmith.sh/pricing',
    read: READ,
    labels: ['blacksmith'],
    incrementSeconds: 60,
    rates: { linux: 0.002, linuxArm: 0.00125, windows: 0.004, macos: APPLE_SILICON },
    note: "Its pages name no rounding; it billed each job's started minutes on our own bills. Sticky disks, the Docker layer cache and static IPs cost extra.",
  },
  {
    name: 'Checklane',
    site: 'https://checklane.sh',
    page: 'https://checklane.sh/pricing',
    read: READ,
    labels: ['checklane'],
    incrementSeconds: 1,
    rates: { linux: 0.001 },
    defaultVcpus: 4,
    sizes: { 'checklane-kvm': [4, 0.004] },
    note: 'A label with no size is 4 vCPUs unless the organization changed its default.',
  },
  {
    name: 'Depot',
    site: 'https://depot.dev',
    page: 'https://depot.dev/docs/github-actions/runner-types',
    read: READ,
    labels: ['depot'],
    incrementSeconds: 1,
    rates: { linux: 0.003, linuxArm: 0.003, windows: 0.004 },
    size: '^depot-[a-z]+-(?:[\\d.]+|latest)(?:-arm)?-(\\d+)$',
    defaultVcpus: 2,
    sizes: {
      'depot-macos-latest': [9, 0.08],
      'depot-macos-26': [9, 0.08],
      'depot-macos-15': [7, 0.08],
    },
    note: 'Needs a plan, from $20 a month. Time is tracked by the second and billed in whole minutes for the month.',
  },
  {
    name: 'Namespace',
    site: 'https://namespace.so',
    page: 'https://namespace.so/pricing',
    read: READ,
    labels: ['nscloud', 'namespace-profile'],
    incrementSeconds: 60,
    graceSeconds: 15,
    units: {
      usd: 0.001,
      windows: 2,
      linux: { '64x128': 80, '64x256': 160, '64x512': 320 },
      macos: {
        '4x7': 40,
        '6x14': 60,
        '6x28': 75,
        '8x14': 80,
        '12x28': 120,
        '12x56': 180,
        '16x28': 160,
        '16x56': 200,
      },
    },
    size: '^nscloud-.*-(\\d+)x\\d+\\b',
    custom: '^namespace-profile\\b',
    note: "A unit minute at a plan's prepaid $0.001; past the plan's units it costs $0.0015. A job is billed at least a minute, and its last 15 seconds or less aren't. A profile label names a profile the customer made, not a size, so it has no price here, and neither does Linux on Apple silicon.",
  },
  {
    name: 'WarpBuild',
    site: 'https://www.warpbuild.com',
    page: 'https://www.warpbuild.com/pricing',
    read: READ,
    labels: ['warp'],
    incrementSeconds: 60,
    rates: { linux: 0.002, linuxArm: 0.0015, windows: 0.004, macos: APPLE_SILICON },
    size: '-(\\d+)x\\b',
    note: 'Cache storage and operations, and snapshots, cost extra.',
  },
  {
    name: 'Ubicloud',
    site: 'https://www.ubicloud.com',
    page: 'https://www.ubicloud.com/docs/about/pricing',
    read: READ,
    labels: ['ubicloud'],
    incrementSeconds: 60,
    rates: { linux: 0.001, linuxArm: 0.000625 },
    size: '^ubicloud-standard-(\\d+)\\b',
    defaultVcpus: 2,
    sizes: { 'ubicloud-arm': [2, 0.00125] },
    note: 'An x64 job runs on a premium runner by default, at this price, and on a standard one at $0.000625 a vCPU-minute when the premium ones are busy or turned off.',
  },
  {
    name: 'Avrea',
    site: 'https://avrea.com',
    page: 'https://avrea.com/pricing',
    read: READ,
    labels: ['avrea'],
    incrementSeconds: 1,
    rates: { linux: 0.002, linuxArm: 0.006, windows: 0.004, macos: 0.01 },
    defaultVcpus: 2,
    unpriced: '-\\d+gb$',
    note: 'A size with less memory, named with `-8gb` or `-16gb`, costs less and has no price here.',
  },
  {
    name: 'Luxor',
    site: 'https://luxor.ai',
    page: 'https://luxor.ai/docs/pricing',
    read: READ,
    labels: ['luxor', 'tenki'],
    incrementSeconds: 1,
    rates: { linux: 0.002 },
    size: '-(\\d+)c-\\d+g$',
    sizes: {
      'luxor-macos-26-mini': [2, 0.04],
      'luxor-macos-26-small': [4, 0.08],
      'luxor-macos-26-medium': [6, 0.12],
      'luxor-macos-26-large': [8, 0.16],
      'luxor-macos-26-xlarge': [14, 0.28],
    },
    note: 'Formerly Tenki, whose labels still run.',
  },
  {
    name: 'Groundbox',
    site: 'https://groundbox.dev',
    page: 'https://groundbox.dev/pricing',
    read: READ,
    labels: ['groundbox'],
    incrementSeconds: 1,
    rates: {
      linux: { byVcpus: { 2: 0.0035, 4: 0.007, 8: 0.013, 16: 0.0245 } },
      linuxArm: { byVcpus: { 2: 0.003, 4: 0.006, 8: 0.012, 16: 0.024 } },
      windows: { byVcpus: { 2: 0.007, 4: 0.014, 8: 0.026, 16: 0.049 } },
      macos: { flat: 0.05 },
    },
    unpriced: '^groundbox-(flex|auto)\\b',
    note: 'The prices for a team made from 1 December 2026; an older team keeps $0.0015 a vCPU-minute on Linux x64 for now. Flex runners cost half.',
  },
  {
    name: 'Celesto',
    site: 'https://celesto.ai',
    page: 'https://celesto.ai/docs/ci',
    read: READ,
    labels: ['celesto'],
    incrementSeconds: 1,
    sizes: {
      celesto: [1, 0.00025],
      'celesto-micro': [1, 0.00025],
      'celesto-small': [1, 0.00033333],
      'celesto-standard': [2, 0.0005],
      'celesto-memory': [2, 0.00066667],
      'celesto-large': [4, 0.00133333],
      'celesto-xl': [8, 0.00266667],
    },
    note: "A job's billed time includes preparing and cleaning up its runner.",
  },
  {
    name: 'boat',
    site: 'https://boat.dev',
    page: 'https://docs.boat.dev/pricing',
    read: READ,
    labels: ['boat'],
    incrementSeconds: 1,
    sizes: {
      'boat-small': [2, 0.0003],
      boat: [4, 0.0006],
      'boat-large': [8, 0.0012],
      'boat-xlarge': [16, 0.00333333],
    },
    note: "Needs a plan, from $20 a month, which comes back as VM time. A job start past the plan's count costs $0.03 to $0.07.",
  },
  {
    name: 'Homemade',
    site: 'https://homemade.dev',
    page: 'https://docs.homemade.dev/pricing',
    read: READ,
    labels: ['homemade'],
    incrementSeconds: 1,
    sizes: {
      'homemade-nano': [0.5, 0.0002],
      'homemade-tiny': [2, 0.00027],
      'homemade-small': [4, 0.00054],
      'homemade-medium': [8, 0.00108],
      'homemade-large': [16, 0.003],
    },
    note: 'Pro is $20 a month and includes $20 of running time; Hobby is free with lower limits.',
  },
  {
    name: 'Instabox',
    site: 'https://instabox.sh',
    page: 'https://instabox.sh/docs/pricing',
    read: READ,
    labels: ['instabox'],
    incrementSeconds: 1,
    sizes: {
      'instabox-small': [2, 0.00028333],
      'instabox-medium': [4, 0.00056667],
      'instabox-large': [8, 0.00113333],
      'instabox-xlarge': [16, 0.00226667],
      'instabox-2xlarge': [32, 0.00453333],
    },
    note: "Pro is $20 a month with $20 of credit. A job start past the plan's count costs extra, and a label that boots a snapshot has no price here.",
  },
  {
    name: 'Run Cloud',
    site: 'https://run.cloud',
    page: 'https://run.cloud/pricing',
    read: READ,
    labels: ['runcloud'],
    incrementSeconds: 1,
    sizes: {
      'runcloud-standard-2': [2, 0.00069444],
      'runcloud-standard-4': [4, 0.00138888],
      'runcloud-standard-8': [8, 0.00277776],
      'runcloud-standard-16': [16, 0.00555552],
    },
    note: 'Billed as sandbox time, by the core-second and the GiB-second.',
  },
  {
    name: 'Archil',
    site: 'https://archil.com',
    page: 'https://docs.archil.com/compute/ci-runners',
    read: READ,
    labels: ['archil'],
    incrementSeconds: null,
    sizes: {
      'archil-ubuntu-24.04-2cpu': [2, 0.0045],
      'archil-ubuntu-24.04-4cpu': [4, 0.009],
      'archil-ubuntu-24.04-8cpu': [8, 0.018],
      'archil-ubuntu-24.04-16cpu': [16, 0.036],
    },
    note: 'In preview. Needs the Developer plan, a $10 monthly minimum that usage counts toward. Outbound data, a cache save among it, costs $0.07 a GB.',
  },
  {
    name: 'StarSling',
    site: 'https://starsling.dev',
    page: 'https://docs.starsling.dev/pricing',
    read: READ,
    labels: ['starsling'],
    incrementSeconds: 1,
    rates: { linux: 0.002 },
    size: '^starsling-ubuntu-[\\d.]+-(\\d+)$',
    defaultVcpus: 4,
    sizes: { 'starsling-review': [4, 0.004] },
    note: 'A paid subscription from before per-second billing is billed by the minute until it is moved.',
  },
  {
    name: 'Runloft',
    site: 'https://runloft.dev',
    page: 'https://runloft.dev/pricing/',
    read: READ,
    labels: ['runloft'],
    incrementSeconds: 1,
    rates: { linux: 0.0015, linuxArm: 0.0012, windows: 0.0035 },
    defaultVcpus: 2,
    sizes: { 'runloft-macos-15': [6, 0.06] },
  },
  {
    name: 'Monk CI',
    site: 'https://monkci.com',
    page: 'https://monkci.com/docs/pricing',
    read: READ,
    labels: ['monkci'],
    incrementSeconds: null,
    rates: { linux: 0.002 },
    size: '^monkci-ubuntu-[\\d.]+-(\\d+)$',
    sizes: { 'monkci-ubuntu-latest': [32, 0.064] },
    note: 'Needs a plan: Pro is $20 a month with 5,000 2-vCPU minutes.',
  },
  {
    name: 'FlameWill',
    site: 'https://flamewill.com',
    page: 'https://flamewill.com/pricing/',
    read: READ,
    labels: ['flamewill'],
    incrementSeconds: 60,
    sizes: {
      'flamewill-2vcpu-8gb-ubuntu-2404': [2, 0.0009],
      'flamewill-4vcpu-16gb-ubuntu-2404': [4, 0.0022],
      'flamewill-8vcpu-32gb-ubuntu-2404': [8, 0.005],
      'flamewill-16vcpu-64gb-ubuntu-2404': [16, 0.0096],
    },
    note: 'arm64 only. Paid from prepaid credit, from $10. Sticky disks and its own artifacts cost extra.',
  },
  {
    name: 'Jog',
    site: 'https://usejog.com',
    page: 'https://usejog.com/pricing.md',
    read: READ,
    labels: ['jog'],
    incrementSeconds: 1,
    sizes: {
      jog: [2, 0.0012],
      'jog-max': [2, 0.0024],
      'jog-4vcpu': [4, 0.0024],
      'jog-max-4vcpu': [4, 0.0048],
      'jog-8vcpu': [8, 0.0044],
      'jog-max-8vcpu': [8, 0.0088],
      'jog-16vcpu': [16, 0.0088],
      'jog-max-16vcpu': [16, 0.0176],
      'jog-32vcpu': [32, 0.0176],
      'jog-max-32vcpu': [32, 0.0352],
    },
  },
  {
    name: 'FasterCI',
    site: 'https://fasterci.com',
    page: 'https://fasterci.com/docs/ephemeral-runners/',
    read: READ,
    labels: ['fasterci'],
    incrementSeconds: null,
    sizes: {
      'fasterci-medium': [2, 0.006],
      'fasterci-large': [4, 0.012],
      'fasterci-xlarge': [8, 0.024],
      'fasterci-2xlarge': [16, 0.05],
      'fasterci-arm-medium': [2, 0.006],
      'fasterci-arm-large': [4, 0.012],
      'fasterci-arm-xlarge': [8, 0.024],
      'fasterci-arm-2xlarge': [16, null],
    },
    note: "arm64 is in beta. Its page prices the largest arm64 size at a tenth of the x64 one's, so that size has no price here.",
  },
  {
    name: 'Latchkey',
    site: 'https://latchkey.dev',
    page: 'https://latchkey.dev/pricing',
    read: '2026-12-04',
    labels: ['latchkey'],
    incrementSeconds: 60,
    sizes: {
      'latchkey-small': [2, 0.0025],
      'latchkey-medium': [4, 0.005],
      'latchkey-large': [8, 0.01],
      'latchkey-xlarge': [16, 0.02],
    },
    custom: '^latchkey-(?!(?:small|medium|large|xlarge)$)',
    note: 'Needs a plan: Developer is $5 a month with 2,000 small-equivalent minutes, and a minute on medium, large or xlarge counts 2, 4 or 8. A custom runner, `latchkey-` and a name the customer gave it, costs $0.02 a minute whatever its size, so it has no price here.',
  },
  {
    name: 'Bitrise',
    site: 'https://bitrise.io',
    page: 'https://bitrise.io/pricing',
    read: READ,
    labels: ['bitrise-runner'],
    incrementSeconds: null,
    custom: '^bitrise-runner\\b',
    note: "A label names a machine pool the customer made, not a size, so a job has no price here. Its Linux machines cost $0.003125 a vCPU-minute from a Build Hub plan's budget.",
  },
  {
    name: 'RunsOn',
    site: 'https://runs-on.com',
    page: 'https://runs-on.com/pricing/',
    read: READ,
    labels: ['runs-on'],
    incrementSeconds: null,
    note: "No list price: a yearly licence, and the jobs run in the customer's own AWS account at AWS's prices.",
  },
  {
    name: 'RunJob',
    site: 'https://runjob.eu',
    page: 'https://runjob.eu/#Pricing',
    read: READ,
    labels: ['runjob', 'puzl'],
    incrementSeconds: 1,
    note: 'No price a minute: billed in euros for the vCPU-seconds and GB-seconds a job used, not for its time.',
  },
  {
    name: 'Blaze',
    site: 'https://runblaze.dev',
    page: 'https://runblaze.dev/pricing',
    read: READ,
    labels: ['blaze'],
    incrementSeconds: null,
    note: 'No price a minute: a flat monthly price for each unit of concurrency.',
  },
  {
    name: 'Incredibuild',
    site: 'https://www.incredibuild.com',
    page: 'https://www.incredibuild.com/ci-runners',
    read: READ,
    labels: ['incredibuild'],
    incrementSeconds: null,
    note: 'In early access, free for three months, with no price published after.',
  },
  {
    name: 'Heaven',
    site: 'https://heaven.dev',
    page: 'https://heaven.dev/pricing',
    read: '2026-12-04',
    labels: ['heaven'],
    incrementSeconds: null,
    custom: '^heaven\\b',
    note: 'No price a minute: a block of capacity held by the month or by the hour, billed whether or not jobs run, that runs as many runners as fit in it. A label names a runner the customer registered on one of its machines, not a size.',
  },
];
