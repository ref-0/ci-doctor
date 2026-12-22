import { ActorMention, buttonVariants, Card, Link } from '@ref0/ui';
import { GitHubIcon } from '@ref0/ui/icons';
import { countOf } from '@ref0/ui/lib';
import type { CSSProperties } from 'react';

import fire from '../landing/emoji/fire.svg?url';
import grimace from '../landing/emoji/grimace.svg?url';
import neutral from '../landing/emoji/neutral.svg?url';
import rocket from '../landing/emoji/rocket.svg?url';
import thumbsUp from '../landing/emoji/thumbs-up.svg?url';
import turtle from '../landing/emoji/turtle.svg?url';
import { Picker, useKeptPick } from '../landing/picker';
import { agentNamed, agents, defaultAgent, quickstarts } from '../landing/quickstart';
import { agentName } from '../landing/agent-prompt';
import { PromptBlock } from '../prompt-block';
import { dataRepo } from '../site';
import { SitePage } from '../site-page';
import { GraphsPanel } from './graphs-panel';
import { Replay } from './replay';
import { ReportActions } from './report-actions';
import type { CostRead } from './cost';
import { CostCard } from './cost-card';
import { type Concern, ConcernMark, concernOfPoints } from './concern-mark';
import { ciReport, gradeOf, type Peers, type Standing, type StoredReport } from './report';
import { SlowestTests, TheRepo, TheStack } from './repo-panels';
import { FixFirstCard, PartCards } from './part-cards';
import { partsOf, practicesOf } from './score-parts';
import { ScoreRing, toneOf } from './score-ring';
import { SimilarRepos } from './similar-repos';
import { type Sticker, stickerOf } from './sticker';
import { WhereYouStand } from './where-you-stand';
import { dateWords, minutesWords, sampleLine, standingWords } from './report-words';
import { submittedOf } from './submitted';
import { InsetTile, TileLabel } from '../inset-tile';

interface ScoreStyle extends CSSProperties {
  readonly '--score': number;
}

/** The score a counter draws, so CSS can count it up from 0 as the page opens. */
const counted = (score: number): ScoreStyle => ({
  '--score': score,
});

/** Each sticker's art, by its address. */
const stickers: Readonly<Record<Sticker, string>> = {
  fire,
  rocket,
  'thumbs-up': thumbsUp,
  neutral,
  grimace,
  turtle,
};

interface ScoreProps {
  readonly report: StoredReport;
  readonly score: number;
  readonly standing: Standing;
}

/**
 * The score, counting up in its colour, with its grade and the grade's sticker; how long a PR waits and
 * where that stands; then its three parts as rings, beside it on a wide screen and under it on a
 * narrow one.
 */
function Score({ report, score, standing }: ScoreProps) {
  const stands = standingWords(standing, report.size);

  return (
    <div className="flex flex-col gap-7 lg:flex-row lg:items-center lg:gap-10">
      <div className="flex flex-col gap-4 lg:flex-1">
        <div className="flex items-end gap-5" style={toneOf(score)}>
          <p className="report-score" aria-label={`Score ${score} out of 100`}>
            <span className="report-score-number" style={counted(score)} aria-hidden="true" />
            <span className="report-score-out-of">/100</span>
          </p>
          <span className="flex flex-col items-start gap-1.5 pb-2">
            <img src={stickers[stickerOf(score)]} alt="" className="size-8" />
            <span className="text-body-m font-medium">Grade {gradeOf(score)}</span>
          </span>
        </div>
        {report.wait.p50 !== null && (
          <p className="text-body-l">
            Median PR wait is <b className="font-medium">{minutesWords(report.wait.p50)}</b>
            {stands === undefined ? '.' : `, ${stands}.`}
          </p>
        )}
      </div>
      <div className="grid grid-cols-3 gap-3 border-t border-border pt-6 lg:flex-1 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-10">
        {partsOf(report).map((part) => (
          <ScoreRing key={part.key} label={part.name} score={part.score} />
        ))}
      </div>
    </div>
  );
}

interface FigureProps {
  readonly label: string;
  readonly value: string | null;
  readonly unit: string;
  readonly about: string;
  readonly concern: Concern | undefined;
}

/**
 * One headline figure as a tile: what it is, its number and unit, marked beside them where its
 * measure scored under 75, and a line on what it means.
 */
function Figure({ label, value, unit, about, concern }: FigureProps) {
  return (
    <InsetTile className="flex flex-col gap-1.5 p-3.5">
      <TileLabel>{label}</TileLabel>
      <span className="flex items-baseline gap-1.5">
        <span className="font-mono text-h3 font-medium tabular-nums">{value ?? '–'}</span>
        {value !== null && <span className="text-body-s text-muted-foreground">{unit}</span>}
        {concern !== undefined && <ConcernMark concern={concern} className="ml-1 self-center" />}
      </span>
      <span className="text-body-s text-muted-foreground">{about}</span>
    </InsetTile>
  );
}

/** A figure to one decimal, or none. */
const oneDecimal = (value: number | null) =>
  value === null ? null : `${Math.round(value * 10) / 10}`;

