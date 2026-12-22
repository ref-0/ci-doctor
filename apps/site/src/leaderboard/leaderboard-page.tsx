import {
  Button,
  Card,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  useFold,
} from '@ref0/ui';
import { GitHubIcon, TerminalIcon } from '@ref0/ui/icons';
import { countOf, sentenceCase } from '@ref0/ui/lib';
import type { RefCallback } from 'react';

import { LanguageIcon } from '../reports/language-marks';
import { toneOf } from '../reports/peer-tone';
import { linesWords } from '../reports/report';
import { RepoField } from '../landing/repo-field';
import { ScoreCommand } from '../landing/score-command';
import { ReportCard } from '../reports/report-card';
import { dateWords, minutesWords } from '../reports/report-words';
import { RepoName } from '../reports/similar-repos';
import { sizeWords } from '../how-it-works/size-classes';
import { ScoresHeader } from './scores-header';
import { LearnMore } from './learn-more';
import { FindingTilesGlimpse } from '../findings/finding-tiles';
import type { TileStats } from '../findings/tile-stats';
import { PartsOverview, PointsBar } from '../how-it-works/how-it-works-page';
import { SitePage } from '../site-page';
import {
  type Board,
  type BoardRow,
  type BoardView,
  boardOf,
  classCounts,
  languagesOf,
  openingSize,
  type RankedRow,
  type Size,
  type SortKey,
  sizes,
  sortKeys,
  sortWords,
  type Trend,
  trendOf,
  unscoredWhy,
} from './leaderboard';

/** How many rows a board shows before the rest are a press away. */
const FIRST_ROWS = 25;

/** The page's meta description: what the board ranks, and how. */
export const leaderboardWords = (scored: number) =>
  `CI scores for ${countOf(scored, 'scored repo', 'scored repos')}, ranked by size class and filterable by language. Ties break by shorter PR wait.`;

/** The language filter's value for every language. */
const EVERY_LANGUAGE = '';

/** A wait's change in words: "0.5 minutes longer", "0.1 minutes shorter", "No change". */
const changeWords = ({ change }: Trend) => {
  if (change === 0) return 'No change';

  return `${minutesWords(Math.abs(change))} ${change > 0 ? 'longer' : 'shorter'}`;
};

/** A minutes figure for the table, or a dash for none. */
const tableMinutes = (minutes: number | null) => (minutes === null ? '–' : minutesWords(minutes));

/** A part's points for the table, or a dash for none. */
const tablePoints = (points: number | null) => (points === null ? '–' : `${points}`);

interface TrendWordsProps {
  readonly trend: Trend | undefined;
}

/** A row's wait trend: its change and since when, or a dash for a repo with one report. */
function TrendWords({ trend }: TrendWordsProps) {
  if (trend === undefined)
    return (
      <span className="text-muted-foreground">
        <span aria-hidden>–</span>
        <span className="sr-only">No previous report</span>
      </span>
    );

  return (
    <span className="inline-flex flex-col">
      <span>{changeWords(trend)}</span>
      <span className="text-muted-foreground">since {dateWords(trend.since)}</span>
    </span>
  );
}

interface BoardLineProps {
  readonly row: RankedRow;
  readonly sort: SortKey;
  readonly trends: boolean;
  /** The fold's ref for this row, on its link, where focus lands when a press shows it. */
  readonly linkRef: RefCallback<HTMLElement> | undefined;
}

/**
 * One ranked repo: its rank, its name linking to its report and to GitHub, its main language, its
 * score in its colour, and, on a wide screen, a column each for its wait, parts, lines and trend.
 * On a narrower one, its wait, parts and trend go on lines under its name.
 */
