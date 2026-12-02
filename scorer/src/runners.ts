// How many vCPUs a job's runner has, whose runner it is and what a minute on it costs, from the labels it ran
// on. A provider's labels, sizes and prices are in `providers.ts`; GitHub's own are here. A size named in a
// label wins: "-4core", "32-cores", "4vcpu", and each provider's own way of naming one. Otherwise GitHub's
// standard runners by their documented sizes (docs.github.com, "GitHub-hosted runners", read 21 Nov 2026):
// Linux and Windows 4 on a public repo and 2 on a private one, Intel macOS 4, Apple silicon macOS 3,
// ubuntu-slim 1. And its larger macOS runners, whose labels GitHub names ("Larger runners", read 23 Nov 2026):
// `-large` 12, `-xlarge` 5. Anything else, a self-hosted runner or a larger runner with a name of its own,
// such as `ubuntu-latest-large`, has no known size.
import { PROVIDERS } from './providers.ts';
import type { Provider, Rate } from './providers.ts';

/** A size any provider's label may name: "-4core", "32-cores", "4vcpu", "8cpu". */
const NAMED = /(\d+)\s*-?\s*(?:v?cpus?|cores?)\b/i;

/** A provider's runner, by the label that names it, lowercase and without the options after a `/`. */
interface Hit {
  provider: Provider;
  label: string;
}

const isOf = (label: string, start: string) =>
  label === start || (label.startsWith(start) && '-=/,'.includes(label[start.length]!));

/**
 * The provider whose runner `labels` name, with the label that says so, or null for GitHub's own and any
 * other. Beside `self-hosted`, only a provider's named size counts: any other label that starts as a
 * provider's does is a name someone gave their own runner.
 */
const hitOf = (labels: ReadonlyArray<string>): Hit | null => {
  const names = labels.map((raw) => raw.toLowerCase());
  const ownMachine = names.includes('self-hosted');

  for (const name of names) {
    const label = name.split('/')[0]!;
    const provider = PROVIDERS.find((p) => p.labels.some((start) => isOf(name, start)));
    if (provider && (!ownMachine || provider.sizes?.[label])) return { provider, label };
  }

  return null;
};

/** The provider whose runner `labels` name, or null for GitHub's own, a self-hosted runner and any other. */
export const providerOf = (labels: ReadonlyArray<string>): Provider | null =>
  hitOf(labels)?.provider ?? null;

/** Whether a provider's label is one its customer named, which says nothing of the runner. */
const isCustom = ({ provider, label }: Hit) =>
  provider.custom !== undefined && new RegExp(provider.custom).test(label);

/** The vCPUs a provider's label names: the size's own, then the provider's pattern, then the usual one. */
const sizeIn = ({ provider, label }: Hit): number | null => {
  const own = provider.sizes?.[label]?.[0];
  if (own !== undefined) return own;
  const named = Number(
    (provider.size ? label.match(new RegExp(provider.size, 'i'))?.[1] : undefined) ??
      label.match(NAMED)?.[1],
  );

  return named > 0 ? named : null;
};

/** A provider's default size, for its bare label and one that names Ubuntu, Linux or Windows and no size. */
const defaultSize = ({ provider, label }: Hit): number | null =>
  provider.labels.includes(label) || /-(ubuntu|linux|windows)(-|$)/.test(label)
    ? (provider.defaultVcpus ?? null)
    : null;

/** The first size a label names, or null. */
const namedSize = (labels: ReadonlyArray<string>): number | null => {
  for (const label of labels) {
    const size = Number(label.match(NAMED)?.[1]);
    if (size > 0) return size;
  }

  return null;
};

