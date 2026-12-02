import { origin } from '../site';
import { COMPARED_VCPUS, FEATURE_MEANINGS, type FeatureKey, FEATURES_READ } from './catalogue';
import {
  againstGithub,
  BENCH,
  benchSystems,
  buildUsd,
  type Measured,
  measured,
  measuredOf,
  medianOf,
  medianWords,
  metrics,
  shownMetrics,
} from './bench/bench';
import { type Answer, perMinuteWords, type Runner, runners, systemWords } from './runners';

const files: ReadonlyMap<string, 'json' | 'markdown'> = new Map([
  ['/runners.json', 'json'],
  ['/runners.md', 'markdown'],
]);

/** `/runners.json` and `/runners.md`, the catalogue for an agent: the table's rows as data, and as Markdown. */
export const runnersFilePath = (pathname: string) => files.get(pathname);

/** A measured runner as the JSON holds it: its medians, and each against GitHub's runner of the same system. */
const measuredJson = (runner: Measured) => ({
  label: runner.label,
  system: runner.system,
  vcpus: runner.vcpus,
  memoryGib: runner.memoryGib,
  diskGb: runner.diskGb,
  cpu: runner.cpu,
  location: runner.location,
  samples: runner.samples,
  measuredOn: runner.measuredOn,
  run: runner.run,
  medians: Object.fromEntries(metrics.map(({ key }) => [key, medianOf(runner, key)])),
  timesGithub: Object.fromEntries(
    metrics.flatMap((metric) => {
      const times = againstGithub(runner, metric);

      return times === null ? [] : [[metric.key, Number(times.toFixed(2))]];
    }),
  ),
  redisBuildUsd: buildUsd(runner),
});

/**
 * The catalogue as JSON: what each answer claims, then every provider with its prices, its billing,
 * the systems it runs, its answers, each with the page that gives it, and what runnersbench measured
 * of its runners. An answer left out means the provider's pages don't say.
 */
export const runnersJson = () =>
  JSON.stringify(
    {
      page: `${origin}/runners`,
      featuresRead: FEATURES_READ,
      comparedVcpus: COMPARED_VCPUS,
      meanings: FEATURE_MEANINGS,
      measured: {
        by: BENCH.name,
        site: BENCH.site,
        repo: BENCH.repo,
        generatedOn: BENCH.generatedOn,
        note: 'Measured by runnersbench, not ci-doctor: median of a few runs of the same jobs per runner. timesGithub is the ratio against GitHub’s matching runner (above 1 is better). redisBuildUsd is the Redis build cost at list price, using the provider’s billing increment.',
        metrics: metrics.map(({ key, name, unit, better, means }) => ({
          key,
          name,
          unit,
          better,
          means,
        })),
      },
      providers: runners.map((runner) => ({
        id: runner.id,
        name: runner.name,
        page: `${origin}/runners/${runner.id}`,
        site: runner.site,
        pricePage: runner.pricePage,
        pricesRead: runner.read,
        billedBy: runner.billedBy ?? null,
        graceSeconds: runner.graceSeconds ?? null,
        usdPerMinuteAt4Vcpus: runner.usdAt4,
        armOnly: runner.armOnly,
        runs: runner.runs,
        prices: runner.prices,
        note: runner.note ?? null,
        features: runner.features,
        measured: measuredOf(runner.id).map(measuredJson),
      })),
    },
    null,
    1,
  );

const answerCell: Readonly<Record<Answer, string>> = {
  yes: 'yes',
  no: 'no',
  soon: 'soon',
  cap: 'cap',
  alert: 'alert',
  unknown: '?',
};

/** The questions with a column each in the Markdown table, by a short name. */
const columns: ReadonlyArray<readonly [FeatureKey, string]> = [
  ['dockerLayerCache', 'Docker cache'],
  ['persistentDisks', 'Disks'],
  ['cacheBackend', 'Cache'],
  ['staticIps', 'Static IPs'],
  ['sshDebug', 'SSH'],
  ['jobMetrics', 'Job metrics'],
  ['spendLimit', 'Spend'],
  ['ownCloud', 'Own cloud'],
  ['mcp', 'MCP'],
  ['cli', 'CLI'],
  ['api', 'API'],
];

