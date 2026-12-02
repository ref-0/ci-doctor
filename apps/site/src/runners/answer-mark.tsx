import { CheckIcon, CloseIcon } from '@ref0/ui/icons';

import type { Answer } from './runners';

/** An answer's words, for a screen reader and for the ones a table spells out. */
export const answerWords: Readonly<Record<Answer, string>> = {
  yes: 'Yes',
  no: 'No',
  soon: 'Soon',
  cap: 'Cap',
  alert: 'Alert',
  unknown: 'Not stated',
};

/**
 * One answer in a cell: a tick for yes, in ink, so a row's ticks read across; a cross for no; a
 * faint dot where the provider's pages don't say, which isn't a no; and the word for the rest, in
 * the system's mono.
 */
export function AnswerMark({ answer }: { readonly answer: Answer }) {
  if (answer === 'yes')
    return (
      <span className="inline-flex align-middle text-foreground">
        <CheckIcon aria-hidden="true" className="size-4" />
        <span className="sr-only">{answerWords.yes}</span>
      </span>
    );

  if (answer === 'no')
    return (
      <span className="inline-flex align-middle text-muted-foreground/70">
        <CloseIcon aria-hidden="true" className="size-3.5" />
        <span className="sr-only">{answerWords.no}</span>
      </span>
    );

  if (answer === 'unknown')
    return (
      <span className="text-muted-foreground/50">
        <span aria-hidden>·</span>
        <span className="sr-only">{answerWords.unknown}</span>
      </span>
    );

  return (
    <span className={answer === 'cap' ? 'text-foreground' : 'text-muted-foreground'}>
      {answerWords[answer].toLowerCase()}
    </span>
  );
}
