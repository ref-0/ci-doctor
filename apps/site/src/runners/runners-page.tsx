import {
  Button,
  CellMeasure,
  Link,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  ToggleGroup,
  ToggleGroupItem,
} from '@ref0/ui';
import { CheckIcon, ChevronLeftIcon, SortedDownIcon, SortedUpIcon, SortIcon } from '@ref0/ui/icons';
import { cn } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { ExperimentalBadge } from '../experimental-badge';
import { dateWords } from '../reports/report-words';
import { repoFile } from '../site';
import { SitePage } from '../site-page';
import { COMPARED_VCPUS, FEATURE_MEANINGS, FEATURES_READ } from './catalogue';
import { AnswerMark } from './answer-mark';
import { Compared } from './compare';
import { RunnerMark } from './runner-mark';
import {
  type Answer,
  answerTo,
  inOrder,
  leftWith,
  MAX_PICKED,
  MIN_COMPARED,
  meeting,
  type Need,
  type NeedGroup,
  needGroups,
  needs,
  perMinuteWords,
  type Runner,
  runners,
  type RunnersRead,
  type Sort,
  sortAfter,
  sortBy,
} from './runners';

/** What the page says of itself, for search and link previews. */
export const runnersWords = `${runners.length} runner providers for GitHub Actions side by side: what a minute costs, how each bills, the systems it runs, what it keeps between jobs, and what an agent can read from it.`;

/** The page's view: the needs asked, the table's order, the providers picked, and whether they're side by side. */
interface View {
  readonly asked: ReadonlyArray<Need>;
  readonly sort: Sort;
  readonly picked: ReadonlyArray<string>;
  readonly side: boolean;
}

/** A group's name over its columns, where the table's differs from the filters'. */
const groupHeads: Readonly<Record<NeedGroup, string>> = {
  bills: `${COMPARED_VCPUS} vCPUs of Linux`,
  runs: 'Also runs',
  keeps: 'Keeps between jobs',
  access: 'Access',
  control: 'Control',
  agents: 'For agents',
};

/** The mark columns, by group: every need but how it bills, which the price's group shows in words. */
const markGroups = needGroups.flatMap(({ key }) => {
  const columns = needs.filter((need) => need.group === key && need.key !== 'second');

  return columns.length === 0 ? [] : [{ key, columns }];
});

/** The rule and the room that set a group's first column off from the group before it. */
const groupStart = 'border-l border-border/70 pl-3';

/** A filter's box: empty, or in ink with its tick once it's pressed, so what's asked reads at a glance. */
function Box() {
  return (
    <span
      aria-hidden="true"
      className="flex size-3.5 items-center justify-center rounded-xs text-background inset-ring inset-ring-muted-foreground/50 group-aria-pressed/toggle:bg-foreground group-aria-pressed/toggle:inset-ring-foreground"
    >
      <CheckIcon className="size-3 opacity-0 group-aria-pressed/toggle:opacity-100" />
    </span>
  );
}

/**
 * The needs a visitor can ask of a provider, as toggles in the table's groups. Each says how many
 * providers would be left with it asked too, and one that would leave none can't be pressed.
 */
