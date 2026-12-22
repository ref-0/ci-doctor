import {
  Link,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableRow,
  ToggleGroup,
  ToggleGroupItem,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ref0/ui';
import { cn, countOf } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { dateWords } from '../../reports/report-words';
import { Scatter } from '../../scatter';
import type { System } from '../catalogue';
import { ProviderCell } from '../provider-cell';
import { RunnerMark } from '../runner-mark';
import { MAX_PICKED, perMinuteWords, type Runner, runners, systemWords } from '../runners';
import {
  bestCell,
  ColumnHover,
  SortHead,
  stickyFirst,
  stickyFrame,
  stickyHead,
  TableCard,
} from '../table-card';
import { BENCH, benchSystems, type Measured, medianWords } from './bench';
import {
  ascending,
  type BenchColumn,
  type BenchOrder,
  benchColumns,
  benchInOrder,
  type BenchRow,
  type BenchRows,
  benchRowsOf,
  bestByColumn,
  orderAfter,
  orderBy,
  valueIn,
} from './bench-table';

const dash = <span className="text-muted-foreground/60">–</span>;

/** A column's number in words: a price as the price table writes it, a median to three figures. */
const valueWords = (column: BenchColumn, value: number) =>
  column.metric === undefined ? perMinuteWords(value) : medianWords(value);

interface SizeOfProps {
  readonly measured: Measured;
}

/**
 * A measured runner's size, in a quiet line under its provider's name: "4 vCPUs · 14.7 GiB".
 * Pointed at, it gives the runner's `runs-on` label in a hint; its provider's page has the label
 * with a button that copies it.
 */
export function SizeOf({ measured }: SizeOfProps) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={
          <span className="block w-fit font-mono text-caption whitespace-nowrap text-muted-foreground tabular-nums" />
        }
      >
        {[
          countOf(measured.vcpus, 'vCPU', 'vCPUs'),
          measured.memoryGib === null ? undefined : `${measured.memoryGib} GiB`,
        ]
          .flatMap((part) => (part === undefined ? [] : [part]))
          .join(' · ')}
      </TooltipTrigger>
      <TooltipContent className="font-mono">{measured.label}</TooltipContent>
    </Tooltip>
  );
}

/** The column the table is in order by, and its largest number, which its bars are drawn against. */
interface Sorted {
  readonly key: string;
  readonly most: number;
}

interface BenchLineProps {
  readonly row: BenchRow;
  /** The columns whose best number this row holds. */
  readonly best: ReadonlySet<string>;
  readonly sorted: Sorted | undefined;
  readonly picked: boolean;
  readonly full: boolean;
  readonly onPick: (picked: boolean) => void;
}

/**
 * One measured runner's row: its provider and the runner, then a number a column, the best drawn
 * selected, and in the column the table is in order by, a faint bar behind the number, from the
 * cell's right edge, its length the number's share of the column's largest.
 */
function BenchLine({ row, best, sorted, picked, full, onPick }: BenchLineProps) {
  const { measured } = row;

  return (
    <TableRow className="group/row">
      <ProviderCell
        runner={row.runner}
        picked={picked}
        full={full}
        onPick={onPick}
        detail={<SizeOf measured={measured} />}
      />
      {benchColumns.map((column) => {
        const value = valueIn(row, column);
        const top = best.has(column.key);
        const bar =
          value !== null && sorted?.key === column.key && sorted.most > 0
            ? value / sorted.most
            : undefined;

        return (
          <TableCell
            key={column.key}
            data-col={column.key}
            data-selected={top ? '' : undefined}
            className={cn(
              'px-2.5 py-1.5 text-right font-mono text-mono-s tabular-nums last:pr-3',
              bar !== undefined && 'relative isolate',
              top && bestCell,
            )}
          >
            {bar !== undefined && (
              <span
                aria-hidden
                className="absolute inset-y-1 right-1 -z-10 rounded-sm bg-primary/12"
                style={{ width: `calc(${(bar * 100).toFixed(1)}% - 0.5rem)` }}
              />
            )}
            {value === null ? dash : valueWords(column, value)}
            {top && <span className="sr-only"> best</span>}
          </TableCell>
        );
      })}
    </TableRow>
  );
}

interface UnmeasuredProps {
  readonly system: System;
  readonly rows: BenchRows['unmeasured'];
  readonly picked: ReadonlyArray<string>;
  readonly onPick: (id: string, on: boolean) => void;
  readonly onSystem: (system: System) => void;
}

