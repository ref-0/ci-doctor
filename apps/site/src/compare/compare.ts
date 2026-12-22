import { nameOf } from '../reports/peer-tone';
import type { StoredReport } from '../reports/report';
import { listWords } from '../reports/report-words';
import { practicesOf, practiceList } from '../reports/score-parts';

/** The most repos a comparison sets side by side. */
export const MOST_COMPARED = 3;

/** A wait this many times another's, or less, is about the same time. */
const ABOUT_THE_SAME = 1.1;

/** One repo of a comparison, as the store holds it: scored, measured but unscored, or none. */
export type CompareEntry =
  | {
      readonly kind: 'scored';
      readonly repo: string;
      readonly language: string | null;
      readonly report: StoredReport;
      readonly score: number;
    }
  | {
      readonly kind: 'unscored';
      readonly repo: string;
      readonly language: string | null;
      readonly report: StoredReport;
    }
  | { readonly kind: 'missing'; readonly repo: string };

/** A comparison's data: its repos in the order the path names them, or a path that names none. */
export type CompareRead =
  | { readonly kind: 'compare'; readonly entries: ReadonlyArray<CompareEntry> }
  | { readonly kind: 'invalid' };

interface NamedRepos {
  readonly kind: 'repos';
  readonly repos: ReadonlyArray<string>;
}

interface InvalidRepos {
  readonly kind: 'invalid';
}

/**
 * The repos `/compare/<owner>/<repo>/<owner>/<repo>[/<owner>/<repo>]` names: undefined for a path
 * outside `/compare`, and invalid for an odd count of segments, fewer than 2 repos or more than
 * 3, or one repo named twice in any case.
 */
export const compareRepos = (pathname: string): NamedRepos | InvalidRepos | undefined => {
  if (pathname !== '/compare' && !pathname.startsWith('/compare/')) return undefined;

  const segments = pathname.slice('/compare/'.length).split('/');
  const valid = segments.every((segment) => /^[\w.-]+$/.test(segment));
  if (!valid || segments.length % 2 !== 0) return { kind: 'invalid' };

  const repos = segments.flatMap((owner, i) =>
    i % 2 === 0 ? [`${owner}/${segments[i + 1]}`] : [],
  );
  const distinct = new Set(repos.map((repo) => repo.toLowerCase())).size === repos.length;
  if (repos.length < 2 || repos.length > MOST_COMPARED || !distinct) return { kind: 'invalid' };

  return { kind: 'repos', repos };
};

/** A comparison's address, for its repos in order. */
export const compareHref = (repos: ReadonlyArray<string>) => `/compare/${repos.join('/')}`;

/**
 * Each repo's short name, without its owner, unless two share it, when both keep their owner:
 * "oxc", "biome", or "pip/cli" and "mo/cli".
 */
export const shortNames = (repos: ReadonlyArray<string>) => {
  const names = repos.map(nameOf);

  return repos.map((repo, i) =>
    names.filter((name) => name.toLowerCase() === names[i]?.toLowerCase()).length > 1
      ? repo
      : (names[i] ?? repo),
  );
};

/** A scored entry's PR wait p50, or none. */
const waitOf = (entry: CompareEntry) => (entry.kind === 'missing' ? null : entry.report.wait.p50);

/** The three medals, first to third. */
export type Medal = 'gold' | 'silver' | 'bronze';

const medals: ReadonlyArray<Medal> = ['gold', 'silver', 'bronze'];

/**
 * Each scored repo's medal by score, the highest gold; a tie goes to the shorter PR wait, then to
 * the order the path names them. Unscored and missing repos get none, and a lone scored repo
 * none either, with nothing to rank it against.
 */
export const medalsOf = (entries: ReadonlyArray<CompareEntry>): ReadonlyMap<string, Medal> => {
  const ranked = entries
    .flatMap((entry, order) => (entry.kind === 'scored' ? [{ entry, order }] : []))
    .toSorted(
      (a, b) =>
        b.entry.score - a.entry.score ||
        (waitOf(a.entry) ?? Infinity) - (waitOf(b.entry) ?? Infinity) ||
        a.order - b.order,
    );
  if (ranked.length < 2) return new Map();

  return new Map(ranked.map(({ entry }, i) => [entry.repo, medals[i] ?? 'bronze']));
};

