import { Link, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ref0/ui';
import { cn, countOf } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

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
import { COMPARED_VCPUS, SYSTEMS } from './catalogue';
import { RunnerMark } from './runner-mark';
import {
  answerTo,
  billedWords,
  needGroups,
  needs,
  perMinuteWords,
  type Runner,
  type RunnersRead,
  systemWords,
} from './runners';
import { AnswerMark } from './answer-mark';

const dash = <span className="text-muted-foreground/60">–</span>;

/** The place of the best of a row's numbers, or none where fewer than two have one or they tie. */
export const bestOf = (
  values: ReadonlyArray<number | null>,
  better: 'higher' | 'lower',
): number | undefined => {
  const had = values.flatMap((value) => (value === null ? [] : [value]));
  if (had.length < 2) return undefined;

  const best = better === 'higher' ? Math.max(...had) : Math.min(...had);
  if (had.filter((value) => value === best).length > 1) return undefined;

  return values.indexOf(best);
};

/** A group's name across the table, over its rows. */
function Group({ span, children }: { readonly span: number; readonly children: ReactNode }) {
  return (
    <TableRow className="border-b-0 hover:bg-transparent">
      <th
        colSpan={span}
        scope="colgroup"
        className="px-3 pt-6 pb-1 text-left font-mono text-label font-normal text-muted-foreground uppercase"
      >
        {children}
      </th>
    </TableRow>
  );
}

/** One row: what it's of, then a cell a provider. */
function Row({
  name,
  cells,
  mono = false,
}: {
  readonly name: ReactNode;
  readonly cells: ReadonlyArray<ReactNode>;
  readonly mono?: boolean;
}) {
  return (
    <TableRow>
      <th scope="row" className="px-3 py-2.5 text-left font-normal">
        {name}
      </th>
      {cells.map((cell, at) => (
        <TableCell
          key={at}
          className={cn('whitespace-normal', mono && 'font-mono text-mono-s tabular-nums')}
        >
          {cell}
        </TableCell>
      ))}
    </TableRow>
  );
}

/** A row of numbers, the best of them in ink and the rest quieter. */
function Numbers({
  name,
  values,
  better,
  words,
  ranked = true,
}: {
  readonly name: ReactNode;
  readonly values: ReadonlyArray<number | null>;
  readonly better: 'higher' | 'lower';
  readonly words: (value: number) => string;
  /** False where the numbers aren't of like things, so none is the best. */
  readonly ranked?: boolean;
}) {
  const best = ranked ? bestOf(values, better) : undefined;

  return (
    <Row
      mono
      name={name}
      cells={values.map((value, at) =>
        value === null ? (
          dash
        ) : (
          <span
            className={cn(
              at === best && 'font-medium text-foreground',
              ranked && at !== best && 'text-muted-foreground',
            )}
          >
            {words(value)}
          </span>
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

/**
 * The picked providers side by side, a column each: what 4 vCPUs cost on each system and how a job
 * is billed, every answer, what runnersbench measured, and the scored repos on it. The best of a
 * row of numbers is in ink.
 */
export function Compared({
  picked,
  counts,
}: {
  readonly picked: ReadonlyArray<Runner>;
  readonly counts: RunnersRead['counts'];
}) {
  const span = picked.length + 1;
  const runs = picked.map(measuredFor);
  const kinds = new Set(
    runs.flatMap((each) => (each === undefined ? [] : [`${each.system} ${each.vcpus}`])),
  );
  const alike = kinds.size <= 1;

  return (
    <section aria-labelledby="compared" className="flex flex-col gap-3">
      <h2 id="compared" className="sr-only">
        Side by side
      </h2>
      <Table className="table-fixed" style={{ minWidth: `${13 + picked.length * 9.5}rem` }}>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-[13rem]">
              <span className="sr-only">What</span>
            </TableHead>
            {picked.map((runner) => (
              <TableHead key={runner.id} className="tracking-normal normal-case">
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
          <Group span={span}>{COMPARED_VCPUS} vCPUs, a minute at list price</Group>
          {SYSTEMS.filter((system) => system !== 'macos').map((system) => (
            <Numbers
              key={system}
              name={systemWords[system]}
              values={picked.map((runner) => runner.at4[system])}
              better="lower"
              words={perMinuteWords}
            />
          ))}
          <Row
            name="macOS, its lowest price"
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
          <Row name="A job is billed" cells={picked.map((runner) => billedWords(runner) ?? dash)} />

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
                  name={need.words}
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
                <span key={each.label}>
                  <span className="block font-mono text-mono-s break-all">{each.label}</span>
                  <span className="block text-body-s text-muted-foreground">
                    {systemOf(each)}, {countOf(each.vcpus, 'vCPU', 'vCPUs')}
                  </span>
                </span>
              ),
            )}
          />
          {shownMetrics.map((metric) => (
            <Numbers
              key={metric.key}
              name={
                <>
                  {metric.name}
                  <span className="text-muted-foreground">, {metric.unit}</span>
                </>
              }
              values={runs.map((each) => (each === undefined ? null : medianOf(each, metric.key)))}
              better={metric.better}
              words={medianWords}
              ranked={alike}
            />
          ))}
          <Numbers
            name="That Redis build, at list price"
            values={runs.map((each) => (each === undefined ? null : buildUsd(each)))}
            better="lower"
            words={perMinuteWords}
            ranked={alike}
          />

          <Group span={span}>On ci-doctor</Group>
          <Numbers
            name="Scored repos on it"
            values={picked.map((runner) => counts[runner.name] ?? 0)}
            better="higher"
            words={String}
          />
        </TableBody>
      </Table>
      <p className="max-w-[44rem] text-body-s text-muted-foreground">
        The best of a row&rsquo;s numbers is in ink, where they&rsquo;re of like things. Prices are
        list prices in US dollars, without a plan&rsquo;s included minutes, a discount or a monthly
        fee. The measurements are <Link href={BENCH.site}>{BENCH.name}</Link>&rsquo;s, not
        ci-doctor&rsquo;s: the median of a few runs of the same jobs on each runner, as of{' '}
        <time dateTime={BENCH.generatedOn}>{dateWords(BENCH.generatedOn)}</time>, so how each did
        then.
        {!alike &&
          ' The runners measured here aren’t all the same system and size, so none of their rows names a best.'}{' '}
        A dash is a price a provider doesn&rsquo;t list or a job that wasn&rsquo;t measured, and a
        dot an answer its pages don&rsquo;t give.
      </p>
    </section>
  );
}
