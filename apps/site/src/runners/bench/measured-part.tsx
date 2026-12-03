import { Link, ToggleGroup, ToggleGroupItem } from '@ref0/ui';
import { cn, countOf } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { Info } from '../../info';

import { dateWords } from '../../reports/report-words';
import { ReportCard } from '../../reports/report-card';
import { RunnerLabel } from '../runner-label';
import { perMinuteWords, type Runner, systemWords } from '../runners';
import {
  againstGithub,
  BENCH,
  benchSystems,
  buildUsd,
  githubOn,
  type Measured,
  measuredOf,
  medianOf,
  medianWords,
  type Metric,
  shownMetrics,
  timesWords,
} from './bench';
import { BuildAbout } from './build-about';

/** The system a measured runner is, in the words the prices use. */
export const systemOf = ({ system }: Measured) => {
  const known = benchSystems.find((each) => each === system);

  return known === undefined ? system : systemWords[known];
};

/** The most times better or worse a bar draws, past which it stops at the end: 8×. */
const SPAN = 3;

/** How far from the middle a ratio's bar reaches, as a share of a half, on a doubling scale. */
const reachOf = (times: number) => Math.min(Math.abs(Math.log2(times)), SPAN) / SPAN;

/** A ratio in a reader's words: "2.1× faster", "1.7× slower", a queue's "shorter" and "longer". */
const ratioWords = (times: number, key: string) => {
  const better = times >= 1;
  const words = timesWords(better ? times : 1 / times);
  if (key === 'queueSec') return `${words} ${better ? 'shorter' : 'longer'}`;

  if (key === 'cost') return `${words} ${better ? 'less' : 'more'}`;

  return `${words} ${better ? 'faster' : 'slower'}`;
};

/** What a measure is, behind the information button beside its name: Build's own words, or its meaning. */
const aboutOf = (metric: Metric): ReactNode =>
  metric.key === 'redisBuildSec' ? (
    <BuildAbout />
  ) : (
    <p>
      {metric.means} {metric.better === 'lower' ? 'Lower' : 'Higher'} is better.
    </p>
  );

/**
 * One measure's row: its name, with what it is behind an information button, and both medians, then a bar from the middle, GitHub's runner of
 * the same system, rightwards in blue where the provider's is better and leftwards in gray where
 * it's worse, its length on a doubling scale; and the ratio in words, which say the same.
 */
function VersusRow({
  name,
  unit,
  ours,
  theirs,
  times,
  keyed,
  about,
}: {
  readonly name: string;
  readonly unit: string | undefined;
  readonly ours: string;
  readonly theirs: string | undefined;
  readonly times: number | null;
  readonly keyed: string;
  readonly about: ReactNode;
}) {
  const reach = times === null ? 0 : reachOf(times);
  const better = times !== null && times >= 1;

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1.5 border-b py-2.5 last:border-b-0 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_7.5rem]">
      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-1">
          <span className="text-body-s font-medium">
            {name}
            {unit !== undefined && (
              <span className="font-normal text-muted-foreground">, {unit}</span>
            )}
          </span>
          <Info label={`About ${name}`}>{about}</Info>
        </span>
        <span className="font-mono text-caption text-muted-foreground tabular-nums">
          <span className="text-foreground">{ours}</span>
          {theirs !== undefined && <> · GitHub {theirs}</>}
        </span>
      </span>
      {times !== null && (
        <span
          aria-hidden="true"
          className="relative col-span-2 row-start-2 h-2 md:col-span-1 md:row-start-auto"
        >
          <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-foreground/40" />
          <span
            className={cn(
              'absolute inset-y-0.5 rounded-full',
              better ? 'left-1/2 bg-primary' : 'right-1/2 bg-foreground/30',
            )}
            style={{ width: `${Math.max(1, reach * 50).toFixed(1)}%` }}
          />
        </span>
      )}
      <span
        className={cn(
          'text-right font-mono text-mono-s tabular-nums',
          times === null && 'md:col-start-3',
          better ? 'text-foreground' : 'text-muted-foreground',
        )}
      >
        {times === null ? '' : ratioWords(times, keyed)}
      </span>
    </li>
  );
}

