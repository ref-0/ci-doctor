import { Link } from '@ref0/ui';

import { BENCH, type Metric } from './bench';

/** What a Build number measures, for the information button beside one. */
export function BuildAbout() {
  return (
    <>
      <p>
        How long the runner took to compile Redis from source with every core, the median of{' '}
        <Link href={BENCH.site}>{BENCH.name}</Link>’s runs. It stands in for a CPU-heavy build step:
        lower is faster.
      </p>
      <p className="text-muted-foreground">
        Your own build’s speed also depends on its cache, disk and how much of it runs in parallel.
      </p>
    </>
  );
}

interface MetricAboutProps {
  readonly metric: Metric;
}

/** What a measure is, behind the information button beside its name: Build's own words, or its meaning. */
export function MetricAbout({ metric }: MetricAboutProps) {
  if (metric.key === 'redisBuildSec') return <BuildAbout />;

  return (
    <p>
      {metric.means} {metric.better === 'lower' ? 'Lower' : 'Higher'} is better.
    </p>
  );
}

/** What a Build cost is, behind the information button beside one. */
export function BuildCostAbout() {
  return (
    <p>
      What the Build costs at the runner&rsquo;s list price, billed by the provider&rsquo;s
      increment. Lower is better.
    </p>
  );
}
