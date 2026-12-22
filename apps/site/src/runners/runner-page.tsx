import {
  Button,
  Card,
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  Link,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@ref0/ui';
import { CloseIcon, PlusIcon } from '@ref0/ui/icons';
import { cn, countOf } from '@ref0/ui/lib';
import type { ReactNode } from 'react';

import { secondsWords, shareWords } from '../reports/cost';
import { ReportCard } from '../reports/report-card';
import { RepoName } from '../reports/similar-repos';
import { Info } from '../info';
import { SitePage } from '../site-page';
import { AnswerMark } from './answer-mark';
import { against, measuredBeside, measuredOf, medianOf, medianWords, metrics } from './bench/bench';
import { BuildAbout } from './bench/build-about';
import { MeasuredPart, systemOf } from './bench/measured-part';
import { COMPARED_VCPUS } from './catalogue';
import { FeaturesCard } from './features-card';
import { PriceCard } from './price-card';
import { comparedOf, MOST_COMPARED, type ProviderSearch, vsOf } from './price-view';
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
  runners,
} from './runners';
import { BackLink } from './table-card';
import { namesWords, priceRatioWords, rankWords, VersusBars } from './versus-bars';

/** What a provider's page says of it to search engines and link previews. */
export const runnerWords = (runner: Runner) => {
  const details = [
    runner.usdAt4 === null
      ? undefined
      : `${perMinuteWords(runner.usdAt4)}/min for ${COMPARED_VCPUS}-vCPU Linux${runner.armOnly ? ' arm64' : ''}`,
    billedWords(runner) === undefined ? undefined : `billed ${billedWords(runner)}`,
  ].flatMap((each) => (each === undefined ? [] : [each]));

  return details.length === 0
    ? `${runner.name} runners for GitHub Actions: features and scored repos.`
    : `${runner.name} runners for GitHub Actions: ${details.join(', ')}, plus features and scored repos.`;
};

interface RunnerProps {
  readonly runner: Runner;
}