const systemsCell = ({ runs }: Runner) =>
  [
    runs.linux === true ? 'x64' : undefined,
    runs.linuxArm === true ? 'arm64' : undefined,
    runs.windows === true ? 'Windows' : undefined,
    runs.macos === true ? 'macOS' : undefined,
    runs.gpu === true ? 'GPU' : undefined,
  ]
    .flatMap((each) => (each === undefined ? [] : [each]))
    .join(', ');

const row = (cells: ReadonlyArray<string>) => `| ${cells.join(' | ')} |`;

const nameOf: ReadonlyMap<string, string> = new Map(runners.map(({ id, name }) => [id, name]));

/** The runners runnersbench measured of one system, a row each, the quickest Redis build first. */
const measuredTable = (system: (typeof benchSystems)[number]) => {
  const rows = measured
    .filter((each) => each.system === system)
    .toSorted(
      (a, b) =>
        (medianOf(a, 'redisBuildSec') ?? Infinity) - (medianOf(b, 'redisBuildSec') ?? Infinity),
    );
  if (rows.length === 0) return [];

  return [
    `## Measured: ${systemWords[system]}`,
    '',
    row([
      'Provider',
      'Label',
      'vCPUs',
      ...shownMetrics.map(({ name, unit }) => `${name}, ${unit}`),
      'Redis build cost, $',
    ]),
    row(['---', '---', '---:', ...shownMetrics.map(() => '---:'), '---:']),
    ...rows.map((each) => {
      const usd = buildUsd(each);

      return row([
        nameOf.get(each.provider) ?? each.provider,
        `\`${each.label}\``,
        String(each.vcpus),
        ...shownMetrics.map(({ key }) => {
          const value = medianOf(each, key);

          return value === null ? '?' : medianWords(value).replaceAll(',', '');
        }),
        usd === null ? '?' : perMinuteWords(usd).slice(1),
      ]);
    }),
    '',
  ];
};

/**
 * The catalogue as Markdown, short enough for an agent to read whole: one table, a row a provider,
 * then what each column claims. `?` is a provider whose pages don't say, which isn't a no.
 */
export const runnersMarkdown = () =>
  [
    '# Runners for GitHub Actions',
    '',
    `List prices and features for ${runners.length} GitHub Actions runner providers, read from provider docs (features as of ${FEATURES_READ}). \`?\` means not stated, not absent. Each provider page lists all sizes and source links; [/runners.json](${origin}/runners.json) has the full structured data.`,
    '',
    row([
      'Provider',
      `${COMPARED_VCPUS}-vCPU Linux, $/min`,
      'Billed per',
      'Runs',
      ...columns.map(([, head]) => head),
    ]),
    row(['---', '---:', '---', '---', ...columns.map(() => '---')]),
    ...runners.map((runner) =>
      row([
        `[${runner.name}](${origin}/runners/${runner.id})`,
        runner.usdAt4 === null
          ? 'no list price'
          : `${perMinuteWords(runner.usdAt4).slice(1)}${runner.armOnly ? ' (arm64)' : ''}`,
        runner.billedBy ?? '?',
        systemsCell(runner),
        ...columns.map(([key]) => answerCell[runner.answers[key]]),
      ]),
    ),
    '',
    '## Column definitions',
    '',
    `- **${COMPARED_VCPUS}-vCPU Linux, $/min**: list price per minute for a ${COMPARED_VCPUS}-vCPU Linux x64 runner in USD, before free minutes, discounts, storage or monthly fees.`,
    '- **Billed per**: `minute` rounds up to whole minutes (a 10-second job bills 1 minute); `second` bills exact runtime.',
    ...FEATURE_MEANINGS.map(({ name, means }) => `- **${name}**: ${means}`),
    '',
    ...benchSystems.flatMap(measuredTable),
    `Measured by [${BENCH.name}](${BENCH.site}), not ci-doctor, as of ${BENCH.generatedOn}: median of a few runs per runner (a point-in-time snapshot, not a long-term average). Lower is better for seconds and cost; higher is better for the rest. The Redis build compiles Redis across all cores, priced at list rate using the provider's billing increment. All metrics are in [/runners.json](${origin}/runners.json).`,
    '',
    'You don’t need one provider for every job: run most jobs on the lowest-cost fit and route macOS, arm64 or persistent-disk jobs to a provider that supports them.',
    '',
  ].join('\n');
