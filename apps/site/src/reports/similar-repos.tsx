import { Link, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ref0/ui';
import { GitHubIcon } from '@ref0/ui/icons';

import { Fold } from '../fold';
import { Scatter } from '../scatter';
import { frontOf } from '../scatter-places';
import { usdTick, usdWords } from './cost';
import { minutesTick } from './peer-scales';
import { nameOf, toneOf } from './peer-tone';
import { linesWords, type Peer, type Peers, type StoredReport } from './report';
import { minutesWords } from './report-words';
import { LanguageIcon } from './language-marks';
import { ReportCard } from './report-card';
import { SIMILAR } from './similar';
import { ToolChip } from './tool-marks';

/** The table's rows shown before Show more. */
const SHOWN = 3;

/** How many stack items a row's chips show before the rest are counted. */
const CHIPS = 4;

/** A row of the table: a similar repo, or this one. */
interface Row extends Peer {
  readonly own: boolean;
}

const whole = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });

/** What a row's stack shares with this repo's, as small chips, the rest counted after them. */
function Shared({ shared }: { readonly shared: ReadonlyArray<string> }) {
  if (shared.length === 0) return null;

  const more = shared.length - CHIPS;

  return (
    <span className="flex flex-wrap items-center gap-1" aria-label={`Shares ${shared.join(', ')}`}>
      {shared.slice(0, CHIPS).map((name) => (
        <ToolChip key={name} name={name} />
      ))}
      {more > 0 && <span className="font-mono text-mono-s text-muted-foreground">+{more}</span>}
    </span>
  );
}

/** A minutes figure for the table, or a dash for none. */
const tableMinutes = (minutes: number | null) => (minutes === null ? '–' : minutesWords(minutes));

/** A cost for the table, or a dash for none. */
const tableUsd = (usd: number | null) => (usd === null ? '–' : usdWords(usd));

/** A count of CI minutes for the table, whole, or a dash for none. */
const tableCount = (count: number | null) => (count === null ? '–' : whole.format(count));

/** A repo's full name, free to break after its owner on a narrow table. */
export function RepoName({ repo }: { readonly repo: string }) {
  const slash = repo.indexOf('/') + 1;

  return (
    <>
      {repo.slice(0, slash)}
      <wbr />
      {repo.slice(slash)}
    </>
  );
}

/**
 * One repo's row: its name, linked to its report unless it's this one, and to GitHub; its language,
 * with its mark, and a link comparing it with this one; its shared stack under it.
 */
function RepoRow({ row, of }: { readonly row: Row; readonly of: string }) {
  return (
    <TableRow aria-selected={row.own || undefined}>
      <TableCell className="whitespace-normal">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="flex min-w-0 items-center gap-1.5">
            {row.own ? (
              <span className="font-medium break-words">
                <RepoName repo={row.repo} />
              </span>
            ) : (
              <a
                href={`/${row.repo}`}
                className="break-words underline-offset-[0.15em] hover:underline"
              >
                <RepoName repo={row.repo} />
              </a>
            )}
            <a
              href={`https://github.com/${row.repo}`}
              aria-label={`${row.repo} on GitHub`}
              className="shrink-0 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
            >
              <GitHubIcon className="size-3.5" />
            </a>
          </span>
          <span className="flex items-center gap-1.5 text-muted-foreground">
            {row.language !== null && (
              <>
                <LanguageIcon language={row.language} />
                {row.language}
              </>
            )}
            {row.language !== null && ' · '}
            {row.own ? (
              'this repo'
            ) : (
              <Link
                href={`/compare/${of}/${row.repo}`}
                variant="current"
                className="hover:text-foreground"
              >
                Compare
              </Link>
            )}
          </span>
          <Shared shared={row.shared} />
        </div>
      </TableCell>
      <TableCell className="text-right font-mono text-mono-s tabular-nums max-sm:hidden">
        {row.lines === null ? '–' : linesWords(row.lines)}
      </TableCell>
      <TableCell className="text-right font-mono text-mono-s tabular-nums">
        {tableMinutes(row.waitP50)}
      </TableCell>
      <TableCell className="text-right font-mono text-mono-s tabular-nums max-sm:hidden">
        {tableUsd(row.usdPerMergedPr)}
      </TableCell>
      <TableCell className="text-right font-mono text-mono-s tabular-nums max-sm:hidden">
        {tableCount(row.minutesPerMergedPr)}
      </TableCell>
      <TableCell className="text-right">
        <span
          className="font-mono text-mono-m font-medium text-(--tone) tabular-nums"
          style={toneOf(row.score)}
        >
          {row.score}
        </span>
      </TableCell>
    </TableRow>
  );
}

