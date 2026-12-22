import {
  buttonVariants,
  Link,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@ref0/ui';
import { WarnIcon } from '@ref0/ui/icons';
import { cn, countOf } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { Plot } from '../history/history-chart';
import { Info } from '../info';
import { BENCH, medianOf } from '../runners/bench/bench';
import { BuildAbout } from '../runners/bench/build-about';
import { RunnerMark } from '../runners/runner-mark';
import { bestCell } from '../runners/table-card';
import { needs } from '../runners/runners';
import {
  type Cost,
  costOf,
  type CostPoint,
  type CostRead,
  costStanding,
  type Overhead,
  type ProviderQueue,
  queueTailSec,
  secondsWords,
  shareWords,
  spreadWords,
  unsteadyBy,
  usdScale,
  usdTick,
  usdWords,
} from './cost';
import { type Concern, ConcernMark, concernFill } from './concern-mark';
import { compareHref, type OtherRunner, otherRunnersOf } from './other-runners';
import type { StoredReport } from './report';
import { ReportCard } from './report-card';
import { dateWords } from './report-words';

/** A figure in words, or a dash for none. */
const orDash = (value: number | null, words: (value: number) => string) =>
  value === null ? '–' : words(value);

interface PartProps {
  readonly title: string;
  readonly about?: ReactNode;
  readonly children: ReactNode;
}

/** A part of the card under its own small heading, with more about it behind a button where it has more. */
function Part({ title, about, children }: PartProps) {
  return (
    <section className="flex flex-col gap-3 border-t border-border pt-5">
      <div className="flex items-center gap-1">
        <h3 className="text-body-m font-medium">{title}</h3>
        {about !== undefined && <Info label={`About ${title.toLowerCase()}`}>{about}</Info>}
      </div>
      {children}
    </section>
  );
}

interface CostProps {
  readonly cost: Cost;
}

/** What kind of number the cost is, for its information button: an estimate, its prices' pages, and what it leaves out. */
function AboutTheCost({ cost }: CostProps) {
  const linked = cost.sources.flatMap(({ name, page }) =>
    page === undefined ? [] : [{ name, page }],
  );

  return (
    <>
      <p>
        Estimated from PR job minutes at public list prices per merged PR (excluded from the score).
        Excludes free minutes, credits and discounts.
      </p>
      {cost.pricedShare !== null && cost.pricedShare < 0.995 && (
        <p>
          {shareWords(cost.pricedShare)} of job minutes ran on priced runners; the rest are
          excluded.
        </p>
      )}
      {cost.freeShare > 0 && (
        <p>
          Public repos pay nothing for GitHub&rsquo;s standard runners ({shareWords(cost.freeShare)}{' '}
          of this estimate).
        </p>
      )}
      {linked.length > 0 && (
        <p className="flex flex-wrap gap-x-2 gap-y-0.5">
          <span className="text-muted-foreground">Price sources:</span>
          {linked.map(({ name, page }) => (
            <Link key={name} href={page}>
              {name}
            </Link>
          ))}
        </p>
      )}
    </>
  );
}

interface HeadlineProps {
  readonly cost: Cost;
  readonly stands: string | undefined;
}

/**
 * The cost in large figures with where it stands, and one line on what it is: an estimate at list
 * prices and the day they were read. The rest is behind its information button. A report whose
 * runners have no list price says so instead.
 */
function Headline({ cost, stands }: HeadlineProps) {
  if (cost.usd === null)
    return (
      <p className="text-body-m text-muted-foreground">
        No list price: runners are self-hosted or use unpriced machine sizes.
      </p>
    );

  return (
    <div className="flex flex-col gap-1">
      <p className="flex items-baseline gap-2">
        <span className="font-mono text-h2 font-medium tabular-nums">{usdWords(cost.usd)}</span>
        <span className="text-body-m text-muted-foreground">per merged PR</span>
      </p>
      <p className="flex flex-wrap items-center gap-x-1 text-body-s text-muted-foreground">
        <span>
          Estimated at list prices
          {cost.pricesDate !== undefined && (
            <>
              , as of <time dateTime={cost.pricesDate}>{dateWords(cost.pricesDate)}</time>
            </>
          )}
          {stands !== undefined && ` · ${stands}`}
        </span>
        <Info label="About this estimate">
          <AboutTheCost cost={cost} />
        </Info>
      </p>
    </div>
  );
}

interface RunnersProps {
  readonly cost: Cost;
  readonly providers: ReadonlyArray<ProviderQueue>;
}

/**
 * The runners the PR jobs ran on, a provider a row: its most-used label, its jobs, its share of
 * job minutes and of the cost, how long a job waits for one, and its setup; then, for each provider
 * enough scored repos mostly run on, how its queue spreads across them.
 */
function Runners({ cost, providers }: RunnersProps) {
  if (cost.runners.length === 0) return null;

  const across = providers.filter((each) =>
    cost.runners.some((runner) => runner.name === each.provider),
  );

  return (
    <Part
      title="Runners"
      about={
        <>
          <p>
            Queue time is measured from job creation to runner start. p50 is the median; p90 is
            shown when at least 20 jobs ran. Time waiting on upstream jobs or concurrency groups
            isn&rsquo;t counted as queue time.
          </p>
          <p>Setup is minutes per job spent on checkout, installs and caches before job work.</p>
        </>
      }
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Provider</TableHead>
            <TableHead className="text-right max-sm:hidden">Jobs</TableHead>
            <TableHead className="text-right">Job minutes</TableHead>
            <TableHead className="text-right max-sm:hidden">Cost</TableHead>
            <TableHead className="text-right">Queue p50</TableHead>
            <TableHead className="text-right max-sm:hidden">Queue p90</TableHead>
            <TableHead className="text-right max-sm:hidden">Setup per job</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {cost.runners.map((runner) => (
            <TableRow key={runner.name}>
              <TableCell className="whitespace-normal">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-medium">{runner.name}</span>
                  {runner.label !== null && (
                    <span className="font-mono text-mono-s break-all text-muted-foreground">
                      {runner.label}
                    </span>
                  )}
                </div>
              </TableCell>
              <TableCell className="text-right font-mono text-mono-s tabular-nums max-sm:hidden">
                {orDash(runner.jobs, (jobs) => `${jobs}`)}
              </TableCell>
              <TableCell className="text-right font-mono text-mono-s tabular-nums">
                {orDash(runner.minutesShare, shareWords)}
              </TableCell>
              <TableCell className="text-right font-mono text-mono-s tabular-nums max-sm:hidden">
                {runner.pricedShare === 0 ? (
                  <span className="text-faint">
                    <span aria-hidden="true">·</span>
                    <span className="sr-only">Not listed</span>
                  </span>
                ) : (
                  orDash(runner.usdShare, shareWords)
                )}
              </TableCell>
              <TableCell className="text-right font-mono text-mono-s tabular-nums">
                {orDash(runner.queueP50Sec, secondsWords)}
              </TableCell>
              <TableCell className="text-right font-mono text-mono-s tabular-nums max-sm:hidden">
                {orDash(queueTailSec(runner), secondsWords)}
              </TableCell>
              <TableCell className="text-right font-mono text-mono-s tabular-nums max-sm:hidden">
                {orDash(runner.setupMinPerJob, (minutes) => `${minutes.toFixed(1)} min`)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {across.length > 0 && (
        <ul className="flex flex-col gap-1 text-body-s text-muted-foreground">
          {across.map((each) => (
            <li key={each.provider}>
              <b className="font-medium text-foreground">{each.provider}</b> across{' '}
              {countOf(each.repos, 'scored repo', 'scored repos')}: {spreadWords(each)}.
            </li>
          ))}
        </ul>
      )}
    </Part>
  );
}

/** How a cost sets against the cost now: "3.1× less", "1.4× more", or "Same". */
const againstWords = (times: number) => {
  if (Math.abs(times - 1) < 0.05) return 'Same';

  return times < 1 ? `${(1 / times).toFixed(1)}× less` : `${times.toFixed(1)}× more`;
};

/** A need's words, as the Runners page's filters name it. */
const needWords = (key: string) => needs.find((need) => need.key === key)?.words ?? key;

/** What a row shows in each column the list draws a best in, or the lowest of each across the rows. */
interface Measures {
  /** A merged PR's cost, to the cent: 0 where it's free now. */
  readonly usd: number | null;
  readonly queue: number | null;
  readonly build: number | null;
}

/** Seconds as `secondsWords` rounds them, so two that read alike tie: to the second, or past two minutes the tenth of one. */
const shownSeconds = (seconds: number | null) =>
  seconds === null ? null : seconds < 120 ? Math.round(seconds) : Math.round(seconds / 6) * 6;

/** A row's measures as it shows them: what a merged PR costs on it, and its benchmark runner's queue and build. */
const measuresOf = (row: OtherRunner, now: boolean, free: boolean): Measures => ({
  usd: now && free ? 0 : Math.round(row.usd * 100) / 100,
  queue: shownSeconds(row.bench === undefined ? null : medianOf(row.bench, 'queueSec')),
  build: shownSeconds(row.bench === undefined ? null : medianOf(row.bench, 'redisBuildSec')),
});

/** The lowest of each measure across the rows, now's among them; a column with no number has none. */
const bestsOf = (rows: ReadonlyArray<Measures>): Measures => {
  const lowest = (values: ReadonlyArray<number | null>) => {
    const numbers = values.flatMap((value) => (value === null ? [] : [value]));

    return numbers.length < 2 ? null : Math.min(...numbers);
  };

  return {
    usd: lowest(rows.map(({ usd }) => usd)),
    queue: lowest(rows.map(({ queue }) => queue)),
    build: lowest(rows.map(({ build }) => build)),
  };
};

interface BestCellProps {
  readonly best: boolean;
  readonly className?: string;
  readonly children: ReactNode;
}

/** A number cell, drawn selected and said "best" to a screen reader where it's its column's lowest. */
function BestCell({ best, className, children }: BestCellProps) {
  return (
    <TableCell
      data-selected={best ? '' : undefined}
      className={cn('text-right font-mono text-mono-s tabular-nums', best && bestCell, className)}
    >
      {children}
      {best && <span className="sr-only"> best</span>}
    </TableCell>
  );
}

interface OtherLineProps {
  readonly row: OtherRunner;
  readonly now?: boolean;
  readonly free: boolean;
  readonly bests: Measures;
}

/** One provider's row: its mark and name, leading to its page, and its estimate and benchmark. */
function OtherLine({ row, now = false, free, bests }: OtherLineProps) {
  const { usd, queue, build } = measuresOf(row, now, free);

  return (
    <TableRow className={now ? 'bg-muted/50 hover:bg-muted/50' : undefined}>
      <TableCell className="whitespace-normal">
        <a
          href={`/runners/${row.runner.id}`}
          className="group/name flex w-fit items-center gap-2.5 font-medium"
        >
          <RunnerMark id={row.runner.id} />
          <span className="flex flex-col">
            <span className="underline-offset-[0.15em] group-hover/name:underline">
              {row.runner.name}
            </span>
            {now ? (
              <span className="text-caption font-normal text-muted-foreground">Now</span>
            ) : (
              row.unknown.length > 0 && (
                <span className="text-caption font-normal text-muted-foreground">
                  {row.unknown.map(needWords).join(', ')} unknown
                </span>
              )
            )}
          </span>
        </a>
      </TableCell>
      <BestCell best={usd !== null && usd === bests.usd}>
        {now && free ? 'Free' : usdWords(row.usd)}
      </BestCell>
      {!free && (
        <TableCell className="text-right font-mono text-mono-s tabular-nums max-sm:hidden">
          {now ? '–' : againstWords(row.times)}
        </TableCell>
      )}
      <BestCell best={queue !== null && queue === bests.queue} className="max-sm:hidden">
        {orDash(queue, secondsWords)}
      </BestCell>
      <BestCell best={build !== null && build === bests.build}>
        {orDash(build, secondsWords)}
      </BestCell>
    </TableRow>
  );
}

interface OtherRunnersProps {
  readonly report: StoredReport;
}

/**
 * The repo's CI priced on other providers that run what it needs, beside the one it's on now:
 * cheapest first, or for a public repo that pays nothing now, fastest first, each with how long a
 * job waited and its runner took to build Redis in runnersbench. Under them, the Runners page
 * narrowed to the repo's needs, and its benchmarks.
 */
function OtherRunners({ report }: OtherRunnersProps) {
  const other = otherRunnersOf(report);
  if (other === undefined || other.others.length === 0) return null;

  const bests = bestsOf([
    measuresOf(other.now, true, other.free),
    ...other.others.map((row) => measuresOf(row, false, other.free)),
  ]);

  return (
    <Part
      title="On other runners"
      about={
        <>
          <p>
            Each estimate is this repo&rsquo;s cost now, scaled by the provider&rsquo;s list price
            for 4 vCPUs of Linux against {other.now.runner.name}&rsquo;s. Providers that bill by the
            second drop the whole-minute rounding paid now. macOS and Windows minutes are scaled at
            the Linux rate, so treat those as rough.
          </p>
          <p>
            Queue and build are medians from <Link href={BENCH.site}>{BENCH.name}</Link>
            &rsquo;s 4-vCPU Linux runners, not this repo&rsquo;s jobs. Runners whose jobs took over
            a minute to start there are left out.
          </p>
        </>
      }
    >
      <p className="text-body-s text-muted-foreground">
        {other.by === 'speed'
          ? 'GitHub’s standard runners are free for public repos, so any of these would cost more. Listed by how fast each one builds.'
          : 'The same job minutes at each provider’s list price, cheapest first.'}
        {other.needs.length > 0 && (
          <>
            {' '}
            Only providers that run what this repo needs:{' '}
            <span className="text-foreground">{other.needs.map(needWords).join(' · ')}</span>.
          </>
        )}
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Provider</TableHead>
            <TableHead className="text-right">
              <span className="sm:hidden">Per PR</span>
              <span className="max-sm:hidden">Per merged PR</span>
            </TableHead>
            {!other.free && <TableHead className="text-right max-sm:hidden">vs now</TableHead>}
            <TableHead className="text-right max-sm:hidden">Queue</TableHead>
            <TableHead className="text-right">
              <span className="inline-flex items-center gap-1">
                Build
                <Info label="About Build" className="normal-case">
                  <BuildAbout />
                </Info>
              </span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          <OtherLine row={other.now} now free={other.free} bests={bests} />
          {other.others.map((row) => (
            <OtherLine key={row.runner.id} row={row} free={other.free} bests={bests} />
          ))}
        </TableBody>
      </Table>
      <div className="flex flex-wrap gap-2">
        <a href={compareHref(other)} className={buttonVariants({ variant: 'outline' })}>
          Compare runners for this repo
        </a>
        <a href="/runners?tab=bench" className={buttonVariants({ variant: 'ghost' })}>
          See benchmarks
        </a>
      </div>
    </Part>
  );
}

/**
 * How much each overhead needs looking at: rounding and cancelled runs are spend worth watching,
 * failed runs a problem, and an OS matrix's other legs, which may be what the repo needs, neither.
 */
const concernOf: Readonly<Record<Overhead['kind'], Concern | undefined>> = {
  rounding: 'watch',
  cancelled: 'watch',
  failed: 'problem',
  legs: undefined,
};

/**
 * What the bill holds beside the work: rounding, the runs that were cancelled or failed, and an OS
 * matrix's other legs, each marked and its bar coloured by how much it needs looking at, each named, what it's a share of, a bar of that share out of the whole and
 * the share in words. Each its own bar, as they're shares of different wholes and can overlap.
 * Nothing for a report that holds none of them.
 */
function Beside({ cost }: CostProps) {
  if (cost.beside.length === 0) return null;

  return (
    <Part
      title="Overhead"
      about={
        <>
          <p>
            Non-work and extra spend estimated from sampled runs: whole-minute billing rounding,
            cancelled runs (counted as half a run), failed runs and extra OS matrix legs.
          </p>
          <p>
            Failed runs can be checks doing their job&mdash;listed for visibility, not as a fault.
          </p>
        </>
      }
    >
      <ul className="flex flex-col gap-2.5">
        {cost.beside.map((each) => {
          const concern = concernOf[each.kind];

          return (
            <li
              key={each.name}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)_3.5rem]"
            >
              <span className="flex min-w-0 items-start gap-2">
                <span className="flex w-4 shrink-0 pt-0.5">
                  {concern !== undefined && <ConcernMark concern={concern} />}
                </span>
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-body-s">{each.name}</span>
                  <span className="text-caption text-muted-foreground">of {each.of}</span>
                </span>
              </span>
              <span
                aria-hidden="true"
                className="col-span-2 row-start-2 h-2 rounded-full bg-muted sm:col-span-1 sm:row-start-auto"
              >
                <span
                  className={cn(
                    'block h-full rounded-full',
                    concern === undefined ? 'bg-foreground/40' : concernFill[concern],
                  )}
                  style={{ width: `${Math.max(1, Math.min(1, each.share) * 100).toFixed(1)}%` }}
                />
              </span>
              <span className="text-right font-mono text-mono-s tabular-nums">
                {shareWords(each.share)}
                <span className="sr-only"> {each.words}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </Part>
  );
}

interface SpreadProps {
  readonly p50: number;
  readonly p90: number;
  readonly most: number;
}

/**
 * A step's spread as a bar on the slowest p90's scale: solid to its median, lighter on to its p90,
 * so the longest and the least steady both show. For the eye only: its row's numbers say the same.
 */
function Spread({ p50, p90, most }: SpreadProps) {
  const share = (seconds: number) => `${Math.max(0.5, (seconds / most) * 100).toFixed(1)}%`;

  return (
    <span aria-hidden="true" className="relative block h-2 min-w-24 rounded-full bg-muted">
      <span
        className="absolute inset-y-0 left-0 rounded-full bg-primary/30"
        style={{ width: share(Math.max(p50, p90)) }}
      />
      <span
        className="absolute inset-y-0 left-0 rounded-full bg-primary"
        style={{ width: share(p50) }}
      />
    </span>
  );
}

/** A times figure to one decimal, dropping a trailing ".0": "5.5×", "3×". */
const timesWords = (times: number) => `${Math.round(times * 10) / 10}×`;

interface UnsteadyProps {
  readonly p50: number;
  readonly p90: number;
}

/**
 * An unsteady step's line under its name, in amber behind a warning mark: how many times its median
 * its p90 is. A screen reader hears "Unsteady" for the mark. Nothing for a steady one.
 */
function Unsteady({ p50, p90 }: UnsteadyProps) {
  const times = unsteadyBy({ p50Sec: p50, p90Sec: p90 });
  if (times === undefined) return null;

  return (
    <span className="mt-1 flex items-start gap-1.5 text-body-s text-attention min-[380px]:whitespace-nowrap">
      <WarnIcon aria-hidden="true" className="mt-0.75 size-3.5 shrink-0" />
      <span className="sr-only">Unsteady:</span>
      p90 {timesWords(times)} median
    </span>
  );
}

/**
 * The sampled PR jobs' slowest steps, by their median: where a job's minutes go, each with its
 * spread as a bar and an unsteady one said so. A matrix's legs and a group's shards are one row.
 */
function Steps({ cost }: CostProps) {
  if (cost.steps.length === 0) return null;

  const most = Math.max(...cost.steps.map((each) => Math.max(each.p50Sec, each.p90Sec)), 1);

  return (
    <Part
      title="Slowest steps"
      about={
        <p>
          Steps taking 30 seconds or longer across sampled PR runs, ordered by median duration.
          Matrix legs and shards are grouped (<code>*</code> = OS, <code>#</code> = shard number).
          Each bar is solid to the median and lighter on to the p90, on one scale. A step whose p90
          is 3× its median or more is called unsteady: some runs take far longer, from retries,
          contention or missed caches.
        </p>
      }
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Step</TableHead>
            <TableHead className="text-right max-sm:hidden">Runs</TableHead>
            <TableHead className="w-[30%] max-sm:hidden">
              <span className="sr-only">Spread</span>
            </TableHead>
            <TableHead className="text-right">p50</TableHead>
            <TableHead className="text-right">p90</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {cost.steps.map((each) => (
            <TableRow key={`${each.workflow} ${each.job} ${each.step}`}>
              <TableCell className="whitespace-normal">
                <div className="flex min-w-0 flex-col gap-0.5">
                  <span className="font-medium break-words">{each.step}</span>
                  <span className="font-mono text-mono-s break-all text-muted-foreground">
                    {each.workflow} / {each.job}
                  </span>
                  <Unsteady p50={each.p50Sec} p90={each.p90Sec} />
                </div>
              </TableCell>
              <TableCell className="text-right font-mono text-mono-s tabular-nums max-sm:hidden">
                {each.runs}
              </TableCell>
              <TableCell className="max-sm:hidden">
                <Spread p50={each.p50Sec} p90={each.p90Sec} most={most} />
              </TableCell>
              <TableCell className="text-right font-mono text-mono-s tabular-nums">
                {secondsWords(each.p50Sec)}
              </TableCell>
              <TableCell className="text-right font-mono text-mono-s tabular-nums">
                {secondsWords(each.p90Sec)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Part>
  );
}

interface OverTimeProps {
  readonly history: ReadonlyArray<CostPoint>;
}

/**
 * The cost by date, a point a stored report with one. It starts at the first report that carried a
 * cost, and says so; with one point there's no line to draw yet.
 */
function OverTime({ history }: OverTimeProps) {
  const first = history[0];
  if (first === undefined) return null;

  const words = history.map((point) => `${dateWords(point.date)} ${usdWords(point.usd)}`);

  return (
    <Part
      title="Over time"
      about={
        <p>
          One point per report with pricing. Reports before {dateWords(first.date)} weren&rsquo;t
          priced.
        </p>
      }
    >
      {history.length < 2 ? (
        <p className="text-body-s text-muted-foreground">
          Tracked since {dateWords(first.date)}. Trend chart appears after the next report.
        </p>
      ) : (
        <Plot
          label={`Cost per merged PR by date: ${words.join(', ')}.`}
          scale={usdScale(history.map((point) => point.usd))}
          series={[
            {
              name: 'Cost per merged PR',
              line: 'stroke-chart-1',
              dot: 'bg-chart-1',
              values: history.map((point) => point.usd),
            },
          ]}
          dates={history.map((point) => point.date)}
          adoption={[]}
          tick={usdTick}
        />
      )}
    </Part>
  );
}

interface CostCardProps {
  readonly report: StoredReport;
  readonly read: CostRead;
}

/**
 * Cost: what a merged PR's CI costs at list prices and the day they were read; the runners it ran
 * on, with their jobs, shares, queue and setup, and each provider's queue across the scored repos;
 * what it would cost on other providers that run what it needs;
 * what the bill holds beside the work; the slowest steps; and the cost by date. An estimate, and no part of the score: what
 * it counts and its prices' pages are behind its information button. A report from a scorer before
 * it wrote a cost draws nothing.
 */
export function CostCard({ report, read }: CostCardProps) {
  const cost = costOf(report);
  if (cost === undefined) return null;

  return (
    <ReportCard
      id="cost"
      title="Cost"
      about="About Cost"
      description="Estimated CI cost per merged PR at list prices, plus runner breakdown."
    >
      <Headline
        cost={cost}
        stands={cost.usd === null ? undefined : costStanding(cost.usd, read.peers, report.size)}
      />
      <Runners cost={cost} providers={read.providers} />
      <OtherRunners report={report} />
      <Beside cost={cost} />
      <Steps cost={cost} />
      {cost.usd !== null && <OverTime history={read.history} />}
    </ReportCard>
  );
}