/**
 * The providers listed after the measured: under a line that says so, a row each, its name in the
 * muted ink, and where runnersbench measured it instead, a press away.
 */
function Unmeasured({ system, rows, picked, onPick, onSystem }: UnmeasuredProps) {
  const span = benchColumns.length + 1;

  return (
    <>
      <TableRow className="border-b-0 hover:bg-transparent">
        <th
          colSpan={span}
          scope="colgroup"
          className="p-0 pt-5 text-left font-mono text-label font-normal text-muted-foreground uppercase"
        >
          <span className="sticky left-0 inline-block px-3 pb-1.5">
            Not benchmarked on {systemWords[system]}
          </span>
        </th>
      </TableRow>
      {rows.map(({ runner, elsewhere }) => (
        <TableRow key={runner.id} className="group/row">
          <ProviderCell
            runner={runner}
            picked={picked.includes(runner.id)}
            full={picked.length >= MAX_PICKED}
            onPick={(on) => onPick(runner.id, on)}
            quiet
          />
          <TableCell colSpan={span - 1} className="py-2 text-body-s text-muted-foreground">
            {elsewhere.length === 0 ? (
              dash
            ) : (
              <>
                Benchmarked on{' '}
                {elsewhere.map((each, at) => (
                  <span key={each}>
                    {at > 0 && ', '}
                    <button
                      type="button"
                      onClick={() => onSystem(each)}
                      className="rounded-sm underline decoration-muted-foreground/40 underline-offset-[0.15em] outline-none hover:text-foreground hover:decoration-current focus-visible:outline-[1.5px] focus-visible:outline-ring focus-visible:outline-solid"
                    >
                      {systemWords[each]}
                    </button>
                  </span>
                ))}
              </>
            )}
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

interface PriceAndBuildProps {
  readonly rows: ReadonlyArray<BenchRow>;
  readonly picked: ReadonlyArray<string>;
}

/**
 * Each measured runner with a price and a Build as its provider's logo, price across and Build up,
 * so a runner that's both cheaper and faster sits toward the bottom left: the picked ones ringed in
 * the site's blue, each named when pointed at. Fewer than two such runners draw nothing.
 */
function PriceAndBuild({ rows, picked }: PriceAndBuildProps) {
  const build = benchColumns.find(({ key }) => key === 'redis');
  const both = rows.flatMap((row) => {
    const seconds = build === undefined ? null : valueIn(row, build);

    return row.price === null || row.price <= 0 || seconds === null
      ? []
      : [{ row, x: row.price, y: seconds }];
  });
  if (both.length < 2) return null;

  const nameOf = ({ runner, measured }: BenchRow) =>
    `${runner.name} ${countOf(measured.vcpus, 'vCPU', 'vCPUs')}`;

  return (
    <div className="px-(--card-spacing) pt-5 pb-7">
      <Scatter
        label={`List price per minute against Redis build time: ${both
          .map(({ row, x, y }) => `${nameOf(row)} ${perMinuteWords(x)}, ${medianWords(y)} s`)
          .join('; ')}.`}
        points={both.map((point) => ({
          key: point.row.measured.label,
          name: nameOf(point.row),
          x: point.x,
          y: point.y,
          marked: picked.includes(point.row.runner.id),
          mark: <RunnerMark id={point.row.runner.id} className="max-sm:size-4" />,
        }))}
        x={{
          name: 'price',
          words: (usd) => `${perMinuteWords(usd)}/min`,
          tick: (usd) => `$${usd}`,
        }}
        y={{
          name: 'Build',
          words: (seconds) => `${medianWords(seconds)} s`,
          tick: (seconds) => `${seconds} s`,
        }}
        best="Cheaper and faster"
      />
    </div>
  );
}

/** Who measured the numbers, when, and where the rest of them are, in a line at the card's foot. */
function Credit() {
  return (
    <p>
      Measured by <Link href={BENCH.site}>{BENCH.name}</Link>, not ci-doctor: median of a few runs
      per runner as of <time dateTime={BENCH.generatedOn}>{dateWords(BENCH.generatedOn)}</time>. See
      each provider’s page for more metrics · <Link href="/runners.json">JSON</Link>
    </p>
  );
}

interface BenchCardProps {
  /** The providers the filters leave. */
  readonly shown: ReadonlyArray<Runner>;
  readonly filtered: boolean;
  readonly system: System;
  readonly order: BenchOrder;
  readonly picked: ReadonlyArray<string>;
  /** What's picked to compare, and what to do with it, on the bar's right. */
  readonly action: ReactNode;
  readonly onPick: (id: string, on: boolean) => void;
  readonly onSystem: (system: System) => void;
  readonly onOrder: (order: BenchOrder) => void;
}

/**
 * The Benchmarks tab's card: each runner's price against its Redis build as a dot, then a row each
 * runner runnersbench measured on the system picked, of the providers the filters leave, the
 * fastest Redis build first unless the query says; a column's best number drawn selected, and the
 * ordering column's numbers over bars. Then the providers it hasn't measured there, quietly, by name. The
 * system's switch is on the card's bar, and the credit at its foot.
 */
export function BenchCard({
  shown,
  filtered,
  system,
  order,
  picked,
  action,
  onPick,
  onSystem,
  onOrder,
}: BenchCardProps) {
  const { rows, unmeasured } = benchRowsOf(system, shown);
  const allRows = benchRowsOf(system, runners).rows;
  const all = allRows.length;
  const providers = new Set(rows.map(({ runner }) => runner.id)).size;
  const allProviders = new Set(allRows.map(({ runner }) => runner.id)).size;
  const ordered = benchInOrder(rows, order);
  const best = bestByColumn(ordered);
  const sortedColumn = benchColumns.find(({ key }) => key === orderBy(order));
  const sorted =
    sortedColumn === undefined
      ? undefined
      : {
          key: sortedColumn.key,
          most: Math.max(0, ...ordered.map((row) => valueIn(row, sortedColumn) ?? 0)),
        };
  const bestAt = (at: number) =>
    new Set(benchColumns.flatMap(({ key }) => (best.get(key) === at ? [key] : [])));
  const head = (by: string) => ({
    on: orderBy(order) === by,
    ascending: ascending(orderBy(order) === by ? order : by),
    onSort: () => onOrder(orderAfter(order, by)),
  });

  return (
    <TableCard
      id="benchmarks"
      title={
        <span aria-live="polite">
          {filtered
            ? `${rows.length} of ${all} runners (${countOf(providers, 'provider', 'providers')})`
            : `${countOf(all, 'runner', 'runners')} from ${countOf(allProviders, 'provider', 'providers')}`}
        </span>
      }
      controls={
        <ToggleGroup
          aria-label="System"
          variant="segmented"
          size="sm"
          value={[system]}
          onValueChange={(value: ReadonlyArray<string>) => {
            const next = benchSystems.find((each) => each === value[0]);
            if (next !== undefined) onSystem(next);
          }}
        >
          {benchSystems.map((each) => (
            <ToggleGroupItem key={each} value={each}>
              {systemWords[each]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      }
      action={action}
      footer={<Credit />}
    >
      {rows.length === 0 && unmeasured.length === 0 ? (
        <p className="px-(--card-spacing) py-6 text-body-s text-muted-foreground">
          No providers match all selected filters.
        </p>
      ) : (
        <>
          <PriceAndBuild rows={rows} picked={picked} />
          <ColumnHover scope="benchmarks" keys={benchColumns.map(({ key }) => key)} />
          <Table containerClassName={stickyFrame} data-columns="benchmarks">
            <TableHeader className={stickyHead}>
              <TableRow className="hover:bg-transparent">
                <SortHead
                  {...head('name')}
                  name="Provider"
                  className={cn(stickyFirst, 'z-30 bg-card pl-3')}
                />
                {benchColumns.map((column) => (
                  <SortHead
                    key={column.key}
                    col={column.key}
                    {...head(column.key)}
                    name={column.name}
                    className="px-2.5 text-right last:pr-3"
                    unit={column.unit}
                    info={
                      <>
                        <p className="font-medium">{column.full}</p>
                        <p className="text-muted-foreground">{column.means}</p>
                      </>
                    }
                  />
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {ordered.map((row, at) => (
                <BenchLine
                  key={row.measured.label}
                  row={row}
                  best={bestAt(at)}
                  sorted={sorted}
                  picked={picked.includes(row.runner.id)}
                  full={picked.length >= MAX_PICKED}
                  onPick={(on) => onPick(row.runner.id, on)}
                />
              ))}
              {unmeasured.length > 0 && (
                <Unmeasured
                  system={system}
                  rows={unmeasured}
                  picked={picked}
                  onPick={onPick}
                  onSystem={onSystem}
                />
              )}
            </TableBody>
          </Table>
        </>
      )}
    </TableCard>
  );
}
