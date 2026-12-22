import { Fragment, type ReactNode } from 'react';

import { CopyButton } from '@ref0/ui';

import { Fold } from './fold';

export interface PromptBlockProps {
  /** The prompt, whole: what shows, wrapped, and what Copy takes. */
  readonly prompt: string;
  /** What the bar calls it: "Prompt", or "Prompt · includes this report" on a report. */
  readonly name?: string;
  /** A control in the bar, left of Copy, such as the agent the prompt is written for. */
  readonly picker?: ReactNode;
  /** What Copy says it does, for a screen reader: "Copy the prompt", or "Copy the command". */
  readonly copyLabel?: string;
  /** Whether a long prompt shows its first lines only, under a scrim with Show more. */
  readonly fold?: boolean;
}

/**
 * Whether a line may break at the slash between two pieces of a word: between two names, as in
 * `ref-0/ci-doctor`, but not inside `https://` or after the slash that starts `/reload-plugins`.
 */
const breaksAfter = (before: string, after: string) => /[a-z0-9]$/i.test(before) && after !== '';

interface PromptProps {
  readonly prompt: string;
}

/**
 * The prompt's words, set to break only at its spaces and at a slash between names: a browser would also break
 * after a hyphen, which splits `ci-doctor@ref0` into what reads as two commands. Each piece between
 * those holds together; `<wbr>` adds no character, so a selection copies the prompt as it is. Its
 * own line breaks stay, as a report's lines do.
 */
function Wrapped({ prompt }: PromptProps) {
  return prompt.split('\n').map((line, l) => (
    <Fragment key={l}>
      {l > 0 && '\n'}
      <WrappedLine line={line} />
    </Fragment>
  ));
}

interface WrappedLineProps {
  readonly line: string;
}

/** One line of the prompt, set to break as `Wrapped` says. */
function WrappedLine({ line }: WrappedLineProps) {
  return line.split(' ').map((word, w) => (
    <Fragment key={w}>
      {w > 0 && ' '}
      {word.split('/').map((piece, p, pieces) => (
        <Fragment key={p}>
          {p > 0 && '/'}
          {p > 0 && breaksAfter(pieces[p - 1] ?? '', piece) && <wbr />}
          <span className="whitespace-nowrap">{piece}</span>
        </Fragment>
      ))}
    </Fragment>
  ));
}

/** The prompt in mono, wrapped as `Wrapped` says. */
function Body({ prompt }: PromptProps) {
  return (
    <pre className="m-0 px-4 py-4 font-mono text-mono-s whitespace-pre-wrap sm:px-5 sm:text-mono-m">
      <code>
        <Wrapped prompt={prompt} />
      </code>
    </pre>
  );
}

/**
 * A prompt for someone's coding agent, or a command for their terminal, as a clear code block: a
 * bar naming it, with its picker, if any, and Copy, over the
 * prompt in mono, shown whole and wrapped at its spaces and slashes, so it reads before it's pasted.
 * Folded, a long prompt shows its first lines under a scrim with Show more; one that fits shows whole. Its
 * surface is `CodeSnippet`'s, its edge a border rather than an inset ring so the scrim stays inside it; a prompt has no file or line numbers, and wraps where code scrolls.
 */
export function PromptBlock({
  prompt,
  name = 'Prompt',
  picker,
  copyLabel = 'Copy prompt',
  fold = false,
}: PromptBlockProps) {
  return (
    <figure className="m-0 flex min-w-0 flex-col overflow-hidden rounded-md border border-border bg-card">
      <figcaption className="flex min-h-12 items-center justify-between gap-4 border-b py-2 pr-2.5 pl-4 sm:pl-5">
        <span className="text-body-s text-muted-foreground">{name}</span>
        <span className="flex min-w-0 items-center gap-2">
          {picker}
          <CopyButton value={prompt} variant="outline" size="sm" label={copyLabel}>
            Copy
          </CopyButton>
        </span>
      </figcaption>
      {fold ? (
        <Fold height="max-h-64" className="pb-3">
          <Body prompt={prompt} />
        </Fold>
      ) : (
        <Body prompt={prompt} />
      )}
    </figure>
  );
}