/** A share as a whole percentage's number, or none. */
const percentOf = (share: number | null) => (share === null ? null : `${Math.round(share * 100)}%`);

interface ReportProps {
  readonly report: StoredReport;
}

/**
 * The run data's headline figures, as tiles: the slowest PRs' wait, CI per merged PR, how often
 * main is red and how often a PR goes green only on a rerun, each marked as its measure scored.
 */
function KeyNumbers({ report }: ReportProps) {
  const minutes = report.efficiency.jobMinutesPerMergedPr;
  const points = new Map(
    partsOf(report).flatMap((part) =>
      part.measures.map((measure) => [measure.key, measure.points]),
    ),
  );
  const concern = (key: string) => concernOfPoints(points.get(key));

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Figure
        label="PR wait p90"
        concern={concern('tail')}
        value={oneDecimal(report.wait.p90)}
        unit="minutes"
        about="1 in 10 PRs waits longer."
      />
      <Figure
        label="CI per merged PR"
        concern={concern('minutesPerPr')}
        value={minutes === null ? null : Math.round(minutes).toLocaleString('en')}
        unit="job-min"
        about="Total PR job time per merge."
      />
      <Figure
        label="Main red"
        concern={concern('mainRed')}
        value={percentOf(report.main.redRate)}
        unit="of runs"
        about="Failed runs on main."
      />
      <Figure
        label="Green on rerun"
        concern={concern('flakes')}
        value={percentOf(report.wait.passedOnRerunRate)}
        unit="of PR pushes"
        about="Failed, then passed on rerun (flakes)."
      />
    </div>
  );
}

/**
 * Who sent a submitted report and when, their login a mention of them, linked to their GitHub
 * profile; nothing for a report the site measured itself. The login is the file's words only.
 */
function SubmittedBy({ report }: ReportProps) {
  const submitted = submittedOf(report);
  if (submitted === undefined) return null;

  const { by, at, on } = submitted;

  return (
    <p className="text-body-s text-muted-foreground">
      Submitted by{' '}
      <ActorMention
        href={`https://github.com/${by}`}
        actor={{ name: by, id: by, kind: 'person', avatar: `https://github.com/${by}.png?size=64` }}
      />{' '}
      on <time dateTime={at}>{on}</time> (not measured by ci-doctor).
    </p>
  );
}

interface HeroProps {
  readonly report: StoredReport;
  readonly standing: Standing;
  readonly peers: Peers;
}

/**
 * The report's top, one card: the repo's name and link on GitHub, when it was last updated and
 * its history, and who sent it where it was submitted, Share and Copy page on its bar; then the score and its parts, and where the repo's wait
 * stands among repos of its size under them, with the runs it was measured from. An unscored report says why in the score's place.
 */