function Needs({
  asked,
  onAsk,
}: {
  readonly asked: ReadonlyArray<Need>;
  readonly onAsk: (asked: ReadonlyArray<Need>) => void;
}) {
  const left = leftWith(asked);

  return (
    <section aria-labelledby="needs" className="flex flex-col gap-3">
      <h2 id="needs" className="text-body-s font-medium">
        What you need
      </h2>
      <div className="flex flex-wrap gap-x-7 gap-y-4">
        {needGroups.map((group) => {
          const own = needs.filter((need) => need.group === group.key);

          return (
            <div key={group.key} className="flex flex-col gap-1.5">
              <span
                id={`needs-${group.key}`}
                className="font-mono text-label text-muted-foreground uppercase"
              >
                {group.words}
              </span>
              <ToggleGroup
                aria-labelledby={`needs-${group.key}`}
                multiple
                size="sm"
                spacing={1.5}
                value={own.flatMap(({ key }) => (asked.includes(key) ? [key] : []))}
                onValueChange={(value) =>
                  onAsk(
                    needs.flatMap(({ key, group: of }) =>
                      (of === group.key ? value.includes(key) : asked.includes(key)) ? [key] : [],
                    ),
                  )
                }
                className="flex-wrap"
              >
                {own.map(({ key, words }) => (
                  <ToggleGroupItem
                    key={key}
                    value={key}
                    disabled={left.get(key) === 0 && !asked.includes(key)}
                    className="gap-1.5 pl-1.5"
                  >
                    <Box />
                    {words}
                    <span className="font-mono text-mono-s font-normal text-muted-foreground tabular-nums">
                      {left.get(key)}
                    </span>
                  </ToggleGroupItem>
                ))}
              </ToggleGroup>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Names in a sentence: "GitHub, Checklane and Depot". */
const listed = new Intl.ListFormat('en-GB', { type: 'conjunction' });

/** The table's order, in the words under the filters. */
const orderWords: Readonly<Record<Sort, string>> = {
  price: 'GitHub’s own first, then the cheapest.',
  '-price': 'The dearest first.',
  repos: 'The one with the most scored repos first.',
  '-repos': 'The one with the fewest scored repos first.',
  name: 'By name.',
  '-name': 'By name, from the end.',
};

/** The arrow on a column's head: which way it's in order, or that it can be. */
function SortArrow({ on, ascending }: { readonly on: boolean; readonly ascending: boolean }) {
  if (!on) return <SortIcon aria-hidden="true" className="size-3.5 opacity-60" />;

  return ascending ? (
    <SortedUpIcon aria-hidden="true" className="size-3.5" />
  ) : (
    <SortedDownIcon aria-hidden="true" className="size-3.5" />
  );
}

/**
 * A head the table can be put in order by: pressing it asks for its order, and again for the
 * reverse. Price and name start from the least, repos from the most.
 */
function SortHead({
  by,
  sort,
  onSort,
  className,
  children,
}: {
  readonly by: 'price' | 'repos' | 'name';
  readonly sort: Sort;
  readonly onSort: (sort: Sort) => void;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  const on = sortBy(sort) === by;
  const ascending = (by === 'repos') === sort.startsWith('-');

  return (
    <TableHead
      rowSpan={by === 'price' ? 1 : 2}
      aria-sort={on ? (ascending ? 'ascending' : 'descending') : undefined}
      className={cn('align-bottom', on && 'text-foreground', className)}
    >
      <button
        type="button"
        onClick={() => onSort(sortAfter(sort, by))}
        className="-mx-1 inline-flex h-9 items-center gap-1 rounded-sm px-1 uppercase outline-none hover:text-foreground focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:outline-ring"
      >
        {children}
        <SortArrow on={on} ascending={ascending} />
      </button>
    </TableHead>
  );
}

/** How a provider bills a job's time: by the second in ink, the good answer, or by the minute. */
function Billed({ runner }: { readonly runner: Runner }) {
  if (runner.billedBy === undefined) return <AnswerMark answer="unknown" />;

  return (
    <span className={runner.billedBy === 'second' ? 'text-foreground' : 'text-muted-foreground'}>
      {runner.billedBy}
    </span>
  );
}

/** The highest price in the catalogue, the scale every price's bar is drawn against. */
const dearest = Math.max(...runners.map((runner) => runner.usdAt4 ?? 0));

/**
 * One provider's row: a box that picks it to compare; its mark and name, leading to its page; its price over a bar against the
 * dearest, and how it bills; a mark for each answer; and the scored repos on it. A column a
 * filter asks for is tinted down the table.
 */
function RunnerLine({
  runner,
  repos,
  asked,
  picked,
  full,
  onPick,
}: {
  readonly runner: Runner;
  readonly repos: number;
  readonly asked: ReadonlyArray<Need>;
  readonly picked: boolean;
  /** True once as many are picked as go side by side, so no more can be. */
  readonly full: boolean;
  readonly onPick: (picked: boolean) => void;
}) {
  return (
    <TableRow className="group/row">
      <th
        scope="row"
        className="sticky left-0 z-10 bg-background px-3 py-2 text-left font-normal whitespace-nowrap group-hover/row:bg-[color-mix(in_oklab,var(--color-accent)_60%,var(--color-background))]"
      >
        <span className="flex items-center gap-2.5">
          <input
            type="checkbox"
            aria-label={`Compare ${runner.name}`}
            checked={picked}
            disabled={full && !picked}
            onChange={(event) => onPick(event.currentTarget.checked)}
            className="size-3.5 shrink-0 cursor-pointer accent-foreground disabled:cursor-default disabled:opacity-40"
          />
          <a
            href={`/runners/${runner.id}`}
            className="group/name flex w-fit items-center gap-2.5 font-medium"
          >
            <RunnerMark id={runner.id} />
            <span className="underline-offset-[0.15em] group-hover/name:underline">
              {runner.name}
            </span>
          </a>
        </span>
      </th>
      <TableCell className={cn('py-2 pr-2 font-mono text-mono-s', groupStart)}>
        {runner.usdAt4 === null ? (
          <span className="text-muted-foreground">not listed</span>
        ) : (
          <CellMeasure share={runner.usdAt4 / dearest} className="w-[4.75rem]">
            {`${perMinuteWords(runner.usdAt4)}${runner.armOnly ? '*' : ''}`}
          </CellMeasure>
        )}
      </TableCell>
      <TableCell
        className={cn(
          'px-2 py-2 font-mono text-mono-s',
          asked.includes('second') && 'bg-accent/60',
        )}
      >
        <Billed runner={runner} />
      </TableCell>
      {markGroups.map(({ columns }) =>
        columns.map(({ key }, at) => (
          <TableCell
            key={key}
            className={cn(
              'px-1.5 py-2 text-center font-mono text-mono-s',
              at === 0 && groupStart,
              asked.includes(key) && 'bg-accent/60',
            )}
          >
            <AnswerMark answer={answerTo(runner, key)} />
          </TableCell>
        )),
      )}
      <TableCell className={cn('py-2 text-right font-mono text-mono-s tabular-nums', groupStart)}>
        {repos === 0 ? <span className="text-muted-foreground/50">0</span> : repos}
      </TableCell>
    </TableRow>
  );
}

/** A group's name over its columns, in the words' sans: a scope, not a label. */
function GroupHead({ span, children }: { readonly span: number; readonly children: ReactNode }) {
  return (
    <th
      colSpan={span}
      scope="colgroup"
      className={cn(
        'h-8 pr-1.5 text-left align-bottom text-caption font-normal whitespace-nowrap text-muted-foreground',
        groupStart,
      )}
    >
      {children}
    </th>
  );
}

/** What each mark in the table means, under it. */
function Legend({ arm }: { readonly arm: boolean }) {
  const marks: ReadonlyArray<readonly [Answer, string]> = [
    ['yes', 'its pages say so'],
    ['no', 'they say no'],
    ['unknown', 'they don’t say, which isn’t a no'],
    ['soon', 'announced, not out'],
    ['cap', 'a limit that stops the spend'],
    ['alert', 'a warning, and no stop'],
  ];

  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-5 gap-y-1 p-0 font-mono text-caption text-muted-foreground">
      {marks.map(([answer, means]) => (
        <li key={answer} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-flex min-w-3.5 justify-center">
            <AnswerMark answer={answer} />
          </span>
          {means}
        </li>
      ))}
      {arm && (
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true">*</span>
          an arm64 runner’s price, the only Linux it runs
        </li>
      )}
    </ul>
  );
}

/**
 * The Runners page: every provider ci-doctor knows in one table, a row each and a tick a feature,
 * GitHub's own first and then the cheapest at 4 vCPUs of Linux, with the needs to narrow it by and
 * heads to put it in order; then what each column claims, and where the answers come from. A
 * provider's name leads to its own page. Everything but the repos on each comes from the scorer's
 * catalogue, so the table and a report's cost can't disagree.
 */
export function RunnersPage({
  counts,
  asked,
  sort,
  picked,
  side,
  onView,
}: {
  readonly counts: RunnersRead['counts'];
  readonly asked: ReadonlyArray<Need>;
  readonly sort: Sort;
  readonly picked: ReadonlyArray<string>;
  readonly side: boolean;
  readonly onView: (view: View) => void;
}) {
  const view = { asked, sort, picked, side };
  const shown = inOrder(meeting(asked), sort, counts);
  const onSort = (next: Sort) => onView({ ...view, sort: next });
  const compared = runners.filter(({ id }) => picked.includes(id));
  if (side)
    return (
      <SitePage width="report">
        <div className="flex flex-col gap-8 pt-8">
          <header className="flex flex-col gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="-ml-2 w-fit text-muted-foreground"
              onClick={() => onView({ ...view, side: false })}
            >
              <ChevronLeftIcon aria-hidden="true" className="size-4" />
              All {runners.length} providers
            </Button>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-h2">{listed.format(compared.map(({ name }) => name))}</h1>
              <ExperimentalBadge />
            </div>
            <p className="max-w-[44rem] text-body-m text-muted-foreground">
              Side by side: what a minute costs on each, what each has beside the machine, and how
              its runner measured.
            </p>
          </header>
          <Compared picked={compared} counts={counts} />
        </div>
      </SitePage>
    );

  return (
    <SitePage width="report">
      <div className="flex flex-col gap-8 pt-8">
        <header className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-h2">Runners</h1>
            <ExperimentalBadge />
          </div>
          <p className="max-w-[44rem] text-body-m text-muted-foreground">
            The machines a GitHub Actions job can run on, by who rents them: what a minute costs,
            how it&rsquo;s billed, and what each provider has beside the machine.
          </p>
        </header>

        <Needs asked={asked} onAsk={(next) => onView({ ...view, asked: next })} />

        <section aria-labelledby="providers" className="flex flex-col gap-3">
          <h2 id="providers" className="sr-only">
            Providers
          </h2>
          <div className="flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-body-s text-muted-foreground" aria-live="polite">
              {asked.length === 0
                ? `${runners.length} providers. ${orderWords[sort]}`
                : `${shown.length} of ${runners.length} providers’ pages say yes to ${['', 'it', 'both'][asked.length] ?? `all ${asked.length}`}. One whose pages don’t say is left out. ${orderWords[sort]}`}
            </p>
            {asked.length > 0 && (
              <Button variant="ghost" size="sm" onClick={() => onView({ ...view, asked: [] })}>
                Clear
              </Button>
            )}
            {picked.length > 0 && (
              <span className="ml-auto flex items-center gap-1.5">
                <span className="text-body-s text-muted-foreground">
                  {picked.length} of {MAX_PICKED} picked
                </span>
                <Button
                  size="sm"
                  disabled={picked.length < MIN_COMPARED}
                  onClick={() => onView({ ...view, side: true })}
                >
                  Compare
                </Button>
                <Button variant="ghost" size="sm" onClick={() => onView({ ...view, picked: [] })}>
                  Unpick
                </Button>
              </span>
            )}
          </div>
          {shown.length > 0 && (
            <>
              <Table>
                <TableHeader>
                  <TableRow className="border-b-0 hover:bg-transparent">
                    <SortHead
                      by="name"
                      sort={sort}
                      onSort={onSort}
                      className="sticky left-0 z-10 bg-background"
                    >
                      Provider
                    </SortHead>
                    <GroupHead span={2}>{groupHeads.bills}, a minute</GroupHead>
                    {markGroups.map(({ key, columns }) => (
                      <GroupHead key={key} span={columns.length}>
                        {groupHeads[key]}
                      </GroupHead>
                    ))}
                    <SortHead
                      by="repos"
                      sort={sort}
                      onSort={onSort}
                      className={cn('text-right', groupStart)}
                    >
                      Repos
                    </SortHead>
                  </TableRow>
                  <TableRow className="hover:bg-transparent">
                    <SortHead
                      by="price"
                      sort={sort}
                      onSort={onSort}
                      className={cn('pr-2', groupStart)}
                    >
                      List
                    </SortHead>
                    <TableHead
                      className={cn('px-2', asked.includes('second') && 'text-foreground')}
                    >
                      Billed
                    </TableHead>
                    {markGroups.map(({ columns }) =>
                      columns.map(({ key, head }, at) => (
                        <TableHead
                          key={key}
                          className={cn(
                            'px-1.5 text-center',
                            key === 'own' && 'w-14 leading-[14px] whitespace-normal',
                            at === 0 && groupStart,
                            asked.includes(key) && 'text-foreground',
                          )}
                        >
                          {head}
                        </TableHead>
                      )),
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shown.map((runner) => (
                    <RunnerLine
                      key={runner.id}
                      runner={runner}
                      repos={counts[runner.name] ?? 0}
                      asked={asked}
                      picked={picked.includes(runner.id)}
                      full={picked.length >= MAX_PICKED}
                      onPick={(on) =>
                        onView({
                          ...view,
                          picked: on
                            ? [...picked, runner.id]
                            : picked.filter((id) => id !== runner.id),
                        })
                      }
                    />
                  ))}
                </TableBody>
              </Table>
              <Legend arm={shown.some((runner) => runner.armOnly)} />
            </>
          )}
        </section>

        <section aria-labelledby="columns" className="flex max-w-[44rem] flex-col gap-4">
          <h2 id="columns" className="text-h4">
            What each column claims
          </h2>
          <dl className="m-0 flex flex-col gap-3">
            <div className="flex flex-col gap-0.5">
              <dt className="text-body-s font-medium">{COMPARED_VCPUS} vCPUs of Linux, a minute</dt>
              <dd className="m-0 text-body-s text-muted-foreground">
                The list price of a {COMPARED_VCPUS} vCPU x64 Linux runner for a minute, in US
                dollars, over a bar of it against the dearest. A plan&rsquo;s included minutes, a
                discount, storage and a monthly fee aren&rsquo;t in it: each provider&rsquo;s page
                says what its price leaves out. Beside it, how a job&rsquo;s time is billed: by the
                minute, a job pays for each minute it starts, so a 10-second job costs a whole one;
                by the second, it costs what it ran.
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-body-s font-medium">Also runs</dt>
              <dd className="m-0 text-body-s text-muted-foreground">
                The systems it rents beside x64 Linux: arm64 Linux, Windows, macOS, and runners with
                a GPU.
              </dd>
            </div>
            {FEATURE_MEANINGS.map(({ key, name, means }) => (
              <div key={key} className="flex flex-col gap-0.5">
                <dt className="text-body-s font-medium">{name}</dt>
                <dd className="m-0 text-body-s text-muted-foreground">{means.replace(/`/g, '')}</dd>
              </div>
            ))}
            <div className="flex flex-col gap-0.5">
              <dt className="text-body-s font-medium">Repos</dt>
              <dd className="m-0 text-body-s text-muted-foreground">
                The repos <Link href="/scores">ci-doctor has scored</Link> whose PR jobs ran on the
                provider&rsquo;s runners, in each repo&rsquo;s newest report.
              </dd>
            </div>
          </dl>
        </section>

        <section aria-labelledby="sources" className="flex max-w-[44rem] flex-col gap-2">
          <h2 id="sources" className="text-h4">
            Where this comes from
          </h2>
          <p className="text-body-s text-muted-foreground">
            Each provider&rsquo;s own pricing page and docs, read{' '}
            <time dateTime={FEATURES_READ}>{dateWords(FEATURES_READ)}</time>. Every answer links its
            page on the provider&rsquo;s page here. The same{' '}
            <Link href={repoFile('scorer/src/providers.ts')}>catalogue</Link> prices each
            report&rsquo;s cost, so a wrong price is worth{' '}
            <Link href="https://github.com/ref-0/ci-doctor/issues">an issue</Link>. Each mark is its
            provider&rsquo;s own, from its site, here only to name it.
          </p>
          <p className="text-body-s text-muted-foreground">
            One provider needn&rsquo;t run everything. A repo can send most jobs to the cheapest
            runner that fits and keep the few that need macOS, arm64 or a disk kept between jobs on
            a provider that has them.
          </p>
        </section>
      </div>
    </SitePage>
  );
}
