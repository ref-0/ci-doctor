import {
  COMPARED_VCPUS,
  type Fact,
  type FeatureKey,
  FEATURES,
  type Features,
  GITHUB_RUNNERS,
  githubLines,
  githubUsdAt4,
  type PriceLine,
  priceLines,
  type Provider,
  providerOf,
  PROVIDERS,
  type System,
  usdAt4,
} from './catalogue';

/** GitHub's name here, and its own runners' names in a report. */
export const GITHUB = GITHUB_RUNNERS.name;

/** A system's name in a table. */
export const systemWords: Readonly<Record<System, string>> = {
  linux: 'Linux x64',
  linuxArm: 'Linux arm64',
  windows: 'Windows',
  macos: 'macOS',
};

/** How a provider answers one of the yes-or-no questions, as a table shows it. */
export type Answer = 'yes' | 'no' | 'soon' | 'cap' | 'alert' | 'unknown';

/** A provider as the runners pages show it. */
export interface Runner {
  /** Its name in a path: "checklane", "run-cloud". */
  readonly id: string;
  readonly name: string;
  readonly site: string;
  /** The page its prices were read from, and the day. */
  readonly pricePage: string;
  readonly read: string;
  /** Whether a job is billed as run or by the whole minute, where its pages say. */
  readonly billedBy: 'second' | 'minute' | undefined;
  /** The seconds past a whole minute a job may run before the next is billed. */
  readonly graceSeconds: number | undefined;
  /** What 4 vCPUs of Linux cost a minute, the size every provider is compared at, or null with no list price. */
  readonly usdAt4: number | null;
  /** True where that price is an arm64 runner's, the only Linux the provider runs. */
  readonly armOnly: boolean;
  /** What 4 vCPUs of each system cost a minute, or null where it lists none. */
  readonly at4: Readonly<Record<System, number | null>>;
  readonly prices: ReadonlyArray<PriceLine>;
  /** Each system it runs: true, false, or undefined where its pages don't say. */
  readonly runs: Readonly<Record<System | 'gpu', boolean | undefined>>;
  readonly answers: Readonly<Record<FeatureKey, Answer>>;
  readonly features: Features;
  /** What a list price leaves out, or why there is none. */
  readonly note: string | undefined;
}

/** A name as a path holds it: lowercase, its other characters a hyphen. */
export const idOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** How a table shows a fact: its word for the answer, or "unknown" where the provider's pages don't say. */
const answerOf = (fact: Fact<boolean | 'cap' | 'alert' | 'none'> | undefined): Answer => {
  if (fact === undefined) return 'unknown';

  if (fact.soon === true) return 'soon';

  if (fact.value === 'cap' || fact.value === 'alert') return fact.value;

  return fact.value === true ? 'yes' : 'no';
};

const answersOf = (features: Features): Record<FeatureKey, Answer> => ({
  dockerLayerCache: answerOf(features.dockerLayerCache),
  persistentDisks: answerOf(features.persistentDisks),
  cacheBackend: answerOf(features.cacheBackend),
  staticIps: answerOf(features.staticIps),
  sshDebug: answerOf(features.sshDebug),
  jobMetrics: answerOf(features.jobMetrics),
  spendLimit: answerOf(features.spendLimit),
  ownCloud: answerOf(features.ownCloud),
  mcp: answerOf(features.mcp),
  cli: answerOf(features.cli),
  api: answerOf(features.api),
});

/** The systems a provider runs: what its pages say, and any it prices. */
const runsOf = (features: Features, prices: ReadonlyArray<PriceLine>): Runner['runs'] => {
  const priced = (system: System) =>
    prices.some((line) => line.system === system) ? true : undefined;

  return {
    linux: features.systems.linuxX64 ?? priced('linux'),
    linuxArm: features.systems.linuxArm64 ?? priced('linuxArm'),
    windows: features.systems.windows ?? priced('windows'),
    macos: features.systems.macos ?? priced('macos'),
    gpu: features.systems.gpu,
  };
};

/** How a provider bills a job's time, from the seconds it rounds a job up to: none where its pages don't say. */
const billedByOf = (incrementSeconds: number | null): Runner['billedBy'] => {
  if (incrementSeconds === null) return undefined;

  return incrementSeconds === 60 ? 'minute' : 'second';
};