/**
 * Each row with both a PR wait and a cost as a dot, wait across and cost up, so a repo that's both
 * faster and cheaper sits toward the bottom left: this repo's dot in its score's colour, and the
 * names of those nothing beats on both. A line under it counts the rows without a cost. Fewer than
 * two such rows draw nothing.
 */
function WaitAndCost({
  rows,
  score,
}: {
  readonly rows: ReadonlyArray<Row>;
  readonly score: number;
}) {
  const both = rows.flatMap((row) =>
    row.waitP50 === null || row.usdPerMergedPr === null
      ? []
      : [{ row, x: row.waitP50, y: row.usdPerMergedPr }],
  );
  if (both.length < 2) return null;

  const front = frontOf(both);
  const missing = rows.length - both.length;

  return (
    <div className="flex flex-col gap-1">
      <Scatter
        label={`PR wait p50 against cost per merged PR: ${both
          .map(({ row, x, y }) => `${row.repo} ${minutesWords(x)}, ${usdWords(y)}`)
          .join('; ')}.`}
        points={both.map((point) => ({
          key: point.row.repo,
          name: nameOf(point.row.repo),
          x: point.x,
          y: point.y,
          marked: point.row.own,
          labeled: front.has(point),
        }))}
        x={{ name: 'wait', words: minutesWords, tick: (minutes) => `${minutesTick(minutes)} min` }}
        y={{ name: 'cost', words: usdWords, tick: usdTick }}
        hint="PR wait p50 across, cost per merged PR up. Faster and cheaper toward the bottom left."
        tone={toneOf(score)}
      />
      {missing > 0 && (
        <p className="text-body-s text-muted-foreground">
          {missing === 1 ? '1 repo has' : `${missing} repos have`} no cost yet; costs appear as they
          are re-measured.
        </p>
      )}
    </div>
  );
}

/**
 * Similar repos: the scored repos of this size nearest in lines of code and PR traffic, with a main
 * language in common and the most stack shared, as dots of their PR wait against their cost beside
 * this one's, then the nearest ten and this one as a table by score, each linking to its report.
 * With no similar repo it draws nothing.
 */
export function SimilarRepos({
  report,
  peers,
}: {
  readonly report: StoredReport;
  readonly peers: Peers;
}) {
  const { score } = report;
  const similar = peers.similar.slice(0, SIMILAR);
  if (score === null || similar.length === 0) return null;

  const rows: ReadonlyArray<Row> = [
    ...similar.map((peer) => ({ ...peer, own: false })),
    {
      repo: report.repo,
      lines: report.profile.linesOfCode,
      language: report.profile.languages[0]?.[0] ?? null,
      waitP50: report.wait.p50,
      minutesPerMergedPr: report.efficiency.jobMinutesPerMergedPr,
      usdPerMergedPr: report.efficiency.usdPerMergedPr ?? null,
      score,
      shared: [],
      own: true,
    },
  ].toSorted((a, b) => b.score - a.score || a.repo.localeCompare(b.repo));

  return (
    <ReportCard
      id="similar-repos"
      title="Similar repos"
      description={`The ${similar.length} closest ${report.size} repos by lines of code, PR traffic, language and stack.`}
    >
      <WaitAndCost rows={rows} score={score} />
      <Fold rows={SHOWN}>
        {/* Its frame scrolls across, so it would shrink to the fold and hide what overflows. */}
        <Table containerClassName="shrink-0">
          <TableHeader>
            <TableRow>
              <TableHead>Repo</TableHead>
              <TableHead className="text-right max-sm:hidden">Lines</TableHead>
              <TableHead className="text-right">PR wait p50</TableHead>
              <TableHead className="text-right max-sm:hidden">Cost / merged PR</TableHead>
              <TableHead className="text-right max-sm:hidden">CI min / merged PR</TableHead>
              <TableHead className="text-right">Score</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <RepoRow key={row.repo} row={row} of={report.repo} />
            ))}
          </TableBody>
        </Table>
      </Fold>
    </ReportCard>
  );
}
