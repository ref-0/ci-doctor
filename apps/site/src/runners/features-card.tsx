import {
  Collapsible,
  CollapsibleChevron,
  CollapsibleContent,
  CollapsibleTrigger,
  Link,
} from '@ref0/ui';
import { CheckIcon } from '@ref0/ui/icons';
import { cn } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { dateWords } from '../reports/report-words';
import { ReportCard } from '../reports/report-card';
import { AnswerMark } from './answer-mark';
import {
  type Fact,
  FEATURE_MEANINGS,
  type FeatureKey,
  FEATURES_READ,
  type Stated,
} from './catalogue';
import type { Answer, Runner } from './runners';

/** The questions by the groups the Runners table puts them in. */
const groups: ReadonlyArray<{ readonly name: string; readonly keys: ReadonlyArray<FeatureKey> }> = [
  { name: 'Caching & storage', keys: ['dockerLayerCache', 'persistentDisks', 'cacheBackend'] },
  { name: 'Access', keys: ['staticIps', 'sshDebug'] },
  { name: 'Control', keys: ['jobMetrics', 'spendLimit', 'ownCloud'] },
  { name: 'Agents', keys: ['mcp', 'cli', 'api'] },
];

const meanings: ReadonlyMap<FeatureKey, { readonly name: string; readonly means: string }> =
  new Map(
    FEATURE_MEANINGS.map(({ key, name, means }) => [key, { name, means: means.replace(/`/g, '') }]),
  );

/** An answer in the words a row's right edge shows, so it reads without its colour. */
const answerLabels: Readonly<Record<Answer, string>> = {
  yes: 'Yes',
  no: 'No',
  cap: 'Hard cap',
  alert: 'Alerts only',
  soon: 'Coming soon',
  unknown: 'Unknown',
};

/**
 * An answer in a row's right column, as wide on every row so the marks line up: its mark, a tick
 * for yes and a hard cap, a cross for no and the faint dot for the rest, then its words, which a
 * screen reader reads in place of the mark.
 */
function Said({ answer }: { readonly answer: Answer }) {
  return (
    <span
      className={cn(
        'inline-flex w-28 shrink-0 items-center gap-1.5 font-mono text-mono-s whitespace-nowrap',
        answer === 'unknown' ? 'text-faint' : 'text-muted-foreground',
        (answer === 'yes' || answer === 'cap') && 'text-foreground',
      )}
    >
      <span aria-hidden="true" className="inline-flex w-4 justify-center">
        {answer === 'cap' ? (
          <CheckIcon className="size-4 text-done" />
        ) : (
          <AnswerMark answer={answer === 'alert' || answer === 'soon' ? 'unknown' : answer} />
        )}
      </span>
      {answerLabels[answer]}
    </span>
  );
}

/** A question's name; one its pages don't answer is muted. */
function Name({ name, answer }: { readonly name: string; readonly answer: Answer }) {
  return (
    <span
      className={cn(
        'min-w-0 text-body-s font-medium',
        answer === 'unknown' && 'font-normal text-muted-foreground',
      )}
    >
      {name}
    </span>
  );
}

/**
 * One question's row: its name on the left and its answer lined up on the right; pressed, how it
 * works there, what it's for, and where its pages say so. A question its pages don't answer opens
 * on what it means.
 */
function FeatureRow({ runner, at }: { readonly runner: Runner; readonly at: FeatureKey }) {
  const fact: Fact<boolean | 'cap' | 'alert' | 'none'> | undefined = runner.features[at];
  const meaning = meanings.get(at);
  const answer = runner.answers[at];

  return (
    <Collapsible render={<li />}>
      <CollapsibleTrigger className="-mx-2 grid w-[calc(100%+1rem)] grid-cols-[minmax(0,1fr)_auto_1rem] items-center gap-3 rounded-sm px-2 py-1.5 text-left outline-none hover:bg-accent/60 focus-visible:outline-[1.5px] focus-visible:outline-ring focus-visible:outline-solid [&>svg]:text-faint">
        <Name name={meaning?.name ?? at} answer={answer} />
        <Said answer={answer} />
        <CollapsibleChevron />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="flex flex-col gap-2 pt-1 pb-3 text-body-s text-muted-foreground">
          {fact?.how !== undefined && <p className="text-foreground">{fact.how}</p>}
          {meaning !== undefined && (
            <p>
              <span className="font-medium">Criteria:</span> {meaning.means}
            </p>
          )}
          {fact !== undefined && (
            <p className="flex flex-wrap gap-x-4 gap-y-1">
              {fact.url !== undefined && (
                <Link href={fact.url} className="break-all">
                  {fact.url}
                </Link>
              )}
              <Link href={fact.source}>Source</Link>
            </p>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** A part of the card under its name. */
function Part({
  name,
  className,
  children,
}: {
  readonly name: string;
  readonly className?: string;
  readonly children: ReactNode;
}) {
  return (
    <section aria-label={name} className={cn('flex flex-col gap-3', className)}>
      <h3 className="font-mono text-label text-muted-foreground uppercase">{name}</h3>
      {children}
    </section>
  );
}

/** How a provider answers whether it runs a system. */
const ranOf = (runs: boolean | undefined): Answer => {
  if (runs === undefined) return 'unknown';

  return runs ? 'yes' : 'no';
};

/** The systems a provider's runners run. */
const systemsOf = (runner: Runner) =>
  [
    { name: 'Linux x64', runs: runner.runs.linux },
    { name: 'Linux arm64', runs: runner.runs.linuxArm },
    { name: 'Windows', runs: runner.runs.windows },
    { name: 'macOS', runs: runner.runs.macos },
    { name: 'GPU', runs: runner.runs.gpu },
  ] as const;

/**
 * One system as a chip: its mark, then its name. A system it runs is solid, one it doesn't is
 * muted behind its cross, and one its pages don't mention is dashed and muted, so each differs by
 * more than colour.
 */
function SystemChip({ name, answer }: { readonly name: string; readonly answer: Answer }) {
  return (
    <li
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-body-s',
        answer === 'yes' && 'border-border bg-card font-medium',
        answer === 'no' && 'border-border text-muted-foreground',
        answer === 'unknown' && 'border-dashed text-muted-foreground',
      )}
    >
      <span className="inline-flex w-4 justify-center">
        <AnswerMark answer={answer} />
      </span>
      {name}
    </li>
  );
}

/** What a provider says of itself in its own terms, each with its page. */
const statedOf = (runner: Runner) => {
  const { freeTier, concurrency, regions, isolation, soc2 } = runner.features;

  return [
    { name: 'Free tier', said: freeTier },
    { name: 'Concurrency', said: concurrency },
    { name: 'Regions', said: regions },
    { name: 'Isolation', said: isolation },
    { name: 'SOC 2', said: soc2 },
  ].flatMap(({ name, said }): ReadonlyArray<{ readonly name: string; readonly said: Stated }> =>
    said === undefined ? [] : [{ name, said }],
  );
};

/** How many of the questions its pages answer yes, for the card's bar. */
const tallyOf = (runner: Runner) => {
  const answers = FEATURE_MEANINGS.map(({ key }) => runner.answers[key]);

  return {
    yes: answers.filter((answer) => answer === 'yes' || answer === 'cap').length,
    unknown: answers.filter((answer) => answer === 'unknown').length,
    all: answers.length,
  };
};

/**
 * What a provider has beside the machine: the systems it runs, as chips; then each question a row
 * in the Runners table's groups, its name on the left and its answer on the right, which opens on
 * how it works there and the page that says so; then what it says of itself, each with its page.
 * The bar counts the yeses.
 */
export function FeaturesCard({ runner }: { readonly runner: Runner }) {
  const tally = tallyOf(runner);
  const stated = statedOf(runner);

  return (
    <ReportCard
      id="features"
      title="Features"
      description={
        <>
          Read from {runner.name}&rsquo;s docs on{' '}
          <time dateTime={FEATURES_READ}>{dateWords(FEATURES_READ)}</time>. &ldquo;Unknown&rdquo;
          means their docs don&rsquo;t mention it, not that it&rsquo;s missing.
        </>
      }
      about="About Features"
      action={
        <span className="font-mono text-mono-s text-muted-foreground tabular-nums">
          {tally.yes} of {tally.all} yes
          {tally.unknown > 0 && ` · ${tally.unknown} unknown`}
        </span>
      }
    >
      <div className="flex flex-col gap-10 py-1">
        <Part name="Platforms">
          <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
            {systemsOf(runner).map(({ name, runs }) => (
              <SystemChip key={name} name={name} answer={ranOf(runs)} />
            ))}
          </ul>
        </Part>
        <div className="grid grid-cols-1 gap-x-16 gap-y-10 md:grid-cols-2">
          {groups.map(({ name, keys }) => (
            <Part key={name} name={name}>
              <ul className="m-0 flex list-none flex-col p-0">
                {keys.map((key) => (
                  <FeatureRow key={key} runner={runner} at={key} />
                ))}
              </ul>
            </Part>
          ))}
        </div>
        {stated.length > 0 && (
          <Part name="Details">
            <dl className="m-0 grid grid-cols-1 gap-x-16 gap-y-5 md:grid-cols-2">
              {stated.map(({ name, said }) => (
                <div key={name} className="flex flex-col gap-1">
                  <dt className="text-body-s font-medium">{name}</dt>
                  <dd className="m-0 text-body-s text-muted-foreground">
                    {said.text} <Link href={said.source}>Source</Link>
                  </dd>
                </div>
              ))}
            </dl>
          </Part>
        )}
      </div>
    </ReportCard>
  );
}
