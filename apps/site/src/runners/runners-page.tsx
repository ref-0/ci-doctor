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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  ToggleGroup,
  ToggleGroupItem,
} from '@ref0/ui';
import { CheckIcon } from '@ref0/ui/icons';
import { cn } from '@ref0/ui/lib';

import { Info } from '../info';
import { dateWords } from '../reports/report-words';
import { repoFile } from '../site';
import { SitePage } from '../site-page';
import { AnswerLegend, AnswerMark } from './answer-mark';
import { BenchCard } from './bench/bench-card';
import type { BenchOrder, Tab } from './bench/bench-table';
import {
  COMPARED_VCPUS,
  FEATURE_MEANINGS,
  type FeatureKey,
  FEATURES_READ,
  type System,
} from './catalogue';
import { Compared } from './compare';
import { ProviderCell } from './provider-cell';
import {
  answerTo,
  bestOf,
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
import {
  BackLink,
  bestCell,
  ColumnHover,
  SortHead,
  stickyFirst,
  stickyFrame,
  stickyHead,
  TableCard,
} from './table-card';

/** What the page says of itself, for search and link previews. */
export const runnersWords = `Compare ${runners.length} GitHub Actions runner providers: per-minute pricing, billing, platforms, caching, agent tooling and benchmarks.`;

/**
 * The page's view: the tab shown, the needs asked, each table's order, the system benchmarks are
 * of, the providers picked, and whether they're side by side. The needs and the picked hold on
 * either tab.
 */
export interface View {
  readonly tab: Tab;
  readonly asked: ReadonlyArray<Need>;
  readonly sort: Sort;
  readonly system: System;
  readonly order: BenchOrder;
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

interface GroupMeaningProps {
  readonly group: NeedGroup;
}

/** What a group's columns claim, behind its head's information button. */
function GroupMeaning({ group }: GroupMeaningProps) {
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

/** Every column the Pricing table tints as the pointer moves down it, by the key its cells carry. */
const priceColumns = [
  'price',
  'billed',
  ...markGroups.flatMap(({ columns }) => columns.map(({ key }) => key)),
  'repos',
];

/** A mark column's room: more where its heads are short words that would otherwise touch. */
const markPad = (group: NeedGroup) => (group === 'runs' || group === 'agents' ? 'px-1.5' : 'px-1');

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

interface NeedsProps {
  readonly asked: ReadonlyArray<Need>;
  readonly onAsk: (asked: ReadonlyArray<Need>) => void;
}

/**
 * The needs a visitor can ask of a provider, as toggles in the table's groups. Each says how many
 * providers would be left with it asked too, and one that would leave none can't be pressed.
 */
function Needs({ asked, onAsk }: NeedsProps) {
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

/** What a price-table head the table can be put in order by needs: price and name start from the least, repos from the most. */
const sortsBy = (sort: Sort, by: 'price' | 'repos' | 'name', onSort: (sort: Sort) => void) => ({
  on: sortBy(sort) === by,
  ascending: (by === 'repos') === sort.startsWith('-'),
  onSort: () => onSort(sortAfter(sort, by)),
  rowSpan: by === 'price' ? 1 : 2,
});

interface BilledProps {
  readonly runner: Runner;
}

/** How a provider bills a job's time: by the second in ink, the good answer, or by the minute. */
function Billed({ runner }: BilledProps) {
  if (runner.billedBy === undefined) return <AnswerMark answer="unknown" />;

  return (
    <span className={runner.billedBy === 'second' ? 'text-foreground' : 'text-muted-foreground'}>
      {runner.billedBy}
    </span>
  );
}

/** The highest price in the catalogue, the scale every price's bar is drawn against. */
const dearest = Math.max(...runners.map((runner) => runner.usdAt4 ?? 0));

interface RunnerLineProps {
  readonly runner: Runner;
  readonly repos: number;
  readonly asked: ReadonlyArray<Need>;
  /** Which of its numbers is the best of the rows shown. */
  readonly best: { readonly price: boolean; readonly repos: boolean };
  readonly picked: boolean;
  /** True once as many are picked as go side by side, so no more can be. */
  readonly full: boolean;
  readonly onPick: (picked: boolean) => void;
}

/**
 * One provider's row: a box that picks it to compare; its mark and name, leading to its page, and
 * GitHub's own named as what the others are set against; its price over a bar against the
 * dearest, and how it bills; a mark for each answer; and the scored repos on it. A column a
 * filter asks for is tinted down the table. The lowest price and the most repos among the rows
 * shown are drawn as selected cells.
 */
function RunnerLine({ runner, repos, asked, best, picked, full, onPick }: RunnerLineProps) {
  return (
    <TableRow className="group/row">
      <ProviderCell runner={runner} picked={picked} full={full} onPick={onPick} />
      <TableCell
        data-col="price"
        data-selected={best.price ? '' : undefined}
        className={cn('py-2 pr-2 font-mono text-mono-s', groupStart, best.price && bestCell)}
      >
        {runner.usdAt4 === null ? (
          <span className="text-faint">
            <span aria-hidden="true">·</span>
            <span className="sr-only">Not listed</span>
          </span>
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
        data-col="billed"
        className={cn(
          'px-2 py-2 font-mono text-mono-s',
          asked.includes('second') && 'bg-accent/60',
        )}
      >
        <Billed runner={runner} />
      </TableCell>
      {markGroups.map(({ key: group, columns }) =>
        columns.map(({ key }, at) => (
          <TableCell
            key={key}
            data-col={key}
            className={cn(
              'py-2 text-center',
              markPad(group),
              at === 0 && groupStart,
              asked.includes(key) && 'bg-accent/60',
            )}
          >
            <AnswerMark answer={answerTo(runner, key)} />
          </TableCell>
        )),
      )}
      <TableCell
        data-col="repos"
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

interface GroupHeadProps {
  readonly span: number;
  readonly group: NeedGroup;
}

/** A group's name over its columns, in the words' sans, with what its columns claim a press away. */
function GroupHead({ span, group }: GroupHeadProps) {
  return (
    <th
      colSpan={span}
      scope="colgroup"
      className={cn(
        'h-8 pr-1.5 text-left align-bottom text-caption font-normal whitespace-nowrap text-muted-foreground',
        groupStart,
      )}
    >
      <span className="inline-flex items-center gap-1">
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

interface TableActionProps {
  readonly view: View;
  readonly onView: (view: View) => void;
}

/** The table's bar: how many providers it shows, and what's picked to compare. */
function TableAction({ view, onView }: TableActionProps) {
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

/** A tab's underline, on the rule under the row, shown while it's the chosen one. */
const underlined =
  'relative after:absolute after:inset-x-0 after:-bottom-px after:h-[1.5px] after:bg-foreground after:opacity-0 after:transition-opacity data-active:after:opacity-100';

interface RunnersPageProps {
  readonly counts: RunnersRead['counts'];
  readonly view: View;
  readonly onView: (view: View) => void;
}

/**
 * The Runners page: every provider ci-doctor knows, in two tabs. Pricing & features, the usual
 * one, is a table in a card, a row each and a tick a feature, the cheapest at 4 vCPUs of Linux
 * first, GitHub's own among them; Benchmarks is runnersbench's medians, a row each runner it
 * measured on the system picked. Both have the needs to narrow them by, the same on either, and
 * heads to put them in order; what's picked to compare holds on either too. What a column claims
 * is behind its head's information button, and the sources are a line at the table's foot. A
 * provider's name leads to its own page. Everything but the repos on each and the medians comes
 * from the scorer's catalogue, so the table and a report's cost can't disagree.
 */
export function RunnersPage({ counts, view, onView }: RunnersPageProps) {
  const { tab, asked, sort, picked, side } = view;
  const left = meeting(asked);
  const shown = inOrder(left, sort, counts);
  const bestPrice = bestOf(
    shown.map(({ usdAt4 }) => usdAt4),
    'lower',
  );
  const bestRepos = bestOf(
    shown.map(({ name }) => counts[name] ?? 0),
    'higher',
  );

  const onSort = (next: Sort) => onView({ ...view, sort: next });
  const onPick = (id: string, on: boolean) =>
    onView({ ...view, picked: on ? [...picked, id] : picked.filter((each) => each !== id) });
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

  const needsPart = <Needs asked={asked} onAsk={(next) => onView({ ...view, asked: next })} />;

  return (
    <SitePage width="report">
      <div className="flex flex-col gap-6 pt-8">
        <header className="flex flex-col gap-2">
          <h1 className="text-h2">Runners</h1>
          <p className="max-w-[44rem] text-body-m text-muted-foreground">
            Compare GitHub Actions runner providers: per-minute prices, billing, features and
            benchmarks.
          </p>
        </header>

        <Tabs value={tab} onValueChange={(next: Tab) => onView({ ...view, tab: next })}>
          <div className="overflow-x-auto overflow-y-hidden">
            {/* Each tab draws its own underline, as wide as the tab by layout, in place of the
                sliding indicator, whose measured and scaled line could run past the tab. */}
            <TabsList aria-label="View" className="[&>[data-slot=tabs-indicator]]:hidden">
              <TabsTrigger value="prices" className={underlined}>
                Pricing &amp; features
              </TabsTrigger>
              <TabsTrigger value="bench" className={underlined}>
                Benchmarks
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="prices" className="flex flex-col gap-8 pt-6">
            {needsPart}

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
                <>
                  <ColumnHover scope="providers" keys={priceColumns} />
                  <Table containerClassName={stickyFrame} data-columns="providers">
                    <TableHeader className={stickyHead}>
                      <TableRow className="hover:bg-transparent">
                        <SortHead
                          {...sortsBy(sort, 'name', onSort)}
                          name="Provider"
                          className={cn(stickyFirst, 'z-30 bg-card pl-3')}
                        />
                        <GroupHead span={2} group="bills" />
                        {markGroups.map(({ key, columns }) => (
                          <GroupHead key={key} span={columns.length} group={key} />
                        ))}
                        <SortHead
                          {...sortsBy(sort, 'repos', onSort)}
                          col="repos"
                          name="Repos"
                          className={cn('pr-3 text-right', groupStart)}
                          info={
                            <p>
                              Public repos <Link href="/scores">scored by ci-doctor</Link> that ran
                              PR jobs on this provider in their latest report.
                            </p>
                          }
                        />
                      </TableRow>
                      <TableRow className="hover:bg-transparent">
                        <SortHead
                          {...sortsBy(sort, 'price', onSort)}
                          col="price"
                          name="$/min"
                          className={cn('pr-2', groupStart)}
                        />
                        <TableHead
                          data-col="billed"
                          className={cn('px-2', asked.includes('second') && 'text-foreground')}
                        >
                          Billed
                        </TableHead>
                        {markGroups.map(({ key: group, columns }) =>
                          columns.map(({ key, head }, at) => (
                            <TableHead
                              key={key}
                              data-col={key}
                              className={cn(
                                'text-center',
                                markPad(group),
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
                          onPick={(on) => onPick(runner.id, on)}
                        />
                      ))}
                    </TableBody>
                  </Table>
                </>
              )}
            </TableCard>
          </TabsContent>
          <TabsContent value="bench" className="flex flex-col gap-8 pt-6">
            {needsPart}
            <BenchCard
              shown={left}
              filtered={asked.length > 0}
              system={view.system}
              order={view.order}
              picked={picked}
              action={<TableAction view={view} onView={onView} />}
              onPick={onPick}
              onSystem={(system) => onView({ ...view, system })}
              onOrder={(order) => onView({ ...view, order })}
            />
          </TabsContent>
        </Tabs>
      </div>
    </SitePage>
  );
}
