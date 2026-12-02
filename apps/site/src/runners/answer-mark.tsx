import { CheckIcon, CloseIcon } from '@ref0/ui/icons';
import { cn } from '@ref0/ui/lib';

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
 * One answer in a cell: a tick for yes, in the done green, and a cross for no, in the conflict
 * red, so the two differ by shape as well as colour; a faint dot where the provider's pages don't
 * say, which isn't a no; and the word for the rest, in the system's mono. `spelled` writes the
 * word beside the tick or the cross, where a row has room.
 */
export function AnswerMark({
  answer,
  spelled = false,
}: {
  readonly answer: Answer;
  readonly spelled?: boolean;
}) {
  const word = spelled ? (
    <span className="font-sans text-body-s text-foreground">{answerWords[answer]}</span>
  ) : (
    <span className="sr-only">{answerWords[answer]}</span>
  );
  if (answer === 'yes')
    return (
      <span className="inline-flex items-center gap-1.5 align-middle">
        <CheckIcon aria-hidden="true" className="size-4 text-done" />
        {word}
      </span>
    );

  if (answer === 'no')
    return (
      <span className="inline-flex items-center gap-1.5 align-middle">
        <CloseIcon aria-hidden="true" className="size-3.5 text-destructive" />
        {word}
      </span>
    );

  if (answer === 'unknown')
    return spelled ? (
      <span className="inline-flex items-center gap-1.5 align-middle">
        <span aria-hidden="true" className="inline-flex w-4 justify-center text-faint">
          ·
        </span>
        <span className="font-sans text-body-s text-muted-foreground">Its pages don’t say</span>
      </span>
    ) : (
      <span className="text-faint">
        <span aria-hidden="true">·</span>
        <span className="sr-only">{answerWords.unknown}</span>
      </span>
    );

  return (
    <span
      className={cn(
        'font-mono text-mono-s',
        answer === 'cap' ? 'text-foreground' : 'text-muted-foreground',
      )}
    >
      {answerWords[answer].toLowerCase()}
    </span>
  );
}

/** What each mark in the table means, in a line at its foot; `arm` adds the star an arm64-only price wears. */
export function AnswerLegend({ arm = false }: { readonly arm?: boolean }) {
  const marks: ReadonlyArray<readonly [Answer, string]> = [
    ['yes', 'Yes'],
    ['no', 'No'],
    ['unknown', 'Its pages don’t say'],
    ['soon', 'Announced'],
    ['cap', 'Stops the spend'],
    ['alert', 'Warns only'],
  ];

  return (
    <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
      {marks.map(([answer, means]) => (
        <li key={answer} className="flex items-center gap-1.5">
          <span aria-hidden="true" className="inline-flex min-w-4 justify-center">
            <AnswerMark answer={answer} />
          </span>
          {means}
        </li>
      ))}
      {arm && (
        <li className="flex items-center gap-1.5">
          <span aria-hidden="true" className="font-mono text-foreground">
            *
          </span>
          arm64’s price, its only Linux
        </li>
      )}
    </ul>
  );
}
