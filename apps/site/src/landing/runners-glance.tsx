import {
  Link,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@ref0/ui';
import { cn } from '@ref0/ui/lib';

import { dateWords } from '../reports/report-words';
import { BENCH, medianWords } from '../runners/bench/bench';
import { SizeOf } from '../runners/bench/bench-card';
import { type Fastest, glanceOf } from '../runners/glance';
import { ProviderCell } from '../runners/provider-cell';
import { RunnerMark } from '../runners/runner-mark';
import { perMinuteWords, runners } from '../runners/runners';
import { TableCard } from '../runners/table-card';

/** How many of the fastest runners the glance lists. */
const SHOWN = 5;

const glance = glanceOf(SHOWN);

interface FastLineProps {
  readonly each: Fastest;
  readonly quiet?: boolean;
}

/**
 * One runner's row: its provider and size, its Redis build and its list price a minute. `quiet`
 * draws it in the muted ink, named the Baseline: GitHub's own, under the fastest.
 */
function FastLine({ each, quiet = false }: FastLineProps) {
  const { row, seconds } = each;

  return (
    <TableRow className={cn('group/row', quiet && 'text-muted-foreground')}>
      <ProviderCell
        runner={row.runner}
        quiet={quiet}
        beside={
          quiet ? <span className="text-caption text-muted-foreground">Baseline</span> : undefined
        }
        detail={<SizeOf measured={row.measured} />}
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
 * The Runners pages at a glance, on the home page: every provider's mark, each leading to its page;
 * and the x64 Linux runners runnersbench measured building Redis fastest, with GitHub's own under
 * them to set them against, credited, leading to the Benchmarks tab.
 */
export function RunnersGlance() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
      <ul
        aria-label="Providers"
        className="m-0 grid list-none grid-cols-9 content-start gap-1.5 p-0 lg:grid-cols-7"
      >
        {runners.map((runner) => (
          <li key={runner.id}>
            <Tooltip>
              <TooltipTrigger
                render={
                  <a
                    href={`/runners/${runner.id}`}
                    aria-label={runner.name}
                    className="flex aspect-square items-center justify-center rounded-lg outline-none hover:bg-accent focus-visible:outline-[1.5px] focus-visible:outline-ring focus-visible:outline-solid"
                  />
                }
              >
                <RunnerMark id={runner.id} size="page" className="size-4/5" />
              </TooltipTrigger>
              <TooltipContent>{runner.name}</TooltipContent>
            </Tooltip>
          </li>
        ))}
      </ul>
      <TableCard
        id="fastest"
        title="Fastest builds"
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
              <TableHead className="px-3 text-right">Time</TableHead>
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
