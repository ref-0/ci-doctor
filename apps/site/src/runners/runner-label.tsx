import { Tooltip, TooltipContent, TooltipTrigger } from '@ref0/ui';
import { CheckIcon, CopyIcon } from '@ref0/ui/icons';
import { useCopyFeedback } from '@ref0/ui/hooks';
import { cn } from '@ref0/ui/lib';
import { Fragment } from 'react';

/**
 * A runner's `runs-on` label, such as `blacksmith-4vcpu-ubuntu-2404`, as the system's words: mono,
 * on the inset well, breaking only after a hyphen, so a narrow column never splits `2404`. A press
 * on its button copies it. `oneLine` keeps it to a line, cut short with an ellipsis where it
 * doesn't fit, and whole in a hint on hover, for a table's row.
 */
export function RunnerLabel({
  label,
  oneLine = false,
  className,
}: {
  readonly label: string;
  readonly oneLine?: boolean;
  readonly className?: string;
}) {
  const { copied, runCopy } = useCopyFeedback(1500);
  const parts = label.split('-');

  return (
    <span
      className={cn(
        'inline-flex max-w-full items-start gap-0.5 rounded-sm bg-muted py-0.5 pr-0.5 pl-1.5 inset-ring inset-ring-border',
        className,
      )}
    >
      {oneLine ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <code className="min-w-0 truncate py-px font-mono text-mono-s text-foreground" />
            }
          >
            {label}
          </TooltipTrigger>
          <TooltipContent className="font-mono">{label}</TooltipContent>
        </Tooltip>
      ) : (
        <code className="min-w-0 py-px font-mono text-mono-s text-foreground [overflow-wrap:normal]">
          {parts.map((part, at) => (
            <Fragment key={at}>
              {at > 0 && (
                <>
                  -<wbr />
                </>
              )}
              {part}
            </Fragment>
          ))}
        </code>
      )}
      <button
        type="button"
        aria-label={copied ? `Copied ${label}` : `Copy ${label}`}
        onClick={() => void runCopy(() => navigator.clipboard.writeText(label))}
        className="flex size-5 shrink-0 items-center justify-center rounded-xs text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-visible:outline-[1.5px] focus-visible:outline-ring focus-visible:outline-solid"
      >
        {copied ? (
          <CheckIcon aria-hidden="true" className="size-3.5 text-done" />
        ) : (
          <CopyIcon aria-hidden="true" className="size-3.5" />
        )}
      </button>
    </span>
  );
}