/** One measured runner: what it is, then its medians, each against GitHub's where there's one. */
function MeasuredRunner({ each }: { readonly each: Measured }) {
  const github = githubOn(each.system);
  const own = github === each;
  const cost = buildUsd(each);
  const githubCost = github === undefined || own ? null : buildUsd(github);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <p className="text-body-s">
          {[
            systemOf(each),
            countOf(each.vcpus, 'vCPU', 'vCPUs'),
            each.memoryGib === null ? undefined : `${each.memoryGib} GiB`,
            each.cpu ?? undefined,
            each.location ?? undefined,
          ]
            .flatMap((part) => (part === undefined ? [] : [part]))
            .join(' · ')}
        </p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-caption text-muted-foreground">
          <RunnerLabel label={each.label} />
          <span>
            {countOf(each.samples, 'run', 'runs')}, {dateWords(each.measuredOn)} ·{' '}
            <Link href={each.run}>View runs</Link>
          </span>
        </p>
      </div>
      <ul className="m-0 flex list-none flex-col p-0">
        {shownMetrics.map((metric: Metric) => {
          const value = medianOf(each, metric.key);
          const theirs = github === undefined || own ? null : medianOf(github, metric.key);

          return value === null ? null : (
            <VersusRow
              key={metric.key}
              name={metric.name}
              unit={metric.unit}
              ours={medianWords(value)}
              theirs={theirs === null ? undefined : medianWords(theirs)}
              times={againstGithub(each, metric)}
              keyed={metric.key}
              about={aboutOf(metric)}
            />
          );
        })}
        {cost !== null && (
          <VersusRow
            name="Build cost (list)"
            unit={undefined}
            ours={perMinuteWords(cost)}
            theirs={githubCost === null ? undefined : perMinuteWords(githubCost)}
            times={githubCost === null || cost === 0 ? null : githubCost / cost}
            keyed="cost"
            about={
              <p>
                What the Build costs at the runner&rsquo;s list price, billed by the
                provider&rsquo;s increment. Lower is better.
              </p>
            }
          />
        )}
      </ul>
    </div>
  );
}

/**
 * What runnersbench measured of a provider, credited and linked: the runner, picked from a row of
 * them where it measured more than one, then each median as a bar against GitHub's runner of the
 * same system. The pick is the page's query. GitHub's own page shows its medians alone.
 */
export function MeasuredPart({
  runner,
  measured,
  onMeasured,
}: {
  readonly runner: Runner;
  readonly measured: string | undefined;
  readonly onMeasured: (label: string) => void;
}) {
  const rows = measuredOf(runner.id);
  const shown = rows.find((each) => each.label === measured) ?? rows[0];
  const own = runner.id === 'github';

  return (
    <ReportCard
      id="measured"
      title="Benchmarks"
      description={
        <>
          Measured by <Link href={BENCH.site}>{BENCH.name}</Link>, not ci-doctor: median of a few
          runs per runner as of{' '}
          <time dateTime={BENCH.generatedOn}>{dateWords(BENCH.generatedOn)}</time>. A snapshot from
          one day, not a long-term average.
        </>
      }
      about="About Benchmarks"
      action={
        rows.length > 1 && shown !== undefined ? (
          <ToggleGroup
            aria-label="Benchmarked runner"
            variant="segmented"
            size="sm"
            value={[shown.label]}
            onValueChange={(value: ReadonlyArray<string>) => {
              const [label] = value;
              if (label !== undefined) onMeasured(label);
            }}
          >
            {rows.map((each) => (
              <ToggleGroupItem key={each.label} value={each.label}>
                {systemOf(each)}, {countOf(each.vcpus, 'vCPU', 'vCPUs')}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        ) : undefined
      }
    >
      {shown === undefined ? (
        <p className="text-body-s text-muted-foreground">
          <Link href={BENCH.site}>{BENCH.name}</Link> hasn&rsquo;t benchmarked {runner.name} yet.
        </p>
      ) : (
        <>
          <MeasuredRunner each={shown} />
          <p className="text-caption text-muted-foreground">
            Data from <Link href={BENCH.site}>{BENCH.name}</Link>
            {own ? '. ' : '. Bars right of center beat GitHub’s matching runner (doubling scale). '}
            All metrics in <Link href="/runners.json">/runners.json</Link>.
          </p>
        </>
      )}
    </ReportCard>
  );
}