/**
 * The repos in medal order, gold first, so the columns read first to third; those without a medal
 * follow in the order the path names them.
 */
export const byPlace = (
  entries: ReadonlyArray<CompareEntry>,
  placed: ReadonlyMap<string, Medal>,
): ReadonlyArray<CompareEntry> => {
  const place = (entry: CompareEntry) => {
    const medal = placed.get(entry.repo);

    return medal === undefined ? medals.length : medals.indexOf(medal);
  };

  return entries.toSorted((a, b) => place(a) - place(b));
};

/**
 * The comparison's headline, from PR wait p50, fastest against slowest: how many times faster, to
 * one decimal; under 1.1×, about the same time. None where fewer than two repos have a wait.
 */
export type Headline =
  | {
      readonly kind: 'faster';
      readonly fast: string;
      readonly slow: string;
      readonly times: string;
    }
  | { readonly kind: 'same'; readonly names: ReadonlyArray<string> };

/** The comparison's headline, or none where fewer than two repos have a PR wait. */
export const headlineOf = (entries: ReadonlyArray<CompareEntry>): Headline | undefined => {
  const names = shortNames(entries.map((entry) => entry.repo));
  const timed = entries.flatMap((entry, i) => {
    const wait = waitOf(entry);

    return wait === null || wait <= 0 ? [] : [{ name: names[i] ?? entry.repo, wait }];
  });
  if (timed.length < 2) return undefined;

  const byWait = timed.toSorted((a, b) => a.wait - b.wait);
  const fast = byWait[0];
  const slow = byWait.at(-1);
  if (fast === undefined || slow === undefined) return undefined;

  const times = slow.wait / fast.wait;
  if (times < ABOUT_THE_SAME) return { kind: 'same', names: timed.map((repo) => repo.name) };

  return { kind: 'faster', fast: fast.name, slow: slow.name, times: times.toFixed(1) };
};

/** The headline as one line of plain text, for the page's description. */
export const headlineText = (headline: Headline) =>
  headline.kind === 'faster'
    ? `${headline.fast} finishes PR checks ${headline.times}× faster than ${headline.slow}`
    : `${listWords(headline.names)} finish PR checks in about the same time`;

/** Which way a measure is better: lower, higher, or neither, a fact about the repo. */
type Better = 'lower' | 'higher' | 'neither';

/** One measure the comparison sets side by side. */
interface MeasureSpec {
  readonly key: string;
  readonly name: string;
  readonly about: string;
  readonly better: Better;
  readonly unit: 'minutes' | 'seconds' | 'share' | 'count' | 'lines';
  readonly of: (report: StoredReport) => number | null | undefined;
}

/** The measures, in the report page's order: how long a PR waits, whether a red means something, what CI costs. */
const measureSpecs: ReadonlyArray<MeasureSpec> = [
  {
    key: 'p50',
    name: 'PR wait p50',
    about: 'Median time from push to last check.',
    better: 'lower',
    unit: 'minutes',
    of: (report) => report.wait.p50,
  },
  {
    key: 'p90',
    name: 'PR wait p90',
    about: '1 in 10 PRs waits longer.',
    better: 'lower',
    unit: 'minutes',
    of: (report) => report.wait.p90,
  },
  {
    key: 'red',
    name: 'Failed PR pushes',
    about: 'PR pushes with failing checks.',
    better: 'lower',
    unit: 'share',
    of: (report) => report.wait.redRate,
  },
  {
    key: 'rerun',
    name: 'Green on rerun',
    about: 'Failed, then passed on rerun (flakes).',
    better: 'lower',
    unit: 'share',
    of: (report) => report.wait.passedOnRerunRate,
  },
  {
    key: 'main',
    name: 'Main red',
    about: 'Failed runs on main.',
    better: 'lower',
    unit: 'share',
    of: (report) => report.main.redRate,
  },
  {
    key: 'minutes',
    name: 'CI per merged PR',
    about: 'Total PR job minutes per merge.',
    better: 'lower',
    unit: 'count',
    of: (report) => report.efficiency.jobMinutesPerMergedPr,
  },
  {
    key: 'setup',
    name: 'Setup',
    about: 'Share of job time spent on setup.',
    better: 'lower',
    unit: 'share',
    of: (report) => report.jobs?.setupShare,
  },
  {
    key: 'queue',
    name: 'Queue p90',
    about: 'Time the slowest 10% of jobs wait for a runner.',
    better: 'lower',
    unit: 'seconds',
    of: (report) => report.jobs?.queueP90Sec,
  },
  {
    key: 'pushes',
    name: 'PR pushes per week',
    about: 'Weekly PR CI traffic.',
    better: 'neither',
    unit: 'count',
    of: (report) => report.headsPerWeek,
  },
  {
    key: 'lines',
    name: 'Lines of code',
    about: 'Codebase size (context only).',
    better: 'neither',
    unit: 'lines',
    of: (report) => report.profile.linesOfCode,
  },
];

