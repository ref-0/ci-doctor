import { Button, Popover, PopoverContent, PopoverTrigger } from '@ref0/ui';
import { InfoIcon } from '@ref0/ui/icons';
import type { ReactNode } from 'react';

interface InfoProps {
  readonly label: string;
  readonly className?: string;
  readonly children: ReactNode;
}

/**
 * More about what it sits beside, a press away: a small information button that opens a popover
 * with the words. It pulls in by the space round its mark, so the gap beside it is the one its row sets. `label` names the button for a screen reader, such as "About Cost".
 */
export function Info({ label, className, children }: InfoProps) {
  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={label}
            className={`-ml-1 shrink-0 text-muted-foreground hover:text-foreground ${className ?? ''}`}
          />
        }
      >
        <InfoIcon />
      </PopoverTrigger>
      <PopoverContent aria-label={label} className="w-72 gap-2 p-3 text-body-s">
        {children}
      </PopoverContent>
    </Popover>
  );
}
