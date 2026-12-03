import { Link } from '@ref0/ui';

import { BENCH } from './bench';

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