function Hero({ report, standing, peers }: HeroProps) {
  const { score } = report;

  return (
    <Card render={<header />} className="gap-0 py-0">
      <div className="flex flex-col gap-4 border-b border-border bg-muted/60 px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="text-h2 break-all">{report.repo}</h1>
            <a
              href={`https://github.com/${report.repo}`}
              aria-label={`${report.repo} on GitHub`}
              className={buttonVariants({
                variant: 'ghost',
                size: 'icon-sm',
                className: 'text-muted-foreground hover:text-foreground',
              })}
            >
              <GitHubIcon />
            </a>
          </div>
          <p className="text-body-s text-muted-foreground">
            Updated <time dateTime={report.date}>{dateWords(report.date)}</time> ·{' '}
            <Link
              href={`/${report.repo}/history`}
              variant="current"
              className="hover:text-foreground"
            >
              History
            </Link>
          </p>
          <SubmittedBy report={report} />
        </div>
        <ReportActions report={report} standing={standing} />
      </div>
      <div className="flex flex-col">
        <div className="flex flex-col p-5 sm:p-6">
          {score === null ? (
            <div className="flex flex-col gap-2">
              <h2 className="text-h3">Not scored</h2>
              <p className="text-body-m text-muted-foreground">{report.unscored}</p>
            </div>
          ) : (
            <Score report={report} score={score} standing={standing} />
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-6 border-t border-border p-5 empty:hidden sm:p-6">
          <WhereYouStand report={report} standing={standing} peers={peers} />
          {score !== null && <KeyNumbers report={report} />}
          <p className="text-body-s text-muted-foreground">{sampleLine(report)}.</p>
        </div>
      </div>
    </Card>
  );
}

/**
 * The prompt for the visitor's coding agent, under its heading on the page's ground: its install steps and plan, as the home
 * page's, then this report's `<ci-report>` block, so the agent starts from these numbers, its first
 * lines shown and the rest a press away. An unscored report has no block to give.
 */
function ReportPrompt({ report }: ReportProps) {
  const [agent, pick] = useKeptPick('ci-doctor.agent', defaultAgent, agentNamed);
  const prompt =
    report.score === null
      ? quickstarts[agent].prompt
      : `${quickstarts[agent].prompt}\n\nStart from this CI report:\n\n${ciReport(report)}`;

  return (
    <section aria-labelledby="agent" className="flex flex-col gap-4 py-4">
      <div className="flex flex-col gap-1">
        <h2 id="agent" className="text-h3">
          Fix it with your agent
        </h2>
        <p className="text-body-m text-muted-foreground">
          {report.score === null
            ? 'Paste this prompt into your coding agent.'
            : 'Includes this report so your agent starts from these numbers.'}
        </p>
      </div>
      <PromptBlock
        prompt={prompt}
        fold
        picker={
          <Picker
            label="Agent"
            listLabel="Agents"
            value={agent}
            options={agents}
            onPick={pick}
            named={agentName}
          />
        }
      />
    </section>
  );
}

/**
 * The report's notes, worth knowing but never a fix the run data points at, each with the guide
 * page that says more; and how many practices the scorer couldn't check. Nothing where there are
 * neither.
 */
function Notes({ report }: ReportProps) {
  const notes = report.notes ?? [];
  const unknown = practicesOf(report.practices)?.unknown ?? 0;
  if (notes.length === 0 && unknown === 0) return null;

  return (
    <ul className="flex flex-col gap-1 text-body-s text-muted-foreground">
      {notes.map((note) => (
        <li key={note.text}>
          {note.text}. <Link href={note.guide}>Guide</Link>
        </li>
      ))}
      {unknown > 0 && (
        <li>
          {countOf(unknown, 'practice', 'practices')} couldn&rsquo;t be checked from the GitHub
          data.
        </li>
      )}
    </ul>
  );
}

interface ReportPageProps {
  readonly report: StoredReport;
  readonly standing: Standing;
  readonly peers: Peers;
  readonly cost: CostRead;
}

/**
 * A repo's report page, in cards, in two columns from 1024 px. The main one: the top, with its
 * name, Share and Copy page, the score and its parts, and where its wait stands; a card for each
 * part, speed, reliability and efficiency, with its fixes, its measures, each marked good or to
 * fix, and its practices in place and missing; the prompt that hands the report to the visitor's
 * agent; what a merged PR's CI costs and the runners it ran on; similar repos; a PR run replayed; its slowest tests; and its five graphs. The narrow one
 * beside it: the repo and its stack, which follow the rest on a narrower screen. A card whose data
 * an older report lacks shows nothing. The report as JSON is linked at its foot.
 */
export function ReportPage({ report, standing, peers, cost }: ReportPageProps) {
  const { score } = report;

  return (
    <SitePage width="report">
      <div className="grid grid-cols-1 gap-6 pt-4 sm:pt-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex min-w-0 flex-col gap-6">
          <Hero report={report} standing={standing} peers={peers} />
          {score === null ? <FixFirstCard report={report} /> : <PartCards report={report} />}
          <ReportPrompt report={report} />
          <CostCard report={report} read={cost} />
          {score !== null && <SimilarRepos report={report} peers={peers} />}
          <Replay report={report} />
          <SlowestTests report={report} />
          <GraphsPanel report={report} />

          <Notes report={report} />
          <p className="text-body-s text-muted-foreground">
            Data from GitHub&rsquo;s public API. For agents:{' '}
            <Link href={`/${report.repo}.json`}>/{report.repo}.json</Link> ·{' '}
            <Link href={`/${report.repo}.md`}>/{report.repo}.md</Link>
          </p>
        </div>
        <aside
          aria-label="Repo details and stack"
          className="flex min-w-0 flex-col gap-6 lg:self-start"
        >
          <TheRepo report={report} />
          <TheStack report={report} />
        </aside>
      </div>
    </SitePage>
  );
}

interface NoReportProps {
  readonly repo: string;
}

/**
 * A repo with no stored report: says so, and gives the command that scores it on the visitor's own
 * machine, which reads its runs with their own `gh` sign-in, then the same command with `--submit`,
 * which sends a public repo's report to ci-doctor-db, where this site's reports come from.
 */
export function NoReport({ repo }: NoReportProps) {
  return (
    <SitePage>
      <div className="flex flex-col items-start gap-4 pt-16">
        <h1 className="text-h2 break-all">{`No report for ${repo} yet`}</h1>
        <p className="text-body-m text-muted-foreground">
          Score any repo you have access to locally:
        </p>
        <div className="w-full">
          <PromptBlock
            prompt={`npx @ref0/ci-doctor --repo ${repo}`}
            name="Terminal"
            copyLabel="Copy command"
          />
        </div>
        <p className="pt-4 text-body-m text-muted-foreground">
          To publish a public repo here, add{' '}
          <code className="font-mono text-mono-s whitespace-nowrap text-foreground">--submit</code>{' '}
          (opens a pull request on <Link href={dataRepo}>ci-doctor-db</Link> from your fork):
        </p>
        <div className="w-full">
          <PromptBlock
            prompt={`npx @ref0/ci-doctor --repo ${repo} --submit`}
            name="Terminal"
            copyLabel="Copy command"
          />
        </div>
      </div>
    </SitePage>
  );
}