/** The provider's own pages, each a link: its site, its prices, its docs and its `llms.txt`. */
function Pages({ runner }: RunnerProps) {
  const pages = [
    { words: 'Site', href: runner.site },
    { words: 'Pricing', href: runner.pricePage },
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

interface FactProps {
  readonly label: string;
  readonly value: string;
  readonly unit?: string | undefined;
  readonly line: ReactNode;
  /** Where the rest of it is on the page, as a link at the tile's foot. */
  readonly more?: { readonly href: string; readonly words: string } | undefined;
  /** What the fact is and where it's from, behind an information button beside its label. */
  readonly info?: ReactNode;
  readonly children?: ReactNode;
}

/** A lead fact as a tile: what it's of, the fact large, a line on what it means, and what proves it. */
function Fact({ label, value, unit, line, more, info, children }: FactProps) {
  return (
    <Card render={<li />} size="sm" className="gap-3 px-(--card-spacing)">
      <div className="flex items-center gap-1">
        <h2 className="text-body-s text-muted-foreground">{label}</h2>
        {info !== undefined && <Info label={`About ${label}`}>{info}</Info>}
      </div>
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

interface ComparedRunnerProps {
  readonly runner: Runner;
  readonly compared: ReadonlyArray<Runner>;
}

/**
 * What 4 vCPUs of Linux cost per minute, against each provider it's compared with: one in words,
 * several by where it places.
 */
function PriceFact({ runner, compared }: ComparedRunnerProps) {
  const system = runner.armOnly ? 'linuxArm' : 'linux';
  const label = `${COMPARED_VCPUS}-vCPU Linux${runner.armOnly ? ' arm64' : ''}`;
  const more = { href: '#price', words: 'Price calculator' };
  const theirs = compared.flatMap((other) => {
    const usd = other.at4[system];

    return usd === null ? [] : [{ name: other.name, value: usd, words: perMinuteWords(usd) }];
  });
  if (runner.usdAt4 === null) return <Fact label={label} value="–" line="No public list price." />;

  const ours = { name: runner.name, value: runner.usdAt4, words: perMinuteWords(runner.usdAt4) };
  const [only] = theirs;
  if (only === undefined)
    return (
      <Fact
        label={label}
        value={ours.words}
        unit="per minute"
        line={runner.name === GITHUB ? 'Baseline for price comparisons.' : 'List price.'}
        more={more}
      />
    );

  const line =
    theirs.length === 1
      ? `${priceRatioWords(ours.value, only.value).replace(/^./, (char) => char.toUpperCase())} ${only.name}’s ${only.words}.`
      : `${rankWords(
          ours.value,
          theirs.map(({ value }) => value),
          { best: 'cheapest', worst: 'priciest', lower: true },
        )} at list price.`;

  return (
    <Fact label={label} value={ours.words} unit="per minute" line={line} more={more}>
      <VersusBars ours={ours} theirs={theirs} />
    </Fact>
  );
}

/** How a job's time is billed, and what that does to a short job. */
function BillingFact({ runner }: RunnerProps) {
  if (runner.billedBy === undefined)
    return <Fact label="Billing" value="–" line="Billing increment unknown." />;

  if (runner.billedBy === 'second')
    return <Fact label="Billing" value="Per second" line="A 20-second job bills for 20 seconds." />;

  return (
    <Fact
      label="Billing"
      value="Per minute"
      line={
        runner.graceSeconds === undefined
          ? 'A 20-second job bills 1 minute; a 61-second job bills 2.'
          : `Minimum 1 minute; up to ${runner.graceSeconds} s past a minute isn’t billed.`
      }
    />
  );
}

const redis = metrics.find(({ key }) => key === 'redisBuildSec');

/** What the Build tile measures, behind its information button. */
const buildInfo = <BuildAbout />;

/**
 * How its runner did on runnersbench's Redis build, a build that uses every core, against each
 * compared provider's nearest runner of the same system: one as times faster, several by where it
 * places.
 */
function MeasuredFact({ runner, compared }: ComparedRunnerProps) {
  const [first] = measuredOf(runner.id);
  const label = 'Build';
  const more = { href: '#measured', words: 'All benchmarks' };
  if (first === undefined || redis === undefined)
    return <Fact label={label} value="–" line="Not measured by runnersbench." info={buildInfo} />;

  const ours = medianOf(first, 'redisBuildSec');
  const beside = compared.flatMap((other) => {
    const each = measuredBeside(other.id, first);
    const seconds = each === undefined ? null : medianOf(each, 'redisBuildSec');

    return each === undefined || seconds === null ? [] : [{ other, each, seconds }];
  });
  if (ours === null)
    return <Fact label={label} value="–" line="No build benchmark yet." info={buildInfo} />;

  const bars = (
    <VersusBars
      ours={{ name: runner.name, value: ours, words: `${medianWords(ours)} s` }}
      theirs={beside.map(({ other, seconds }) => ({
        name: other.name,
        value: seconds,
        words: `${medianWords(seconds)} s`,
      }))}
    />
  );
  const [only] = beside;
  const times = only === undefined ? null : against(first, only.each, redis);
  if (only === undefined || times === null)
    return (
      <Fact
        label={label}
        value={medianWords(ours)}
        unit="s"
        line={
          compared.length === 0
            ? `${runner.name === GITHUB ? 'Baseline' : 'Measured'} on ${first.label}.`
            : `${namesWords(compared.map(({ name }) => name))} not measured on ${systemOf(first)}.`
        }
        more={more}
        info={buildInfo}
      />
    );

  if (beside.length > 1)
    return (
      <Fact
        label={label}
        value={medianWords(ours)}
        unit="s"
        line={`${rankWords(
          ours,
          beside.map(({ seconds }) => seconds),
          { best: 'fastest', worst: 'slowest', lower: true },
        )}, nearest sizes on ${systemOf(first)}.`}
        more={more}
        info={buildInfo}
      >
        {bars}
      </Fact>
    );

  const line =
    first.vcpus !== only.each.vcpus
      ? `${medianWords(ours)} s (${first.vcpus} vCPUs) vs. ${only.other.name}’s ${medianWords(only.seconds)} s (${only.each.vcpus} vCPUs).`
      : `${medianWords(ours)} s vs. ${only.other.name}’s ${medianWords(only.seconds)} s (${first.vcpus}-vCPU ${systemOf(first)}).`;

  return (
    <Fact
      label={label}
      value={`${Number(times.toFixed(1))}×`}
      unit={times >= 1 ? 'faster' : 'slower'}
      line={line}
      more={more}
      info={buildInfo}
    >
      {bars}
    </Fact>
  );
}

/** The systems it runs, a mark each. */
function SystemsFact({ runner }: RunnerProps) {
  const ran = (runs: boolean | undefined): Answer => {
    if (runs === undefined) return 'unknown';

    return runs ? 'yes' : 'no';
  };

  const systems = [
    { name: 'Linux x64', runs: runner.runs.linux },
    { name: 'Linux arm64', runs: runner.runs.linuxArm },
    { name: 'Windows', runs: runner.runs.windows },
    { name: 'macOS', runs: runner.runs.macos },
    { name: 'GPU', runs: runner.runs.gpu },
  ];
  const count = systems.filter(({ runs }) => runs === true).length;

  return (
    <Card render={<li />} size="sm" className="gap-3 px-(--card-spacing)">
      <h2 className="text-body-s text-muted-foreground">Platforms</h2>
      <p className="flex items-baseline gap-1.5">
        <span className="font-mono text-h2 font-medium tabular-nums">{count}</span>
        <span className="text-body-m text-muted-foreground">of 5 platforms</span>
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
        All features
      </a>
    </Card>
  );
}

const orDash = (value: number | null, words: (value: number) => string) =>
  value === null ? <span className="text-muted-foreground">–</span> : words(value);

interface RepoRowProps {
  readonly on: RepoOn;
}

/** One scored repo on the provider: its report, its score, and how its jobs ran there. */
function RepoRow({ on }: RepoRowProps) {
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

interface ReposProps {
  readonly runner: Runner;
  readonly read: RunnerRead;
}

/** The scored repos whose PR jobs ran on the provider, the ones with the most of their minutes there first. */
function Repos({ runner, read }: ReposProps) {
  return (
    <ReportCard
      id="repos"
      title="Scored repos"
      description={
        <>
          Public repos <Link href="/scores">scored by ci-doctor</Link> that ran PR jobs on{' '}
          {runner.name} in their latest report
          {read.count > read.repos.length && ` (top ${read.repos.length} by share of job minutes)`}.
          Queue times include GitHub dispatch and the repo&rsquo;s own limits.
        </>
      }
      about="About Scored repos"
      action={
        <span className="font-mono text-mono-s text-muted-foreground tabular-nums">
          {countOf(read.count, 'repo', 'repos')}
        </span>
      }
    >
      {read.count === 0 ? (
        <p className="text-body-s text-muted-foreground">
          No repos <Link href="/scores">scored by ci-doctor</Link> ran PR jobs on {runner.name} in
          their latest report.
        </p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead className="pl-0">Repo</TableHead>
              <TableHead className="text-right">Score</TableHead>
              <TableHead className="text-right">Job-minute share</TableHead>
              <TableHead>Top label</TableHead>
              <TableHead className="text-right">Queue p50</TableHead>
              <TableHead className="pr-0 text-right">Queue p90</TableHead>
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

/** The providers to compare with, GitHub first and the rest by name. */
const choices = runners.toSorted(
  (a, b) => Number(b.name === GITHUB) - Number(a.name === GITHUB) || a.name.localeCompare(b.name),
);

interface ComparePickerProps {
  readonly runner: Runner;
  readonly compared: ReadonlyArray<Runner>;
  readonly onCompared: (ids: ReadonlyArray<string>) => void;
}

/**
 * Who the page compares with: each a chip with its mark and a button that drops it, then a menu of
 * every other provider to tick, up to three at once. GitHub is the usual one, and the facts, the
 * Price card and Benchmarks each set the provider against every one ticked.
 */
function ComparePicker({ runner, compared, onCompared }: ComparePickerProps) {
  const ids = compared.map(({ id }) => id);
  const full = ids.length >= MOST_COMPARED;

  return (
    <div className="flex flex-wrap items-center gap-2">
      {compared.length > 0 && (
        <span className="text-body-s text-muted-foreground">Compared with</span>
      )}
      {compared.map((other) => (
        <span
          key={other.id}
          className="inline-flex h-8 items-center gap-1.5 rounded-full border bg-card pr-1 pl-1.5 text-body-s"
        >
          <RunnerMark id={other.id} />
          {other.name}
          <button
            type="button"
            aria-label={`Stop comparing with ${other.name}`}
            onClick={() => onCompared(ids.filter((id) => id !== other.id))}
            className="inline-flex size-6 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <CloseIcon className="size-3.5" />
          </button>
        </span>
      ))}
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="sm" />}>
          <PlusIcon />
          {compared.length === 0 ? 'Compare with…' : 'Add'}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="max-h-80">
          <DropdownMenuGroup>
            <DropdownMenuLabel>Compare with, up to {MOST_COMPARED}</DropdownMenuLabel>
            {choices
              .filter((other) => other.id !== runner.id)
              .map((other) => {
                const checked = ids.includes(other.id);

                return (
                  <DropdownMenuCheckboxItem
                    key={other.id}
                    checked={checked}
                    disabled={full && !checked}
                    onCheckedChange={(next: boolean) =>
                      onCompared(next ? [...ids, other.id] : ids.filter((id) => id !== other.id))
                    }
                  >
                    <RunnerMark id={other.id} />
                    {other.name}
                  </DropdownMenuCheckboxItem>
                );
              })}
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

interface RunnerPageProps {
  readonly runner: Runner;
  readonly read: RunnerRead;
  readonly search: ProviderSearch;
  readonly onSearch: (search: ProviderSearch) => void;
}

/**
 * One provider's page. Under its name, who it's compared with: GitHub unless the visitor picks
 * others, up to three. It leads with the four facts someone choosing a runner wants: what 4 vCPUs
 * cost a minute, how a job is billed, how its runner measured, each of the first and third against
 * every compared provider, and the systems it runs. Then the Price card works a price out for the
 * visitor's own jobs, with every list price a press away; Features answers each question in words,
 * how it works there and its source a press away; Benchmarks draws runnersbench's medians against
 * the compared providers'; and the scored repos on it close. Everything but the repos comes from
 * the scorer's catalogue, and all of it is in `/runners.json` and `/runners.md`.
 */
export function RunnerPage({ runner, read, search, onSearch }: RunnerPageProps) {
  const compared = comparedOf(runner, search.vs);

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
                ? 'GitHub-hosted runners, the baseline every other provider is compared against.'
                : 'Runners for GitHub Actions.'}
            </p>
            <Pages runner={runner} />
          </div>
        </header>

        <ComparePicker
          runner={runner}
          compared={compared}
          onCompared={(ids) => onSearch({ ...search, vs: vsOf(runner, ids) })}
        />

        <ul className="m-0 grid list-none grid-cols-1 gap-3 p-0 sm:grid-cols-2 lg:grid-cols-4">
          <PriceFact runner={runner} compared={compared} />
          <BillingFact runner={runner} />
          <MeasuredFact runner={runner} compared={compared} />
          <SystemsFact runner={runner} />
        </ul>

        <PriceCard runner={runner} compared={compared} search={search} onSearch={onSearch} />

        <FeaturesCard runner={runner} />

        <MeasuredPart
          runner={runner}
          compared={compared}
          measured={search.measured}
          onMeasured={(measured) => onSearch({ ...search, measured })}
        />

        <Repos runner={runner} read={read} />

        <p className="text-caption text-muted-foreground">
          Full provider data for agents: <Link href="/runners.json">/runners.json</Link> ·{' '}
          <Link href="/runners.md">/runners.md</Link>
        </p>
      </div>
    </SitePage>
  );
}
