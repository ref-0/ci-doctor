import { ChevronLeftIcon } from '@ref0/ui/icons';

import { ExperimentalBadge } from '../experimental-badge';

/** The Scores page's top: the title, marked experimental, and what a score is. */
export function ScoresHeader() {
  return (
    <header className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-h2">Scores</h1>
        <ExperimentalBadge />
      </div>
      <p className="max-w-[44rem] text-body-m text-muted-foreground">
        CI scores out of 100 across speed, reliability and efficiency.
      </p>
    </header>
  );
}

interface ScoresPageHeaderProps {
  readonly title: string;
}

/**
 * The top of a page about scores, How it works or Findings, which the Scores page leads to: the
 * way back to Scores, then the page's title, marked experimental.
 */
export function ScoresPageHeader({ title }: ScoresPageHeaderProps) {
  return (
    <header className="flex flex-col gap-2">
      <a
        href="/scores"
        className="-ml-1 inline-flex w-fit items-center gap-1 rounded-sm px-1 text-body-s text-muted-foreground outline-none hover:text-foreground focus-visible:outline-[1.5px] focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
      >
        <ChevronLeftIcon aria-hidden="true" className="size-4" />
        Scores
      </a>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-h2">{title}</h1>
        <ExperimentalBadge />
      </div>
    </header>
  );
}