const runnerOf = (provider: Provider): Runner => {
  const features = FEATURES[provider.name] ?? { systems: {} };
  // A provider that runs arm64 alone names its sizes without saying so: its Linux prices are arm64's.
  const armOnly = features.systems.linuxX64 === false && features.systems.linuxArm64 === true;
  const prices = priceLines(provider).map((line): PriceLine =>
    armOnly && line.system === 'linux' ? { ...line, system: 'linuxArm' } : line,
  );

  return {
    id: idOf(provider.name),
    name: provider.name,
    site: provider.site,
    pricePage: provider.page,
    read: provider.read,
    billedBy: billedByOf(provider.incrementSeconds),
    graceSeconds: provider.graceSeconds,
    usdAt4: usdAt4(provider, 'linux'),
    armOnly,
    at4: {
      linux: armOnly ? null : usdAt4(provider, 'linux'),
      linuxArm: armOnly ? usdAt4(provider, 'linux') : usdAt4(provider, 'linuxArm'),
      windows: usdAt4(provider, 'windows'),
      macos: usdAt4(provider, 'macos'),
    },
    prices,
    runs: runsOf(features, prices),
    answers: answersOf(features),
    features,
    note: provider.note,
  };
};

/** The cheapest of a system's lines of 4 vCPUs, or null with none. */
const cheapestAt4 = (prices: ReadonlyArray<PriceLine>, system: System) => {
  const lines = prices.flatMap((line) =>
    line.system === system && line.vcpus === COMPARED_VCPUS && line.usd !== null ? [line.usd] : [],
  );

  return lines.length === 0 ? null : Math.min(...lines);
};

/** GitHub's own runners, which the scorer prices from GitHub's tables: the one every other is weighed against. */
const github = (): Runner => {
  const features = FEATURES[GITHUB] ?? { systems: {} };
  const prices = githubLines();

  return {
    id: idOf(GITHUB),
    name: GITHUB,
    site: GITHUB_RUNNERS.site,
    pricePage: GITHUB_RUNNERS.page,
    read: GITHUB_RUNNERS.read,
    billedBy: 'minute',
    graceSeconds: undefined,
    usdAt4: githubUsdAt4(),
    armOnly: false,
    at4: {
      linux: githubUsdAt4(),
      linuxArm: cheapestAt4(prices, 'linuxArm'),
      windows: cheapestAt4(prices, 'windows'),
      macos: cheapestAt4(prices, 'macos'),
    },
    prices,
    runs: runsOf(features, prices),
    answers: answersOf(features),
    features,
    note: GITHUB_RUNNERS.note,
  };
};

/**
 * Every provider, GitHub's own among them, the cheapest at 4 vCPUs of Linux first, those with no
 * list price last, and a tie by name.
 */
export const runners: ReadonlyArray<Runner> = [github(), ...PROVIDERS.map(runnerOf)].toSorted(
  (a, b) => (a.usdAt4 ?? Infinity) - (b.usdAt4 ?? Infinity) || a.name.localeCompare(b.name),
);

/** The provider a path's id names, or undefined. */
export const runnerById = (id: string) => runners.find((runner) => runner.id === id);

/** How a provider answers whether it runs a system: its pages' yes or no, or unknown where they don't say. */
const ranAnswer = (runs: boolean | undefined): Answer => {
  if (runs === undefined) return 'unknown';

  return runs ? 'yes' : 'no';
};

/** How a provider answers whether it bills by the second. */
const secondAnswer = ({ billedBy }: Runner): Answer => {
  if (billedBy === undefined) return 'unknown';

  return billedBy === 'second' ? 'yes' : 'no';
};

/** The groups the table's columns and the page's filters are in, in the table's order. */
export const needGroups = [
  { key: 'bills', words: 'Billing' },
  { key: 'runs', words: 'Also runs' },
  { key: 'keeps', words: 'Caching & storage' },
  { key: 'access', words: 'Access' },
  { key: 'control', words: 'Control' },
  { key: 'agents', words: 'Agents' },
] as const;

export type NeedGroup = (typeof needGroups)[number]['key'];

