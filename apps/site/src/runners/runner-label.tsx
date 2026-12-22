import { CheckIcon, CopyIcon } from '@ref0/ui/icons';
import { useCopyFeedback } from '@ref0/ui/hooks';
import { cn } from '@ref0/ui/lib';
import { Fragment } from 'react';

interface RunnerLabelProps {
  readonly label: string;
  readonly className?: string;
}

/**
 * A runner's `runs-on` label, such as `blacksmith-4vcpu-ubuntu-2404`, as the system's words: mono,
 * on the inset well, breaking only after a hyphen, so a narrow column never splits `2404`. A press
 * on its button copies it.
 */
export function RunnerLabel({ label, className }: RunnerLabelProps) {
  const { copied, runCopy } = useCopyFeedback(1500);
  const parts = label.split('-');

  return (
    <span
      className={cn(
        'inline-flex max-w-full items-start gap-0.5 rounded-sm bg-muted py-0.5 pr-0.5 pl-1.5 inset-ring inset-ring-border',
        className,
      )}
    >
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
