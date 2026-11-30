// How many vCPUs a job's runner has, from the labels it ran on. A size named in a label wins: "-4core",
// "32-cores", "4vcpu", Namespace's "4x16", Depot's trailing "-8", WarpBuild's "-8x", Ubicloud's "standard-8". Otherwise GitHub's standard runners by
// their documented sizes (docs.github.com, "GitHub-hosted runners", read 21 Nov 2026): Linux and Windows 4 on a
// public repo and 2 on a private one, Intel macOS 4, Apple silicon macOS 3, ubuntu-slim 1. And its larger macOS
// runners, whose labels GitHub names ("Larger runners", read 23 Nov 2026): `-large` 12, `-xlarge` 5. Anything
// else, a self-hosted runner or a larger runner with a name of its own, such as `ubuntu-latest-large`, has no
// known size.

const NAMED = [
  /(\d+)\s*-?\s*(?:v?cpus?|cores?)\b/i,
  /\bnscloud-.*?-(\d+)x\d+\b/i,
  /\bdepot-[a-z]+-[\d.]+-(\d+)\b/i,
  /\bwarp-[a-z]+-[\w.]+-[a-z\d]+-(\d+)x\b/i,
  /\bubicloud-standard-(\d+)\b/i,
];

/** The vCPUs of the runner that `labels` name, or null where the labels don't say. */
export const vcpusOf = (labels: ReadonlyArray<string>, isPrivate: boolean): number | null => {
  for (const label of labels)
    for (const pattern of NAMED) {
      const size = Number(label.match(pattern)?.[1]);
      if (size > 0) return size;
    }

  const standard = labels.map((label) => label.toLowerCase());
  if (standard.includes('ubuntu-slim')) return 1;
  if (standard.some((label) => /^(ubuntu|windows)-(latest|[\d.]+)(-arm)?$/.test(label)))
    return isPrivate ? 2 : 4;
  if (standard.some((label) => /^macos-[\w.-]+-large$/.test(label))) return 12;
  if (standard.some((label) => /^macos-[\w.-]+-xlarge$/.test(label))) return 5;
  if (standard.some((label) => /^macos-(13|[\w.]+-intel)$/.test(label))) return 4;
  if (standard.some((label) => /^macos-[\w.-]+$/.test(label))) return 3;

  return null;
};

/** The label a runner is known by: the first that isn't `self-hosted`, or none. */
export const runnerOf = (labels: ReadonlyArray<string>): string | null =>
  labels.find((label) => label !== 'self-hosted') ?? null;

// What a minute on a runner costs at its provider's list price, in US dollars, read 30 Nov 2026 from the
// pages `PRICES.sources` names. Blacksmith, Depot, WarpBuild and Ubicloud price a runner by its vCPUs;
// Blacksmith's page prices its 2-vCPU runners, and its docs say the rest cost in proportion.
// Namespace prices a unit minute, a vCPU with 2 GB for a minute, at its Team plan's $0.001, with Windows
// at twice that and macOS at ten times. Ubicloud's are its standard runners' prices: an account with
// premium runners on pays 60% more for an x64 one. RunsOn has no list price, since its jobs run in the
// customer's own AWS account. A plan's included minutes, a discount and a contract aren't in a list price.
// GitHub bills each job's started minutes, as Blacksmith did on our own bills (guide section 2), and Ubicloud
// bills by the minute. Depot, Namespace and WarpBuild's pages name no rounding, so theirs count as run.

/** The day the list prices below were read, and the pages they were read from. Change both with any price. */
export const PRICES = {
  date: '2026-11-30',
  sources: [
    ['GitHub', 'https://docs.github.com/en/billing/reference/actions-runner-pricing'],
    ['Blacksmith', 'https://www.blacksmith.sh/pricing'],
    ['Depot', 'https://depot.dev/docs/github-actions/runner-types'],
    ['Namespace', 'https://namespace.so/pricing'],
    ['WarpBuild', 'https://www.warpbuild.com/docs/ci/cloud-runners'],
    ['Ubicloud', 'https://www.ubicloud.com/docs/about/pricing'],
  ],
} as const;

const GITHUB_LINUX: Record<number, number> = {
  2: 0.006,
  4: 0.012,
  8: 0.022,
  16: 0.042,
  32: 0.082,
  64: 0.162,
  96: 0.252,
};
const GITHUB_LINUX_ARM: Record<number, number> = {
  2: 0.005,
  4: 0.008,
  8: 0.014,
  16: 0.026,
  32: 0.05,
  64: 0.098,
};
const GITHUB_WINDOWS: Record<number, number> = {
  4: 0.022,
  8: 0.042,
  16: 0.082,
  32: 0.162,
  64: 0.322,
  96: 0.552,
};
const GITHUB_WINDOWS_ARM: Record<number, number> = {
  2: 0.008,
  4: 0.014,
  8: 0.026,
  16: 0.05,
  32: 0.098,
  64: 0.194,
};
/** Apple silicon runners at Blacksmith and WarpBuild, by vCPUs: $0.08 a minute for 6. */
const APPLE_SILICON: Record<number, number> = { 6: 0.08, 12: 0.16 };

