import { Link, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ref0/ui';
import { cn, countOf } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { Info } from '../info';
import { dateWords } from '../reports/report-words';
import {
  BENCH,
  buildUsd,
  type Measured,
  measuredOf,
  medianOf,
  medianWords,
  shownMetrics,
} from './bench/bench';
import { BuildCostAbout, MetricAbout } from './bench/build-about';
import { COMPARED_VCPUS, SYSTEMS } from './catalogue';
import { RunnerMark } from './runner-mark';
import {
  answerTo,
  billedWords,
  needGroups,
  needs,
  bestOf,
  perMinuteWords,
  type Runner,
  type RunnersRead,
  systemWords,
} from './runners';
import { AnswerLegend, AnswerMark } from './answer-mark';
import { RunnerLabel } from './runner-label';
import { bestCell, stickyFirst, stickyFrame, stickyHead, TableCard } from './table-card';

const dash = <span className="text-muted-foreground/60">–</span>;

/** The column of row names: held at the left, on the inset ground, in ink, so a row reads from its name. */
const nameCell = cn(
  stickyFirst,
  'w-[9.5rem] border-r bg-muted px-3 py-2.5 text-left align-top font-medium text-foreground sm:w-[13rem]',
);

interface GroupProps {
  readonly span: number;
  readonly children: ReactNode;
}

/** A group's name across the table, over its rows, its words held at the left as the table scrolls. */
function Group({ span, children }: GroupProps) {
  return (
    <TableRow className="border-b-0 hover:bg-transparent">
      <th
        colSpan={span}
        scope="colgroup"
        className="p-0 pt-6 text-left font-mono text-label font-normal text-muted-foreground uppercase"
      >
        <span className="sticky left-0 inline-block px-3 pb-1.5">{children}</span>
      </th>
    </TableRow>
  );
}

interface RowProps {
  readonly name: ReactNode;
  readonly cells: ReadonlyArray<ReactNode>;
  readonly mono?: boolean;
  readonly best?: number | undefined;
}

/** One row: what it's of, then a cell a provider, the best of them drawn selected where there's one. */
function Row({ name, cells, mono = false, best }: RowProps) {
  return (
    <TableRow className="hover:bg-transparent">
      <th scope="row" className={nameCell}>
        {name}
      </th>
      {cells.map((cell, at) => (
        <TableCell
          key={at}
          data-selected={at === best ? '' : undefined}
          className={cn(
            'align-top whitespace-normal',
            mono && 'font-mono text-mono-s tabular-nums',
            at === best && bestCell,
          )}
        >
          {cell}
        </TableCell>
      ))}
    </TableRow>
  );
}

interface NamedProps {
  readonly name: string;
  readonly unit?: string;
  readonly about: ReactNode;
}

/** A row's name with what it is behind an information button, the unit quiet after the name. */
function Named({ name, unit, about }: NamedProps) {
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1">
      <span>
        {name}
        {unit !== undefined && <span className="font-normal text-muted-foreground">, {unit}</span>}
      </span>
      <Info label={`About ${name}`} className="font-normal">
        {about}
      </Info>
    </span>
  );
}

interface BarProps {
  readonly share: number;
  readonly best: boolean;
}

/**
 * A cell's number as a bar under it, on the row's scale, the largest the full width: the best in
 * the site's blue, the rest in gray. For the eye only: the number above says the same.
 */
function Bar({ share, best }: BarProps) {
  return (
    <span aria-hidden className="mt-1.5 block h-1.5 max-w-32 rounded-full bg-muted">
      <span
        className={cn('block h-full rounded-full', best ? 'bg-primary' : 'bg-foreground/30')}
        style={{ width: `${Math.max(2, share * 100).toFixed(1)}%` }}
      />
    </span>
  );
}

interface NumbersProps {
  readonly name: ReactNode;
  readonly values: ReadonlyArray<number | null>;
  readonly better: 'higher' | 'lower';
  readonly words: (value: number) => string;
  /** False where the numbers aren't of like things, so none is the best. */
  readonly ranked?: boolean;
  readonly bars?: boolean;
}

/**
 * A row of numbers, its best cell drawn selected and said "best" to a screen reader; with `bars`,
 * each number over a bar on the row's scale.
 */
function Numbers({ name, values, better, words, ranked = true, bars = false }: NumbersProps) {
  const best = ranked ? bestOf(values, better) : undefined;
  const most = Math.max(0, ...values.map((value) => value ?? 0));

  return (
    <Row
      mono
      name={name}
      best={best}
      cells={values.map((value, at) =>
        value === null ? (
          dash
        ) : (
          <>
            {words(value)}
            {at === best && <span className="sr-only"> best</span>}
            {bars && most > 0 && <Bar share={value / most} best={at === best} />}
          </>
        ),
      )}
    />
  );
}

/**
 * A provider's lowest macOS list price, with what it's for, since no two providers size a Mac alike:
 * its cheapest runner of a size, or its rate where it prices by the vCPU.
 */
const cheapestMac = (runner: Runner) => {
  const lines = runner.prices.flatMap(({ system, usd, size, vcpus }) =>
    system === 'macos' && usd !== null ? [{ usd, size, sized: vcpus !== undefined }] : [],
  );
  const sized = lines.filter((line) => line.sized);

  return (sized.length > 0 ? sized : lines).toSorted((a, b) => a.usd - b.usd)[0];
};

/** The system a measured runner is, in the words the prices use. */
const systemOf = ({ system }: Measured) => {
  const known = SYSTEMS.find((each) => each === system);

  return known === undefined ? system : systemWords[known];
};

