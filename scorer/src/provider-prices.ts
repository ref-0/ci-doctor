// A provider's list prices as lines a table can show, one a size, and what one size costs at each provider,
// so two providers compare. Both read the catalogue in `providers.ts` and GitHub's prices in `runners.ts`,
// which price a report's jobs: a table drawn from these can't disagree with a report's cost.
import type { Provider, Rate } from './providers.ts';
import { priceOf } from './runners.ts';

/** The systems a runner's price is told apart by. */
export const SYSTEMS = ['linux', 'linuxArm', 'windows', 'macos'] as const;
export type System = (typeof SYSTEMS)[number];

/** What one runner costs a minute at list price: a size, a named label or a rate. */
export interface PriceLine {
  readonly system: System;
  /** The size in words: "4 vCPUs", "a vCPU", "any size", "6 vCPUs, 14 GB". */
  readonly size: string;
  /** Its vCPUs, where the line is one size. */
  readonly vcpus: number | undefined;
  /** The `runs-on` label that asks for it, where the provider names one. */
  readonly label: string | undefined;
  /** US dollars a minute, or null where the provider's page gives the size and no price. */
  readonly usd: number | null;
}

/** The size every provider is compared at: 4 vCPUs. */
export const COMPARED_VCPUS = 4;

/** The system a named size's label is for, as the scorer reads it. */
const systemOf = (label: string): System => {
  if (label.includes('macos')) return 'macos';

  if (label.includes('windows')) return 'windows';

  return /-arm(64)?\b/.test(label) ? 'linuxArm' : 'linux';
};

const vcpuWords = (vcpus: number) => (vcpus === 1 ? '1 vCPU' : `${vcpus} vCPUs`);

/** A price free of the dust a product of floats leaves: 4 × 0.0006 is 0.0024. */
const exact = (usd: number) => Math.round(usd * 1e6) / 1e6;

/** A rate's lines for one system: each size of a table, or the one rate. */
const rateLines = (system: System, rate: Rate): PriceLine[] => {
  if (typeof rate === 'number') return [{ system, size: 'a vCPU', vcpus: 1, label: undefined, usd: rate }];

  if ('flat' in rate)
    return [{ system, size: 'any size', vcpus: undefined, label: undefined, usd: rate.flat }];

  return Object.entries(rate.byVcpus).map(([vcpus, usd]) => ({
    system,
    size: vcpuWords(Number(vcpus)),
    vcpus: Number(vcpus),
    label: undefined,
    usd,
  }));
};

/** Namespace's lines: its unit for Linux and Windows, and each shape with units of its own. */
const unitLines = (units: NonNullable<Provider['units']>): PriceLine[] => {
  const sized = (system: System, named: string, count: number): PriceLine => {
    const [vcpus = 0, gb = 0] = named.split('x').map(Number);

    return {
      system,
      size: `${vcpuWords(vcpus)}, ${gb} GB`,
      vcpus,
      label: undefined,
      usd: exact(count * units.usd),
    };
  };

  return [
    { system: 'linux', size: 'a vCPU with 2 GB', vcpus: 1, label: undefined, usd: units.usd },
    ...Object.entries(units.linux).map(([named, count]) => sized('linux', named, count)),
    {
      system: 'windows',
      size: 'a vCPU with 2 GB',
      vcpus: 1,
      label: undefined,
      usd: exact(units.usd * units.windows),
    },
    ...Object.entries(units.macos).map(([named, count]) => sized('macos', named, count)),
  ];
};

const inOrder = (lines: PriceLine[]) =>
  lines.toSorted(
    (a, b) =>
      SYSTEMS.indexOf(a.system) - SYSTEMS.indexOf(b.system) ||
      (a.vcpus ?? Infinity) - (b.vcpus ?? Infinity) ||
      (a.usd ?? Infinity) - (b.usd ?? Infinity),
  );