/** One measure across the repos: each one's value, or none, and which are best. */
export interface MeasureRow {
  readonly key: string;
  readonly name: string;
  readonly about: string;
  readonly unit: MeasureSpec['unit'];
  readonly values: ReadonlyArray<number | null>;
  /** The repos, by place, that hold the best value; none where all that have one tie, or the measure has no better. */
  readonly best: ReadonlySet<number>;
}

/** A finite number, or none. */
const finite = (value: number | null | undefined) =>
  value === null || value === undefined || !Number.isFinite(value) ? null : value;

/** The places holding the best of `values`, or none where fewer than two differ. */
const bestOf = (values: ReadonlyArray<number | null>, better: Better): ReadonlySet<number> => {
  const known = values.flatMap((value) => (value === null ? [] : [value]));
  if (better === 'neither' || known.length < 2 || new Set(known).size === 1) return new Set();

  const best = better === 'lower' ? Math.min(...known) : Math.max(...known);

  return new Set(values.flatMap((value, i) => (value === best ? [i] : [])));
};

/** The measures side by side, a row each, the best of each marked; a missing repo's are none. */
export const measureRows = (entries: ReadonlyArray<CompareEntry>): ReadonlyArray<MeasureRow> =>
  measureSpecs.map((spec) => {
    const values = entries.map((entry) =>
      entry.kind === 'missing' ? null : finite(spec.of(entry.report)),
    );

    return {
      key: spec.key,
      name: spec.name,
      about: spec.about,
      unit: spec.unit,
      values,
      best: bestOf(values, spec.better),
    };
  });

/** Whether a practice is in place in a repo, missing, or couldn't be told. */
export type Found = 'yes' | 'no' | 'unknown';

/** One practice across the repos. */
export interface PracticeCompareRow {
  readonly name: string;
  readonly about: string;
  readonly found: ReadonlyArray<Found>;
}

/**
 * The practices across the repos, in the guide's order: in place in each, missing, or unknown,
 * which is every one for a missing repo or a report from before the scorer read practices.
 */
export const practiceRows = (
  entries: ReadonlyArray<CompareEntry>,
): ReadonlyArray<PracticeCompareRow> => {
  const read = entries.map((entry) => {
    const practices = entry.kind === 'missing' ? undefined : practicesOf(entry.report.practices);

    return {
      inPlace: new Set(practices?.inPlace.map((practice) => practice.name)),
      missing: new Set(practices?.missing.map((practice) => practice.name)),
    };
  });

  return practiceList.map((practice) => ({
    name: practice.name,
    about: practice.about,
    found: read.map(({ inPlace, missing }): Found => {
      if (inPlace.has(practice.name)) return 'yes';

      return missing.has(practice.name) ? 'no' : 'unknown';
    }),
  }));
};

/**
 * The comparison with `next` added, where there's room, or in place of the repo at `slot`; the
 * same repos where `next` is already among them.
 */
export const swapped = (repos: ReadonlyArray<string>, next: string, slot: number | 'add') => {
  if (repos.some((repo) => repo.toLowerCase() === next.toLowerCase())) return repos;

  return slot === 'add'
    ? [...repos, next].slice(0, MOST_COMPARED)
    : repos.map((repo, i) => (i === slot ? next : repo));
};

/**
 * A repo as typed into the form, `owner/name`, or a GitHub address of one; undefined for
 * anything else.
 */
export const typedRepo = (typed: string) => {
  const match =
    /^(?:https?:\/\/)?(?:www\.)?(?:github\.com\/)?([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/.exec(
      typed.trim(),
    );

  return match === null ? undefined : `${match[1]}/${match[2]}`;
};