/** The first size a label names, as `vcpusOf` reads one, or null. */
const namedSize = (labels: ReadonlyArray<string>): number | null => {
  for (const label of labels)
    for (const pattern of NAMED) {
      const size = Number(label.match(pattern)?.[1]);
      if (size > 0) return size;
    }

  return null;
};

/** What a runner's minute costs and how its provider bills one: some round each job up to a whole minute. */
export interface Price {
  usdPerMinute: number;
  wholeMinutes: boolean;
}

const exact = (usdPerMinute: number | undefined): Price | null =>
  usdPerMinute === undefined ? null : { usdPerMinute, wholeMinutes: false };
const whole = (usdPerMinute: number | undefined): Price | null =>
  usdPerMinute === undefined ? null : { usdPerMinute, wholeMinutes: true };

const blacksmithPrice = (label: string, size: number | null): Price | null => {
  if (size === null) return null;
  if (label.includes('macos')) return whole(APPLE_SILICON[size]);

  return whole(size * (label.includes('windows') ? 0.004 : /-arm\b/.test(label) ? 0.00125 : 0.002));
};

const depotPrice = (label: string): Price | null => {
  if (label.startsWith('depot-macos-')) return exact(0.08);
  if (!/^depot-(ubuntu|windows)-/.test(label) || /-gpu\b/.test(label)) return null;
  const cpus = Number(label.match(/-(\d+)$/)?.[1] ?? 2);

  return exact(cpus * (label.startsWith('depot-windows-') ? 0.004 : 0.003));
};

const namespacePrice = (label: string): Price | null => {
  const shape = label.match(/-(\d+)x(\d+)\b/);
  if (!shape) return null;
  const units = Math.max(Number(shape[1]), Number(shape[2]) / 2);
  const platform = label.includes('macos') ? 10 : label.includes('windows') ? 2 : 1;

  return exact(units * platform * 0.001);
};

const warpbuildPrice = (label: string, size: number | null): Price | null => {
  if (size === null) return null;
  if (label.includes('macos') || label.endsWith('-xfast')) return exact(APPLE_SILICON[size]);

  return exact(
    size * (label.includes('windows') ? 0.004 : label.includes('-arm64-') ? 0.0015 : 0.002),
  );
};

const githubPrice = (names: ReadonlyArray<string>, size: number | null): Price | null => {
  if (names.includes('ubuntu-slim')) return whole(0.002);
  const standard = names.find((label) => /^(ubuntu|windows)-(latest|[\d.]+)(-arm)?$/.test(label));
  if (standard)
    return whole(
      standard.startsWith('windows-') ? 0.01 : standard.endsWith('-arm') ? 0.005 : 0.006,
    );

  const larger = names.find((label) => /^(ubuntu|windows)-/.test(label));
  if (larger && size !== null) {
    const arm = /\barm(64)?\b/.test(larger);
    const table = larger.startsWith('windows-')
      ? arm
        ? GITHUB_WINDOWS_ARM
        : GITHUB_WINDOWS
      : arm
        ? GITHUB_LINUX_ARM
        : GITHUB_LINUX;
    return whole(table[size]);
  }

  if (names.some((label) => /^macos-[\w.-]+-large$/.test(label))) return whole(0.077);
  if (names.some((label) => /^macos-[\w.-]+-xlarge$/.test(label))) return whole(0.102);
  if (names.some((label) => /^macos-[\w.-]+$/.test(label))) return whole(0.062);

  return null;
};

/**
 * The list price of the runner that `labels` name, or null where the labels don't say whose it is or what
 * size: a self-hosted runner, a larger runner with a name of its own, or a provider with no list price. A
 * standard GitHub runner is priced as a private repo pays for it, though a public repo pays nothing.
 */
export const priceOf = (labels: ReadonlyArray<string>): Price | null => {
  const names = labels.map((label) => label.toLowerCase());
  if (names.includes('self-hosted')) return null;
  const size = namedSize(labels);

  const from = (prefix: string) => names.find((label) => label.startsWith(prefix));
  const blacksmith = from('blacksmith-');
  if (blacksmith) return blacksmithPrice(blacksmith, size);
  const depot = from('depot-');
  if (depot) return depotPrice(depot);
  const namespace = from('nscloud-');
  if (namespace) return namespacePrice(namespace);
  const warpbuild = from('warp-');
  if (warpbuild) return warpbuildPrice(warpbuild, size);
  const ubicloud = from('ubicloud');
  if (ubicloud) return ubicloud.includes('gpu') ? null : whole((size ?? 2) * 0.000625);

  return githubPrice(names, size);
};

/** What a job of `minutes` on `price`'s runner costs, in US dollars. */
export const costOf = (minutes: number, price: Price): number =>
  (price.wholeMinutes ? Math.max(1, Math.ceil(minutes)) : minutes) * price.usdPerMinute;
