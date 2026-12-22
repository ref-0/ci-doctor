import { Link, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ref0/ui';
import { countOf, sentenceCase } from '@ref0/ui/lib';

import { expectedWait, linesTick } from '../reports/peer-scales';
import { toneOf } from '../reports/peer-tone';
import { grades } from '../reports/report';
import { repoFile } from '../site';
import { ReportCard } from '../reports/report-card';
import { dateWords, FEWEST_TO_STAND_AMONG, minutesWords } from '../reports/report-words';
import { bandOf, practiceList, scoreScale } from '../reports/score-parts';
import {
  LANGUAGE_SHARE,
  NO_LANGUAGE,
  NO_TRAFFIC,
  SIMILAR,
  STACK_MOST,
  STACK_STEP,
} from '../reports/similar';
import { ScoresPageHeader } from '../leaderboard/scores-header';
import { SitePage } from '../site-page';
import type { HowItWorksRead } from './how-it-works';
import { sizeBounds } from './size-classes';
import { InsetTile } from '../inset-tile';

/** The scorer's source on GitHub, where every weight and scale is defined. */
const scorerSource = 'https://github.com/ref-0/ci-doctor/blob/main/scorer/src/score.ts';

/** Each part's series colour, in the parts' fixed order. */
const partFill = new Map([
  ['speed', 'bg-chart-1'],
  ['reliability', 'bg-chart-2'],
  ['efficiency', 'bg-chart-3'],
]);

/** Points to one decimal, dropping a trailing ".0": "22.5", "30". */
const points = (weight: number) => `${Math.round(weight * 10) / 10}`;

/** What the page says of itself, for search and link previews. */
export const howItWorksWords =
  "How ci-doctor scores a repo's CI from 0 to 100: the three parts and their measures, the grades, what it reads from GitHub and what it can't see.";

interface PointsBarProps {
  readonly labels?: boolean;
}

/**
 * The score's 100 points as one bar, a segment for each measure as wide as its share, in its
 * part's colour: speed's 60, then reliability's 20 and efficiency's 20; under it, unless `labels`
 * is false, each part's name and points.
 */
export function PointsBar({ labels = true }: PointsBarProps) {
  return (
    <figure
      className="m-0 flex flex-col gap-2"
      aria-label={scoreScale
        .map(
          (part) =>
            `${part.name} ${part.weight} points: ${part.measures.map((measure) => `${measure.name} ${points(measure.weight)}`).join(', ')}`,
        )
        .join('; ')}
    >
      <div aria-hidden className="flex h-3 gap-0.5">
        {scoreScale.flatMap((part) =>
          part.measures.map((measure) => (
            <span
              key={measure.key}
              className={`rounded-xs ${partFill.get(part.key) ?? 'bg-chart-quiet'}`}
              style={{ flex: measure.weight }}
            />
          )),
        )}
      </div>
      {labels && (
        <div aria-hidden className="flex gap-0.5 font-mono text-mono-s tabular-nums max-sm:hidden">
          {scoreScale.map((part) => (
            <span key={part.key} className="flex min-w-0 flex-col" style={{ flex: part.weight }}>
              <span className="truncate">{part.name}</span>
              <span className="text-muted-foreground">{part.weight} points</span>
            </span>
          ))}
        </div>
      )}
    </figure>
  );
}

/** What each part asks of a repo's CI, in a line, for the Scores page's overview. */
const partAsks = new Map([
  [
    'speed',
    'How long a PR waits from push to last check: median (p50), slowest 10% (p90), and wait relative to repo size.',
  ],
  [
    'reliability',
    'Whether failures are real: flaky PRs that pass on rerun, and how often main fails.',
  ],
  [
    'efficiency',
    'CI spend per merged PR: vCPU-minutes, runs, setup time, runner queue, idle shards, job dependencies, and package and task graphs.',
  ],
]);

/**
 * The score's three parts, one under another above the points bar: each one's colour, name,
 * points and what it asks of a repo's CI.
 */
export function PartsOverview() {
  return (
    <div className="flex flex-col gap-5">
      {scoreScale.map((part) => (
        <div key={part.key} className="flex flex-col gap-2">
          <h3 className="flex items-center gap-2 text-body-m font-medium">
            <span
              aria-hidden
              className={`size-2.5 rounded-xs ${partFill.get(part.key) ?? 'bg-chart-quiet'}`}
            />
            {part.name}
            <span className="font-mono text-mono-s font-normal text-muted-foreground tabular-nums">
              {part.weight} points
            </span>
          </h3>
          <p className="text-body-s text-muted-foreground">{partAsks.get(part.key)}</p>
        </div>
      ))}
    </div>
  );
}

interface PartMeasuresProps {
  readonly part: (typeof scoreScale)[number];
}

/** One part's measures: each one's name and points, what it measures and what full marks take. */
function PartMeasures({ part }: PartMeasuresProps) {
  return (
    <section aria-labelledby={`part-${part.key}`} className="flex flex-col gap-4">
      <h3 id={`part-${part.key}`} className="flex items-center gap-2 text-body-m font-medium">
        <span
          aria-hidden
          className={`size-2.5 rounded-xs ${partFill.get(part.key) ?? 'bg-chart-quiet'}`}
        />
        {part.name}
        <span className="font-mono text-mono-s font-normal text-muted-foreground tabular-nums">
          {part.weight} points
        </span>
      </h3>
      <dl className="m-0 flex flex-col gap-4">
        {part.measures.map((measure) => (
          <div key={measure.key} className="flex flex-col gap-1">
            <dt className="flex items-baseline justify-between gap-3 text-body-s font-medium">
              {measure.name}
              <span className="font-mono text-mono-s font-normal text-muted-foreground tabular-nums">
                {points(measure.weight)}
              </span>
            </dt>
            <dd className="m-0 text-body-s text-muted-foreground">
              {measure.about} {measure.marks}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Lines of code the usual wait is shown at. */
const usualAt = [10_000, 100_000, 1_000_000, 10_000_000];

/**
 * The score: its 100 points split among its measures, then each part's measures, what each
 * measures and what full marks take, and what's usual for a repo's size.
 */
function ScoreCard() {
  return (
    <ReportCard
      id="score"
      title="The score"
      description="Three parts, each scored 0 to 100 from its measures, weighed into one score: speed 60, reliability 20, efficiency 20."
    >
      <PointsBar />
      <div className="grid gap-8 lg:grid-cols-3">
        {scoreScale.map((part) => (
          <PartMeasures key={part.key} part={part} />
        ))}
      </div>
      <div className="flex flex-col gap-2 border-t border-border pt-5 text-body-s text-muted-foreground">
        <p>
          A measure the run data can&rsquo;t take, such as idle shards in a repo that doesn&rsquo;t
          shard, drops out, and the rest of its part share its points. The usual wait for a size is
          the scorer&rsquo;s fit of PR wait to lines of code, over 219 repos:
        </p>
        <p className="font-mono text-mono-s tabular-nums">
          {usualAt
            .map((lines) => `${linesTick(lines)} lines ${minutesWords(expectedWait(lines))}`)
            .join(' · ')}
        </p>
        <p>
          The fit is loose, r² 0.12: in the scorer&rsquo;s words, a fairness adjustment, not a
          prediction. Every weight and scale is in{' '}
          <Link href={scorerSource}>the scorer&rsquo;s source</Link>.
        </p>
      </div>
    </ReportCard>
  );
}

/** Each grade's scores: from its own lowest to the next grade's, or 100 for the top. */
const gradeRanges = grades.map(([from, grade], index) => ({
  grade,
  from,
  to: index === 0 ? 100 : (grades[index - 1]?.[0] ?? 100) - 1,
}));

/** The lowest grade: everything under the last one. */
const lowest = { grade: 'F', from: 0, to: (grades.at(-1)?.[0] ?? 50) - 1 };

/** A band's scores, from its lowest to its highest. */
interface Band {
  readonly name: string;
  readonly from: number;
  readonly to: number;
}

/** The scores each band starts at, read off `bandOf` score by score, lowest first. */
const bandStarts = Array.from({ length: 101 }, (_, score) => score).flatMap((score) =>
  score === 0 || bandOf(score) !== bandOf(score - 1) ? [score] : [],
);

/** The bands a measure and the score fall in, each from its start to the next one's. */
const bands: ReadonlyArray<Band> = bandStarts.map((from, index) => ({
  name: sentenceCase(bandOf(from)),
  from,
  to: (bandStarts[index + 1] ?? 101) - 1,
}));

/**
 * The grades, lowest first so they run the same way as the colour under them, each with its scores
 * in its colour, and the score's colour from 0 to 100 under the three bands it turns at.
 */
function GradesCard() {
  return (
    <ReportCard
      id="grades"
      title="Grades, bands and colour"
      description="A score's grade and colour come from the number alone, and the number always goes with them."
    >
      <ul className="m-0 grid list-none grid-cols-5 gap-2 p-0 sm:grid-cols-10">
        {[lowest, ...gradeRanges.toReversed()].map((range) => (
          <InsetTile
            as="li"
            key={range.grade}
            className="flex flex-col items-start gap-0.5 px-2 py-2.5 whitespace-nowrap sm:px-3"
            style={toneOf(range.from)}
          >
            <span className="font-mono text-h4 font-medium text-(--tone)">{range.grade}</span>
            <span className="font-mono text-mono-s text-muted-foreground tabular-nums">
              {range.from === range.to ? range.from : `${range.from}–${range.to}`}
            </span>
          </InsetTile>
        ))}
      </ul>
      <figure
        className="m-0 flex flex-col gap-2"
        aria-label={`The score's colour runs from red under 50, through orange from 50 to 74, to green from 75. ${bands.map((band) => `${band.name}: ${band.from} to ${band.to}`).join('; ')}.`}
      >
        <div aria-hidden className="flex h-3 overflow-hidden rounded-xs">
          {Array.from({ length: 101 }, (_, score) => (
            <span key={score} className="flex-1 bg-(--tone)" style={toneOf(score)} />
          ))}
        </div>
        <div aria-hidden className="flex font-mono text-mono-s tabular-nums">
          {bands.map((band) => (
            <span
              key={band.name}
              className="flex flex-col border-l border-border pl-2"
              style={{ flex: band.to - band.from + 1 }}
            >
              <span>{band.name}</span>
              <span className="text-muted-foreground">
                {band.from}–{band.to}
              </span>
            </span>
          ))}
        </div>
      </figure>
      <p className="text-body-s text-muted-foreground">
        The same bands mark each of a report&rsquo;s measures, by its own points out of 100.
      </p>
    </ReportCard>
  );
}

/**
 * What the scorer looks for in a repo's files, as a table grouped by the part each practice serves,
 * in the score card's colours, with a link to the guide where there's one; none carries points.
 */
function PracticesCard() {
  return (
    <ReportCard
      id="practices"
      title="Practices"
      description="What the scorer reads in a repo's workflow files and manifests. They carry no points: the score is what CI took, not how it's set up."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[30%]">Practice</TableHead>
            <TableHead>What it does</TableHead>
            <TableHead className="text-right">Guide</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {scoreScale.flatMap((part) => [
            <TableRow key={part.key} className="hover:bg-transparent">
              <TableCell colSpan={3} className="pt-5 text-body-s font-medium">
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className={`size-2.5 rounded-xs ${partFill.get(part.key) ?? 'bg-chart-quiet'}`}
                  />
                  {part.name}
                </span>
              </TableCell>
            </TableRow>,
            ...practiceList
              .filter((practice) => practice.part === part.key)
              .map((practice) => (
                <TableRow key={practice.name}>
                  <TableCell className="align-top text-body-s font-medium whitespace-normal">
                    {practice.name}
                  </TableCell>
                  <TableCell className="align-top text-body-s whitespace-normal text-muted-foreground">
                    {practice.about}
                  </TableCell>
                  <TableCell className="text-right align-top text-body-s">
                    {practice.guide !== undefined && <Link href={practice.guide}>How</Link>}
                  </TableCell>
                </TableRow>
              )),
          ])}
        </TableBody>
      </Table>
      <p className="text-body-s text-muted-foreground">
        A report lists each as in place, missing, or unknown where the files couldn&rsquo;t say,
        such as when GitHub cuts a big repo&rsquo;s file tree short. Unknown isn&rsquo;t absent: no
        fix is suggested for it. How often each is found, and the wait with and without it, are on{' '}
        <Link href="/scores/findings">Findings</Link>.
      </p>
    </ReportCard>
  );
}

/** A share of a count, in words: "97 of 315 (31%)". */
const ofWords = (count: number, of: number) =>
  `${count.toLocaleString('en')} of ${of.toLocaleString('en')}${of === 0 ? '' : ` (${Math.round((count / of) * 100)}%)`}`;

/**
 * Where the numbers come from: what the scorer reads from GitHub, the window of PR runs, the logs
 * it times tests from, and what it can't see, each with the stored reports' own counts.
 */
function SourcesCard({ measured }: HowItWorksRead) {
  const rows = [
    {
      name: 'GitHub’s API',
      body: "The repo's metadata and languages, its PR and default-branch Actions runs, the jobs of a few of them, its file tree, workflow files and manifests, and the PRs merged in the window. Nothing is cloned.",
    },
    {
      name: 'The window',
      body:
        measured === undefined
          ? 'PR runs from the last 7 days, or GitHub’s last 1,000, whichever is fewer: GitHub’s list of runs stops at 1,000.'
          : `PR runs from the last 7 days, or GitHub’s last 1,000, whichever is fewer: GitHub’s list of runs stops at 1,000. ${ofWords(measured.capped, measured.scored)} scored repos hit it, and ${measured.underADay} windows cover under a day: a busy repo is judged on a day or two.`,
    },
    {
      name: 'Job logs',
      body:
        measured === undefined
          ? 'Up to 3 job logs a repo, for test-file timings, read in memory and never kept. Timings are read from Vitest, Jest, nextest and pytest’s --durations.'
          : `Up to 3 job logs a repo, for test-file timings, read in memory and never kept. Timings are read from Vitest, Jest, nextest and pytest’s --durations: they were found for ${ofWords(measured.timed, measured.logsRead)} scored repos with a log read.`,
    },
    {
      name: 'Not scored',
      body:
        measured === undefined
          ? 'A repo with fewer than 5 timed PR pushes in the window gets a report without a score.'
          : `A repo with fewer than 5 timed PR pushes in the window gets a report without a score: ${ofWords(measured.repos - measured.scored, measured.repos)} repos measured.`,
    },
    {
      name: 'What it can’t see',
      body: "Waits outside CI, such as approvals or manual dispatches, which can stretch the slowest PRs; each job's own result, so not which red runs were required checks; plain cargo test, go test, JUnit and XCTest output; and on this site, private repos, which the scorer run on your own machine can read.",
    },
  ];

  return (
    <ReportCard
      id="sources"
      title="Where the numbers come from"
      description={
        measured === undefined
          ? 'Everything is read from GitHub’s public API.'
          : `Everything is read from GitHub’s public API: a check takes a median of ${measured.callsP50 === null ? '–' : Math.round(measured.callsP50)} calls.`
      }
    >
      <dl className="m-0 grid gap-x-8 gap-y-4 md:grid-cols-[12rem_minmax(0,1fr)]">
        {rows.map((row) => (
          <div key={row.name} className="contents">
            <dt className="text-body-s font-medium">{row.name}</dt>
            <dd className="m-0 max-w-[75ch] text-body-s text-muted-foreground">{row.body}</dd>
          </div>
        ))}
      </dl>
      <p className="text-body-s text-muted-foreground">
        The scorer&rsquo;s own words on what it reads, writes and sends are in{' '}
        <Link href={repoFile('scorer/README.md')}>its README</Link>, the thresholds its fixes use in{' '}
        <Link href={repoFile('docs/pages/20-thresholds-cheat-sheet.md')}>
          the thresholds cheat sheet
        </Link>
        , and how it scores in <Link href={scorerSource}>its source</Link>.
      </p>
    </ReportCard>
  );
}

/**
 * Size classes, by PR pushes a week and lines of code, the larger winning, with how many scored
 * repos each holds; then how Where you stand and Similar repos pick a repo's peers.
 */
function SizesCard({ measured }: HowItWorksRead) {
  const counts = new Map(measured?.sizes.map((row) => [row.size, row.repos]));

  return (
    <ReportCard
      id="sizes"
      title="Size classes and peers"
      description="A repo is compared with repos of its size class: the larger of its class by PR traffic and by lines of code."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Class</TableHead>
            <TableHead>PR pushes a week</TableHead>
            <TableHead>Lines of code</TableHead>
            {measured !== undefined && <TableHead className="text-right">Scored repos</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {sizeBounds.map((size) => (
            <TableRow key={size.size}>
              <TableCell className="font-mono">{size.size}</TableCell>
              <TableCell className="font-mono tabular-nums">{size.pushes}</TableCell>
              <TableCell className="font-mono tabular-nums">{size.lines}</TableCell>
              {measured !== undefined && (
                <TableCell className="text-right font-mono tabular-nums">
                  {counts.get(size.size) ?? 0}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <dl className="m-0 grid gap-x-8 gap-y-4 md:grid-cols-[12rem_minmax(0,1fr)]">
        <div className="contents">
          <dt className="text-body-s font-medium">Where you stand</dt>
          <dd className="m-0 max-w-[75ch] text-body-s text-muted-foreground">
            A repo&rsquo;s PR wait p50 against every other scored repo of its class&rsquo;s, each by
            its newest report: &ldquo;faster than 61% of large repos&rdquo;. A class of fewer than{' '}
            {FEWEST_TO_STAND_AMONG} other repos says too little, and the report shows no standing.
          </dd>
        </div>
        <div className="contents">
          <dt className="text-body-s font-medium">Similar repos</dt>
          <dd className="m-0 max-w-[75ch] text-body-s text-muted-foreground">
            The {SIMILAR} scored repos of its class nearest it. Nearness adds how far apart their
            lines of code and their PR pushes a week are, each as the log of their ratio (
            {NO_TRAFFIC} where a repo&rsquo;s traffic is unknown), and {NO_LANGUAGE} more where they
            share no main language, any with {LANGUAGE_SHARE}% of the code or more; then takes off{' '}
            {STACK_STEP} for each tool or library their stacks share, {STACK_MOST} at most.
          </dd>
        </div>
      </dl>
    </ReportCard>
  );
}

interface HowItWorksPageProps {
  readonly read: HowItWorksRead;
}

/**
 * How the score is measured: its parts and measures, its grades and colour, the practices it reads
 * without scoring, where its numbers come from, and how repos are sized and compared, with the
 * stored reports' counts where D1 has them.
 */
export function HowItWorksPage({ read }: HowItWorksPageProps) {
  const { measured } = read;

  return (
    <SitePage width="report">
      <div className="flex flex-col gap-6 pt-4 sm:pt-6">
        <ScoresPageHeader title="How it works" />
        <div className="flex flex-col gap-2">
          <p className="max-w-[75ch] text-body-m text-muted-foreground">
            ci-doctor scores a repo&rsquo;s CI from 0 to 100 in three parts, speed, reliability and
            efficiency, all read from its GitHub Actions runs through GitHub&rsquo;s public API.
            {measured === undefined || measured.latest === null
              ? ''
              : ` ${countOf(measured.scored, 'repo', 'repos')} scored so far, the newest on ${dateWords(measured.latest)}.`}
          </p>
        </div>
        <ScoreCard />
        <GradesCard />
        <SourcesCard measured={measured} />
        <SizesCard measured={measured} />
        <PracticesCard />
      </div>
    </SitePage>
  );
}
