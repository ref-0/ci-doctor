import { Link, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ref0/ui';
import { countOf } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { Plot } from '../history/history-chart';
import { Info } from '../info';
import {
  type Cost,
  costOf,
  type CostPoint,
  type CostRead,
  costRows,
  costStanding,
  type ProviderQueue,
  queueTailSec,
  secondsWords,
  shareWords,
  spreadWords,
  usdScale,
  usdTick,
  usdWords,
} from './cost';
import { PeerBars } from './peer-bars';
import type { Peers, StoredReport } from './report';
import { ReportCard } from './report-card';
import { dateWords } from './report-words';
import { SIMILAR } from './similar';

/** A figure in words, or a dash for none. */
const orDash = (value: number | null, words: (value: number) => string) =>
  value === null ? '–' : words(value);

/** A part of the card under its own small heading, with more about it behind a button where it has more. */
function Part({
  title,
  about,
  children,
}: {
  readonly title: string;
  readonly about?: ReactNode;
  readonly children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 border-t border-border pt-5">
      <div className="flex items-center gap-1.5">
        <h3 className="text-body-m font-medium">{title}</h3>
        {about !== undefined && <Info label={`About ${title.toLowerCase()}`}>{about}</Info>}
      </div>
      {children}
    </section>
  );
}

/** What kind of number the cost is, for its information button: an estimate, its prices' pages, and what it leaves out. */
function AboutTheCost({ cost }: { readonly cost: Cost }) {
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

/**
 * The cost in large figures with where it stands, and one line on what it is: an estimate at list
 * prices and the day they were read. The rest is behind its information button. A report whose
 * runners have no list price says so instead.
 */
function Headline({ cost, stands }: { readonly cost: Cost; readonly stands: string | undefined }) {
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
      <p className="flex flex-wrap items-center gap-x-1.5 text-body-s text-muted-foreground">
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

/**
 * The runners the PR jobs ran on, a provider a row: its most-used label, its jobs, its share of
 * job minutes and of the cost, how long a job waits for one, and its setup; then, for each provider
 * enough scored repos mostly run on, how its queue spreads across them.
 */
function Runners({
  cost,
  providers,
}: {
  readonly cost: Cost;
  readonly providers: ReadonlyArray<ProviderQueue>;
}) {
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
                {runner.pricedShare === 0 ? 'Not listed' : orDash(runner.usdShare, shareWords)}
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

/**
 * What the bill holds beside the work: rounding, the runs that were cancelled or failed, and an OS
 * matrix's other legs, a line each. Nothing for a report that holds none of them.
 */
function Beside({ cost }: { readonly cost: Cost }) {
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
      <ul className="flex flex-col gap-1 text-body-s">
        {cost.beside.map((line) => (
          <li key={line}>{line}.</li>
        ))}
      </ul>
    </Part>
  );
}

/**
 * The sampled PR jobs' slowest steps, by their median: where a job's minutes go. A matrix's legs
 * and a group's shards are one row.
 */
function Steps({ cost }: { readonly cost: Cost }) {
  if (cost.steps.length === 0) return null;

  return (
    <Part
      title="Slowest steps"
      about={
        <p>
          Steps taking 30 seconds or longer across sampled PR runs, ordered by median duration.
          Matrix legs and shards are grouped (<code>*</code> = OS, <code>#</code> = shard number).
        </p>
      }
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Step</TableHead>
            <TableHead className="text-right max-sm:hidden">Runs</TableHead>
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
                </div>
              </TableCell>
              <TableCell className="text-right font-mono text-mono-s tabular-nums max-sm:hidden">
                {each.runs}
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

/**
 * The cost by date, a point a stored report with one. It starts at the first report that carried a
 * cost, and says so; with one point there's no line to draw yet.
 */
function OverTime({ history }: { readonly history: ReadonlyArray<CostPoint> }) {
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

/**
 * This repo's cost beside the similar repos', cheapest first; until another repo of its size has a
 * cost, a line saying they gain one as they're measured again.
 */
function Compared({
  report,
  usd,
  peers,
}: {
  readonly report: StoredReport;
  readonly usd: number;
  readonly peers: Peers;
}) {
  const rows = costRows(report, usd, peers.similar.slice(0, SIMILAR));

  return (
    <Part title="Compared with similar repos">
      {rows.length < 2 ? (
        <p className="text-body-s text-muted-foreground">
          No similar repos have pricing yet; costs appear as they are re-measured.
        </p>
      ) : (
        <PeerBars
          caption="Cost per merged PR, lowest first"
          rows={rows}
          words={usdWords}
          score={report.score}
        />
      )}
    </Part>
  );
}

/**
 * Cost: what a merged PR's CI costs at list prices and the day they were read; the runners it ran
 * on, with their jobs, shares, queue and setup, and each provider's queue across the scored repos;
 * what the bill holds beside the work; the slowest steps; the cost by date; and the cost beside similar repos'. An estimate, and no part of the score: what
 * it counts and its prices' pages are behind its information button. A report from a scorer before
 * it wrote a cost draws nothing.
 */
export function CostCard({
  report,
  peers,
  read,
}: {
  readonly report: StoredReport;
  readonly peers: Peers;
  readonly read: CostRead;
}) {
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
      <Beside cost={cost} />
      <Steps cost={cost} />
      {cost.usd !== null && <OverTime history={read.history} />}
      {cost.usd !== null && <Compared report={report} usd={cost.usd} peers={peers} />}
    </ReportCard>
  );
}
