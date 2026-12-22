import {
  Button,
  GroupTitle,
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPage,
  PaginationPrevious,
  SplitBar,
  useFold,
} from '@ref0/ui';
import { cn, countOf } from '@ref0/ui/lib';
import { useState } from 'react';

import { languageMarks } from './language-marks';
import type { StoredReport } from './report';
import { ReportCard } from './report-card';
import {
  type Fact,
  fileParts,
  repoDetails,
  repoFigures,
  type StackGroup,
  type StackLanguage,
  stackParts,
  testSeconds,
} from './repo-facts';
import { shortName } from './graphs-jobs';
import { ToolChip, ToolMark } from './tool-marks';

/** A fact as a tile: its name in small type, its value under it, and its note, if any, under that. */
function Tile({ name, value, note }: Fact) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <dt className="text-body-s text-muted-foreground">{name}</dt>
      <dd className="flex flex-col gap-0.5">
        <span className="text-body-m tabular-nums">{value}</span>
        {note !== undefined && <span className="text-caption text-muted-foreground">{note}</span>}
      </dd>
    </div>
  );
}

interface ReportProps {
  readonly report: StoredReport;
}

/** Repo, in the report's side column on a wide screen: its headline figures, then its packages, people, pace, PRs and runs, two across. */
export function TheRepo({ report }: ReportProps) {
  return (
    <ReportCard id="the-repo" title="Repo">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-2">
        {repoFigures(report).map(({ value, words }) => (
          <Tile key={words} name={words} value={value} />
        ))}
        {repoDetails(report).map((detail) => (
          <Tile key={detail.name} {...detail} />
        ))}
      </dl>
    </ReportCard>
  );
}

/** A language's colour on the bar: its mark's, or the gray of a part with none. */
const languageColor = (name: string) => languageMarks.get(name)?.color ?? 'var(--chart-other)';

interface LanguagesProps {
  readonly languages: ReadonlyArray<StackLanguage>;
}

/**
 * The repo's languages as one bar, each its share long in its mark's colour, the rest under 1% in
 * gray, then a legend of each language's mark, name and share.
 */
