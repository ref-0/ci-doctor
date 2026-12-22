import { CheckIcon, CloseIcon } from '@ref0/ui/icons';
import { cn } from '@ref0/ui/lib';
import { type ReactNode, useId } from 'react';

import type { Answer } from './runners';

/** An answer's words, for a screen reader. */
export const answerWords: Readonly<Record<Answer, string>> = {
  yes: 'Yes',
  no: 'No',
  soon: 'Soon',
  cap: 'Cap',
  alert: 'Alert',
  unknown: 'Unknown',
};

interface AnswerMarkProps {
  readonly answer: Answer;
}

/**
 * One answer in a cell: a tick for yes, in the done green, and a cross for no, in the conflict
 * red, so the two differ by shape as well as colour; a faint dot where the provider's pages don't
 * say, which isn't a no; and the word for the rest, in the system's mono.
 */
export function AnswerMark({ answer }: AnswerMarkProps) {
  const word = <span className="sr-only">{answerWords[answer]}</span>;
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
    return (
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

interface AnswerLegendProps {
  readonly arm?: boolean;
}

/**
 * What each mark in the table means, as a key at its foot: a mark a cell, in a column of its own so
 * the marks line up, and its meaning beside it. `arm` adds the star an arm64-only price wears.
 */
export function AnswerLegend({ arm = false }: AnswerLegendProps) {
  const marks: ReadonlyArray<readonly [ReactNode, string]> = [
    ...(
      [
        ['yes', 'Yes'],
        ['no', 'No'],
        ['unknown', 'Unknown'],
        ['soon', 'Coming soon'],
        ['cap', 'Stops jobs at limit'],
        ['alert', 'Alerts only'],
      ] as const
    ).map(([answer, means]) => [<AnswerMark key={answer} answer={answer} />, means] as const),
    ...(arm
      ? [
          [
            <span className="font-mono text-foreground">*</span>,
            'Linux arm64 price (no x64)',
          ] as const,
        ]
      : []),
  ];

  const id = useId();

  return (
    <section aria-labelledby={id} className="flex flex-col gap-2 pb-2">
      <h3 id={id} className="font-mono text-label text-muted-foreground uppercase">
        Key
      </h3>
      <ul className="m-0 grid w-fit list-none gap-x-10 gap-y-1.5 p-0 sm:grid-flow-col sm:grid-rows-3">
        {marks.map(([mark, means]) => (
          <li key={means} className="flex items-center gap-2">
            <span aria-hidden="true" className="inline-flex w-10 shrink-0 justify-center">
              {mark}
            </span>
            <span className="text-body-s text-foreground">{means}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