/** One thing a visitor can ask of a provider: a filter, and a column of the table. */
interface Asked {
  /** Its name in the path's query. */
  readonly key: string;
  readonly group: NeedGroup;
  /** Its column's head, short enough to sit over a tick. */
  readonly head: string;
  /** Its filter's words. */
  readonly words: string;
  /** How a provider answers it. */
  readonly answer: (runner: Runner) => Answer;
  /** The answer that meets it: a yes, unless it names another. */
  readonly wants?: Answer;
}

/**
 * What a visitor can ask of a provider, each a filter and a column, in the table's order. Linux x64
 * isn't one: every provider but one runs it, and that one's price says so.
 */
export const needs = [
  { key: 'second', group: 'bills', head: 'Billed', words: 'Per-second', answer: secondAnswer },
  {
    key: 'arm64',
    group: 'runs',
    head: 'arm64',
    words: 'Linux arm64',
    answer: ({ runs }) => ranAnswer(runs.linuxArm),
  },
  {
    key: 'windows',
    group: 'runs',
    head: 'Win',
    words: 'Windows',
    answer: ({ runs }) => ranAnswer(runs.windows),
  },
  {
    key: 'macos',
    group: 'runs',
    head: 'macOS',
    words: 'macOS',
    answer: ({ runs }) => ranAnswer(runs.macos),
  },
  {
    key: 'gpu',
    group: 'runs',
    head: 'GPU',
    words: 'GPU',
    answer: ({ runs }) => ranAnswer(runs.gpu),
  },
  {
    key: 'docker',
    group: 'keeps',
    head: 'Docker',
    words: 'Docker layer cache',
    answer: ({ answers }) => answers.dockerLayerCache,
  },
  {
    key: 'disks',
    group: 'keeps',
    head: 'Disks',
    words: 'Persistent disks',
    answer: ({ answers }) => answers.persistentDisks,
  },
  {
    key: 'cache',
    group: 'keeps',
    head: 'Cache',
    words: 'Built-in cache',
    answer: ({ answers }) => answers.cacheBackend,
  },
  {
    key: 'ips',
    group: 'access',
    head: 'IPs',
    words: 'Static IPs',
    answer: ({ answers }) => answers.staticIps,
  },
  {
    key: 'ssh',
    group: 'access',
    head: 'SSH',
    words: 'SSH',
    answer: ({ answers }) => answers.sshDebug,
  },
  {
    key: 'metrics',
    group: 'control',
    head: 'Metrics',
    words: 'Job metrics',
    answer: ({ answers }) => answers.jobMetrics,
  },
  {
    key: 'cap',
    group: 'control',
    head: 'Spend',
    words: 'Spend cap',
    answer: ({ answers }) => answers.spendLimit,
    wants: 'cap',
  },
  {
    key: 'own',
    group: 'control',
    head: 'Own cloud',
    words: 'Own cloud',
    answer: ({ answers }) => answers.ownCloud,
  },
  { key: 'mcp', group: 'agents', head: 'MCP', words: 'MCP', answer: ({ answers }) => answers.mcp },
  { key: 'cli', group: 'agents', head: 'CLI', words: 'CLI', answer: ({ answers }) => answers.cli },
  { key: 'api', group: 'agents', head: 'API', words: 'API', answer: ({ answers }) => answers.api },
] as const satisfies ReadonlyArray<Asked>;

export type Need = (typeof needs)[number]['key'];

const askedBy: ReadonlyMap<string, Asked> = new Map(needs.map((need) => [need.key, need]));

/** How a provider answers what `need` asks. */
export const answerTo = (runner: Runner, need: Need): Answer =>
  askedBy.get(need)?.answer(runner) ?? 'unknown';

/** Whether a provider's pages say it has what `need` asks. One whose pages don't say doesn't pass. */
export const meets = (runner: Runner, need: Need) =>
  answerTo(runner, need) === (askedBy.get(need)?.wants ?? 'yes');

/** The needs a query's `need` names, in the filters' order, anything else dropped. */
export const needsOf = (need: string | undefined): ReadonlyArray<Need> => {
  const asked = new Set((need ?? '').split(','));

  return needs.flatMap(({ key }) => (asked.has(key) ? [key] : []));
};

