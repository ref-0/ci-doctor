import {
  buttonVariants,
  Card,
  Flag,
  Link,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@ref0/ui';
import { GitHubIcon } from '@ref0/ui/icons';
import { countOf } from '@ref0/ui/lib';

import { LanguageIcon } from '../reports/language-marks';
import { ReportCard } from '../reports/report-card';
import { dateWords, minutesWords } from '../reports/report-words';
import { toneOf } from '../reports/score-ring';
import { SitePage } from '../site-page';
import {
  type Adoption,
  type BeforeAfter,
  beforeAfterOf,
  changesOf,
  type HistoryReport,
  pointsOf,
} from './history';
import { HistoryChart } from './history-chart';
import { InsetTile, TileLabel } from '../inset-tile';

/** What each adoption signal is, in words. */
const signalWords = new Map([
  ['marker', 'ci-doctor marker in repo'],
  ['badge', 'README badge'],
  ['template', 'ci-doctor template files'],
  ['mention', 'commit or PR mentioning ci-doctor'],
]);

interface ScoreFigureProps {
  readonly score: number | null;
  readonly className?: string;
}

/** A score in its colour, mono, or a dash for an unscored report. */
function ScoreFigure({ score, className }: ScoreFigureProps) {
  if (score === null) return <span className="font-mono text-muted-foreground">–</span>;

  return (
    <span
      className={`font-mono font-medium text-(--tone) tabular-nums ${className ?? ''}`}
      style={toneOf(score)}
    >
      {score}
    </span>
  );
}

/** Minutes to one decimal, or a dash. */
const minutesFigure = (minutes: number | null) =>
  minutes === null ? '–' : `${Math.round(minutes * 10) / 10}`;

interface AdoptionMarkProps {
  readonly adoption: ReadonlyArray<Adoption>;
}

/** The first adoption sign, flagged, with when it was first seen and its evidence; nothing without one. */
function AdoptionMark({ adoption }: AdoptionMarkProps) {
  const first = adoption[0];
  if (first === undefined) return null;

  return (
    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-body-s text-muted-foreground">
      <Flag tone="done">Adopted ci-doctor</Flag>
      <span>
        {dateWords(first.firstSeen.slice(0, 10))} ({signalWords.get(first.signal) ?? first.signal}).{' '}
        <Link href={first.evidence}>Source</Link>
      </span>
    </p>
  );
}

interface SideProps {
  readonly label: string;
  readonly report: HistoryReport;
}

/** One side of the before and after: its date, score and PR wait p50. */
function Side({ label, report }: SideProps) {
  return (
    <InsetTile className="flex flex-1 flex-col gap-3 p-4">
      <span className="flex items-baseline justify-between gap-2">
        <TileLabel>{label}</TileLabel>
        <span className="font-mono text-mono-s text-muted-foreground">
          {dateWords(report.date)}
        </span>
      </span>
      <span className="flex items-baseline gap-6">
        <span className="flex flex-col gap-0.5">
          <ScoreFigure score={report.score} className="text-h2" />
          <span className="text-body-s text-muted-foreground">score</span>
        </span>
        <span className="flex flex-col gap-0.5">
          <span className="font-mono text-h2 font-medium tabular-nums">
            {minutesFigure(report.waitP50)}
          </span>
          <span className="text-body-s text-muted-foreground">min PR wait p50</span>
        </span>
      </span>
    </InsetTile>
  );
}

interface ChangeProps {
  readonly change: BeforeAfter;
}

/** What the before and after comes to, on its pill: "**4.1×** faster", or about the same. */
function Verdict({ change }: ChangeProps) {
  return (
    <span className="rounded-sm bg-card px-2.5 py-1 text-body-s whitespace-nowrap inset-ring inset-ring-border">
      {change.kind === 'same' ? (
        'About the same'
      ) : (
        <>
          <b className="font-mono font-medium">{change.times}×</b> {change.kind}
        </>
      )}
    </span>
  );
}

interface SavedProps {
  readonly saved: number;
}

/** The minutes a PR waits less, or more, in words with its figure in ink, or that it waits the same. */
function Saved({ saved }: SavedProps) {
  const shown = Math.round(Math.abs(saved) * 10) / 10;
  if (shown === 0) return <span>No change in PR wait p50</span>;

  return (
    <span>
      <b className="font-mono font-medium text-foreground tabular-nums">{shown}</b> min{' '}
      {saved >= 0 ? 'saved per PR' : 'more per PR'}
    </span>
  );
}

/**
 * The first measured date against the latest, the history card's words: both sides, the pill
 * saying how many times faster, then the days between and the PR wait p50 saved per PR.
 */
function BeforeAndAfter({ change }: ChangeProps) {
  return (
    <ReportCard
      id="before-after"
      title="Before and after"
      description="First measured day vs. latest, by median PR wait (p50)."
    >
      <div className="flex flex-col items-stretch gap-3 md:flex-row md:items-center">
        <Side label="Before" report={change.before} />
        <div className="flex justify-center">
          <Verdict change={change} />
        </div>
        <Side label="After" report={change.after} />
      </div>
      <p className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-t border-border pt-4 text-body-m text-muted-foreground">
        <span>
          <b className="font-mono font-medium text-foreground tabular-nums">{change.days}</b>{' '}
          {change.days === 1 ? 'day' : 'days'} apart
        </span>
        <Saved saved={change.saved} />
      </p>
    </ReportCard>
  );
}

interface ReportListProps {
  readonly reports: ReadonlyArray<HistoryReport>;
}

/** Every stored report, oldest first: its date, score, waits and runs, and what it changed. */
function ReportList({ reports }: ReportListProps) {
  return (
    <ReportCard
      id="reports"
      title="All reports"
      description="Each measurement of PR runs, plus rescores when the scoring model changed (same underlying runs)."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead className="text-right">Score</TableHead>
            <TableHead className="text-right">p50 min</TableHead>
            <TableHead className="text-right max-sm:hidden">p90 min</TableHead>
            <TableHead className="text-right max-sm:hidden">PR runs</TableHead>
            <TableHead className="max-sm:hidden">Changes</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {changesOf(reports).map(({ report, change }) => (
            <TableRow key={report.id}>
              <TableCell className="whitespace-normal">
                <span className="flex flex-col">
                  <span className="font-mono text-mono-s">{dateWords(report.date)}</span>
                  <span className="text-body-s text-muted-foreground sm:hidden">{change}</span>
                </span>
              </TableCell>
              <TableCell className="text-right align-top">
                <ScoreFigure score={report.score} className="text-mono-m" />
              </TableCell>
              <TableCell className="text-right align-top font-mono text-mono-s tabular-nums">
                {minutesFigure(report.waitP50)}
              </TableCell>
              <TableCell className="text-right align-top font-mono text-mono-s tabular-nums max-sm:hidden">
                {minutesFigure(report.waitP90)}
              </TableCell>
              <TableCell className="text-right align-top font-mono text-mono-s tabular-nums max-sm:hidden">
                {report.runs === null ? '–' : report.runs.toLocaleString('en')}
              </TableCell>
              <TableCell className="align-top text-body-s whitespace-normal text-muted-foreground max-sm:hidden">
                {change}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ReportCard>
  );
}

interface CheckedOnceProps {
  readonly point: HistoryReport;
}

/**
 * A repo measured on one day: that check, its score and wait, and what draws the chart and the
 * before and after.
 */
function CheckedOnce({ point }: CheckedOnceProps) {
  return (
    <Card className="gap-2 px-(--card-spacing)">
      <h2 className="text-h4">Measured once so far</h2>
      <p className="text-body-m text-muted-foreground">
        On {dateWords(point.date)}
        {point.score === null ? (
          ', unscored'
        ) : (
          <>
            , scored <ScoreFigure score={point.score} />
          </>
        )}
        {point.waitP50 !== null && <> with a median PR wait of {minutesWords(point.waitP50)}</>}.
        Charts and before/after comparisons appear after a second day is measured.
      </p>
    </Card>
  );
}

interface HistoryPageProps {
  readonly repo: string;
  readonly language: string | null;
  readonly reports: ReadonlyArray<HistoryReport>;
  readonly adoption: ReadonlyArray<Adoption>;
}

/**
 * A repo's history: its name, then, measured on two days or more, its first against its latest
 * and its score and PR wait over time; measured on one, that check alone. Then every stored
 * report, with what each changed. Where the store has a sign it adopted ci-doctor, it's flagged
 * by the name, and dashed on the chart.
 */
export function HistoryPage({ repo, language, reports, adoption }: HistoryPageProps) {
  const points = pointsOf(reports);
  const change = beforeAfterOf(reports);
  const first = points[0];

  return (
    <SitePage width="report">
      <div className="flex flex-col gap-6 pt-4 sm:pt-6">
        <header className="flex flex-col gap-2">
          <p className="text-body-s text-muted-foreground">History</p>
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="flex min-w-0 items-center gap-2 text-h2">
              {language !== null && <LanguageIcon language={language} />}
              <a href={`/${repo}`} className="break-all underline-offset-[0.15em] hover:underline">
                {repo}
              </a>
            </h1>
            <a
              href={`https://github.com/${repo}`}
              aria-label={`${repo} on GitHub`}
              className={buttonVariants({
                variant: 'ghost',
                size: 'icon-sm',
                className: 'text-muted-foreground hover:text-foreground',
              })}
            >
              <GitHubIcon />
            </a>
          </div>
          <p className="text-body-m text-muted-foreground">
            {countOf(reports.length, 'report', 'reports')} across{' '}
            {countOf(points.length, 'day', 'days')}
            {first === undefined ? '' : `, since ${dateWords(first.date)}`}.{' '}
            <Link href={`/${repo}`}>Latest report</Link>
          </p>
          <AdoptionMark adoption={adoption} />
        </header>
        {points.length > 1 ? (
          <>
            {change !== undefined && <BeforeAndAfter change={change} />}
            <ReportCard
              id="over-time"
              title="Over time"
              description="One point per day: that day's latest report (rescores replace the original)."
            >
              <HistoryChart points={points} adoption={adoption} />
            </ReportCard>
          </>
        ) : (
          first !== undefined && <CheckedOnce point={first} />
        )}
        <ReportList reports={reports} />
        <p className="text-body-s text-muted-foreground">
          Data from GitHub&rsquo;s public API; each report covers its own window of PR runs.
        </p>
      </div>
    </SitePage>
  );
}
