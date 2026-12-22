import { Link, ToggleGroup, ToggleGroupItem } from '@ref0/ui';
import { cn, countOf } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { Info } from '../../info';

import { dateWords } from '../../reports/report-words';
import { ReportCard } from '../../reports/report-card';
import { RunnerLabel } from '../runner-label';
import { perMinuteWords, type Runner, systemWords } from '../runners';
import {
  type Better,
  namesWords,
  ordinalWords,
  placesOf,
  type Side,
  VersusBars,
} from '../versus-bars';
import {
  against,
  BENCH,
  benchSystems,
  buildUsd,
  type Measured,
  measuredBeside,
  measuredOf,
  medianOf,
  medianWords,
  type Metric,
  shownMetrics,
  timesWords,
} from './bench';
import { BuildCostAbout, MetricAbout } from './build-about';

/** The system a measured runner is, in the words the prices use. */
export const systemOf = ({ system }: Measured) => {
  const known = benchSystems.find((each) => each === system);

  return known === undefined ? system : systemWords[known];
};

/** A ratio in a reader's words: "2.1× faster", "1.7× slower", a queue's "shorter" and "longer". */
const ratioWords = (times: number, key: string) => {
  const better = times >= 1;
  const words = timesWords(better ? times : 1 / times);
  if (key === 'queueSec') return `${words} ${better ? 'shorter' : 'longer'}`;

  if (key === 'cost') return `${words} ${better ? 'less' : 'more'}`;

  return `${words} ${better ? 'faster' : 'slower'}`;
};

interface VersusRowProps {
  readonly name: string;
  readonly unit: string | undefined;
  readonly ours: Side;
  readonly theirs: ReadonlyArray<Side>;
  readonly times: number | null;
  readonly keyed: string;
  readonly better: Better;
  readonly about: ReactNode;
}

/**
 * One measure's row: its name, with what it is behind an information button, and on its right the
 * ratio in words where one provider is compared, or the provider's place where more are, "2nd"; under them the provider's median and each compared one's, a bar each on one
 * scale, best first and numbered by place, the provider's in blue and the others in gray. With
 * none, its own median alone.
 */
function VersusRow({ name, unit, ours, theirs, times, keyed, better, about }: VersusRowProps) {
  const ahead = times !== null && times >= 1;
  const [place] = placesOf(
    [ours, ...theirs].map(({ value }) => value),
    better,
  );

  return (
    <li className="flex flex-col gap-2 border-b py-3 last:border-b-0">
      <span className="flex items-center justify-between gap-4">
        <span className="min-w-0 text-body-s font-medium">
          {name}
          <span className="whitespace-nowrap">
            {unit !== undefined && (
              <span className="font-normal text-muted-foreground">, {unit}</span>
            )}
            <Info label={`About ${name}`} className="ml-0.5 align-middle">
              {about}
            </Info>
          </span>
        </span>
        {times !== null && (
          <span
            className={cn(
              'shrink-0 text-right font-mono text-mono-s tabular-nums',
              ahead ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            {ratioWords(times, keyed)}
          </span>
        )}
        {theirs.length > 1 && place !== undefined && (
          <span className="shrink-0 text-right font-mono text-mono-s">{ordinalWords(place)}</span>
        )}
      </span>
      {theirs.length === 0 ? (
        <span className="font-mono text-caption tabular-nums">{ours.words}</span>
      ) : (
        <>
          <VersusBars ours={ours} theirs={theirs} better={better} />
          <span className="sr-only">
            {[ours, ...theirs]
              .toSorted((a, b) => (better === 'lower' ? a.value - b.value : b.value - a.value))
              .map((side) => `${side.name} ${side.words}`)
              .join(', ')}
          </span>
        </>
      )}
    </li>
  );
}

interface MeasuredRunnerProps {
  readonly name: string;
  readonly each: Measured;
  readonly compared: ReadonlyArray<Runner>;
}

/**
 * One measured runner: what it is, then its medians, each against every compared provider's
 * nearest runner of the same system where it measured one.
 */
function MeasuredRunner({ name, each, compared }: MeasuredRunnerProps) {
  const besides = compared.flatMap((other) => {
    const beside = measuredBeside(other.id, each);

    return beside === undefined ? [] : [{ name: other.name, beside }];
  });
  const [only] = besides;
  const one = besides.length === 1 ? only : undefined;
  const cost = buildUsd(each);
  const [onlyCost, ...moreCosts] = besides.flatMap(({ name: their, beside }) => {
    const usd = buildUsd(beside);

    return usd === null ? [] : [{ name: their, value: usd, words: perMinuteWords(usd) }];
  });
  const costs = onlyCost === undefined ? [] : [onlyCost, ...moreCosts];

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
          const theirs = besides.flatMap(({ name: their, beside }) => {
            const median = medianOf(beside, metric.key);

            return median === null
              ? []
              : [{ name: their, value: median, words: medianWords(median) }];
          });

          return value === null ? null : (
            <VersusRow
              key={metric.key}
              name={metric.name}
              unit={metric.unit}
              ours={{ name, value, words: medianWords(value) }}
              theirs={theirs}
              times={one === undefined ? null : against(each, one.beside, metric)}
              keyed={metric.key}
              better={metric.better}
              about={<MetricAbout metric={metric} />}
            />
          );
        })}
        {cost !== null && (
          <VersusRow
            name="Build cost (list)"
            unit={undefined}
            ours={{ name, value: cost, words: perMinuteWords(cost) }}
            theirs={costs}
            times={
              one === undefined || onlyCost === undefined || moreCosts.length > 0 || cost === 0
                ? null
                : onlyCost.value / cost
            }
            keyed="cost"
            better="lower"
            about={<BuildCostAbout />}
          />
        )}
      </ul>
    </div>
  );
}

interface MeasuredPartProps {
  readonly runner: Runner;
  readonly compared: ReadonlyArray<Runner>;
  readonly measured: string | undefined;
  readonly onMeasured: (label: string) => void;
}

/**
 * What runnersbench measured of a provider, credited and linked: the runner, picked from a row of
 * them where it measured more than one, then each median beside each compared provider's nearest
 * runner of the same system, a bar each. The pick is the page's query. Compared with no one, it
 * shows its medians alone.
 */
export function MeasuredPart({ runner, compared, measured, onMeasured }: MeasuredPartProps) {
  const rows = measuredOf(runner.id);
  const shown = rows.find((each) => each.label === measured) ?? rows[0];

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
          <MeasuredRunner name={runner.name} each={shown} compared={compared} />
          <p className="text-caption text-muted-foreground">
            Data from <Link href={BENCH.site}>{BENCH.name}</Link>
            {compared.length === 0
              ? '. '
              : `. Blue bars are ${runner.name}, gray ones the nearest runner of the same system from ${namesWords(compared.map(({ name }) => name))}. `}
            All metrics in <Link href="/runners.json">/runners.json</Link>.
          </p>
        </>
      )}
    </ReportCard>
  );
}
