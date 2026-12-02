import {
  Card,
  Link,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@ref0/ui';
import { cn, countOf } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { secondsWords, shareWords } from '../reports/cost';
import { ReportCard } from '../reports/report-card';
import { RepoName } from '../reports/similar-repos';
import { SitePage } from '../site-page';
import { AnswerMark } from './answer-mark';
import { againstGithub, githubOn, measuredOf, medianOf, medianWords, metrics } from './bench/bench';
import { MeasuredPart } from './bench/measured-part';
import { COMPARED_VCPUS } from './catalogue';
import { FeaturesCard } from './features-card';
import { PriceCard } from './price-card';
import type { ProviderSearch } from './price-view';
import { RunnerLabel } from './runner-label';
import { RunnerMark } from './runner-mark';
import {
  type Answer,
  billedWords,
  GITHUB,
  perMinuteWords,
  type RepoOn,
  type Runner,
  type RunnerRead,
  runnerById,
} from './runners';
import { BackLink } from './table-card';
import { priceRatioWords, VersusBars } from './versus-bars';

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

/** A lead fact as a tile: what it's of, the fact large, a line on what it means, and what proves it. */
function Fact({
  label,
  value,
  unit,
  line,
  more,
  children,
}: {
  readonly label: string;
  readonly value: string;
  readonly unit?: string | undefined;
  readonly line: ReactNode;
  /** Where the rest of it is on the page, as a link at the tile's foot. */
  readonly more?: { readonly href: string; readonly words: string } | undefined;
  readonly children?: ReactNode;
}) {
  return (
    <Card render={<li />} size="sm" className="gap-3 px-(--card-spacing)">
      <h2 className="text-body-s text-muted-foreground">{label}</h2>
      <p className="flex flex-wrap items-baseline gap-x-1.5">
        <span className={cn('text-h2 font-medium', /\d/.test(value) && 'font-mono tabular-nums')}>
          {value}
        </span>
        {unit !== undefined && <span className="text-body-m text-muted-foreground">{unit}</span>}
      </p>
      <p className="text-body-s text-muted-foreground [text-wrap:pretty]">{line}</p>
      {children}
      {more !== undefined && (
        <a
          href={more.href}
          className="mt-auto w-fit text-caption text-muted-foreground underline decoration-border underline-offset-[0.2em] hover:text-foreground"
        >
          {more.words}
        </a>
      )}
    </Card>
  );
}

const github = runnerById('github');

/** What 4 vCPUs of Linux cost a minute, against GitHub's own. */
function PriceFact({ runner }: { readonly runner: Runner }) {
  const label = `${COMPARED_VCPUS} vCPUs of Linux${runner.armOnly ? ' arm64' : ''}`;
  const theirs = runner.armOnly ? github?.at4.linuxArm : github?.usdAt4;
  const more = { href: '#price', words: 'Work out a price' };
  if (runner.usdAt4 === null)
    return <Fact label={label} value="–" line="Its pages list no price for it." />;

  if (runner.name === GITHUB || theirs === undefined || theirs === null)
    return (
      <Fact
        label={label}
        value={perMinuteWords(runner.usdAt4)}
        unit="a minute"
        line="What every other provider is set against."
        more={more}
      />
    );

  return (
    <Fact
      label={label}
      value={perMinuteWords(runner.usdAt4)}
      unit="a minute"
      line={`${priceRatioWords(runner.usdAt4, theirs)} than GitHub’s ${perMinuteWords(theirs)}.`}
      more={more}
    >
      <VersusBars
        ours={{ name: runner.name, value: runner.usdAt4, words: perMinuteWords(runner.usdAt4) }}
        theirs={{ name: GITHUB, value: theirs, words: perMinuteWords(theirs) }}
      />
    </Fact>
  );
}

/** How a job's time is billed, and what that does to a short job. */
function BillingFact({ runner }: { readonly runner: Runner }) {
  if (runner.billedBy === undefined)
    return <Fact label="Billed" value="–" line="Its pages don’t say how a job’s time is billed." />;

  if (runner.billedBy === 'second')
    return (
      <Fact
        label="Billed"
        value="By the second"
        line="A 20-second job pays for 20 seconds, so short jobs cost what they ran."
      />
    );

  return (
    <Fact
      label="Billed"
      value="By the minute"
      line={
        runner.graceSeconds === undefined
          ? 'A 20-second job pays for a whole minute, and a 61-second one for two.'
          : `A 20-second job pays for a whole minute; up to ${runner.graceSeconds} s past a minute is free.`
      }
    />
  );
}

const redis = metrics.find(({ key }) => key === 'redisBuildSec');

/** How its runner did on runnersbench's Redis build, a build that uses every core, against GitHub's. */
function MeasuredFact({ runner }: { readonly runner: Runner }) {
  const [first] = measuredOf(runner.id);
  const label = 'Redis build, measured';
  const more = { href: '#measured', words: 'Every measure' };
  if (first === undefined || redis === undefined)
    return <Fact label={label} value="–" line="runnersbench hasn’t measured its runners." />;

  const ours = medianOf(first, 'redisBuildSec');
  const theirs = githubOn(first.system);
  const theirsSec = theirs === undefined ? null : medianOf(theirs, 'redisBuildSec');
  const times = againstGithub(first, redis);
  if (ours === null)
    return <Fact label={label} value="–" line="runnersbench has no Redis build for it." />;

  if (times === null || theirsSec === null)
    return (
      <Fact
        label={label}
        value={medianWords(ours)}
        unit="s"
        line={`On ${first.label}, the runner the others are set against.`}
        more={more}
      />
    );

  return (
    <Fact
      label={label}
      value={`${Number(times.toFixed(1))}×`}
      unit={times >= 1 ? 'faster' : 'slower'}
      line={`${medianWords(ours)} s against GitHub’s ${medianWords(theirsSec)} s, on ${COMPARED_VCPUS === first.vcpus ? '' : `${first.vcpus} `}its ${first.system === 'linuxArm' ? 'arm64 ' : ''}runner.`}
      more={more}
    >
      <VersusBars
        ours={{ name: runner.name, value: ours, words: `${medianWords(ours)} s` }}
        theirs={{ name: GITHUB, value: theirsSec, words: `${medianWords(theirsSec)} s` }}
      />
    </Fact>
  );
}

/** The systems it runs, a mark each. */
function SystemsFact({ runner }: { readonly runner: Runner }) {
  const ran = (runs: boolean | undefined): Answer => {
    if (runs === undefined) return 'unknown';

    return runs ? 'yes' : 'no';
  };

  const systems = [
    { name: 'Linux x64', runs: runner.runs.linux },
    { name: 'arm64', runs: runner.runs.linuxArm },
    { name: 'Windows', runs: runner.runs.windows },
    { name: 'macOS', runs: runner.runs.macos },
    { name: 'GPU', runs: runner.runs.gpu },
  ];
  const count = systems.filter(({ runs }) => runs === true).length;

  return (
    <Card render={<li />} size="sm" className="gap-3 px-(--card-spacing)">
      <h2 className="text-body-s text-muted-foreground">Runs</h2>
      <p className="flex items-baseline gap-1.5">
        <span className="font-mono text-h2 font-medium tabular-nums">{count}</span>
        <span className="text-body-m text-muted-foreground">of 5 systems</span>
      </p>
      <ul className="m-0 grid list-none grid-cols-2 gap-x-3 gap-y-1.5 p-0">
        {systems.map(({ name, runs }) => (
          <li key={name} className="flex items-center gap-1.5 text-body-s">
            <span className="inline-flex w-4 justify-center">
              <AnswerMark answer={ran(runs)} />
            </span>
            <span className={runs === true ? 'text-foreground' : 'text-muted-foreground'}>
              {name}
            </span>
          </li>
        ))}
      </ul>
      <a
        href="#features"
        className="mt-auto w-fit text-caption text-muted-foreground underline decoration-border underline-offset-[0.2em] hover:text-foreground"
      >
        Every feature
      </a>
    </Card>
  );
}

const orDash = (value: number | null, words: (value: number) => string) =>
  value === null ? <span className="text-muted-foreground">–</span> : words(value);

/** One scored repo on the provider: its report, its score, and how its jobs ran there. */
function RepoRow({ on }: { readonly on: RepoOn }) {
  return (
    <TableRow>
      <TableCell className="pl-0 whitespace-normal">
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
      <TableCell className="py-1.5">
        {on.label === null ? (
          <span className="text-muted-foreground">–</span>
        ) : (
          <RunnerLabel label={on.label} />
        )}
      </TableCell>
      <TableCell className="text-right font-mono text-mono-s tabular-nums">
        {orDash(on.queueP50Sec, secondsWords)}
      </TableCell>
      <TableCell className="pr-0 text-right font-mono text-mono-s tabular-nums">
        {orDash(on.queueP90Sec, secondsWords)}
      </TableCell>
    </TableRow>
  );
}

/** The scored repos whose PR jobs ran on the provider, the ones with the most of their minutes there first. */
function Repos({ runner, read }: { readonly runner: Runner; readonly read: RunnerRead }) {
  return (
    <ReportCard
      id="repos"
      title="Scored repos on it"
      description={
        <>
          The repos <Link href="/scores">ci-doctor has scored</Link> whose PR jobs ran on{' '}
          {runner.name}, in each one&rsquo;s newest report
          {read.count > read.repos.length &&
            `; the ${read.repos.length} with the most of their job minutes on it`}
          . The queue is how long a job waited for a runner there, which a repo&rsquo;s own limits
          and GitHub&rsquo;s dispatch add to.
        </>
      }
      about="About Scored repos on it"
      action={
        <span className="font-mono text-mono-s text-muted-foreground tabular-nums">
          {countOf(read.count, 'repo', 'repos')}
        </span>
      }
    >
      {read.count === 0 ? (
        <p className="text-body-s text-muted-foreground">
          None of the repos <Link href="/scores">ci-doctor has scored</Link> ran a PR job on{' '}
          {runner.name} in its newest report.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-0">Repo</TableHead>
              <TableHead className="text-right">Score</TableHead>
              <TableHead className="text-right">Job minutes on it</TableHead>
              <TableHead>Most-used label</TableHead>
              <TableHead className="text-right">Queue, half under</TableHead>
              <TableHead className="pr-0 text-right">9 in 10 under</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {read.repos.map((on) => (
              <RepoRow key={on.repo} on={on} />
            ))}
          </TableBody>
        </Table>
      )}
    </ReportCard>
  );
}

/**
 * One provider's page. It leads with the four facts someone choosing a runner wants: what 4 vCPUs
 * cost a minute against GitHub, how a job is billed, how its runner measured against GitHub's,
 * and the systems it runs. Then the Price card works a price out for the visitor's own jobs, with
 * every list price a press away; Features answers each question in words, how it works there and
 * its source a press away; How it measured draws runnersbench's medians against GitHub's; and the
 * scored repos on it close. Everything but the repos comes from the scorer's catalogue, and all of
 * it is in `/runners.json` and `/runners.md`.
 */
export function RunnerPage({
  runner,
  read,
  search,
  onSearch,
}: {
  readonly runner: Runner;
  readonly read: RunnerRead;
  readonly search: ProviderSearch;
  readonly onSearch: (search: ProviderSearch) => void;
}) {
  return (
    <SitePage width="report">
      <div className="flex flex-col gap-8 pt-8">
        <header className="flex flex-col gap-5">
          <BackLink href="/runners">Runners</BackLink>
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-3">
              <RunnerMark id={runner.id} size="page" />
              <h1 className="text-h2">{runner.name}</h1>
            </div>
            <p className="max-w-[44rem] text-body-m text-muted-foreground">
              {runner.name === GITHUB
                ? 'GitHub’s own runners, the ones every other provider is set against.'
                : 'Runners for GitHub Actions.'}
            </p>
            <Pages runner={runner} />
          </div>
        </header>

        <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
          <PriceFact runner={runner} />
          <BillingFact runner={runner} />
          <MeasuredFact runner={runner} />
          <SystemsFact runner={runner} />
        </ul>

        <PriceCard runner={runner} search={search} onSearch={onSearch} />

        <FeaturesCard runner={runner} />

        <MeasuredPart
          runner={runner}
          measured={search.measured}
          onMeasured={(measured) => onSearch({ ...search, measured })}
        />

        <Repos runner={runner} read={read} />

        <p className="text-caption text-muted-foreground">
          All of it, every provider, for an agent: <Link href="/runners.json">/runners.json</Link>{' '}
          and <Link href="/runners.md">/runners.md</Link>.
        </p>
      </div>
    </SitePage>
  );
}