function BoardLine({ row, sort, trends, linkRef }: BoardLineProps) {
  const trend = trendOf(row);
  const part = sort === 'score' || sort === 'wait' ? undefined : sort;

  return (
    <TableRow>
      <TableCell className="w-0 pr-1 align-top font-mono text-mono-s text-muted-foreground tabular-nums lg:align-middle">
        {row.rank}
      </TableCell>
      <TableCell className="whitespace-normal">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex min-w-0 items-center gap-1.5">
            {row.language !== null && (
              <span className="flex shrink-0 items-center max-lg:hidden">
                <LanguageIcon language={row.language} />
                <span className="sr-only">{row.language}</span>
              </span>
            )}
            <a
              ref={linkRef}
              href={`/${row.repo}`}
              className="font-medium break-words underline-offset-[0.15em] hover:underline"
            >
              <RepoName repo={row.repo} />
            </a>
            <a
              href={`https://github.com/${row.repo}`}
              aria-label={`${row.repo} on GitHub`}
              className="shrink-0 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
            >
              <GitHubIcon className="size-3.5" />
            </a>
          </span>
          <span className="text-body-s text-muted-foreground lg:hidden">
            {row.language !== null && (
              <span className="mr-1.5 inline-flex items-center gap-1.5 align-top">
                <LanguageIcon language={row.language} />
                {row.language} ·
              </span>
            )}
            <span className="font-mono text-mono-s whitespace-nowrap tabular-nums">
              {tableMinutes(row.waitP50)}
            </span>
            {part !== undefined && (
              <span className="font-mono text-mono-s whitespace-nowrap tabular-nums">
                {' '}
                · {sortWords.get(part)} {tablePoints(row[part])}
              </span>
            )}
          </span>
          {trend !== undefined && (
            <span className="font-mono text-mono-s text-muted-foreground lg:hidden">
              <TrendWords trend={trend} />
            </span>
          )}
        </div>
      </TableCell>
      <TableCell className="w-0 text-right align-top lg:align-middle">
        <span
          className="font-mono text-mono-m font-medium text-(--tone) tabular-nums"
          style={toneOf(row.score)}
        >
          {row.score}
        </span>
      </TableCell>
      <TableCell className="text-right font-mono text-mono-s tabular-nums max-lg:hidden">
        {tableMinutes(row.waitP50)}
      </TableCell>
      <TableCell className="text-right font-mono text-mono-s tabular-nums max-lg:hidden">
        {tablePoints(row.speed)}
      </TableCell>
      <TableCell className="text-right font-mono text-mono-s tabular-nums max-lg:hidden">
        {tablePoints(row.reliability)}
      </TableCell>
      <TableCell className="text-right font-mono text-mono-s tabular-nums max-lg:hidden">
        {tablePoints(row.efficiency)}
      </TableCell>
      <TableCell className="text-right font-mono text-mono-s tabular-nums max-lg:hidden">
        {row.lines === null ? '–' : linesWords(row.lines)}
      </TableCell>
      {trends && (
        <TableCell className="text-right font-mono text-mono-s max-lg:hidden [&>span]:items-end">
          <TrendWords trend={trend} />
        </TableCell>
      )}
    </TableRow>
  );
}

/** Each column the board can be ordered by, as its head names it, and the way it orders. */
const columns: ReadonlyArray<{
  readonly key: SortKey;
  readonly order: 'descending' | 'ascending';
}> = [
  { key: 'wait', order: 'ascending' },
  { key: 'speed', order: 'descending' },
  { key: 'reliability', order: 'descending' },
  { key: 'efficiency', order: 'descending' },
];

interface BoardTableProps {
  readonly ranked: ReadonlyArray<RankedRow>;
  readonly sort: SortKey;
}