/** The vCPUs of the runner that `labels` name, or null where the labels don't say. */
export const vcpusOf = (labels: ReadonlyArray<string>, isPrivate: boolean): number | null => {
  const hit = hitOf(labels);
  if (hit && isCustom(hit)) return null;
  const size = (hit && sizeIn(hit)) ?? namedSize(labels) ?? (hit && defaultSize(hit)) ?? null;
  if (size !== null || hit) return size;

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

// What a minute on a runner costs at its provider's list price, in US dollars. GitHub's prices are below, read
// 30 Nov 2026; every other provider's are in `providers.ts`, each with its page and the day it was read. GitHub
// bills each job's started minutes, and so do the providers whose `incrementSeconds` is 60, but for the
// `graceSeconds` one of them leaves unbilled; a provider whose pages name no rounding counts as billed as run.

/** GitHub's name in a report's prices, and the page its prices were read from. */
const GITHUB = [
  'GitHub',
  'https://docs.github.com/en/billing/reference/actions-runner-pricing',
] as const;

/** The day the newest list price was read, and each priced provider with the page its prices were read from. */
export const PRICES = {
  date: PROVIDERS.map((p) => p.read)
    .toSorted()
    .at(-1)!,
  sources: [
    GITHUB,
    ...PROVIDERS.filter((p) => p.rates || p.sizes || p.units).map((p) => [p.name, p.page] as const),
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

/**
 * What a runner's minute costs and how its provider bills one: some round each job up to a whole minute, and
 * one of those leaves a job's last `graceSeconds` or less unbilled.
 */
export interface Price {
  usdPerMinute: number;
  wholeMinutes: boolean;
  graceSeconds?: number;
}

const whole = (usdPerMinute: number | undefined): Price | null =>
  usdPerMinute === undefined ? null : { usdPerMinute, wholeMinutes: true };

/** What `rate` makes a minute on a runner of `size` vCPUs cost, or undefined where it doesn't say. */
const atRate = (rate: Rate | undefined, size: number | null): number | undefined => {
  if (rate === undefined) return undefined;

  if (typeof rate === 'number') return size === null ? undefined : size * rate;

  if ('flat' in rate) return rate.flat;

  return size === null ? undefined : rate.byVcpus[size];
};

/** A provider's price for the runner its label names. A GPU runner, and one whose label asks for other terms, has none. */
const providerPrice = (hit: Hit): Price | null => {
  const { provider, label } = hit;
  if (/gpu/.test(label) || label.includes(';') || isCustom(hit)) return null;
  const bill = (usdPerMinute: number | null | undefined): Price | null =>
    usdPerMinute === undefined || usdPerMinute === null
      ? null
      : {
          usdPerMinute,
          wholeMinutes: provider.incrementSeconds === 60,
          ...(provider.graceSeconds === undefined ? {} : { graceSeconds: provider.graceSeconds }),
        };

  const own = provider.sizes?.[label];
  if (own) return bill(own[1]);

  if (provider.unpriced && new RegExp(provider.unpriced).test(label)) return null;

  const macos = label.includes('macos') || label.endsWith('-xfast');
  const windows = label.includes('windows');

  if (provider.units) {
    const shape = label.match(/-(\d+)x(\d+)\b/);
    if (!shape) return null;
    const named = `${shape[1]}x${shape[2]}`;
    const byRule = Math.max(Number(shape[1]), Number(shape[2]) / 2);
    const units = macos
      ? provider.units.macos[named]
      : windows
        ? byRule * provider.units.windows
        : (provider.units.linux[named] ?? byRule);

    return bill(units === undefined ? undefined : units * provider.units.usd);
  }

  const system = macos
    ? 'macos'
    : windows
      ? 'windows'
      : /-arm(64)?\b/.test(label)
        ? 'linuxArm'
        : 'linux';
  const size = sizeIn(hit) ?? defaultSize(hit);

  return bill(atRate(provider.rates?.[system], size));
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
  const hit = hitOf(labels);
  if (hit) return providerPrice(hit);
  const names = labels.map((label) => label.toLowerCase());
  if (names.includes('self-hosted')) return null;

  return githubPrice(names, namedSize(labels));
};

/** The minutes a job of `minutes` is billed on `price`'s runner: at least one, where its provider bills by the whole minute. */
const billedMinutes = (minutes: number, price: Price): number => {
  if (!price.wholeMinutes) return minutes;
  const whole = Math.floor(minutes);
  const pastGrace = (minutes - whole) * 60 > (price.graceSeconds ?? 0);

  return Math.max(1, whole + (pastGrace ? 1 : 0));
};

/** What a job of `minutes` on `price`'s runner costs, in US dollars. */
export const costOf = (minutes: number, price: Price): number =>
  billedMinutes(minutes, price) * price.usdPerMinute;