/** The providers whose pages say they meet every need asked. */
export const meeting = (asked: ReadonlyArray<Need>) =>
  runners.filter((runner) => asked.every((need) => meets(runner, need)));

/**
 * How many providers would be left with each need asked too, by the need: what a filter says
 * beside its words, so nobody presses one to find nothing.
 */
export const leftWith = (asked: ReadonlyArray<Need>): ReadonlyMap<Need, number> => {
  const now = meeting(asked);

  return new Map(
    needs.map(({ key }) => [key, now.filter((runner) => meets(runner, key)).length] as const),
  );
};

/** What the table can be put in order by, each with the query's word for it and for its reverse. */
export const sorts = ['price', '-price', 'repos', '-repos', 'name', '-name'] as const;

/**
 * The table's order: `price`, the cheapest first, GitHub's own among the rest, as `runners` is;
 * `repos`, the most scored repos first; `name`, by the alphabet; and each one's reverse, with a
 * hyphen before it.
 */
export type Sort = (typeof sorts)[number];

/** The order a query's `sort` names, or the cheapest first. */
export const sortOf = (sort: string | undefined): Sort =>
  sorts.find((each) => each === sort) ?? 'price';

/** What a sort is by, without its direction. */
export const sortBy = (sort: Sort) => sort.replace(/^-/, '');

/** The order pressing a column's head asks for: its own, or its reverse when it's already in it. */
export const sortAfter = (now: Sort, by: 'price' | 'repos' | 'name'): Sort =>
  sortOf(now === by ? `-${by}` : by);

const byPrice = (a: Runner, b: Runner) =>
  (a.usdAt4 ?? Infinity) - (b.usdAt4 ?? Infinity) || a.name.localeCompare(b.name);

/**
 * Providers in the order `sort` names. A provider with no list price stays last by price, either
 * way round, and a tie falls back to the cheaper.
 */
export const inOrder = (
  shown: ReadonlyArray<Runner>,
  sort: Sort,
  counts: Readonly<Record<string, number>>,
): ReadonlyArray<Runner> => {
  if (sort === 'price') return shown;

  const priced = shown.filter((runner) => runner.usdAt4 !== null);
  const unpriced = shown.filter((runner) => runner.usdAt4 === null);
  if (sort === '-price') return [...priced.toSorted(byPrice).toReversed(), ...unpriced];

  const repos = (runner: Runner) => counts[runner.name] ?? 0;
  const orders: Readonly<
    Record<Exclude<Sort, 'price' | '-price'>, (a: Runner, b: Runner) => number>
  > = {
    repos: (a, b) => repos(b) - repos(a) || byPrice(a, b),
    '-repos': (a, b) => repos(a) - repos(b) || byPrice(a, b),
    name: (a, b) => a.name.localeCompare(b.name),
    '-name': (a, b) => b.name.localeCompare(a.name),
  };

  return shown.toSorted(orders[sort]);
};

/** The place of the best of a row's numbers, or none where fewer than two have one or they tie. */
export const bestOf = (
  values: ReadonlyArray<number | null>,
  better: 'higher' | 'lower',
): number | undefined => {
  const had = values.flatMap((value) => (value === null ? [] : [value]));
  if (had.length < 2) return undefined;

  const best = better === 'higher' ? Math.max(...had) : Math.min(...had);
  if (had.filter((value) => value === best).length > 1) return undefined;

  return values.indexOf(best);
};

/** The most providers set side by side: what a screen's width holds a column each of. */
export const MAX_PICKED = 4;

/** The providers a query's `with` picks, in the catalogue's order: known ids, once each, the first four. */
export const picksOf = (picked: string | undefined): ReadonlyArray<string> => {
  const named = new Set((picked ?? '').split(','));

  return runners.flatMap(({ id }) => (named.has(id) ? [id] : [])).slice(0, MAX_PICKED);
};

/** The fewest providers that make a comparison. */
export const MIN_COMPARED = 2;

/**
 * The Runners page's query: the needs asked and the providers picked, each by a comma, the order,
 * and `side` where the picked are set side by side. Each is left out when it's the usual one.
 */
