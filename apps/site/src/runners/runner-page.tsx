import { Link, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@ref0/ui';
import { ChevronLeftIcon } from '@ref0/ui/icons';
import { countOf } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { ExperimentalBadge } from '../experimental-badge';
import { secondsWords, shareWords } from '../reports/cost';
import { dateWords } from '../reports/report-words';
import { RepoName } from '../reports/similar-repos';
import { SitePage } from '../site-page';
import { MeasuredPart } from './bench/measured-part';
import {
  COMPARED_VCPUS,
  type Fact,
  FEATURE_MEANINGS,
  type FeatureKey,
  FEATURES_READ,
  type Stated,
} from './catalogue';
import {
  billedWords,
  GITHUB,
  perMinuteWords,
  type RepoOn,
  type Runner,
  type RunnerRead,
  systemWords,
} from './runners';
import { RunnerMark } from './runner-mark';
import { AnswerMark } from './answer-mark';

/** The systems a provider runs, in a sentence's words, or undefined where its pages name none. */
const runsWords = ({ runs }: Runner) => {
  const named = [
    runs.linux === true ? 'Linux x64' : undefined,
    runs.linuxArm === true ? 'Linux arm64' : undefined,
    runs.windows === true ? 'Windows' : undefined,
    runs.macos === true ? 'macOS' : undefined,
    runs.gpu === true ? 'GPUs' : undefined,
  ].flatMap((each) => (each === undefined ? [] : [each]));

  return named.length === 0 ? undefined : named.join(', ');
};

/** What a provider's page says of it to search engines and link previews. */
export const runnerWords = (runner: Runner) =>
  [
    `${runner.name}'s runners for GitHub Actions`,
    runner.usdAt4 === null
      ? undefined
      : `${perMinuteWords(runner.usdAt4)} a minute for ${COMPARED_VCPUS} vCPUs of Linux${runner.armOnly ? ' arm64' : ''}`,
    billedWords(runner) === undefined ? undefined : `billed ${billedWords(runner)}`,
    'what it keeps between jobs, and the scored repos on it.',
  ]
    .flatMap((each) => (each === undefined ? [] : [each]))
    .join(', ');

/** A section of the page under its heading. */
function Part({
  id,
  title,
  children,
}: {
  readonly id: string;
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-h4">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The provider's own pages, each a link: its site, its prices, its docs and its `llms.txt`. */
function Pages({ runner }: { readonly runner: Runner }) {
  const pages = [
    { words: 'Site', href: runner.site },
    { words: 'Prices', href: runner.pricePage },
    { words: 'Docs', href: runner.features.docs },
    { words: 'llms.txt', href: runner.features.llmsTxt },
  ].flatMap(({ words, href }) => (href === undefined ? [] : [{ words, href }]));

  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-body-s">
      {pages.map(({ words, href }) => (
        <Link key={words} href={href}>
          {words}
        </Link>
      ))}
    </p>
  );
}

/** Every list price the catalogue holds for the provider, a row each, and what the prices leave out. */
function Prices({ runner }: { readonly runner: Runner }) {
  const labelled = runner.prices.some((line) => line.label !== undefined);

  return (
    <Part id="prices" title="Prices">
      {runner.prices.length === 0 ? (
        <p className="text-body-s text-muted-foreground">
          No list price a job&rsquo;s minutes can be priced with.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>System</TableHead>
              <TableHead>Size</TableHead>
              {labelled && <TableHead>Label</TableHead>}
              <TableHead className="text-right">A minute</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {runner.prices.map((line) => (
              <TableRow key={`${line.system} ${line.size} ${line.label ?? ''}`}>
                <TableCell>{systemWords[line.system]}</TableCell>
                <TableCell>{line.size}</TableCell>
                {labelled && (
                  <TableCell className="font-mono text-mono-s">
                    {line.label ?? <span className="text-muted-foreground/60">–</span>}
                  </TableCell>
                )}
                <TableCell className="text-right font-mono text-mono-s tabular-nums">
                  {line.usd === null ? (
                    <span className="text-muted-foreground">not listed</span>
                  ) : (
                    perMinuteWords(line.usd)
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <p className="max-w-[44rem] text-body-s text-muted-foreground">
        {runner.note !== undefined && <>{runner.note} </>}
        List prices in US dollars, read <time dateTime={runner.read}>
          {dateWords(runner.read)}
        </time>{' '}
        from <Link href={runner.pricePage}>its pricing page</Link>.
        {billedWords(runner) !== undefined && <> A job is billed {billedWords(runner)}.</>}
      </p>
    </Part>
  );
}

/** One answer's row: what was asked, the answer, how it works there, and the page that says so. */
function AnswerRow({
  name,
  runner,
  at,
}: {
  readonly name: string;
  readonly runner: Runner;
  readonly at: FeatureKey;
}) {
  const fact: Fact<boolean | 'cap' | 'alert' | 'none'> | undefined = runner.features[at];

  return (
    <TableRow>
      <TableCell className="align-top font-medium">{name}</TableCell>
      <TableCell className="align-top font-mono text-mono-s">
        <AnswerMark answer={runner.answers[at]} />
      </TableCell>
      <TableCell className="align-top whitespace-normal text-muted-foreground">
        {fact === undefined ? (
          'Its pages don’t say.'
        ) : (
          <span className="flex min-w-48 flex-col gap-1">
            {fact.how !== undefined && <span>{fact.how}</span>}
            <span className="flex flex-wrap gap-x-3">
              {fact.url !== undefined && <Link href={fact.url}>{fact.url}</Link>}
              <Link href={fact.source}>Source</Link>
            </span>
          </span>
        )}
      </TableCell>
    </TableRow>
  );
}

/** The provider's answers to `keys`, a row each, in the catalogue's order. */
function Answers({
  runner,
  keys,
}: {
  readonly runner: Runner;
  readonly keys: ReadonlyArray<FeatureKey>;
}) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Question</TableHead>
          <TableHead>Answer</TableHead>
          <TableHead>How, and where it says so</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {FEATURE_MEANINGS.filter(({ key }) => keys.includes(key)).map(({ key, name }) => (
          <AnswerRow key={key} name={name} runner={runner} at={key} />
        ))}
      </TableBody>
    </Table>
  );
}

/** The questions about what an agent can read a provider through; the rest are about the runners. */
const agentKeys: ReadonlyArray<FeatureKey> = ['mcp', 'cli', 'api'];

const runnerKeys = FEATURE_MEANINGS.map(({ key }) => key).filter((key) => !agentKeys.includes(key));

/** What a provider says of itself in its own terms, each with its page, or nothing where it says none. */
function InItsWords({ runner }: { readonly runner: Runner }) {
  const { freeTier, concurrency, regions, isolation, soc2 } = runner.features;
  const stated = [
    { name: 'Free tier', said: freeTier },
    { name: 'Jobs at once', said: concurrency },
    { name: 'Regions', said: regions },
    { name: 'Isolation', said: isolation },
    { name: 'SOC 2', said: soc2 },
  ].flatMap(({ name, said }): ReadonlyArray<{ readonly name: string; readonly said: Stated }> =>
    said === undefined ? [] : [{ name, said }],
  );
  if (stated.length === 0) return null;

  return (
    <Part id="stated" title="In its own words">
      <dl className="m-0 flex max-w-[44rem] flex-col gap-3">
        {stated.map(({ name, said }) => (
          <div key={name} className="flex flex-col gap-0.5">
            <dt className="text-body-s font-medium">{name}</dt>
            <dd className="m-0 text-body-s text-muted-foreground">
              {said.text} <Link href={said.source}>Source</Link>
            </dd>
          </div>
        ))}
      </dl>
    </Part>
  );
}

const orDash = (value: number | null, words: (value: number) => string) =>
  value === null ? <span className="text-muted-foreground/60">–</span> : words(value);

/** One scored repo on the provider: its report, its score, and how its jobs ran there. */
function RepoRow({ on }: { readonly on: RepoOn }) {
  return (
    <TableRow>
      <TableCell className="whitespace-normal">
        <a href={`/${on.repo}`} className="font-medium underline-offset-[0.15em] hover:underline">
          <RepoName repo={on.repo} />
        </a>
      </TableCell>
      <TableCell className="text-right font-mono text-mono-s tabular-nums">
        {orDash(on.score, String)}
      </TableCell>
      <TableCell className="text-right font-mono text-mono-s tabular-nums">
        {orDash(on.minutesShare, shareWords)}
      </TableCell>
      <TableCell className="font-mono text-mono-s">
        {on.label ?? <span className="text-muted-foreground/60">–</span>}
      </TableCell>
      <TableCell className="text-right font-mono text-mono-s tabular-nums">
        {orDash(on.queueP50Sec, secondsWords)}
      </TableCell>
      <TableCell className="text-right font-mono text-mono-s tabular-nums">
        {orDash(on.queueP90Sec, secondsWords)}
      </TableCell>
    </TableRow>
  );
}

/** The scored repos whose PR jobs ran on the provider, the ones with the most of their minutes there first. */
function Repos({ runner, read }: { readonly runner: Runner; readonly read: RunnerRead }) {
  return (
    <Part id="repos" title="Scored repos on it">
      {read.count === 0 ? (
        <p className="max-w-[44rem] text-body-s text-muted-foreground">
          None of the repos <Link href="/scores">ci-doctor has scored</Link> ran a PR job on{' '}
          {runner.name} in its newest report.
        </p>
      ) : (
        <>
          <p className="max-w-[44rem] text-body-s text-muted-foreground">
            {countOf(read.count, 'scored repo', 'scored repos')} ran PR jobs on {runner.name} in{' '}
            {read.count === 1 ? 'its' : 'their'} newest report
            {read.count > read.repos.length &&
              `; these are the ${read.repos.length} with the most of their job minutes on it`}
            . The queue is how long a job waited for a runner there, which a repo&rsquo;s own limits
            and GitHub&rsquo;s dispatch add to.
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Repo</TableHead>
                <TableHead className="text-right">Score</TableHead>
                <TableHead className="text-right">Job minutes on it</TableHead>
                <TableHead>Most-used label</TableHead>
                <TableHead className="text-right">Queue, half under</TableHead>
                <TableHead className="text-right">9 in 10 under</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {read.repos.map((on) => (
                <RepoRow key={on.repo} on={on} />
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </Part>
  );
}

/**
 * One provider's page: what its runners cost, each size a row; its answers to the catalogue's
 * questions, each with how it works there and the page that says so; what an agent can read it
 * through; what it says of itself; and the scored repos on it. Everything but the repos comes from
 * the scorer's catalogue.
 */
export function RunnerPage({
  runner,
  read,
}: {
  readonly runner: Runner;
  readonly read: RunnerRead;
}) {
  const runs = runsWords(runner);
  const billed = billedWords(runner);

  return (
    <SitePage width="report">
      <div className="flex flex-col gap-10 pt-8">
        <header className="flex flex-col gap-2">
          <a
            href="/runners"
            className="-ml-1 inline-flex w-fit items-center gap-1 rounded-sm px-1 text-body-s text-muted-foreground outline-none hover:text-foreground focus-visible:outline-[1.5px] focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
          >
            <ChevronLeftIcon aria-hidden="true" className="size-4" />
            Runners
          </a>
          <div className="flex flex-wrap items-center gap-3">
            <RunnerMark id={runner.id} size="page" />
            <h1 className="text-h2">{runner.name}</h1>
            <ExperimentalBadge />
          </div>
          <p className="max-w-[44rem] text-body-m text-muted-foreground">
            {runner.name === GITHUB ? 'GitHub’s own runners' : 'Runners for GitHub Actions'}
            {runs !== undefined && <>, on {runs}</>}
            {runner.usdAt4 !== null && (
              <>
                . {COMPARED_VCPUS} vCPUs of Linux{runner.armOnly && ' arm64'} cost{' '}
                <span className="font-mono text-mono-m text-foreground">
                  {perMinuteWords(runner.usdAt4)}
                </span>{' '}
                a minute
                {billed !== undefined && <>, billed {billed}</>}
              </>
            )}
            .
          </p>
          <Pages runner={runner} />
        </header>

        <Prices runner={runner} />

        <Part id="has" title="What it has beside the machine">
          <Answers runner={runner} keys={runnerKeys} />
        </Part>

        <Part id="agents" title="What an agent can read it through">
          <Answers runner={runner} keys={agentKeys} />
        </Part>

        <MeasuredPart runner={runner} />

        <InItsWords runner={runner} />

        <Repos runner={runner} read={read} />

        <p className="max-w-[44rem] text-body-s text-muted-foreground">
          The answers were read from {runner.name}&rsquo;s own pages on{' '}
          <time dateTime={FEATURES_READ}>{dateWords(FEATURES_READ)}</time>. Where they don&rsquo;t
          say, the answer is left open, which isn&rsquo;t a no.{' '}
          <Link href="/runners">What each question claims</Link> is on the Runners page.
        </p>
      </div>
    </SitePage>
  );
}
