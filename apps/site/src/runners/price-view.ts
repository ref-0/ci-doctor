import { costOf, type PriceLine, type System, SYSTEMS } from './catalogue';
import { idOf, perMinuteWords, type Runner, runnerById } from './runners';

/**
 * A provider page's query: the price worked out, by its system, its size and, for a price a
 * vCPU, how many; a job's minutes and its runs a month; the measured runner shown; and the
 * providers it's compared with, their ids joined by commas, or "none". Each is left out when it's
 * the usual one.
 */
export interface ProviderSearch {
  readonly system?: System | undefined;
  readonly size?: string | undefined;
  readonly vcpus?: number | undefined;
  readonly minutes?: number | undefined;
  readonly runs?: number | undefined;
  readonly measured?: string | undefined;
  readonly vs?: string | undefined;
}

/** A job's minutes and its runs a month, when a query names none: a short job, run often. */
export const USUAL_MINUTES = 2.5;

export const USUAL_RUNS = 1000;

/** The size a price is worked out at, when nothing else says: what every provider is compared at. */
const USUAL_VCPUS = 4;

/** The most providers a page compares with at once. */
export const MOST_COMPARED = 3;

/** The most of each a query may name. */
const MOST = { vcpus: 192, minutes: 600, runs: 1_000_000 } as const;

/** The text a query's value is, from JSON's text of it, or none for a list, an object or a number. */
const textIn = (json: string) => (/^"[^"\\]*"$/.test(json) ? json.slice(1, -1) : '');

/** A query's number, as text or a number, or undefined where it's none or out of `(0, most]`. */
const numberIn = (json: string, most: number, whole: boolean) => {
  const words = json.replace(/^"|"$/g, '');
  if (!/^\d+(\.\d+)?$/.test(words)) return undefined;

  const number = Number(words);
  if (number <= 0 || number > most || (whole && !Number.isInteger(number))) return undefined;

  return number;
};

interface RawProviderSearch {
  readonly system?: unknown;
  readonly size?: unknown;
  readonly vcpus?: unknown;
  readonly minutes?: unknown;
  readonly runs?: unknown;
  readonly measured?: unknown;
  readonly vs?: unknown;
}

/** A provider page's query from what the address holds: anything it can't read is left out. */
export const providerSearchOf = (search: RawProviderSearch): ProviderSearch => {
  const system = SYSTEMS.find((each) => each === textIn(JSON.stringify(search.system ?? '')));
  const size = textIn(JSON.stringify(search.size ?? ''));
  const measured = textIn(JSON.stringify(search.measured ?? ''));
  const minutes = numberIn(JSON.stringify(search.minutes ?? ''), MOST.minutes, false);
  const runs = numberIn(JSON.stringify(search.runs ?? ''), MOST.runs, true);
  const vs = textIn(JSON.stringify(search.vs ?? ''));
  const ids = [...new Set(vs.split(','))].filter((id) => runnerById(id) !== undefined);

  return {
    system,
    size: /^[a-z0-9-]+$/.test(size) ? size : undefined,
    vcpus: numberIn(JSON.stringify(search.vcpus ?? ''), MOST.vcpus, true),
    minutes: minutes === USUAL_MINUTES ? undefined : minutes,
    runs: runs === USUAL_RUNS ? undefined : runs,
    measured: /^[\w.-]+$/.test(measured) ? measured : undefined,
    vs: vs === 'none' ? vs : ids.length === 0 ? undefined : ids.slice(0, MOST_COMPARED).join(','),
  };
};

/** Who a provider's page compares with, when its query names none: GitHub, but on GitHub's own. */
const usualCompared = (runner: Runner) => (runner.id === 'github' ? [] : ['github']);

/** The providers a page compares its own with, in the query's order, never itself. */
export const comparedOf = (runner: Runner, vs: string | undefined): ReadonlyArray<Runner> =>
  (vs === undefined ? usualCompared(runner) : vs.split(',')).flatMap((id) => {
    const other = runnerById(id);

    return other === undefined || other.id === runner.id ? [] : [other];
  });

/** The query's words for comparing with these providers: left out for the usual ones. */
export const vsOf = (runner: Runner, ids: ReadonlyArray<string>): string | undefined => {
  if (ids.join(',') === usualCompared(runner).join(',')) return undefined;

  return ids.length === 0 ? 'none' : ids.join(',');
};

