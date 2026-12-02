import { Link, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ref0/ui';
import { countOf } from '@ref0/ui/lib';

import { dateWords } from '../../reports/report-words';
import { perMinuteWords, type Runner, systemWords } from '../runners';
import {
  againstGithub,
  BENCH,
  benchSystems,
  buildUsd,
  type Measured,
  measuredOf,
  medianOf,
  medianWords,
  type Metric,
  shownMetrics,
  timesWords,
} from './bench';

const dash = <span className="text-muted-foreground/60">–</span>;

/** The system a measured runner is, in the words the prices use. */
const systemOf = ({ system }: Measured) => {
  const known = benchSystems.find((each) => each === system);

  return known === undefined ? system : systemWords[known];
};

/** One median, and beside it how it stands against GitHub's runner of the same system. */
function Median({ runner, metric }: { readonly runner: Measured; readonly metric: Metric }) {
  const value = medianOf(runner, metric.key);
  if (value === null) return dash;

  const times = againstGithub(runner, metric);

  return (
    <span className="inline-flex items-baseline gap-2">
      {medianWords(value)}
      {times !== null && (
        <span className="w-[2.75rem] text-left text-muted-foreground">{timesWords(times)}</span>
      )}
    </span>
  );
}

/**
 * What runnersbench measured of a provider: a column a runner, a row a median, each beside how many
 * times better than GitHub's own runner of the same system it is. The numbers are runnersbench's.
 */
export function MeasuredPart({ runner }: { readonly runner: Runner }) {
  const rows = measuredOf(runner.id);
  const [first] = rows;
  const own = runner.id === 'github';

  return (
    <section aria-labelledby="measured" className="flex flex-col gap-3">
      <h2 id="measured" className="text-h4">
        How it measured
      </h2>
      {first === undefined ? (
        <p className="max-w-[44rem] text-body-s text-muted-foreground">
          <Link href={BENCH.site}>{BENCH.name}</Link> runs the same jobs on each provider&rsquo;s
          runner. It hasn&rsquo;t measured {runner.name}.
        </p>
      ) : (
        <>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>
                  <span className="sr-only">Measure</span>
                </TableHead>
                {rows.map((each) => (
                  <TableHead key={each.label} className="text-right normal-case">
                    <span className="block font-mono text-mono-s tracking-normal text-foreground">
                      {each.label}
                    </span>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              <TableRow>
                <th scope="row" className="px-3 py-2.5 text-left font-normal">
                  Runner
                </th>
                {rows.map((each) => (
                  <TableCell
                    key={each.label}
                    className="text-right whitespace-normal text-muted-foreground"
                  >
                    {systemOf(each)}, {countOf(each.vcpus, 'vCPU', 'vCPUs')}
                    {each.cpu !== null && <span className="block text-body-s">{each.cpu}</span>}
                    {each.location !== null && (
                      <span className="block text-body-s">{each.location}</span>
                    )}
                  </TableCell>
                ))}
              </TableRow>
              {shownMetrics.map((metric) => (
                <TableRow key={metric.key}>
                  <th scope="row" className="px-3 py-2.5 text-left font-normal">
                    {metric.name}
                    <span className="text-muted-foreground">, {metric.unit}</span>
                  </th>
                  {rows.map((each) => (
                    <TableCell
                      key={each.label}
                      className="text-right font-mono text-mono-s tabular-nums"
                    >
                      <Median runner={each} metric={metric} />
                    </TableCell>
                  ))}
                </TableRow>
              ))}
              <TableRow>
                <th scope="row" className="px-3 py-2.5 text-left font-normal">
                  That Redis build, at list price
                </th>
                {rows.map((each) => {
                  const usd = buildUsd(each);

                  return (
                    <TableCell
                      key={each.label}
                      className="text-right font-mono text-mono-s tabular-nums"
                    >
                      {usd === null ? dash : perMinuteWords(usd)}
                    </TableCell>
                  );
                })}
              </TableRow>
            </TableBody>
          </Table>
          <p className="max-w-[44rem] text-body-s text-muted-foreground">
            Measured by <Link href={BENCH.site}>{BENCH.name}</Link>, not by ci-doctor: the median of{' '}
            {countOf(first.samples, 'run', 'runs')} of the same jobs on each runner, as of{' '}
            <time dateTime={BENCH.generatedOn}>{dateWords(BENCH.generatedOn)}</time>.
            {!own && (
              <>
                {' '}
                The figure beside each is against GitHub&rsquo;s own runner of the same system: 2×
                is twice as good, 0.5× half.
              </>
            )}{' '}
            A few runs on one day say how a runner did then, not how it always does. Every median is
            in <Link href="/runners.json">/runners.json</Link>.
          </p>
        </>
      )}
    </section>
  );
}
