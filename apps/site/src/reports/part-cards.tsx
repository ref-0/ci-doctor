import { Link } from '@ref0/ui';
import { DownIcon, RemoveIcon, UpIcon, WarnIcon } from '@ref0/ui/icons';

import { type Advice, movesWords, type StoredReport } from './report';
import { ReportCard } from './report-card';
import {
  bandOf,
  type Measure,
  type Part,
  partOfFix,
  partsOf,
  pointsLost,
  type PracticeRow,
  practicesOf,
} from './score-parts';
import { toneOf } from './score-ring';
import { InsetTile, TileLabel } from '../inset-tile';

/** What each part asks, under its name. */
const asks: Readonly<Record<Part['key'], string>> = {
  speed: 'PR wait times (p50, p90) and wait relative to repo size.',
  reliability: 'Flaky PR reruns and main-branch failure rate.',
  efficiency: 'CI compute per merge, setup time, runner queue, shards and graphs.',
};

/** A weight in the whole score, to a whole point, or one decimal under 10: "30%", "6.7%". */
const weightWords = (weight: number) =>
  `${weight >= 10 ? Math.round(weight) : Math.round(weight * 10) / 10}%`;

interface MarkProps {
  readonly points: number | null;
}

/** A measure's mark: a green check from 75, an amber warning from 50, a red cross under, a dash unmeasured. */
function Mark({ points }: MarkProps) {
  if (points === null)
    return <RemoveIcon aria-hidden="true" className="size-5 text-muted-foreground" />;

  const band = bandOf(points);
  if (band === 'good') return <UpIcon aria-hidden="true" className="size-5 text-done" />;

  if (band === 'fair') return <WarnIcon aria-hidden="true" className="size-5 text-attention" />;

  return <DownIcon aria-hidden="true" className="size-5 text-conflict" />;
}

interface PointsBarProps {
  readonly points: number;
}

/** A measure's points as a bar filled that far, in its colour, its number beside it. */
function PointsBar({ points }: PointsBarProps) {
  return (
    <span className="flex items-center gap-3" style={toneOf(points)}>
      <span className="h-1.5 flex-1 overflow-hidden rounded-[1px] bg-well" aria-hidden="true">
        <span className="block h-full bg-(--tone)" style={{ width: `${points}%` }} />
      </span>
      <span className="w-7 text-right font-mono text-body-m font-medium text-(--tone) tabular-nums">
        {points}
      </span>
    </span>
  );
}

interface MeasureRowProps {
  readonly measure: Measure;
}

/**
 * One measure as a row: its mark; its name and what it measured; what full marks take; its points
 * as a bar, its weight in the score and what it costs. On a phone the facts go under the name.
 */
function MeasureRow({ measure }: MeasureRowProps) {
  const lost = Math.round(pointsLost(measure));

  return (
    <li className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 gap-y-2 py-3.5 md:grid-cols-[1.25rem_minmax(0,12rem)_minmax(0,1fr)_11rem] md:gap-x-6">
      <span className="pt-0.5">
        <Mark points={measure.points} />
      </span>
      <span className="flex flex-col">
        <span className="text-body-m font-medium">{measure.name}</span>
        <span className="text-body-s text-muted-foreground">{measure.value ?? 'Not measured'}</span>
      </span>
      <p className="col-start-2 text-body-s text-muted-foreground md:col-start-3">{measure.fact}</p>
      <span className="col-start-2 flex flex-col gap-1 md:col-start-4">
        {measure.points === null ? (
          <span className="text-body-s text-muted-foreground">No weight</span>
        ) : (
          <>
            <PointsBar points={measure.points} />
            <span className="font-mono text-mono-s text-muted-foreground tabular-nums">
              {weightWords(measure.weight)} of score{lost > 0 ? ` · −${lost}` : ''}
            </span>
          </>
        )}
      </span>
    </li>
  );
}