export interface RunnersSearch {
  readonly need?: string | undefined;
  readonly sort?: Sort | undefined;
  readonly with?: string | undefined;
  readonly side?: 1 | undefined;
}

/** The string a query's value is, from JSON's text of it, or none for a list, an object or a number. */
export const textIn = (json: string) => (/^"[^"\\]*"$/.test(json) ? json.slice(1, -1) : '');

interface RawRunnersSearch {
  readonly need?: unknown;
  readonly sort?: unknown;
  readonly with?: unknown;
  readonly side?: unknown;
}

/**
 * The page's view from its query: the needs asked, the order, the providers picked, and whether
 * they're side by side, which takes two. Each is left out when it's the usual one. Anything
 * but a string names nothing, a list of strings too.
 */
export const viewOf = (search: RawRunnersSearch): RunnersSearch => {
  const need = needsOf(textIn(JSON.stringify(search.need ?? ''))).join(',');
  const sort = sortOf(textIn(JSON.stringify(search.sort ?? '')));
  const picked = picksOf(textIn(JSON.stringify(search.with ?? '')));
  const side =
    picked.length >= MIN_COMPARED &&
    ['1', 'true'].includes(JSON.stringify(search.side ?? '').replace(/^"|"$/g, ''));

  return {
    need: need === '' ? undefined : need,
    sort: sort === 'price' ? undefined : sort,
    with: picked.length === 0 ? undefined : picked.join(','),
    side: side ? 1 : undefined,
  };
};

/**
 * One provider's runners in one repo's newest report, as D1's row gives them: a row of the report's
 * `runners`, or, for a report from before it had them, a provider its stack names, with no more.
 */
export interface StoredUse {
  readonly repo: string;
  readonly score: number | null;
  /** The provider's name as the report gave it. */
  readonly name: string | null;
  /** The label that ran the most of its minutes there. */
  readonly label: string | null;
  readonly minutesShare: number | null;
  readonly queueP50Sec: number | null;
  readonly queueP90Sec: number | null;
}

/** A scored repo whose PR jobs ran on a provider's runners. */
export interface RepoOn {
  readonly repo: string;
  readonly score: number | null;
  /** The label that ran the most of its minutes there. */
  readonly label: string | null;
  /** The share of the repo's job minutes on this provider, over all its sizes, where the report holds it. */
  readonly minutesShare: number | null;
  readonly queueP50Sec: number | null;
  readonly queueP90Sec: number | null;
}

/**
 * Every scored repo's newest report's runners, a row a provider: the report's own `runners`, and,
 * for a report from before it had them, the providers its stack names, with nothing more.
 */
export const usesSql = `SELECT repos.repo, r.score,
    json_extract(used.value, '$.name') AS name,
    json_extract(used.value, '$.label') AS label,
    json_extract(used.value, '$.minutesShare') AS minutesShare,
    json_extract(used.value, '$.queueP50Sec') AS queueP50Sec,
    json_extract(used.value, '$.queueP90Sec') AS queueP90Sec
  FROM repos JOIN reports r ON r.id = repos.latest_report, json_each(r.runners) AS used
  WHERE r.score IS NOT NULL
  UNION ALL
  SELECT repos.repo, r.score, json_extract(named.value, '$[0]') AS name,
    NULL AS label, NULL AS minutesShare, NULL AS queueP50Sec, NULL AS queueP90Sec
  FROM repos JOIN reports r ON r.id = repos.latest_report, json_each(r.stack, '$.runners') AS named
  WHERE r.score IS NOT NULL AND json_array_length(r.runners) = 0`;

/** The repos on each provider, by the provider's name. */
export type Uses = Readonly<Record<string, ReadonlyArray<RepoOn>>>;

const known = new Set([GITHUB, ...PROVIDERS.map((provider) => provider.name)]);

/**
 * The provider a report's runner row is of: the one its label names today, so a report from before
 * the catalogue knew a provider counts for it; else the name the report gave it. A self-hosted
 * row's label is read as one, so only a size a provider names counts and never a word in a label
 * its owner chose.
 */
