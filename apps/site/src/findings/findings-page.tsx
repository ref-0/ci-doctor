import {
  Collapsible,
  CollapsibleChevron,
  CollapsibleContent,
  CollapsibleTrigger,
  Link,
  Readout,
} from '@ref0/ui';
import { CodeSnippet } from '@ref0/ui/code';
import { cn, countOf } from '@ref0/ui/lib';

import { ReportCard } from '../reports/report-card';
import { dateWords } from '../reports/report-words';
import { ScoresPageHeader } from '../leaderboard/scores-header';
import { SitePage } from '../site-page';
import { FindingTiles } from './finding-tiles';
import type { Finding, FindingsRead } from './findings';
import { FindingFigure, spanOf } from './findings-figures';
import type { TileStats } from './tile-stats';

/** The dates the newest reports span, in words: "18–20 Nov 2026", or one date. */
const spanWords = (from: string | null, to: string | null) => {
  if (from === null || to === null) return undefined;

  if (from === to) return dateWords(to);

  const sameMonth = from.slice(0, 7) === to.slice(0, 7);

  return `${sameMonth ? Number(from.slice(8)) : dateWords(from)}–${dateWords(to)}`;
};

/** What the page says of itself, for search and link previews, and under its heading. */
export const findingsWords = ({ scored, findings }: FindingsRead) =>
  scored === 0
    ? 'What the stored CI reports show, once there are scored repos to count.'
    : `${countOf(findings.length, 'claim', 'claims')} about CI, counted from ${countOf(scored, 'scored repo', 'scored repos')}' newest reports, each with the SQL that reads it.`;

interface CountedProps {
  readonly finding: Finding;
}

/** How a finding was counted: the SQL over D1's tables that read its rows, folded until asked. */
function Counted({ finding }: CountedProps) {
  return (
    <Collapsible className="flex flex-col gap-3">
      <CollapsibleTrigger className="-mx-1 flex w-fit items-center gap-2 rounded-sm px-1 text-body-s text-muted-foreground outline-none hover:text-foreground focus-visible:outline-[1.5px] focus-visible:outline-ring focus-visible:outline-solid">
        <CollapsibleChevron side="start" />
        How it was counted
      </CollapsibleTrigger>
      <CollapsibleContent>
        <CodeSnippet code={finding.sql} lang="sql" size="sm" />
      </CollapsibleContent>
    </Collapsible>
  );
}

interface FindingCardProps {
  readonly finding: Finding;
  readonly read: string;
}

/**
 * One finding as a card: its claim as the title, what the figure shows, the figure, a note where
 * there's one, its count and when it was read, then its SQL, folded.
 */
function FindingCard({ finding, read }: FindingCardProps) {
  return (
    <ReportCard
      id={finding.id}
      title={finding.claim}
      description={finding.about}
      className={cn('scroll-mt-6', spanOf(finding.figure))}
    >
      <FindingFigure figure={finding.figure} />
      <div className="mt-auto flex flex-col gap-3">
        {finding.note !== undefined && (
          <p className="text-body-s text-muted-foreground">{finding.note}</p>
        )}
        <Readout
          className="font-mono text-mono-s text-muted-foreground tabular-nums"
          parts={[
            <span key="n">
              <span className="text-foreground">{finding.n}</span> {finding.cohort}
            </span>,
            `read ${dateWords(read)}`,
          ]}
        />
        <Counted finding={finding} />
      </div>
    </ReportCard>
  );
}

interface FindingsPageProps {
  readonly read: FindingsRead;
  readonly tiles: TileStats | null;
}

/**
 * The Scores page's Findings tab: what the stored reports show, led by each measure's tile, then each claim
 * computed from D1 as the page is asked for, its heading the claim, its figure, its count and
 * cohort, the date read, and the SQL that read it. With no scored repos yet, it says so.
 */
export function FindingsPage({ read, tiles }: FindingsPageProps) {
  const span = spanWords(read.from, read.to);

  return (
    <SitePage width="report">
      <div className="flex flex-col gap-6 pt-4 sm:pt-6">
        <ScoresPageHeader title="Findings" />
        <div className="flex flex-col gap-2">
          <p className="max-w-[75ch] text-body-m text-muted-foreground">
            {read.findings.length === 0 ? (
              findingsWords(read)
            ) : (
              <>
                Counted from {countOf(read.scored, 'scored repo', 'scored repos')}&rsquo; newest
                reports{span === undefined ? '' : `, measured ${span}`}, and read again each time
                the page loads, so each claim moves with the data. Comparisons across repos are
                correlations, not causes.{' '}
                <Link href="/scores/how-it-works">How the score is measured</Link>
              </>
            )}
          </p>
        </div>
        <FindingTiles stats={tiles} />
        {read.findings.length > 0 && (
          <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-6">
            {read.findings.map((finding) => (
              <FindingCard key={finding.id} finding={finding} read={read.read} />
            ))}
          </div>
        )}
      </div>
    </SitePage>
  );
}
