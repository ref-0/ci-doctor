import {
  Card,
  Flag,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@ref0/ui';
import { DownIcon, GitHubIcon, RemoveIcon, UpIcon } from '@ref0/ui/icons';
import { cn } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { PromptBlock } from '../prompt-block';
import { LanguageIcon } from '../reports/language-marks';
import { linesWords } from '../reports/report';
import { ReportCard } from '../reports/report-card';
import { dateWords, minutesWords } from '../reports/report-words';
import { listWords } from '../reports/report-words';
import { partsOf } from '../reports/score-parts';
import { ScoreRing } from '../reports/score-ring';
import { SitePage } from '../site-page';
import {
  type CompareEntry,
  type Found,
  type Headline,
  headlineOf,
  type Medal,
  type MeasureRow,
  measureRows,
  byPlace,
  medalsOf,
  practiceRows,
  shortNames,
} from './compare';
import { CompareForm } from './compare-form';
import bronze from './medals/bronze.svg?url';
import gold from './medals/gold.svg?url';
import silver from './medals/silver.svg?url';

/** Each medal's picture and what a screen reader hears of it. */
const medalArt = new Map<Medal, { readonly src: string; readonly words: string }>([
  ['gold', { src: gold, words: 'First by score' }],
  ['silver', { src: silver, words: 'Second by score' }],
  ['bronze', { src: bronze, words: 'Third by score' }],
]);

/** How many columns the repos take from a tablet up, by how many there are. */
const columns = new Map([
  [2, 'md:grid-cols-2'],
  [3, 'md:grid-cols-3'],
]);

/** The headline, its claim in ink: "oxc finishes PR checks **4.1× faster** than biome". */
function HeadlineWords({ headline }: { readonly headline: Headline }) {
  if (headline.kind === 'same')
    return (
      <>
        {listWords(headline.names)} finish PR checks in{' '}
        <b className="font-medium">about the same time</b>
      </>
    );

  return (
    <>
      {headline.fast} finishes PR checks <b className="font-medium">{headline.times}× faster</b>{' '}
      than {headline.slow}
    </>
  );
}

/** A repo's medal, sized to its name, or nothing for a repo without a score. */
function MedalMark({ medal }: { readonly medal: Medal | undefined }) {
  const art = medal === undefined ? undefined : medalArt.get(medal);
  if (art === undefined) return null;

  return <img src={art.src} alt={art.words} className="size-6 shrink-0" />;
}

/** A repo's name, linked to its report where it has one, its language's mark before it, and GitHub after. */
function RepoName({
  entry,
  medal,
}: {
  readonly entry: CompareEntry;
  readonly medal: Medal | undefined;
}) {
  const language = entry.kind === 'missing' ? null : entry.language;

  return (
    <div className="flex min-w-0 items-center gap-2">
      <MedalMark medal={medal} />
      <h2 className="flex min-w-0 items-center gap-1.5 text-h4">
        {language !== null && <LanguageIcon language={language} />}
        {entry.kind === 'missing' ? (
          <span className="break-all">{entry.repo}</span>
        ) : (
          <a
            href={`/${entry.repo}`}
            className="break-all underline-offset-[0.15em] hover:underline"
          >
            {entry.repo}
          </a>
        )}
      </h2>
      <a
        href={`https://github.com/${entry.repo}`}
        aria-label={`${entry.repo} on GitHub`}
        className="shrink-0 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
      >
        <GitHubIcon className="size-4" />
      </a>
    </div>
  );
}

/**
 * One repo's column: its medal and name, its lines and PR wait p50, when it was measured, then its
 * score as a ring and the three parts under it. A repo with no stored report says so and gives the
 * command that scores it; an unscored one says why.
 */
function RepoColumn({
  entry,
  medal,
}: {
  readonly entry: CompareEntry;
  readonly medal: Medal | undefined;
}) {
  if (entry.kind === 'missing')
    return (
      <Card className="min-w-0 gap-4 px-(--card-spacing)">
        <RepoName entry={entry} medal={medal} />
        <p className="text-body-m text-muted-foreground">
          No stored report. Its column stays empty until it&rsquo;s measured; score it on your
          machine:
        </p>
        <PromptBlock
          prompt={`npx @ref0/ci-doctor --repo ${entry.repo}`}
          name="Terminal"
          copyLabel="Copy the command"
        />
      </Card>
    );

  const { report } = entry;
  const facts = [
    `${linesWords(report.profile.linesOfCode)} lines`,
    report.wait.p50 === null ? undefined : `${minutesWords(report.wait.p50)} PR wait p50`,
  ].flatMap((fact) => (fact === undefined ? [] : [fact]));

  return (
    <Card className="min-w-0 gap-5 px-(--card-spacing)">
      <div className="flex flex-col gap-1">
        <RepoName entry={entry} medal={medal} />
        <p className="font-mono text-mono-s text-muted-foreground tabular-nums">
          {facts.join(' · ')}
        </p>
        <p className="text-body-s text-muted-foreground">Measured {dateWords(report.date)}</p>
      </div>
      {entry.kind === 'unscored' ? (
        <div className="flex flex-col gap-1">
          <p className="text-body-m font-medium">Not scored</p>
          <p className="text-body-s text-muted-foreground">{report.unscored}</p>
        </div>
      ) : (
        <div className="flex flex-col items-center gap-5">
          <ScoreRing label="Score" score={entry.score} note="of 100" size={112} />
          <div className="grid w-full grid-cols-3 gap-2 border-t border-border pt-5">
            {partsOf(report).map((part) => (
              <ScoreRing key={part.key} label={part.name} score={part.score} size={64} />
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}

const whole = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });

/** A measure's value as its row's unit has it, or a dash for none. */
const valueWords = (value: number | null, unit: MeasureRow['unit']) => {
  if (value === null) return '–';

  switch (unit) {
    case 'minutes':
      return `${Math.round(value * 10) / 10}`;
    case 'share':
      return `${Math.round(value * 100)}%`;
    case 'lines':
      return linesWords(value);
    case 'seconds':
    case 'count':
      return whole.format(value);
  }
};

/** What a measure's numbers count, after its name: "minutes", "job-min". */
const unitWords = new Map([
  ['p50', 'minutes'],
  ['p90', 'minutes'],
  ['minutes', 'job-min'],
  ['queue', 'seconds'],
]);

/** The repos' short names as a table's column heads, each with its medal. */
function RepoHeads({
  entries,
  names,
  medals,
}: {
  readonly entries: ReadonlyArray<CompareEntry>;
  readonly names: ReadonlyArray<string>;
  readonly medals: ReadonlyMap<string, Medal>;
}) {
  return entries.map((entry, i) => (
    <TableHead key={entry.repo} className="text-right">
      <span className="inline-flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-1.5">
        <MedalMark medal={medals.get(entry.repo)} />
        {names[i]}
      </span>
    </TableHead>
  ));
}

/**
 * The repos' measures side by side, a row each: what it counts, then each repo's value, the best
 * flagged; a repo with no stored report shows dashes.
 */
function Measures({
  entries,
  names,
  medals,
}: {
  readonly entries: ReadonlyArray<CompareEntry>;
  readonly names: ReadonlyArray<string>;
  readonly medals: ReadonlyMap<string, Medal>;
}) {
  return (
    <ReportCard
      id="measures"
      title="Measures"
      description="Each repo's newest report, the best of each measure flagged. Lines and pushes say what each is, not how well it does."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Measure</TableHead>
            <RepoHeads entries={entries} names={names} medals={medals} />
          </TableRow>
        </TableHeader>
        <TableBody>
          {measureRows(entries).map((row) => (
            <TableRow key={row.key}>
              <TableCell className="whitespace-normal">
                <span className="flex flex-col">
                  <span className="text-body-m">
                    {row.name}
                    {unitWords.has(row.key) && (
                      <span className="text-muted-foreground">, {unitWords.get(row.key)}</span>
                    )}
                  </span>
                  <span className="text-body-s text-muted-foreground max-sm:hidden">
                    {row.about}
                  </span>
                </span>
              </TableCell>
              {row.values.map((value, i) => (
                <TableCell key={entries[i]?.repo ?? i} className="text-right align-top">
                  <span className="inline-flex flex-col items-end gap-1 sm:flex-row sm:items-baseline sm:gap-2">
                    {row.best.has(i) && <Flag tone="done">best</Flag>}
                    <span
                      className={cn(
                        'font-mono text-mono-m tabular-nums',
                        row.best.has(i) ? 'font-medium text-foreground' : 'text-muted-foreground',
                      )}
                    >
                      {valueWords(value, row.unit)}
                    </span>
                  </span>
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ReportCard>
  );
}

/** Each way a practice can be found: its mark and words. */
const foundMarks = new Map<Found, { readonly mark: ReactNode; readonly words: string }>([
  ['yes', { mark: <UpIcon aria-hidden="true" className="size-5 text-done" />, words: 'In place' }],
  [
    'no',
    { mark: <DownIcon aria-hidden="true" className="size-5 text-conflict" />, words: 'Missing' },
  ],
  [
    'unknown',
    {
      mark: <RemoveIcon aria-hidden="true" className="size-5 text-muted-foreground" />,
      words: "Couldn't tell",
    },
  ],
]);

/** The practices the scorer looks for, a row each, and whether each repo has it in place. */
function PracticesTable({
  entries,
  names,
  medals,
}: {
  readonly entries: ReadonlyArray<CompareEntry>;
  readonly names: ReadonlyArray<string>;
  readonly medals: ReadonlyMap<string, Medal>;
}) {
  return (
    <ReportCard
      id="practices"
      title="Practices"
      description="What the scorer found in each repo's workflows and files: in place, missing, or a dash where what it read couldn't tell. Practices carry no points."
    >
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Practice</TableHead>
            <RepoHeads entries={entries} names={names} medals={medals} />
          </TableRow>
        </TableHeader>
        <TableBody>
          {practiceRows(entries).map((row) => (
            <TableRow key={row.name}>
              <TableCell className="whitespace-normal">
                <span className="flex flex-col">
                  <span className="text-body-m">{row.name}</span>
                  <span className="text-body-s text-muted-foreground max-sm:hidden">
                    {row.about}
                  </span>
                </span>
              </TableCell>
              {row.found.map((found, i) => {
                const shown = foundMarks.get(found);

                return (
                  <TableCell key={entries[i]?.repo ?? i} className="text-right align-top">
                    <span className="inline-flex justify-end">
                      {shown?.mark}
                      <span className="sr-only">{shown?.words}</span>
                    </span>
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </ReportCard>
  );
}

/**
 * A comparison of 2 or 3 repos, by their newest stored reports: the headline from their PR waits,
 * fastest against slowest; each repo's column, gold to bronze, with its medal by score, lines and wait, score and
 * parts; their measures side by side, the best of each flagged; their practices; and a form to add
 * or swap a repo. A repo with no stored or no scored report says so in its column.
 */
export function ComparePage({ entries: named }: { readonly entries: ReadonlyArray<CompareEntry> }) {
  const medals = medalsOf(named);
  const entries = byPlace(named, medals);
  const repos = entries.map((entry) => entry.repo);
  const names = shortNames(repos);
  const headline = headlineOf(entries);
  const stored = entries.some((entry) => entry.kind !== 'missing');

  return (
    <SitePage width="report">
      <div className="flex flex-col gap-6 pt-4 sm:pt-6">
        <header className="flex flex-col gap-2">
          <p className="text-body-s text-muted-foreground">Compare {listWords(names)}</p>
          <h1 className="text-h2 text-balance">
            {headline === undefined ? (
              `Compare ${listWords(names)}`
            ) : (
              <HeadlineWords headline={headline} />
            )}
          </h1>
          <p className="text-body-m text-muted-foreground">
            {headline === undefined
              ? 'Fewer than two of these repos have a measured PR wait to set side by side.'
              : 'By PR wait p50: how long half of PRs wait from a push to their last check, in each repo’s newest report.'}
          </p>
        </header>
        <div className={cn('grid grid-cols-1 gap-4', columns.get(entries.length))}>
          {entries.map((entry) => (
            <RepoColumn key={entry.repo} entry={entry} medal={medals.get(entry.repo)} />
          ))}
        </div>
        {stored && <Measures entries={entries} names={names} medals={medals} />}
        {stored && <PracticesTable entries={entries} names={names} medals={medals} />}
        <section aria-labelledby="swap" className="flex flex-col gap-3 py-2">
          <div className="flex flex-col gap-1">
            <h2 id="swap" className="text-h4">
              Add or swap a repo
            </h2>
            <p className="text-body-s text-muted-foreground">
              Up to three repos, each by its newest stored report.
            </p>
          </div>
          <CompareForm repos={repos} />
        </section>
        <p className="text-body-s text-muted-foreground">
          From GitHub&rsquo;s public API. Each repo is measured on its own date, under its name, and
          its report says how its score adds up.
        </p>
      </div>
    </SitePage>
  );
}