const providerNamed = ({ name, label }: StoredUse) => {
  const labels = name === 'self-hosted' ? ['self-hosted'] : [];
  const byLabel = label === null ? null : providerOf([...labels, label]);
  if (byLabel !== null) return byLabel.name;

  if (name === null) return undefined;

  if (/^GitHub[- ]/.test(name)) return GITHUB;

  return known.has(name) ? name : undefined;
};

/** A repo's rows on one provider: the row with the most minutes, and the share they come to together. */
interface Together {
  readonly most: StoredUse;
  readonly share: number | null;
}

const together = (had: Together | undefined, row: StoredUse): Together => {
  if (had === undefined) return { most: row, share: row.minutesShare };

  const share =
    had.share === null && row.minutesShare === null
      ? null
      : Math.min(1, (had.share ?? 0) + (row.minutesShare ?? 0));

  return {
    most: (row.minutesShare ?? 0) > (had.most.minutesShare ?? 0) ? row : had.most,
    share,
  };
};

/**
 * The repos on each provider, from every measured repo's newest report: a repo once a provider.
 * Where two of its rows are the same provider's, as GitHub's standard and larger runners are, their
 * shares add up, and the label and the queue are the row's with the most minutes, a percentile
 * being no sum. The largest share first, then the higher score.
 */
export const usesBy = (rows: ReadonlyArray<StoredUse>): Uses => {
  const uses = new Map<string, Map<string, Together>>();

  for (const row of rows) {
    const provider = providerNamed(row);
    if (provider === undefined) continue;

    const repos = uses.get(provider) ?? new Map<string, Together>();
    repos.set(row.repo, together(repos.get(row.repo), row));
    uses.set(provider, repos);
  }

  return Object.fromEntries(
    [...uses].map(([provider, repos]) => [
      provider,
      [...repos.values()]
        .map(({ most, share }): RepoOn => ({
          repo: most.repo,
          score: most.score,
          label: most.label,
          minutesShare: share,
          queueP50Sec: most.queueP50Sec,
          queueP90Sec: most.queueP90Sec,
        }))
        .toSorted(
          (a, b) =>
            (b.minutesShare ?? 0) - (a.minutesShare ?? 0) ||
            (b.score ?? -1) - (a.score ?? -1) ||
            a.repo.localeCompare(b.repo),
        ),
    ]),
  );
};

/** The most repos a provider's page lists: the ones with the largest share of their minutes on it. */
export const REPOS_SHOWN = 40;

/** What the Runners page reads of the store: how many scored repos are on each provider, by its name. */
export interface RunnersRead {
  readonly counts: Readonly<Record<string, number>>;
}

/** What a provider's page reads of the store: how many scored repos are on it, and the first of them. */
export interface RunnerRead {
  readonly count: number;
  readonly repos: ReadonlyArray<RepoOn>;
}

/** Each provider's count of repos, for the table. */
export const countsOf = (uses: Uses): RunnersRead => ({
  counts: Object.fromEntries(Object.entries(uses).map(([name, repos]) => [name, repos.length])),
});

/** One provider's repos, for its page: how many, and the `REPOS_SHOWN` with the largest share on it. */
export const reposOn = (uses: Uses, name: string): RunnerRead => {
  const repos = uses[name] ?? [];

  return { count: repos.length, repos: repos.slice(0, REPOS_SHOWN) };
};

/** `/runners`, the table's one path. */
export const isRunnersPath = (pathname: string) => pathname === '/runners';

/** `/runners/<id>`'s id, or undefined for any other path. */
export const runnerPathId = (pathname: string) => /^\/runners\/([a-z0-9-]+)$/.exec(pathname)?.[1];

/** A price a minute in words, to at least three decimals and at most five: "$0.004", "$0.00054", "$0.080". */
export const perMinuteWords = (usd: number) => {
  const [whole, decimals = ''] = usd.toFixed(5).split('.');

  return `$${whole}.${decimals.replace(/0+$/, '').padEnd(3, '0')}`;
};

/** How a provider bills a job's time, in words, or undefined where its pages don't say. */
export const billedWords = (runner: Runner) => {
  if (runner.billedBy === undefined) return undefined;

  if (runner.billedBy === 'second') return 'per second';

  return runner.graceSeconds === undefined
    ? 'per minute'
    : `per minute, ${runner.graceSeconds} s grace`;
};
