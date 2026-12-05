import { readFileSync, writeFileSync } from 'node:fs';

/**
 * Rewrites `runnersbench.ts`, the site's copy of runnersbench's medians, from a downloaded
 * `data.json`:
 *
 *   curl -fsS https://runnersbench.com/data.json -o /tmp/runnersbench/data.json
 *   node apps/site/src/runners/bench/refresh.ts /tmp/runnersbench/data.json
 *
 * `.github/workflows/runnersbench.yml` does this every Monday and opens a pull request with the result.
 *
 * The file is someone else's, so only the fields below are copied, each checked for its shape, and
 * `bench.test.ts` checks the result again. A provider the catalogue doesn't hold fails that test:
 * add it to the catalogue, or to `outside` here.
 */

/** A runner as runnersbench's `data.json` holds it, the fields read here. */
interface Theirs {
  readonly provider: string;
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

/** Providers runnersbench measures that the catalogue doesn't hold. */
const outside = new Set(['buildkite']);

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

const [, , from] = process.argv;
if (from === undefined) fail('pass the path of a downloaded data.json');

// SAFETY: the fields read are each checked above before they're written.
const file = JSON.parse(readFileSync(from ?? '', 'utf8')) as TheirFile;

const snapshot = {
  generatedOn: file.generated_at.slice(0, 10),
  version: Math.max(...file.benchmark_versions),
  runners: file.runners.filter(({ provider }) => !outside.has(provider)).map(runnerOf),
};

writeFileSync(
  new URL('runnersbench.ts', import.meta.url),
  `import type { Snapshot } from './bench';

/**
 * runnersbench's medians, copied by \`refresh.ts\` from https://runnersbench.com/data.json. Don't edit
 * it by hand: run \`refresh.ts\` again.
 */
export const snapshot: Snapshot = ${JSON.stringify(snapshot, null, 2)};
`,
);

console.log(`${snapshot.runners.length} runners, generated ${snapshot.generatedOn}`);
