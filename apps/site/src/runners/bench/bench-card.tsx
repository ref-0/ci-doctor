import {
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
import { cn, countOf } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { dateWords } from '../../reports/report-words';
import type { System } from '../catalogue';
import { ProviderCell } from '../provider-cell';
import { RunnerLabel } from '../runner-label';
import { MAX_PICKED, perMinuteWords, type Runner, runners, systemWords } from '../runners';
import { bestCell, scrollFrame, SortHead, stickyFirst, stickyHead, TableCard } from '../table-card';
import { BENCH, benchSystems, medianWords } from './bench';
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

/** One measured runner's row: its provider, the runner, then a number a column, the best drawn selected. */
function BenchLine({
  row,
  best,
  picked,
  full,
  onPick,
}: {
  readonly row: BenchRow;
  /** The columns whose best number this row holds. */
  readonly best: ReadonlySet<string>;
  readonly picked: boolean;
  readonly full: boolean;
  readonly onPick: (picked: boolean) => void;
}) {
  const { measured } = row;

  return (
    <TableRow className="group/row">
      <ProviderCell runner={row.runner} picked={picked} full={full} onPick={onPick} />
      <TableCell className="py-1.5 pr-4">
        <span className="flex flex-col items-start gap-0.5">
          <RunnerLabel label={measured.label} oneLine className="max-w-[11rem]" />
          <span className="font-mono text-caption text-muted-foreground tabular-nums">
            {[
              countOf(measured.vcpus, 'vCPU', 'vCPUs'),
              measured.memoryGib === null ? undefined : `${measured.memoryGib} GiB`,
            ]
              .flatMap((part) => (part === undefined ? [] : [part]))
              .join(' · ')}
          </span>
        </span>
      </TableCell>
      {benchColumns.map((column) => {
        const value = valueIn(row, column);
        const top = best.has(column.key);

        return (
          <TableCell
            key={column.key}
            data-selected={top ? '' : undefined}
            className={cn(
              'px-3 py-2 text-right font-mono text-mono-s tabular-nums last:pr-4',
              top && bestCell,
            )}
          >
            {value === null ? dash : valueWords(column, value)}
            {top && <span className="sr-only"> best</span>}
          </TableCell>
        );
      })}
    </TableRow>
  );
}

/**
 * The providers listed after the measured: under a line that says so, a row each, its name in the
 * muted ink, and where runnersbench measured it instead, a press away.
 */
function Unmeasured({
  system,
  rows,
  picked,
  onPick,
  onSystem,
}: {
  readonly system: System;
  readonly rows: BenchRows['unmeasured'];
  readonly picked: ReadonlyArray<string>;
  readonly onPick: (id: string, on: boolean) => void;
  readonly onSystem: (system: System) => void;
}) {
  const span = benchColumns.length + 2;

  return (
    <>
      <TableRow className="border-b-0 hover:bg-transparent">
        <th
          colSpan={span}
          scope="colgroup"
          className="p-0 pt-5 text-left font-mono text-label font-normal text-muted-foreground uppercase"
        >
          <span className="sticky left-0 inline-block px-3 pb-1.5">
            Not measured on {systemWords[system]}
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
                Measured on{' '}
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

/** Who measured the numbers, when, and where the rest of them are, in a line at the card's foot. */
function Credit() {
  return (
    <p>
      Measured by <Link href={BENCH.site}>{BENCH.name}</Link>, not ci-doctor: median of a few runs
      per runner, as of <time dateTime={BENCH.generatedOn}>{dateWords(BENCH.generatedOn)}</time>.
      More metrics on each provider’s page · <Link href="/runners.json">JSON</Link>
    </p>
  );
}

/**
 * The Benchmarks tab's card: a row each runner runnersbench measured on the system picked, of the
 * providers the filters leave, the fastest Redis build first unless the query says; a column's
 * best number drawn selected. Then the providers it hasn't measured there, quietly, by name. The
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
}: {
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
}) {
  const { rows, unmeasured } = benchRowsOf(system, shown);
  const all = benchRowsOf(system, runners).rows.length;
  const ordered = benchInOrder(rows, order);
  const best = bestByColumn(ordered);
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
          {filtered ? `${rows.length} of ${all} runners measured` : `${all} runners measured`}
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
        <Table containerClassName={scrollFrame}>
          <TableHeader className={stickyHead}>
            <TableRow className="hover:bg-transparent">
              <SortHead
                {...head('name')}
                name="Provider"
                className={cn(stickyFirst, 'z-30 bg-card pl-3')}
              />
              <TableHead className="align-bottom">
                <span className="inline-flex h-9 items-center">Runner</span>
              </TableHead>
              {benchColumns.map((column) => (
                <SortHead
                  key={column.key}
                  {...head(column.key)}
                  name={column.name}
                  className="px-3 text-right last:pr-4"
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
      )}
    </TableCard>
  );
}