/** The board's table: its first rows, then the rest a press away, through `@ref0/ui`'s fold. */
function BoardTable({ ranked, sort }: BoardTableProps) {
  const fold = useFold(ranked, { show: FIRST_ROWS, page: ranked.length, noun: 'repos' });
  const trends = ranked.some((row) => trendOf(row) !== undefined);
  const sorted = (key: SortKey, order: 'descending' | 'ascending') =>
    key === sort ? { 'aria-sort': order } : {};

  return (
    <div className="flex flex-col gap-3">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="pr-1">#</TableHead>
            <TableHead>
              Repo<span className="lg:hidden"> · PR wait p50</span>
            </TableHead>
            <TableHead
              {...sorted('score', 'descending')}
              className={`text-right ${sort === 'score' ? 'text-foreground' : ''}`}
            >
              Score
            </TableHead>
            {columns.map(({ key, order }) => (
              <TableHead
                key={key}
                {...sorted(key, order)}
                className={`text-right max-lg:hidden ${sort === key ? 'text-foreground' : ''}`}
              >
                {sortWords.get(key)}
              </TableHead>
            ))}
            <TableHead className="text-right max-lg:hidden">Lines</TableHead>
            {trends && <TableHead className="text-right max-lg:hidden">Trend</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {fold.shown.map((row, i) => (
            <BoardLine
              key={row.repo}
              row={row}
              sort={sort}
              trends={trends}
              linkRef={fold.itemRef(i)}
            />
          ))}
        </TableBody>
      </Table>
      {fold.rest > 0 && (
        <div className="flex justify-center">
          <Button variant="outline" size="sm" onClick={fold.more}>
            Show all {ranked.length}
          </Button>
        </div>
      )}
    </div>
  );
}

interface LanguageChoiceProps {
  readonly language: string;
  readonly count?: number;
}

/** A language's mark and name, and how many repos it is, as the filter lists it. */
function LanguageChoice({ language, count }: LanguageChoiceProps) {
  return (
    <span className="flex items-center gap-1.5">
      <LanguageIcon language={language} />
      {language}
      {count !== undefined && (
        <span className="font-mono text-mono-s text-muted-foreground tabular-nums">{count}</span>
      )}
    </span>
  );
}

interface ControlsProps {
  readonly rows: ReadonlyArray<BoardRow>;
  readonly counts: ReadonlyMap<Size, number>;
  readonly size: Size;
  readonly sort: SortKey;
  readonly language: string | undefined;
  readonly onView: (view: BoardView) => void;
}

/**
 * The board's three controls, each a small Select: its size class, with how many repos each
 * ranks, its main language and its order.
 */
function Controls({ rows, counts, size, sort, language, onView }: ControlsProps) {
  const languages = languagesOf(rows, size, language);

  return (
    <div className="flex flex-wrap gap-2">
      <Select
        value={size}
        onValueChange={(next) =>
          onView({ size: sizes.find((name) => name === next), sort, language })
        }
      >
        <SelectTrigger size="sm" aria-label="Size">
          <SelectValue>
            {(value: Size) => (
              <span>
                <span className="text-muted-foreground">Size </span>
                {sentenceCase(value)}
              </span>
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent aria-label="Size classes">
          {sizes.map((name) => (
            <SelectItem key={name} value={name}>
              <span className="flex items-center gap-1.5">
                {sentenceCase(name)}
                <span className="font-mono text-mono-s text-muted-foreground tabular-nums">
                  {counts.get(name) ?? 0}
                </span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={language ?? EVERY_LANGUAGE}
        onValueChange={(next) =>
          onView({
            size,
            sort,
            language: next === null || next === EVERY_LANGUAGE ? undefined : next,
          })
        }
      >
        <SelectTrigger size="sm" aria-label="Language">
          <SelectValue>
            {(value: string) =>
              value === EVERY_LANGUAGE ? 'All languages' : <LanguageChoice language={value} />
            }
          </SelectValue>
        </SelectTrigger>
        <SelectContent aria-label="Languages">
          <SelectItem value={EVERY_LANGUAGE}>All languages</SelectItem>
          {languages.map(({ language: name, count }) => (
            <SelectItem key={name} value={name}>
              <LanguageChoice language={name} count={count} />
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={sort}
        onValueChange={(next) =>
          onView({ size, sort: sortKeys.find((key) => key === next), language })
        }
      >
        <SelectTrigger size="sm" aria-label="Sort by">
          <SelectValue>
            {(value: SortKey) => (
              <span>
                <span className="text-muted-foreground">Sort </span>
                {sortWords.get(value)}
              </span>
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent aria-label="Sort options">
          {sortKeys.map((key) => (
            <SelectItem key={key} value={key}>
              {sortWords.get(key)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

interface BoardNotesProps {
  readonly board: Board;
  readonly cohort: string;
}

/** What the board leaves out, and what its trend counts, in a line each. */
function BoardNotes({ board, cohort }: BoardNotesProps) {
  const { ranked, unscored } = board;
  const before = ranked.filter((row) => trendOf(row) !== undefined).length;

  return (
    <ul className="flex flex-col gap-1 text-body-s text-muted-foreground">
      {unscored.length > 0 && (
        <li>
          {countOf(unscored.length, `${cohort} repo isn’t`, `${cohort} repos aren’t`)} ranked:{' '}
          {unscoredWhy(unscored)}.
        </li>
      )}
      {ranked.length > 0 && (
        <li>
          {before === 0
            ? 'No previous reports yet, so trends aren’t available.'
            : `Trend compares PR wait p50 against each repo’s previous report (${before} of ${ranked.length} have one).`}
        </li>
      )}
    </ul>
  );
}

interface NoneRankedProps {
  readonly cohort: string;
  readonly language: string | undefined;
  readonly onEvery: () => void;
}

/** A board with no ranked repo: what belongs here, and the way to every language where one is asked. */
function NoneRanked({ cohort, language, onEvery }: NoneRankedProps) {
  return (
    <div className="flex flex-col items-start gap-3 py-6">
      <p className="text-body-m">No {cohort} repos ranked yet.</p>
      <p className="text-body-s text-muted-foreground">
        Repos appear here once their latest report is scored.
      </p>
      {language !== undefined && (
        <Button variant="outline" size="sm" onClick={onEvery}>
          Show all languages
        </Button>
      )}
    </div>
  );
}

interface LeaderboardPageProps {
  readonly rows: ReadonlyArray<BoardRow>;
  readonly tiles: TileStats | null;
  readonly view: BoardView;
  readonly onView: (view: BoardView) => void;
}

/**
 * The Scores page: its header, then one panel with a field that opens any public repo's report,
 * or the CLI command that scores one on the visitor's machine; then How it works, its words and Learn more
 * beside the three parts over the points bar, and Findings, its words and Learn more beside its
 * first tile; last, the leaderboard: one size class's repos, opening on the class with the most, ranked by
 * score, filtered by main language and ordered as the page's address asks, a Select for each,
 * the size's listing how many repos each class ranks, with how many it leaves out and why.
 */
export function LeaderboardPage({ rows, tiles, view, onView }: LeaderboardPageProps) {
  const counts = classCounts(rows);
  const size = view.size ?? openingSize(rows);
  const sort = view.sort ?? 'score';
  const { language } = view;
  const board = boardOf(rows, size, sort, language);
  const cohort = language === undefined ? size : `${size} ${language}`;

  return (
    <SitePage width="report">
      <div className="flex flex-col gap-6 pt-10 sm:pt-14">
        <ScoresHeader />
        <div className="pt-2">
          <div className="grid grid-cols-1 rounded-xl border bg-card lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)]">
            <div className="flex flex-col gap-3 p-6">
              <h2 id="check" className="flex items-center gap-2 text-h4">
                <GitHubIcon aria-hidden="true" className="size-4" />
                GitHub
              </h2>
              <p className="text-body-s text-muted-foreground">
                Any public repo, from its GitHub Actions runs.
              </p>
              <RepoField />
            </div>
            <div
              aria-hidden="true"
              className="relative flex items-center justify-center px-6 lg:px-0"
            >
              <span className="h-px w-full bg-border lg:h-full lg:w-px" />
              <span className="absolute bg-card px-2 py-1 text-caption text-muted-foreground">
                or
              </span>
            </div>
            <div className="flex flex-col gap-3 p-6">
              <h2 id="run" className="flex items-center gap-2 text-h4">
                <TerminalIcon aria-hidden="true" className="size-4" />
                CLI
              </h2>
              <p className="text-body-s text-muted-foreground">
                Score any local repo, including private ones.
              </p>
              <ScoreCommand />
              <p className="text-caption text-muted-foreground">
                Add <code className="font-mono whitespace-nowrap text-foreground">--submit</code> to
                list a public repo here.
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-32 pt-26">
          <section
            aria-labelledby="how-it-works"
            className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16"
          >
            <div className="flex flex-col items-start gap-3">
              <h2 id="how-it-works" className="text-h2">
                How it works
              </h2>
              <p className="max-w-[40rem] text-body-m text-muted-foreground">
                Scored from recent GitHub Actions runs—nothing cloned or installed. 100 points
                across speed, reliability and efficiency.
              </p>
              <div className="pt-2">
                <LearnMore href="/scores/how-it-works" about="how it works" />
              </div>
            </div>
            <Card size="sm" className="w-full gap-6 px-(--card-spacing)">
              <PartsOverview />
              <PointsBar labels={false} />
            </Card>
          </section>
          <section
            aria-labelledby="findings"
            className="grid grid-cols-1 items-center gap-10 lg:grid-cols-2 lg:gap-16"
          >
            <div className="flex flex-col items-start gap-3">
              <h2 id="findings" className="text-h2">
                Findings
              </h2>
              <p className="max-w-[40rem] text-body-m text-muted-foreground">
                ci-doctor scores public repos the same way it scores yours.{' '}
                {tiles === null || tiles.scored === 0
                  ? 'Once reports are in, they show where the worst 10% fall behind.'
                  : `Across ${countOf(tiles.scored, 'repo', 'repos')}, here’s where the worst 10% fall behind.`}
              </p>
              <div className="pt-2">
                <LearnMore href="/scores/findings" about="findings" />
              </div>
            </div>
            <FindingTilesGlimpse stats={tiles} />
          </section>
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <h2 className="text-h2">Leaderboard</h2>
              <p className="max-w-[40rem] text-body-m text-muted-foreground">
                All scored public repos, ranked within their size class.
              </p>
            </div>
            <ReportCard
              key={`${size}/${sort}/${language ?? ''}`}
              id="board"
              title={`${sentenceCase(cohort)} repos`}
              description={sizeWords(size)}
              action={
                <Controls
                  rows={rows}
                  counts={counts}
                  size={size}
                  sort={sort}
                  language={language}
                  onView={onView}
                />
              }
            >
              {board.ranked.length === 0 ? (
                <NoneRanked
                  cohort={cohort}
                  language={language}
                  onEvery={() => onView({ size, sort })}
                />
              ) : (
                <BoardTable ranked={board.ranked} sort={sort} />
              )}
              <BoardNotes board={board} cohort={cohort} />
            </ReportCard>
          </div>
        </div>
      </div>
    </SitePage>
  );
}