/** The x64 Linux runner runnersbench measured of each provider, or its arm64 one where that's all it has. */
const measuredFor = (runner: Runner): Measured | undefined => {
  const [first] = measuredOf(runner.id).filter(({ system }) => system !== 'macos');

  return first;
};

interface ComparedProps {
  readonly picked: ReadonlyArray<Runner>;
  readonly counts: RunnersRead['counts'];
}

/**
 * The picked providers side by side, in a card, a column each under a head that holds as the page
 * scrolls: what 4 vCPUs cost on each system and how a job is billed, every answer, what
 * runnersbench measured, and the scored repos on it. The best of a row of numbers is drawn as a
 * selected cell, and the row names hold at the left on the inset ground.
 */
export function Compared({ picked, counts }: ComparedProps) {
  const span = picked.length + 1;
  const runs = picked.map(measuredFor);
  const kinds = new Set(
    runs.flatMap((each) => (each === undefined ? [] : [`${each.system} ${each.vcpus}`])),
  );
  const alike = kinds.size <= 1;

  return (
    <TableCard
      id="compared"
      title="Side by side"
      footer={
        <>
          <AnswerLegend />
          <p>
            Best value in each row is highlighted
            {alike ? '' : ' (omitted when comparing runners of different platforms or sizes)'}. List
            prices are per minute in USD, before free minutes or discounts; a dash means not listed
            or not measured.
          </p>
          <p>
            Benchmarks by <Link href={BENCH.site}>{BENCH.name}</Link>, not ci-doctor: median of a
            few runs per runner, as of{' '}
            <time dateTime={BENCH.generatedOn}>{dateWords(BENCH.generatedOn)}</time>.
          </p>
        </>
      }
    >
      <Table
        containerClassName={stickyFrame}
        className="table-fixed"
        style={{ minWidth: `${9.5 + picked.length * 9.5}rem` }}
      >
        <TableHeader className={stickyHead}>
          <TableRow className="hover:bg-transparent">
            <TableHead
              className={cn(stickyFirst, 'z-30 w-[9.5rem] border-r bg-muted sm:w-[13rem]')}
            >
              <span className="sr-only">Feature</span>
            </TableHead>
            {picked.map((runner) => (
              <TableHead key={runner.id} className="h-12 bg-card tracking-normal normal-case">
                <a
                  href={`/runners/${runner.id}`}
                  className="group/name flex w-fit items-center gap-2.5 font-sans text-body-m font-medium text-foreground"
                >
                  <RunnerMark id={runner.id} />
                  <span className="underline-offset-[0.15em] group-hover/name:underline">
                    {runner.name}
                  </span>
                </a>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          <Group span={span}>Pricing (USD/min) &amp; billing</Group>
          {SYSTEMS.filter((system) => system !== 'macos').map((system) => (
            <Numbers
              key={system}
              name={`${systemWords[system]} (${COMPARED_VCPUS} vCPUs)`}
              values={picked.map((runner) => runner.at4[system])}
              better="lower"
              words={perMinuteWords}
            />
          ))}
          <Row
            name="macOS (lowest)"
            cells={picked.map((runner) => {
              const line = cheapestMac(runner);

              return line === undefined ? (
                dash
              ) : (
                <span key={runner.id} className="font-mono text-mono-s tabular-nums">
                  {perMinuteWords(line.usd)}{' '}
                  <span className="font-sans text-body-s text-muted-foreground">{line.size}</span>
                </span>
              );
            })}
          />
          <Row name="Billing" cells={picked.map((runner) => billedWords(runner) ?? dash)} />

          {needGroups.flatMap(({ key, words }) => {
            const rows = needs.filter((need) => need.group === key && need.key !== 'second');
            if (rows.length === 0) return [];

            return [
              <Group key={key} span={span}>
                {words}
              </Group>,
              ...rows.map((need) => (
                <Row
                  key={need.key}
                  name={need.key === 'cap' ? 'Spend limit' : need.words}
                  cells={picked.map((runner) => (
                    <AnswerMark key={runner.id} answer={answerTo(runner, need.key)} />
                  ))}
                />
              )),
            ];
          })}

          <Group span={span}>Measured by {BENCH.name}</Group>
          <Row
            name="Runner"
            cells={runs.map((each) =>
              each === undefined ? (
                <span className="text-muted-foreground">Not measured</span>
              ) : (
                <span key={each.label} className="flex flex-col items-start gap-1.5">
                  <span className="text-body-s">
                    {systemOf(each)}, {countOf(each.vcpus, 'vCPU', 'vCPUs')}
                  </span>
                  <RunnerLabel label={each.label} />
                </span>
              ),
            )}
          />
          {shownMetrics.map((metric) => (
            <Numbers
              key={metric.key}
              name={
                <Named
                  name={metric.name}
                  unit={metric.unit}
                  about={<MetricAbout metric={metric} />}
                />
              }
              values={runs.map((each) => (each === undefined ? null : medianOf(each, metric.key)))}
              better={metric.better}
              words={medianWords}
              ranked={alike}
              bars
            />
          ))}
          <Numbers
            name={<Named name="Build cost (list)" about={<BuildCostAbout />} />}
            values={runs.map((each) => (each === undefined ? null : buildUsd(each)))}
            better="lower"
            words={perMinuteWords}
            ranked={alike}
            bars
          />

          <Group span={span}>On ci-doctor</Group>
          <Numbers
            name="Scored repos"
            values={picked.map((runner) => counts[runner.name] ?? 0)}
            better="higher"
            words={String}
          />
        </TableBody>
      </Table>
    </TableCard>
  );
}