/** One size a provider prices: its line, its name in a query, and whether it's a price a vCPU. */
export interface SizeChoice {
  readonly key: string;
  readonly line: PriceLine;
  /** True where the line is a rate a vCPU, so any count of them can be asked for. */
  readonly perVcpu: boolean;
}

/** Whether a line is a rate a vCPU rather than one runner's price. */
const isRate = (line: PriceLine) => line.vcpus === 1 && line.label === undefined;

/** The sizes a provider prices on a system, each once, in the catalogue's order. */
export const choicesOn = (runner: Runner, system: System): ReadonlyArray<SizeChoice> => {
  const seen = new Set<string>();

  return runner.prices.flatMap((line) => {
    const key = idOf(line.label ?? line.size);
    if (line.system !== system || line.usd === null || seen.has(key)) return [];

    seen.add(key);

    return [{ key, line, perVcpu: isRate(line) }];
  });
};

/** The systems a provider lists a price on, in the catalogue's order. */
export const pricedSystems = (runner: Runner): ReadonlyArray<System> =>
  SYSTEMS.filter((system) => choicesOn(runner, system).length > 0);

/** What a price is worked out at: a system, a size, its vCPUs where it has a count, and its price a minute. */
export interface Priced {
  readonly system: System;
  readonly choice: SizeChoice;
  readonly vcpus: number | undefined;
  readonly usd: number;
}

/**
 * The price a query asks for, or the usual one where it names none the provider has: x64 Linux
 * (or the first system it prices), at 4 vCPUs where it has them. Undefined with no list price.
 */
export const pricedOf = (runner: Runner, search: ProviderSearch): Priced | undefined => {
  const systems = pricedSystems(runner);
  const system = systems.find((each) => each === search.system) ?? systems[0];
  if (system === undefined) return undefined;

  const choices = choicesOn(runner, system);
  const choice =
    choices.find(({ key }) => key === search.size) ??
    choices.find(({ line }) => line.vcpus === USUAL_VCPUS) ??
    choices.find(({ perVcpu }) => perVcpu) ??
    choices[0];
  if (choice === undefined || choice.line.usd === null) return undefined;

  const vcpus = choice.perVcpu ? (search.vcpus ?? USUAL_VCPUS) : choice.line.vcpus;
  const usd = choice.perVcpu
    ? Math.round(choice.line.usd * (vcpus ?? 1) * 1e6) / 1e6
    : choice.line.usd;

  return { system, choice, vcpus, usd };
};

/**
 * Another provider's size to set a price against: its size of the same system with as many vCPUs,
 * a rate a vCPU at that many, else the nearest, the larger on a tie. Undefined where it prices
 * none of the system or the size has no count.
 */
export const besideOf = (other: Runner, system: System, vcpus: number | undefined) => {
  if (vcpus === undefined) return undefined;

  const lines = other.prices.flatMap((line) => {
    if (line.system !== system || line.usd === null) return [];

    if (isRate(line)) return [{ ...line, vcpus, usd: Math.round(line.usd * vcpus * 1e6) / 1e6 }];

    return line.vcpus === undefined ? [] : [{ ...line, vcpus: line.vcpus, usd: line.usd }];
  });
  const [nearest] = lines.toSorted(
    (a, b) => Math.abs(a.vcpus - vcpus) - Math.abs(b.vcpus - vcpus) || b.vcpus - a.vcpus,
  );

  return nearest === undefined
    ? undefined
    : { ...nearest, runner: other, same: nearest.vcpus === vcpus };
};

/** How a provider bills a job, as the scorer prices one: by the whole minute, or as it ran where its pages say so or don't say. */
const billingOf = (runner: Runner) =>
  runner.graceSeconds === undefined
    ? { wholeMinutes: runner.billedBy === 'minute' }
    : { wholeMinutes: runner.billedBy === 'minute', graceSeconds: runner.graceSeconds };

/** The minutes a job of `minutes` is billed on a provider: what it ran, or whole minutes. */
export const billedMinutes = (runner: Runner, minutes: number) =>
  costOf(minutes, { usdPerMinute: 1, ...billingOf(runner) });

/** What `runs` jobs of `minutes` cost at `usd` a minute, as the provider bills them. */
export const monthOf = (runner: Runner, usd: number, minutes: number, runs: number) =>
  costOf(minutes, { usdPerMinute: usd, ...billingOf(runner) }) * runs;

/** Dollars in words: to the cent from a dollar, "$1,240.00", and as a price a minute under one, "$0.075". */
export const dollarsWords = (usd: number) =>
  usd >= 1
    ? `$${usd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
    : perMinuteWords(usd);
