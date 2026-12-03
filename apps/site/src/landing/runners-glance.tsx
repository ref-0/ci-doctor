import { Link, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ref0/ui';
import { cn, countOf } from '@ref0/ui/lib';

import { InsetTile, TileLabel } from '../inset-tile';
import { dateWords } from '../reports/report-words';
import { BENCH, medianWords } from '../runners/bench/bench';
import { LabelOf } from '../runners/bench/bench-card';
import { type Fastest, glanceOf } from '../runners/glance';
import { ProviderCell } from '../runners/provider-cell';
import { RunnerMark } from '../runners/runner-mark';
import { perMinuteWords, runners } from '../runners/runners';
import { TableCard } from '../runners/table-card';

/** How many of the fastest runners the glance lists. */
const SHOWN = 5;

const glance = glanceOf(SHOWN);

/** One key number of the Runners pages, on an inset tile: what it's of, then the number. */
function KeyNumber({
  label,
  value,
  className,
}: {
  readonly label: string;
  readonly value: string;
  readonly className?: string;
}) {
  return (
    <InsetTile className={cn('flex flex-col gap-1.5 p-3.5', className)}>
      <TileLabel>{label}</TileLabel>
      <span className="font-mono text-h4 tabular-nums">{value}</span>
    </InsetTile>
  );
}

/**
 * One runner's row: its provider and label, its Redis build and its list price a minute. `quiet`
 * draws it in the muted ink, named the Baseline: GitHub's own, under the fastest.
 */
function FastLine({ each, quiet = false }: { readonly each: Fastest; readonly quiet?: boolean }) {
  const { row, seconds } = each;

  return (
    <TableRow className={cn('group/row', quiet && 'text-muted-foreground')}>
      <ProviderCell
        runner={row.runner}
        quiet={quiet}
        beside={
          quiet ? <span className="text-caption text-muted-foreground">Baseline</span> : undefined
        }
        detail={<LabelOf measured={row.measured} />}
      />
      <TableCell className="px-3 py-1.5 text-right font-mono text-mono-s tabular-nums">
        {medianWords(seconds)} s
      </TableCell>
      <TableCell className="py-1.5 pr-4 pl-3 text-right font-mono text-mono-s tabular-nums">
        {row.price === null ? '–' : perMinuteWords(row.price)}
      </TableCell>
    </TableRow>
  );
}

/**
 * The Runners pages at a glance, on the home page: what they hold, as three numbers and every
 * provider's mark, each leading to its page; and the x64 Linux runners runnersbench measured
 * building Redis fastest, with GitHub's own under them to set them against, credited, leading to
 * the Benchmarks tab.
 */
export function RunnersGlance() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
      <div className="flex flex-col gap-3">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2">
          <KeyNumber label="Providers" value={String(glance.providers)} />
          <KeyNumber label="Benchmarked" value={countOf(glance.measured, 'runner', 'runners')} />
          <KeyNumber
            className="col-span-2 sm:col-span-1 lg:col-span-2"
            label="4-vCPU Linux x64, $/min"
            value={`${perMinuteWords(glance.cheapest)}–${perMinuteWords(glance.dearest).slice(1)}`}
          />
        </div>
        <ul aria-label="Providers" className="m-0 flex list-none flex-wrap gap-1.5 p-0 pt-2">
          {runners.map((runner) => (
            <li key={runner.id}>
              <a
                href={`/runners/${runner.id}`}
                aria-label={runner.name}
                className="flex size-8 items-center justify-center rounded-md outline-none hover:bg-accent focus-visible:outline-[1.5px] focus-visible:outline-ring focus-visible:outline-solid"
              >
                <RunnerMark id={runner.id} />
              </a>
            </li>
          ))}
        </ul>
      </div>
      <TableCard
        id="fastest"
        title="Fastest Redis builds"
        action={<Link href="/runners?tab=bench">All benchmarks</Link>}
        footer={
          <p>
            Linux x64, measured by <Link href={BENCH.site}>{BENCH.name}</Link> as of{' '}
            <time dateTime={BENCH.generatedOn}>{dateWords(BENCH.generatedOn)}</time>.
          </p>
        }
      >
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-3">Runner</TableHead>
              <TableHead className="px-3 text-right">Build time</TableHead>
              <TableHead className="pr-4 pl-3 text-right">$/min</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {glance.fastest.map((each) => (
              <FastLine key={each.row.measured.label} each={each} />
            ))}
            {glance.github !== undefined && <FastLine each={glance.github} quiet />}
          </TableBody>
        </Table>
      </TableCard>
    </div>
  );
}
