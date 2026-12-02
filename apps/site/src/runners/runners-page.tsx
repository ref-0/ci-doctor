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
import { CheckIcon, SortedDownIcon, SortedUpIcon, SortIcon } from '@ref0/ui/icons';
import { cn } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { ExperimentalBadge } from '../experimental-badge';
import { Info } from '../info';
import { dateWords } from '../reports/report-words';
import { repoFile } from '../site';
import { SitePage } from '../site-page';
import { COMPARED_VCPUS, FEATURE_MEANINGS, type FeatureKey, FEATURES_READ } from './catalogue';
import { AnswerLegend, AnswerMark } from './answer-mark';
import { bestOf, Compared } from './compare';
import { RunnerMark } from './runner-mark';
import {
  answerTo,
  GITHUB,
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
import { BackLink, bestCell, stickyFirst, stickyFrame, stickyHead, TableCard } from './table-card';

/** What the page says of itself, for search and link previews. */
export const runnersWords = `Compare ${runners.length} GitHub Actions runner providers: per-minute pricing, billing, platforms, caching and agent tooling.`;

/** The page's view: the needs asked, the table's order, the providers picked, and whether they're side by side. */
interface View {
  readonly asked: ReadonlyArray<Need>;
  readonly sort: Sort;
  readonly picked: ReadonlyArray<string>;
  readonly side: boolean;
}

/** A group's name over its columns, where the table's differs from the filters'. */
const groupHeads: Readonly<Record<NeedGroup, string>> = {
  bills: `${COMPARED_VCPUS}-vCPU Linux`,
  runs: 'Also runs',
  keeps: 'Caching & storage',
  access: 'Access',
  control: 'Control',
  agents: 'Agents',
};

/** The catalogue's question each feature column answers, by the column. */
const featureOf: ReadonlyMap<Need, FeatureKey> = new Map([
  ['docker', 'dockerLayerCache'],
  ['disks', 'persistentDisks'],
  ['cache', 'cacheBackend'],
  ['ips', 'staticIps'],
  ['ssh', 'sshDebug'],
  ['metrics', 'jobMetrics'],
  ['cap', 'spendLimit'],
  ['own', 'ownCloud'],
  ['mcp', 'mcp'],
  ['cli', 'cli'],
  ['api', 'api'],
]);

/** What a feature question claims, without the catalogue's code marks. */
const meaningOf: ReadonlyMap<FeatureKey, { readonly name: string; readonly means: string }> =
  new Map(
    FEATURE_MEANINGS.map(({ key, name, means }) => [key, { name, means: means.replace(/`/g, '') }]),
  );

/** What a group's columns claim, behind its head's information button. */
function GroupMeaning({ group }: { readonly group: NeedGroup }) {
  if (group === 'bills')
    return (
      <>
        <p>
          List price per minute for {COMPARED_VCPUS}-vCPU Linux x64 in USD, before free minutes,
          discounts or fees.
        </p>
        <p className="text-muted-foreground">
          Per-minute billing rounds up to whole minutes (a 10-second job pays for 1 minute);
          per-second bills exact runtime.
        </p>
      </>
    );

  if (group === 'runs') return <p>Additional platforms available alongside Linux x64.</p>;

  return (
    <dl className="m-0 flex flex-col gap-2">
      {needs.flatMap(({ key, group: of }) => {
        const feature = of === group ? featureOf.get(key) : undefined;
        const meaning = feature === undefined ? undefined : meaningOf.get(feature);

        return meaning === undefined
          ? []
          : [
              <div key={key} className="flex flex-col gap-0.5">
                <dt className="font-medium">{meaning.name}</dt>
                <dd className="m-0 text-muted-foreground">{meaning.means}</dd>
              </div>,
            ];
      })}
    </dl>
  );
}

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
        Filters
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
  info,
  children,
}: {
  readonly by: 'price' | 'repos' | 'name';
  readonly sort: Sort;
  readonly onSort: (sort: Sort) => void;
  readonly className?: string;
  /** What the column claims, behind an information button beside its name. */
  readonly info?: ReactNode;
  readonly children: string;
}) {
  const on = sortBy(sort) === by;
  const ascending = (by === 'repos') === sort.startsWith('-');

  return (
    <TableHead
      rowSpan={by === 'price' ? 1 : 2}
      aria-sort={on ? (ascending ? 'ascending' : 'descending') : undefined}
      className={cn('align-bottom', on && 'text-foreground', className)}
    >
      <span className="inline-flex items-center gap-0.5">
        <button
          type="button"
          onClick={() => onSort(sortAfter(sort, by))}
          className="-mx-1 inline-flex h-9 items-center gap-1 rounded-sm px-1 uppercase outline-none hover:text-foreground focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:outline-ring"
        >
          {children}
          <SortArrow on={on} ascending={ascending} />
        </button>
        {info !== undefined && (
          <Info label={`About ${children}`} className="normal-case">
            {info}
          </Info>
        )}
      </span>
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

/** A cell held at the table's left, on the card's ground, and on the row's tint while it's hovered. */
const heldCell = cn(
  stickyFirst,
  'bg-card group-hover/row:bg-[color-mix(in_oklab,var(--color-accent)_60%,var(--color-card))]',
);

/**
 * One provider's row: a box that picks it to compare; its mark and name, leading to its page, and
 * GitHub's own named as what the others are set against; its price over a bar against the
 * dearest, and how it bills; a mark for each answer; and the scored repos on it. A column a
 * filter asks for is tinted down the table. The lowest price and the most repos among the rows
 * shown are drawn as selected cells.
 */
function RunnerLine({
  runner,
  repos,
  asked,
  best,
  picked,
  full,
  onPick,
}: {
  readonly runner: Runner;
  readonly repos: number;
  readonly asked: ReadonlyArray<Need>;
  /** Which of its numbers is the best of the rows shown. */
  readonly best: { readonly price: boolean; readonly repos: boolean };
  readonly picked: boolean;
  /** True once as many are picked as go side by side, so no more can be. */
  readonly full: boolean;
  readonly onPick: (picked: boolean) => void;
}) {
  return (
    <TableRow className="group/row">
      <th scope="row" className={cn('px-3 py-2 text-left font-normal whitespace-nowrap', heldCell)}>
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
            <span className="flex flex-col">
              <span className="underline-offset-[0.15em] group-hover/name:underline">
                {runner.name}
              </span>
              {runner.name === GITHUB && (
                <span className="text-caption font-normal text-muted-foreground">Baseline</span>
              )}
            </span>
          </a>
        </span>
      </th>
      <TableCell
        data-selected={best.price ? '' : undefined}
        className={cn('py-2 pr-2 font-mono text-mono-s', groupStart, best.price && bestCell)}
      >
        {runner.usdAt4 === null ? (
          <span className="text-muted-foreground">not listed</span>
        ) : (
          <CellMeasure
            share={runner.usdAt4 / dearest}
            said={best.price ? 'best' : undefined}
            className="w-[4.75rem]"
          >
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
              'px-1 py-2 text-center',
              at === 0 && groupStart,
              asked.includes(key) && 'bg-accent/60',
            )}
          >
            <AnswerMark answer={answerTo(runner, key)} />
          </TableCell>
        )),
      )}
      <TableCell
        data-selected={best.repos ? '' : undefined}
        className={cn(
          'py-2 text-right font-mono text-mono-s tabular-nums',
          groupStart,
          best.repos && bestCell,
        )}
      >
        {repos === 0 ? <span className="text-muted-foreground">0</span> : repos}
        {best.repos && <span className="sr-only"> best</span>}
      </TableCell>
    </TableRow>
  );
}

/** A group's name over its columns, in the words' sans, with what its columns claim a press away. */
function GroupHead({ span, group }: { readonly span: number; readonly group: NeedGroup }) {
  return (
    <th
      colSpan={span}
      scope="colgroup"
      className={cn(
        'h-8 pr-1.5 text-left align-bottom text-caption font-normal whitespace-nowrap text-muted-foreground',
        groupStart,
      )}
    >
      <span className="inline-flex items-center gap-0.5">
        {groupHeads[group]}
        <Info label={`About ${groupHeads[group]}`}>
          <GroupMeaning group={group} />
        </Info>
      </span>
    </th>
  );
}

/** Where the table's answers come from, and where all of it is for an agent, in a line. */
function Sources() {
  return (
    <p>
      Prices and features read from provider pages as of{' '}
      <time dateTime={FEATURES_READ}>{dateWords(FEATURES_READ)}</time>, using the same{' '}
      <Link href={repoFile('scorer/src/providers.ts')}>catalogue</Link> as ci-doctor reports.
      Sources are linked on each provider’s page; logos belong to their providers.{' '}
      <Link href="https://github.com/ref-0/ci-doctor/issues">Report a mistake</Link> ·{' '}
      <Link href="/runners.json">JSON</Link> · <Link href="/runners.md">Markdown</Link>
    </p>
  );
}

/** The table's bar: how many providers it shows, and what's picked to compare. */
function TableAction({
  view,
  onView,
}: {
  readonly view: View;
  readonly onView: (view: View) => void;
}) {
  const { asked, picked } = view;

  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {asked.length > 0 && (
        <Button variant="ghost" size="sm" onClick={() => onView({ ...view, asked: [] })}>
          Clear filters
        </Button>
      )}
      {picked.length > 0 && (
        <>
          <span className="px-1 text-body-s text-muted-foreground">
            {picked.length} of {MAX_PICKED} selected
          </span>
          <Button variant="ghost" size="sm" onClick={() => onView({ ...view, picked: [] })}>
            Clear selection
          </Button>
          <Button
            size="sm"
            disabled={picked.length < MIN_COMPARED}
            onClick={() => onView({ ...view, side: true })}
          >
            Compare
          </Button>
        </>
      )}
      {picked.length === 0 && (
        <span className="text-body-s text-muted-foreground">
          Select up to {MAX_PICKED} to compare
        </span>
      )}
    </span>
  );
}

/**
 * The Runners page: every provider ci-doctor knows in one table, in a card, a row each and a tick a
 * feature, the cheapest at 4 vCPUs of Linux first, GitHub's own among them, with the needs to
 * narrow it by and heads to put it in order. What a column claims is behind its head's information
 * button, and the sources are a line at the table's foot. A provider's name leads to its own page.
 * Everything but the repos on each comes from the scorer's catalogue, so the table and a report's
 * cost can't disagree.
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
  const bestPrice = bestOf(
    shown.map(({ usdAt4 }) => usdAt4),
    'lower',
  );
  const bestRepos = bestOf(
    shown.map(({ name }) => counts[name] ?? 0),
    'higher',
  );

  const onSort = (next: Sort) => onView({ ...view, sort: next });
  const compared = runners.filter(({ id }) => picked.includes(id));
  if (side)
    return (
      <SitePage width="report">
        <div className="flex flex-col gap-8 pt-8">
          <header className="flex flex-col gap-5">
            <BackLink href="/runners" onClick={() => onView({ ...view, side: false })}>
              All {runners.length} providers
            </BackLink>
            <h1 className="text-h2">{listed.format(compared.map(({ name }) => name))}</h1>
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
            Compare GitHub Actions runner providers: per-minute prices, billing, platforms, caching
            and tooling.
          </p>
        </header>

        <Needs asked={asked} onAsk={(next) => onView({ ...view, asked: next })} />

        <TableCard
          id="providers"
          title={
            <span aria-live="polite">
              {asked.length === 0
                ? `${runners.length} providers`
                : `${shown.length} of ${runners.length} providers`}
            </span>
          }
          action={<TableAction view={view} onView={onView} />}
          footer={
            <>
              <AnswerLegend arm={shown.some((runner) => runner.armOnly)} />
              <Sources />
            </>
          }
        >
          {shown.length === 0 ? (
            <p className="px-(--card-spacing) py-6 text-body-s text-muted-foreground">
              No providers match all selected filters.
            </p>
          ) : (
            <Table containerClassName={stickyFrame}>
              <TableHeader className={stickyHead}>
                <TableRow className="hover:bg-transparent">
                  <SortHead
                    by="name"
                    sort={sort}
                    onSort={onSort}
                    className={cn(stickyFirst, 'z-30 bg-card pl-3')}
                  >
                    Provider
                  </SortHead>
                  <GroupHead span={2} group="bills" />
                  {markGroups.map(({ key, columns }) => (
                    <GroupHead key={key} span={columns.length} group={key} />
                  ))}
                  <SortHead
                    by="repos"
                    sort={sort}
                    onSort={onSort}
                    className={cn('pr-3 text-right', groupStart)}
                    info={
                      <p>
                        Public repos <Link href="/scores">scored by ci-doctor</Link> that ran PR
                        jobs on this provider in their latest report.
                      </p>
                    }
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
                    $/min
                  </SortHead>
                  <TableHead className={cn('px-2', asked.includes('second') && 'text-foreground')}>
                    Billed
                  </TableHead>
                  {markGroups.map(({ columns }) =>
                    columns.map(({ key, head }, at) => (
                      <TableHead
                        key={key}
                        className={cn(
                          'px-1 text-center',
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
                {shown.map((runner, at) => (
                  <RunnerLine
                    key={runner.id}
                    runner={runner}
                    repos={counts[runner.name] ?? 0}
                    asked={asked}
                    best={{ price: at === bestPrice, repos: at === bestRepos }}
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
          )}
        </TableCard>
      </div>
    </SitePage>
  );
}
