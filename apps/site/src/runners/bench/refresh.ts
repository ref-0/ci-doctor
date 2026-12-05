import { readFileSync, writeFileSync } from 'node:fs';

import { type Provider, PROVIDERS } from '../../../../../scorer/src/providers.ts';
import { priceOf } from '../../../../../scorer/src/runners.ts';

/**
 * Rewrites `runnersbench.ts`, the site's copy of runnersbench's medians, from a downloaded
 * `data.json`:
 *
 *   curl -fsS https://runnersbench.com/data.json -o /tmp/runnersbench/data.json
 *   node apps/site/src/runners/bench/refresh.ts /tmp/runnersbench/data.json [findings.json]
 *
 * `.github/workflows/runnersbench.yml` does this every Monday and opens a pull request with the result.
 *
 * The file is someone else's, so only the fields below are copied, each checked for its shape, and
 * `bench.test.ts` checks the result again. A provider the catalogue doesn't hold is left out of the
 * copy, which names it. What the catalogue should look at, that provider among it, is printed, and
 * written to `findings.json` as issues' titles and bodies, which the workflow opens.
 */

/** A runner as runnersbench's `data.json` holds it, the fields read here. */
interface Theirs {
  readonly provider: string;
  readonly provider_name: string;
  readonly price_per_minute: number | null;
  readonly billing: string | null;
  readonly pricing_caveat: string | null;
  readonly label: string;
  readonly platform: string;
  readonly vcpus: number;
  readonly memory_gib: number | null;
  readonly disk_gb: number | null;
  readonly cpu_models: ReadonlyArray<string>;
  readonly location: string | null;
  readonly sample_count: number;
  readonly measured_at: string;
  readonly run_url: string;
  readonly medians: Readonly<Record<string, number | null>>;
}

interface TheirFile {
  readonly generated_at: string;
  readonly benchmark_versions: ReadonlyArray<number>;
  readonly runners: ReadonlyArray<Theirs>;
}

/** The medians kept, by runnersbench's key and the name the site gives each. */
const kept = {
  queue: 'queueSec',
  apt_install: 'aptInstallSec',
  cpu_single: 'cpuSingle',
  cpu_multi: 'cpuMulti',
  memory: 'memoryMibSec',
  seq_read: 'seqReadMbSec',
  seq_write: 'seqWriteMbSec',
  rand_read: 'randReadIops',
  rand_write: 'randWriteIops',
  fsync: 'fsyncSec',
  download: 'downloadMbSec',
  cache_save: 'cacheSaveSec',
  cache_restore: 'cacheRestoreSec',
  docker_cold: 'dockerColdSec',
  docker_cached: 'dockerCachedSec',
  redis_build: 'redisBuildSec',
} as const;

const systems: ReadonlyMap<string, string> = new Map([
  ['x64', 'linux'],
  ['arm64', 'linuxArm'],
  ['macos', 'macos'],
]);

/** runnersbench's provider ids that differ from the catalogue's. */
const renamed: ReadonlyMap<string, string> = new Map([
  ['monkci', 'monk-ci'],
  ['runcloud', 'run-cloud'],
]);

/** Providers runnersbench measures that the catalogue leaves out on purpose. */
const outside = new Set(['buildkite']);

/** The catalogue's providers but GitHub, by the id `runners.ts`'s `idOf` makes from each name. */
const catalogue: ReadonlyMap<string, Provider> = new Map(
  PROVIDERS.map((provider) => [
    provider.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, ''),
    provider,
  ]),
);

const held = (id: string) => id === 'github' || catalogue.has(id);

/** Whether a provider has a list price at all: Bitrise, RunJob and others have none on purpose. */
const listed = (provider: Provider) =>
  provider.rates !== undefined || provider.sizes !== undefined || provider.units !== undefined;

const RUNS = 'https://github.com/lockyer-labs/runnersbench/actions/runs/';

const fail = (what: string): never => {
  throw new Error(`runnersbench's file: ${what}`);
};

/**
 * A number as the copy keeps it: seven significant figures, so a build a hair past a minute is still
 * billed as past it. A page rounds what it shows.
 */
const rounded = (value: number | null | undefined) => {
  if (value === null || value === undefined) return null;

  if (!Number.isFinite(value) || value < 0) return fail(`a median of ${value}`);

  return Number(value.toPrecision(7));
};

/** A CPU's or a place's name: letters in any script, as a city's can be, digits and plain punctuation. */
const plain = (text: string, what: string) =>
  /^[\p{L}\p{N}_ .,()@/+-]{1,80}$/u.test(text) ? text : fail(`${what} of ${JSON.stringify(text)}`);

const runnerOf = (theirs: Theirs) => {
  const system = systems.get(theirs.platform) ?? fail(`a platform of ${theirs.platform}`);
  const cpus = theirs.cpu_models.filter((cpu) => cpu !== '-');
  if (!/^[\w.@:-]{1,80}$/.test(theirs.label)) fail(`a label of ${JSON.stringify(theirs.label)}`);

  if (!/^[a-z0-9-]{1,40}$/.test(theirs.provider)) fail(`a provider of ${theirs.provider}`);

  if (!/^\d{4}-\d\d-\d\dT/.test(theirs.measured_at)) fail(`a date of ${theirs.measured_at}`);

  if (!theirs.run_url.startsWith(RUNS) || !/^\d+$/.test(theirs.run_url.slice(RUNS.length)))
    fail(`a run of ${theirs.run_url}`);

  return {
    provider: renamed.get(theirs.provider) ?? theirs.provider,
    label: theirs.label,
    system,
    vcpus: theirs.vcpus,
    memoryGib: rounded(theirs.memory_gib),
    diskGb: rounded(theirs.disk_gb),
    cpu: cpus.length === 0 ? null : cpus.map((cpu) => plain(cpu, 'a CPU')).join(' or '),
    location: theirs.location === null ? null : plain(theirs.location, 'a location'),
    samples: theirs.sample_count,
    measuredOn: theirs.measured_at.slice(0, 10),
    run: theirs.run_url,
    medians: Object.fromEntries(
      Object.entries(kept).map(([key, name]) => [name, rounded(theirs.medians[key])]),
    ),
  };
};

