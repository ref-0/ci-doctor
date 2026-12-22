import {
  Card,
  Collapsible,
  CollapsibleChevron,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@ref0/ui';
import { cn } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { Info } from '../info';

interface ReportCardProps {
  /** The heading's id, which names the section for a screen reader. */
  readonly id: string;
  readonly title: ReactNode;
  /** What the section shows, behind the information button, which `about` names for a screen reader. */
  readonly description?: ReactNode;
  readonly about?: string;
  readonly action?: ReactNode;
  readonly className?: string;
  /** Whether the section starts open; it does unless a page says otherwise. */
  readonly defaultOpen?: boolean;
  readonly children: ReactNode;
}

/**
 * One section of a report, as a card: a title bar naming it in a few words, an information button
 * beside the title that opens what it shows, an action on the bar's right if it has one, under the
 * title on a narrow screen, then the section. Pressing the title folds the section away and opens
 * it again; it starts open unless `defaultOpen` is false.
 */
export function ReportCard({
  id,
  title,
  description,
  about = 'About this section',
  action,
  className,
  defaultOpen = true,
  children,
}: ReportCardProps) {
  return (
    <Collapsible
      defaultOpen={defaultOpen}
      render={
        <Card
          render={<section aria-labelledby={id} />}
          className={cn('min-w-0 gap-0 py-0', className)}
        />
      }
    >
      <div className="flex flex-col gap-3 border-b border-transparent bg-muted/60 px-(--card-spacing) py-3.5 has-data-panel-open:border-border md:flex-row md:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-1">
          <h2 id={id} className="min-w-0 text-h4">
            <CollapsibleTrigger className="-mx-1 flex items-center gap-2 rounded-sm px-1 text-left outline-none hover:text-foreground/80 focus-visible:outline-[1.5px] focus-visible:outline-ring focus-visible:outline-solid">
              <CollapsibleChevron side="start" />
              {title}
            </CollapsibleTrigger>
          </h2>
          {description !== undefined && <Info label={about}>{description}</Info>}
        </div>
        {action !== undefined && <div className="shrink-0 pl-5 md:pl-0">{action}</div>}
      </div>
      <CollapsibleContent>
        <div className="flex flex-col gap-5 px-(--card-spacing) py-5">{children}</div>
      </CollapsibleContent>
    </Collapsible>
  );
}
