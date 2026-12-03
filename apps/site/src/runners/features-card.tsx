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

/** The answers a mark alone can't carry, in the words a row adds after its name. */
const answerNotes: Partial<Record<Answer, string>> = {
  cap: 'Hard cap',
  alert: 'Alerts only',
  soon: 'Coming soon',
};

/**
 * An answer as the mark before a row's name: a tick for yes and a hard cap, a cross for no, and
 * the faint dot for the rest, whose words follow the name.
 */
function Lead({ answer }: { readonly answer: Answer }) {
  if (answer === 'cap')
    return (
      <span className="inline-flex w-4 justify-center">
        <CheckIcon aria-hidden="true" className="size-4 text-done" />
      </span>
    );

  return (
    <span className="inline-flex w-4 justify-center">
      <AnswerMark answer={answer === 'alert' || answer === 'soon' ? 'unknown' : answer} />
    </span>
  );
}

/** A row's name after its mark, with the words a mark can't carry; a name its pages don't answer is muted. */
function Named({ name, answer }: { readonly name: string; readonly answer: Answer }) {
  const note = answerNotes[answer];

  return (
    <span className="flex min-w-0 items-baseline gap-2">
      <span
        className={cn(
          'text-body-s font-medium',
          answer === 'unknown' && 'font-normal text-muted-foreground',
        )}
      >
        {name}
      </span>
      {note !== undefined && <span className="text-body-s text-muted-foreground">{note}</span>}
    </span>
  );
}

/** The grid every row lines up on: its mark, its name, and the chevron that opens it. */
const rowGrid = 'grid grid-cols-[1rem_minmax(0,1fr)_1rem] items-center gap-2.5';

/**
 * One question's row: its name and its answer; pressed, how it works there, what it's for, and
 * where its pages say so. A question its pages don't answer opens on what it means.
 */
function FeatureRow({ runner, at }: { readonly runner: Runner; readonly at: FeatureKey }) {
  const fact: Fact<boolean | 'cap' | 'alert' | 'none'> | undefined = runner.features[at];
  const meaning = meanings.get(at);

  return (
    <Collapsible render={<li />} className="border-b last:border-b-0">
      <CollapsibleTrigger
        className={`${rowGrid} -mx-2 w-[calc(100%+1rem)] rounded-sm px-2 py-2.5 text-left outline-none hover:bg-accent/60 focus-visible:outline-[1.5px] focus-visible:outline-ring focus-visible:outline-solid`}
      >
        <Lead answer={runner.answers[at]} />
        <Named name={meaning?.name ?? at} answer={runner.answers[at]} />
        <CollapsibleChevron />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="flex flex-col gap-2 pr-7 pb-3 text-body-s text-muted-foreground">
          {fact?.how !== undefined && <p>{fact.how}</p>}
          {meaning !== undefined && (
            <p>
              <span className="font-medium">Criteria:</span> {meaning.means}
            </p>
          )}
          {fact !== undefined && (
            <p className="flex flex-wrap gap-x-4 gap-y-1">
              {fact.url !== undefined && <Link href={fact.url}>{fact.url}</Link>}
              <Link href={fact.source}>Source</Link>
            </p>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** A row that doesn't open: its mark and its name, with room where the chevron would be. */
function PlainRow({ name, answer }: { readonly name: string; readonly answer: Answer }) {
  return (
    <li className={`${rowGrid} border-b py-2.5 last:border-b-0`}>
      <Lead answer={answer} />
      <Named name={name} answer={answer} />
      <span />
    </li>
  );
}

/** A group of rows under its name. */
function Group({ name, children }: { readonly name: string; readonly children: ReactNode }) {
  return (
    <section aria-label={name} className="flex flex-col gap-1">
      <h3 className="font-mono text-label text-muted-foreground uppercase">{name}</h3>
      <ul className="m-0 flex list-none flex-col p-0">{children}</ul>
    </section>
  );
}

/** How a provider answers whether it runs a system. */
const ranOf = (runs: boolean | undefined): Answer => {
  if (runs === undefined) return 'unknown';

  return runs ? 'yes' : 'no';
};

/** The systems a provider's runners run, as rows. */
const systemRows = (runner: Runner) =>
  [
    { name: 'Linux x64', runs: runner.runs.linux },
    { name: 'Linux arm64', runs: runner.runs.linuxArm },
    { name: 'Windows', runs: runner.runs.windows },
    { name: 'macOS', runs: runner.runs.macos },
    { name: 'GPU', runs: runner.runs.gpu },
  ] as const;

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
 * What a provider has beside the machine, in the Runners table's groups: the systems it runs,
 * then each question a row, its answer a mark before its name, which opens on how it works there and the
 * page that says so; then what it says of itself. The bar counts the yeses.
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
          <time dateTime={FEATURES_READ}>{dateWords(FEATURES_READ)}</time>. &ldquo;Not stated&rdquo;
          means their docs don&rsquo;t mention it, not that it&rsquo;s missing.
        </>
      }
      about="About Features"
      action={
        <span className="font-mono text-mono-s text-muted-foreground tabular-nums">
          {tally.yes} of {tally.all} yes
          {tally.unknown > 0 && ` · ${tally.unknown} not stated`}
        </span>
      }
    >
      <div className="grid grid-cols-1 gap-x-12 gap-y-6 md:grid-cols-2">
        <Group name="Platforms">
          {systemRows(runner).map(({ name, runs }) => (
            <PlainRow key={name} name={name} answer={ranOf(runs)} />
          ))}
        </Group>
        {groups.map(({ name, keys }) => (
          <Group key={name} name={name}>
            {keys.map((key) => (
              <FeatureRow key={key} runner={runner} at={key} />
            ))}
          </Group>
        ))}
        {stated.length > 0 && (
          <Group name="Details">
            {stated.map(({ name, said }) => (
              <li key={name} className="flex flex-col gap-0.5 border-b py-2.5 last:border-b-0">
                <span className="text-body-s font-medium">{name}</span>
                <span className="text-body-s text-muted-foreground">
                  {said.text} <Link href={said.source}>Source</Link>
                </span>
              </li>
            ))}
          </Group>
        )}
      </div>
    </ReportCard>
  );
}