const [, , from, findingsTo] = process.argv;
if (from === undefined) fail('pass the path of a downloaded data.json');

// SAFETY: the fields read are each checked above before they're written.
const file = JSON.parse(readFileSync(from ?? '', 'utf8')) as TheirFile;

const runners = file.runners
  .filter(({ provider }) => !outside.has(provider))
  .map((theirs) => ({ theirs, runner: runnerOf(theirs) }));

/** runnersbench's words for an issue, or nothing where they hold more than words. */
const said = (text: string | null) =>
  text !== null && /^[\p{L}\p{N} .,;:()$%'’/+-]{1,400}$/u.test(text) ? text : undefined;

const nameOf = (theirs: Theirs) => said(theirs.provider_name) ?? theirs.provider;

const priceWords = (usd: number | null) =>
  usd === null ? 'no price' : `$${rounded(usd)} a minute`;

/** What runnersbench says of a runner's price, and the run that measured it. */
const theirTerms = (theirs: Theirs) => {
  const billing = said(theirs.billing);
  const caveat = said(theirs.pricing_caveat);
  const price = `runnersbench prices \`${theirs.label}\` at ${priceWords(theirs.price_per_minute)}${billing === undefined ? '' : `, billed ${billing}`}.`;

  return [price, caveat?.replace(/\.?$/, '.'), `It was measured in [this run](${theirs.run_url}).`]
    .filter(Boolean)
    .join(' ');
};

/** Each provider the catalogue doesn't hold, once, with its first runner. */
const newcomers = runners.filter(
  ({ runner }, index) =>
    !held(runner.provider) &&
    runners.findIndex((each) => each.runner.provider === runner.provider) === index,
);

/**
 * Something in runnersbench's file a person should look at in the catalogue, as an issue's title and
 * body: a provider it doesn't hold, a measured label it gives no price, or a price runnersbench gives
 * more than 5% apart from its own. GitHub's are left out, since its plain labels' sizes differ by repo.
 */
const findings = [
  ...newcomers.map(({ theirs }) => ({
    title: `runnersbench measures ${nameOf(theirs)}, which the runner catalogue doesn't hold`,
    body: `${theirTerms(theirs)}\n\nAdd it to \`scorer/src/providers.ts\` and \`provider-features.ts\` from its own pages, with its mark in \`apps/site/src/runners/logos.ts\`, then run \`refresh.ts\` again: until then the site leaves its runners out. Or add \`${theirs.provider}\` to \`outside\` in \`refresh.ts\` and close this.`,
  })),
  ...runners.flatMap(({ theirs, runner }) => {
    const ours = catalogue.get(runner.provider);
    if (ours === undefined) return [];

    const price = priceOf([theirs.label]);
    const page = `The catalogue read [${ours.name}'s prices](${ours.page}) on ${ours.read}.`;
    const fix = `Check that page and fix the entry in \`scorer/src/providers.ts\`, moving \`read\`. Close this if runnersbench is wrong.`;
    if (price === null)
      return listed(ours)
        ? [
            {
              title: `The runner catalogue has no price for \`${theirs.label}\`, which runnersbench measures`,
              body: `${theirTerms(theirs)}\n\n${page} ${fix}`,
            },
          ]
        : [];

    const theirPrice = theirs.price_per_minute;
    if (theirPrice === null || Math.abs(theirPrice / price.usdPerMinute - 1) <= 0.05) return [];

    return [
      {
        title: `${ours.name}'s \`${theirs.label}\` is ${priceWords(price.usdPerMinute)} in the runner catalogue and ${priceWords(theirPrice)} in runnersbench`,
        body: `${theirTerms(theirs)}\n\n${page} ${fix}`,
      },
    ];
  }),
];

const snapshot = {
  generatedOn: file.generated_at.slice(0, 10),
  version: Math.max(...file.benchmark_versions),
  runners: runners.filter(({ runner }) => held(runner.provider)).map(({ runner }) => runner),
};

const left =
  newcomers.length === 0
    ? ''
    : `
 *
 * runnersbench also measures ${newcomers.map(({ theirs }) => nameOf(theirs)).join(' and ')}, left out until the catalogue
 * holds them.`;

writeFileSync(
  new URL('runnersbench.ts', import.meta.url),
  `import type { Snapshot } from './bench';

/**
 * runnersbench's medians, copied by \`refresh.ts\` from https://runnersbench.com/data.json. Don't edit
 * it by hand: run \`refresh.ts\` again.${left}
 */
export const snapshot: Snapshot = ${JSON.stringify(snapshot, null, 2)};
`,
);

if (findingsTo !== undefined) writeFileSync(findingsTo, JSON.stringify(findings, null, 2));

console.log(`${snapshot.runners.length} runners, generated ${snapshot.generatedOn}`);

for (const { title } of findings) console.log(`- ${title}`);