/** The guide page's number a link names, "06" from `…/06-reuse-work….md`, or none. */
const guideNumber = (guide: string) =>
  /\/(\d\d)-[^/]*$/.exec(guide.replace(/\.md(#.*)?$/, ''))?.[1];

const arrow = { down: '↓', same: '=', up: '↑' } as const;

interface MovesProps {
  readonly fix: Advice;
}

/** Which way a fix moves the wait and the bill, as two small marks; nothing for a fix that doesn't say. */
function Moves({ fix }: MovesProps) {
  if (fix.wait === undefined || fix.bill === undefined) return null;

  return (
    <span className="font-mono text-mono-s text-muted-foreground">
      <span aria-hidden="true">
        wait {arrow[fix.wait]} · bill {arrow[fix.bill]}
      </span>
      <span className="sr-only">{movesWords(fix)}</span>
    </span>
  );
}

interface RankedFix {
  readonly fix: Advice;
  readonly rank: number;
}

/** A fix: its rank among all the report's fixes, what to do, and the guide page that says how. */
function FixItem({ fix, rank }: RankedFix) {
  const number = guideNumber(fix.guide);

  return (
    <li className="flex items-start gap-3 py-2.5">
      <span
        className="grid size-6 shrink-0 place-items-center rounded-sm bg-conflict/12 font-mono text-mono-s text-conflict tabular-nums"
        aria-label={`Fix ${rank}`}
      >
        {rank}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-body-m">
        <span>{fix.text}.</span>
        <Moves fix={fix} />
      </span>
      <Link href={fix.guide} className="shrink-0 text-body-s">
        {number === undefined ? 'Guide' : `Guide ${number}`}
      </Link>
    </li>
  );
}

interface PartFixesProps {
  readonly fixes: ReadonlyArray<RankedFix>;
}

/** A part's fixes, each with its rank among them all, under a label; nothing where it has none. */
function PartFixes({ fixes }: PartFixesProps) {
  if (fixes.length === 0) return null;

  return (
    <InsetTile className="flex flex-col gap-1 px-4 py-2.5">
      <TileLabel as="p" className="pt-1">
        Fix first
      </TileLabel>
      <ol className="divide-y divide-border">
        {fixes.map(({ fix, rank }) => (
          <FixItem key={fix.text} fix={fix} rank={rank} />
        ))}
      </ol>
    </InsetTile>
  );
}

interface PracticeItemProps {
  readonly practice: PracticeRow;
  readonly found: boolean;
}

/**
 * One practice as a row beside the measures: a green check in place or a red cross missing, its
 * name, what it does, and on the right How where it's missing and has a guide page, a dash
 * otherwise, which a phone's stacked row leaves out: a practice carries no points. A screen reader
 * hears which it is before the name.
 */
function PracticeItem({ practice, found }: PracticeItemProps) {
  return (
    <li className="grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 gap-y-2 py-3.5 md:grid-cols-[1.25rem_minmax(0,12rem)_minmax(0,1fr)_11rem] md:gap-x-6">
      <span className="pt-0.5">
        {found ? (
          <UpIcon aria-hidden="true" className="size-5 text-done" />
        ) : (
          <DownIcon aria-hidden="true" className="size-5 text-conflict" />
        )}
      </span>
      <span className="text-body-m font-medium">
        <span className="sr-only">{found ? 'In place: ' : 'Missing: '}</span>
        {practice.name}
      </span>
      <p className="col-start-2 text-body-s text-muted-foreground md:col-start-3">
        {practice.about}
      </p>
      <span className="col-start-2 text-body-s md:col-start-4">
        {!found && practice.guide !== undefined ? (
          <Link href={practice.guide}>Guide</Link>
        ) : (
          <span className="hidden font-mono text-mono-s text-muted-foreground md:inline">–</span>
        )}
      </span>
    </li>
  );
}

/** How a part's measures stand, in a few words: "2 good · 1 to fix". */
const tallyWords = (measures: ReadonlyArray<Measure>) => {
  const measured = measures.flatMap((measure) => (measure.points === null ? [] : [measure.points]));
  const good = measured.filter((points) => points >= 75).length;
  const toFix = measured.length - good;

  return [good > 0 ? `${good} good` : undefined, toFix > 0 ? `${toFix} to fix` : undefined]
    .flatMap((words) => (words === undefined ? [] : [words]))
    .join(' · ');
};

interface PartCardProps {
  readonly part: Part;
  readonly fixes: ReadonlyArray<RankedFix>;
  readonly missing: ReadonlyArray<PracticeRow>;
  readonly inPlace: ReadonlyArray<PracticeRow>;
}

/**
 * One part of the score as a card, folded until pressed: its name, score, what it asks and how its
 * measures stand on its bar; then the report's fixes for it, ranked among them all; then its measures, each marked good,
 * fair or poor, with what it measured, its points and what it costs; then the practices that help
 * it, missing first, which carry no points.
 */
function PartCard({ part, fixes, missing, inPlace }: PartCardProps) {
  const tally = tallyWords(part.measures);

  return (
    <ReportCard
      id={`part-${part.key}`}
      defaultOpen={false}
      title={
        <span
          className="flex items-baseline gap-2"
          style={part.score === null ? undefined : toneOf(part.score)}
        >
          {part.name}
          <span className="font-mono text-body-l font-medium text-(--tone) tabular-nums">
            {part.score ?? '–'}
          </span>
          <span className="font-mono text-body-s font-normal text-muted-foreground">/100</span>
        </span>
      }
      description={tally === '' ? asks[part.key] : `${asks[part.key]} ${tally}.`}
    >
      <PartFixes fixes={fixes} />
      <ul className="-my-3.5 divide-y divide-border">
        {part.measures.map((measure) => (
          <MeasureRow key={measure.key} measure={measure} />
        ))}
        {missing.map((practice) => (
          <PracticeItem key={practice.name} practice={practice} found={false} />
        ))}
        {inPlace.map((practice) => (
          <PracticeItem key={practice.name} practice={practice} found />
        ))}
      </ul>
    </ReportCard>
  );
}

interface ReportProps {
  readonly report: StoredReport;
}

/**
 * What to fix first for a report with no score, as one card: its fixes, ranked; none where the run
 * data points at none.
 */
export function FixFirstCard({ report }: ReportProps) {
  if (report.fixes.length === 0) return null;

  return (
    <ReportCard
      id="fix-first"
      title="Fix first"
      description="Top fixes by impact, each linked to its guide."
    >
      <ol className="-my-2.5 divide-y divide-border">
        {report.fixes.map((fix, i) => (
          <FixItem key={fix.text} fix={fix} rank={i + 1} />
        ))}
      </ol>
    </ReportCard>
  );
}

/**
 * The score's three parts as cards, speed, reliability and efficiency: each with its fixes, ranked
 * among all the report's fixes, and its measures, marked good, fair or poor.
 */
export function PartCards({ report }: ReportProps) {
  const ranked = report.fixes.map((fix, i) => ({ fix, rank: i + 1, part: partOfFix(fix.guide) }));
  const practices = practicesOf(report.practices);

  return (
    <div className="flex flex-col gap-6">
      {partsOf(report).map((part) => (
        <PartCard
          key={part.key}
          part={part}
          fixes={ranked.filter((fix) => fix.part === part.key)}
          missing={(practices?.missing ?? []).filter((practice) => practice.part === part.key)}
          inPlace={(practices?.inPlace ?? []).filter((practice) => practice.part === part.key)}
        />
      ))}
    </div>
  );
}