function Languages({ languages }: LanguagesProps) {
  const named = languages.reduce((sum, { share }) => sum + share, 0);
  const rest = Math.max(0, 100 - named);

  return (
    <div className="flex flex-col gap-3">
      <SplitBar
        label="Languages"
        parts={[
          ...languages.map(({ name, share }) => ({
            name,
            value: share,
            color: languageColor(name),
          })),
          { name: 'Others', value: rest, color: 'var(--chart-none)' },
        ]}
      />
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5">
        {languages.map(({ name, share }) => (
          <li key={name} className="flex items-center gap-1.5 text-body-s">
            {languageMarks.has(name) ? (
              <ToolMark name={name} />
            ) : (
              <span aria-hidden="true" className="size-2 shrink-0 rounded-[1px] bg-chart-other" />
            )}
            {name}
            <span className="font-mono text-mono-s text-muted-foreground tabular-nums">
              {share}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** How many items a group holds before it takes the whole row, not a column, and folds the rest. */
const COLUMN = 8;

interface GroupProps {
  readonly group: StackGroup;
}

/**
 * One group of the stack: its name and count, then its items as chips with their marks. A group of
 * more than eight takes the whole row, so its chips wrap across it rather than down a column, and
 * shows its first eight until Show all opens the rest, through `@ref0/ui`'s fold.
 */
function Group({ group }: GroupProps) {
  const fold = useFold(group.items, {
    show: COLUMN,
    page: group.items.length,
    noun: group.name.toLowerCase(),
  });

  return (
    <section
      className={cn('flex flex-col gap-2', group.items.length > COLUMN && 'md:col-span-full')}
    >
      <GroupTitle sub n={group.items.length}>
        {group.name}
      </GroupTitle>
      <ul className="flex flex-wrap items-center gap-1.5">
        {fold.shown.map(({ name, note }, i) => (
          <li key={name} ref={fold.itemRef(i)} className="flex min-w-0">
            <ToolChip name={name} note={note} />
          </li>
        ))}
      </ul>
      {fold.rest > 0 && (
        <Button
          variant="ghost"
          size="xs"
          className="-ml-1.5 w-fit text-muted-foreground hover:text-foreground"
          onClick={fold.more}
        >
          Show all {group.items.length}
        </Button>
      )}
    </section>
  );
}

/**
 * What the repo is built with, as far as the scorer read it: its languages as a bar, then its
 * workspace, test runners, linters and formatters, runners, libraries and agent files as chips,
 * each with its mark where it has one, one group under another in the side column, and what the scorer
 * couldn't tell.
 */
export function TheStack({ report }: ReportProps) {
  const { languages, groups } = stackParts(report);
  const unknown = report.stack?.unknown ?? [];
  if (languages.length === 0 && groups.length === 0) return null;

  return (
    <ReportCard id="the-stack" title="Stack">
      {languages.length > 0 && <Languages languages={languages} />}
      {groups.length > 0 && (
        <div className="grid gap-x-8 gap-y-5 md:grid-cols-2 lg:grid-cols-1">
          {groups.map((group) => (
            <Group key={group.name} group={group} />
          ))}
        </div>
      )}
      {unknown.length > 0 && (
        <p className="text-body-s text-muted-foreground">{unknown.join('. ')}.</p>
      )}
    </ReportCard>
  );
}

/** How many test files a page of the slowest shows. */
const PAGE = 10;

/**
 * The slowest test files the scorer timed from the job logs it read, slowest first, each with its
 * time and the job it ran in, a page of ten at a time; none where it read no logs.
 */
export function SlowestTests({ report }: ReportProps) {
  const [page, setPage] = useState(0);
  const tests = report.tests;
  if (tests === undefined || tests === null || tests.top.length === 0) return null;

  const pages = Math.ceil(tests.top.length / PAGE);
  const shown = Math.min(page, pages - 1);

  return (
    <ReportCard
      id="slowest-tests"
      title="Slowest tests"
      description="Slowest test files from sampled job logs."
    >
      <ol className="-my-3 divide-y divide-border">
        {tests.top.slice(shown * PAGE, (shown + 1) * PAGE).map((test) => {
          const { folder, name } = fileParts(test.file);

          return (
            <li
              key={test.file}
              className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-6 gap-y-0.5 py-3 md:grid-cols-[minmax(0,1fr)_minmax(0,16rem)_6rem]"
            >
              <span className="min-w-0 font-mono text-body-s [overflow-wrap:anywhere]">
                <span className="text-muted-foreground">{folder}</span>
                {name}
              </span>
              <span className="col-start-1 row-start-2 text-body-s text-muted-foreground md:col-start-2 md:row-start-1">
                {test.job === undefined || test.job === null ? '' : shortName(test.job)}
              </span>
              <span className="col-start-2 row-start-1 text-right font-mono text-body-s tabular-nums md:col-start-3">
                {testSeconds(test.sec)}
              </span>
            </li>
          );
        })}
      </ol>
      {pages > 1 && (
        <Pagination className="justify-between gap-3" aria-label="Slowest tests pages">
          <PaginationPage page={shown + 1} pages={pages} className="text-muted-foreground" />
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious disabled={shown === 0} onClick={() => setPage(shown - 1)} />
            </PaginationItem>
            <PaginationItem>
              <PaginationNext disabled={shown === pages - 1} onClick={() => setPage(shown + 1)} />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      )}
      <p className="text-body-s text-muted-foreground">
        {tests.over10s === undefined
          ? 'Timed from sampled job logs.'
          : `${countOf(tests.over10s, 'test file', 'test files')} over 10 s${
              tests.filesTimed === undefined
                ? ''
                : ` (of ${countOf(tests.filesTimed, 'file', 'files')} timed)`
            } in sampled job logs.`}
      </p>
    </ReportCard>
  );
}