/** Every list price a provider's entry holds, a line each, in the systems' order and smallest first. */
export const priceLines = (provider: Provider): PriceLine[] =>
  inOrder([
    ...SYSTEMS.flatMap((system) => {
      const rate = provider.rates?.[system];

      return rate === undefined ? [] : rateLines(system, rate);
    }),
    ...(provider.units === undefined ? [] : unitLines(provider.units)),
    ...Object.entries(provider.sizes ?? {}).map(([label, [vcpus, usd]]): PriceLine => ({
      system: systemOf(label),
      size: vcpuWords(vcpus),
      vcpus,
      label,
      usd,
    })),
  ]);

/**
 * What 4 vCPUs of `system` cost a minute at a provider: 4 of its rate, or its table's price for 4; else its
 * named size of 4, the cheapest where it has two; else 4 of its units, or on macOS its cheapest shape of 4;
 * or null where it prices none. The rate comes first because a named size beside one is a runner for one
 * purpose, as StarSling's review runner is, and not what a job would pay.
 */
export const usdAt4 = (provider: Provider, system: System): number | null => {
  const rate = provider.rates?.[system];
  if (typeof rate === 'number') return exact(COMPARED_VCPUS * rate);

  if (rate !== undefined && 'flat' in rate) return rate.flat;

  const tabled = rate?.byVcpus[COMPARED_VCPUS];
  if (tabled !== undefined) return tabled;

  const named = Object.entries(provider.sizes ?? {}).flatMap(([label, [vcpus, usd]]) =>
    systemOf(label) === system && vcpus === COMPARED_VCPUS && usd !== null ? [usd] : [],
  );
  if (named.length > 0) return Math.min(...named);

  const { units } = provider;
  if (units === undefined || system === 'linuxArm') return null;

  if (system === 'macos') {
    const shapes = Object.entries(units.macos).flatMap(([shape, count]) =>
      shape.startsWith(`${COMPARED_VCPUS}x`) ? [exact(count * units.usd)] : [],
    );

    return shapes.length > 0 ? Math.min(...shapes) : null;
  }

  return exact(COMPARED_VCPUS * units.usd * (system === 'windows' ? units.windows : 1));
};

/** GitHub's own runners, as a provider's entry would name them: where its prices are, and when they were read. */
export const GITHUB = {
  name: 'GitHub',
  site: 'https://github.com/features/actions',
  page: 'https://docs.github.com/en/billing/reference/actions-runner-pricing',
  read: '2026-11-30',
  note: "A public repo pays nothing for the standard runners. A larger runner's label is one its organization chose; these are GitHub's examples.",
} as const;

/** GitHub's own runners' lines, from the scorer's prices for the labels GitHub documents. */
export const githubLines = (): PriceLine[] => {
  const line = (system: System, size: string, vcpus: number, label: string): PriceLine => ({
    system,
    size,
    vcpus,
    label,
    usd: priceOf([label])?.usdPerMinute ?? null,
  });
  const larger = (system: System, start: string) =>
    [4, 8, 16, 32, 64].map((vcpus) => line(system, vcpuWords(vcpus), vcpus, `${start}-${vcpus}-cores`));

  return [
    line('linux', '2 vCPUs, 4 on a public repo', 2, 'ubuntu-latest'),
    ...larger('linux', 'ubuntu-latest'),
    line('linuxArm', '2 vCPUs, 4 on a public repo', 2, 'ubuntu-24.04-arm'),
    ...larger('linuxArm', 'ubuntu-24.04-arm64'),
    line('windows', '2 vCPUs, 4 on a public repo', 2, 'windows-latest'),
    ...larger('windows', 'windows-latest'),
    line('macos', '3 vCPUs', 3, 'macos-latest'),
    line('macos', '5 vCPUs', 5, 'macos-latest-xlarge'),
    line('macos', '12 vCPUs, Intel', 12, 'macos-latest-large'),
  ].filter((each) => each.usd !== null);
};

/** What 4 vCPUs of Linux cost a minute on GitHub's own larger runner. */
export const githubUsdAt4 = (): number | null =>
  priceOf([`ubuntu-latest-${COMPARED_VCPUS}-cores`])?.usdPerMinute ?? null;
