import { sentenceCase } from '@ref0/ui/lib';

import { waitFit } from '../reports/peer-scales';
import { practiceList } from '../reports/score-parts';
import type { Practices, StoredReport } from '../reports/report';

/** A read of D1: the rows `sql` returns. */
export type Query = <Row>(sql: string) => Promise<ReadonlyArray<Row>>;

/** One bar of a histogram: what it counts, and how many repos. */
export interface Bin {
  readonly label: string;
  readonly repos: number;
}

/** A score histogram's bar: the scores from `from` to `from` + 4, and how many repos. */
export interface ScoreBin {
  readonly from: number;
  readonly repos: number;
}

/** A repo as a dot: its PR wait p50 and its score. */
export interface Dot {
  readonly repo: string;
  readonly wait: number;
  readonly score: number;
}

/** A size class's PR wait: how many repos, and their p25, p50 and p75, in minutes. */
export interface Range {
  readonly size: StoredReport['size'];
  readonly n: number;
  readonly p25: number;
  readonly p50: number;
  readonly p75: number;
}

/** How many repos the scorer found a practice in, of those it could tell. */
export interface Share {
  readonly name: string;
  readonly found: number;
  readonly read: number;
}

/** A side of a practice's split: how many repos, and their median wait for their size. */
export interface Side {
  readonly n: number;
  readonly median: number;
}

/** A practice's two sides, and whether both hold enough repos to lean on. */
export interface Pair {
  readonly name: string;
  readonly with: Side;
  readonly without: Side;
  readonly enough: boolean;
}

/** What a finding draws. */
export type Figure =
  | { readonly kind: 'scores'; readonly bins: ReadonlyArray<ScoreBin> }
  | {
      readonly kind: 'dots';
      readonly dots: ReadonlyArray<Dot>;
      readonly fast: number;
      readonly slow: number;
    }
  | {
      readonly kind: 'ranges';
      readonly ranges: ReadonlyArray<Range>;
      readonly thin: ReadonlyArray<{ readonly size: string; readonly n: number }>;
    }
  | { readonly kind: 'shares'; readonly shares: ReadonlyArray<Share> }
  | { readonly kind: 'pairs'; readonly pairs: ReadonlyArray<Pair>; readonly enough: number }
  | { readonly kind: 'bins'; readonly bins: ReadonlyArray<Bin>; readonly marked: number };

/** A dated claim the stored reports make: it, what it counts, how many, and how it was counted. */
export interface Finding {
  readonly id: string;
  /** The claim, as the heading states it, from the numbers read. */
  readonly claim: string;
  /** What the figure shows, in a line. */
  readonly about: string;
  /** What it was counted over: "scored repos with a run on main". */
  readonly cohort: string;
  readonly n: number;
  /** What to keep in mind reading it, where there's something. */
  readonly note?: string | undefined;
  /** The SQL over D1's tables that read its rows. */
  readonly sql: string;
  readonly figure: Figure;
}

/** The findings read at once: the date, the repos they're over, and each finding. */
export interface FindingsRead {
  /** When they were read, YYYY-MM-DD. */
  readonly read: string;
  /** How many scored repos, and the dates their newest reports span. */
  readonly scored: number;
  readonly from: string | null;
  readonly to: string | null;
  readonly findings: ReadonlyArray<Finding>;
}

/** Every repo's newest report, where it was scored: what every finding counts over. */
const SCORED = `WITH scored AS (
  SELECT reports.*
  FROM repos JOIN reports ON reports.id = repos.latest_report
  WHERE reports.score IS NOT NULL
)`;

/** Fewer repos than this on a side, and a comparison says too little to draw. */
export const FEWEST = 5;

/** Fewer repos than this on either side of a practice, and its gap is drawn faint. */
export const ENOUGH = 20;

/** A gap between two medians under this share is small, and said so. */
export const SMALL = 0.15;

/** A share as a whole percentage: "29%". */
export const percent = (share: number) => `${Math.round(share * 100)}%`;

/** A ratio to one decimal, dropping a trailing ".0": "2.4", "3". */
const times = (ratio: number) => `${Math.round(ratio * 10) / 10}`;

/** Each SQL row's number, which D1 may hand back as null for an empty group. */
const numberOf = (value: number | null | undefined) => value ?? 0;

/** The score's bars, 5 points each, and the claim their bands make. */
const scoreSql = `${SCORED}
SELECT MIN(score / 5, 19) * 5 AS from_score, COUNT(*) AS repos
FROM scored
GROUP BY from_score
ORDER BY from_score`;

interface ScoreRow {
  readonly from_score: number;
  readonly repos: number;
}

/** Scores by 5 points: how many score 75 or more, and how many under 50, where the colour turns. */
const scoreSpread = async (query: Query): Promise<Finding | undefined> => {
  const rows = await query<ScoreRow>(scoreSql);
  const counted = new Map(rows.map((row) => [row.from_score, row.repos]));
  const bins = Array.from({ length: 20 }, (_, step) => ({
    from: step * 5,
    repos: counted.get(step * 5) ?? 0,
  }));
  const n = bins.reduce((sum, bin) => sum + bin.repos, 0);
  if (n === 0) return undefined;

  const good = bins.reduce((sum, bin) => sum + (bin.from >= 75 ? bin.repos : 0), 0);
  const poor = bins.reduce((sum, bin) => sum + (bin.from < 50 ? bin.repos : 0), 0);

  return {
    id: 'scores',
    claim: `${good} of ${n} repos score 75 or more, and ${poor} score under 50`,
    about:
      "Each bar counts the repos whose newest score falls in its 5 points, in the score's colour.",
    cohort: 'scored repos',
    n,
    sql: scoreSql,
    figure: { kind: 'scores', bins },
  };
};

/** A PR wait this short or shorter is fast, in minutes. */
const FAST = 5;

/** A PR wait this long or longer is slow, in minutes. */
const SLOW = 20;

const dotsSql = `${SCORED}
SELECT repo, wait_p50 AS wait, score
FROM scored
WHERE wait_p50 > 0
ORDER BY repo`;

/** Score against wait: the lowest score a fast repo takes, and the highest a slow one reaches. */
const waitAndScore = async (query: Query): Promise<Finding | undefined> => {
  const dots = await query<Dot>(dotsSql);
  const fast = dots.flatMap((dot) => (dot.wait <= FAST ? [dot.score] : []));
  const slow = dots.flatMap((dot) => (dot.wait >= SLOW ? [dot.score] : []));
  if (fast.length === 0 || slow.length === 0) return undefined;

  return {
    id: 'wait-and-score',
    claim: `A PR wait of ${FAST} minutes or less scores at least ${Math.min(...fast)}; ${SLOW} minutes or more, at most ${Math.max(...slow)}`,
    about: `Each dot is a repo: its PR wait p50 across, its score up. ${fast.length} repos wait ${FAST} minutes or less, ${slow.length} wait ${SLOW} or more.`,
    cohort: 'scored repos with a PR wait',
    n: dots.length,
    note: 'The wait is most of the score, so this shows how the score is made as much as what repos do.',
    sql: dotsSql,
    figure: { kind: 'dots', dots, fast: FAST, slow: SLOW },
  };
};

const rangesSql = `${SCORED},
ranked AS (
  SELECT size, wait_p50,
    ROW_NUMBER() OVER (PARTITION BY size ORDER BY wait_p50) AS k,
    COUNT(*) OVER (PARTITION BY size) AS n
  FROM scored
  WHERE wait_p50 IS NOT NULL
)
SELECT size, n,
  MAX(CASE WHEN k = (n + 3) / 4 THEN wait_p50 END) AS p25,
  AVG(CASE WHEN k IN ((n + 1) / 2, (n + 2) / 2) THEN wait_p50 END) AS p50,
  MAX(CASE WHEN k = (3 * n + 3) / 4 THEN wait_p50 END) AS p75
FROM ranked
GROUP BY size, n`;

/** The size classes, smallest first. */
const sizes: ReadonlyArray<StoredReport['size']> = ['tiny', 'small', 'medium', 'large'];

/**
 * PR wait by size class, each class's p25, median and p75: how many times as long the largest
 * class with enough repos waits as the smallest, or that they wait about as long.
 */
const waitBySize = async (query: Query): Promise<Finding | undefined> => {
  const rows = await query<Range>(rangesSql);
  const bySize = new Map(rows.map((row) => [row.size, row]));
  const read = sizes.flatMap((size) => {
    const row = bySize.get(size);

    return row === undefined ? [] : [row];
  });
  const ranges = read.filter((row) => row.n >= FEWEST);
  const thin = read.flatMap((row) => (row.n < FEWEST ? [{ size: row.size, n: row.n }] : []));
  const least = ranges.at(0);
  const most = ranges.at(-1);
  if (least === undefined || most === undefined || least === most) return undefined;

  const ratio = most.p50 / least.p50;

  return {
    id: 'wait-by-size',
    claim:
      ratio < 1 + SMALL
        ? `${sentenceCase(most.size)} and ${least.size} repos' PRs wait about as long`
        : `${sentenceCase(most.size)} repos' PRs wait ${times(ratio)}× as long as ${least.size} repos'`,
    about:
      'Each size class: the PR wait p50 its middle repo waits, as a dot, and the middle half of its repos, from p25 to p75, as a line.',
    cohort: 'scored repos with a PR wait',
    n: read.reduce((sum, row) => sum + row.n, 0),
    note: 'A size class is the larger of two: by lines of code and by PR pushes a week.',
    sql: rangesSql,
    figure: { kind: 'ranges', ranges, thin },
  };
};

/** A practice D1 keeps a column for: the column, and the practice it holds. */
interface PracticeColumn {
  readonly column: string;
  readonly key: keyof Practices;
  /** What a repo with it has, as a claim says it: "a dependency cache". */
  readonly noun: string;
}

/** The practices D1 keeps, each by its column, as `loop/site.ts` writes them. */
const columns: ReadonlyArray<PracticeColumn> = [
  { column: 'cancel_in_progress', key: 'cancelInProgress', noun: 'superseded runs cancelled' },
  { column: 'path_filters', key: 'pathFilters', noun: 'path filters' },
  { column: 'affected', key: 'affected', noun: 'affected-only selection' },
  { column: 'draft_skip', key: 'draftSkip', noun: 'draft PRs skipped' },
  { column: 'merge_queue', key: 'mergeQueue', noun: 'a merge queue' },
  { column: 'scheduled', key: 'scheduled', noun: 'broad checks on a schedule' },
  { column: 'dep_cache', key: 'depCache', noun: 'a dependency cache' },
  { column: 'remote_cache', key: 'remoteCache', noun: 'a remote build cache' },
  { column: 'compiler_cache', key: 'compilerCache', noun: 'a compiler cache' },
  { column: 'frozen_install', key: 'frozenInstall', noun: 'lockfile-exact installs' },
  { column: 'shards_configured', key: 'shardsConfigured', noun: 'sharded tests' },
  { column: 'timeouts', key: 'timeouts', noun: 'job timeouts' },
  { column: 'fast_lint', key: 'fastLint', noun: 'a fast linter' },
  { column: 'test_results', key: 'testResults', noun: 'test results reported' },
  { column: 'dep_bots_batched', key: 'depBotsBatched', noun: 'batched dependency updates' },
  { column: 'agent_rules', key: 'agentRules', noun: 'agent rules or skills' },
  { column: 'pre_commit', key: 'preCommit', noun: 'pre-commit hooks' },
];

/** Each practice's name, as the report page names it, by its column. */
const practiceNames = new Map(
  columns.map(({ column, key }) => [
    column,
    practiceList.find((practice) => practice.key === key)?.name ?? column,
  ]),
);

/** Each practice's noun, by its column. */
const nouns = new Map(columns.map(({ column, noun }) => [column, noun]));

/**
 * Each scored repo once for each practice, with whether it has it, 1 or 0, or null where its files
 * couldn't say: the practices' columns turned to rows by one SELECT, since D1 caps a compound
 * SELECT's terms.
 */
const SIDES = `${SCORED},
practices AS (
  SELECT value AS practice FROM json_each('${JSON.stringify(columns.map(({ column }) => column))}')
),
sides AS (
  SELECT scored.*, practice,
    CASE practice
${columns.map(({ column }) => `      WHEN '${column}' THEN ${column}`).join('\n')}
    END AS has
  FROM scored CROSS JOIN practices
)`;

const sharesSql = `${SIDES}
SELECT practice, SUM(has) AS found, COUNT(has) AS read
FROM sides
GROUP BY practice`;

interface ShareRow {
  readonly practice: string;
  readonly found: number | null;
  readonly read: number;
}

/** How common each practice is, among the repos whose files said: the most and least common. */
const practiceShares = async (query: Query): Promise<Finding | undefined> => {
  const rows = await query<ShareRow>(sharesSql);
  const shares = rows
    .flatMap((row) =>
      row.read === 0 ? [] : [{ column: row.practice, found: numberOf(row.found), read: row.read }],
    )
    .toSorted((a, b) => b.found / b.read - a.found / a.read);
  const top = shares.at(0);
  const bottom = shares.at(-1);
  if (top === undefined || bottom === undefined || top === bottom) return undefined;

  return {
    id: 'practices',
    claim: `${percent(top.found / top.read)} of repos have ${nouns.get(top.column)}; ${percent(bottom.found / bottom.read)} have ${nouns.get(bottom.column)}`,
    about:
      'Each practice: the share of repos the scorer found it in, among those whose workflows and files it could read for it.',
    cohort: 'scored repos',
    n: Math.max(...shares.map((share) => share.read)),
    note: "A repo whose files couldn't say is left out of that practice's count, never counted as without it.",
    sql: sharesSql,
    figure: {
      kind: 'shares',
      shares: shares.map(({ column, found, read }) => ({
        name: practiceNames.get(column) ?? column,
        found,
        read,
      })),
    },
  };
};

/** A repo's p50 wait over what the scorer's fit expects for its lines, in SQL. */
const forSizeSql = `wait_p50 / MAX(${waitFit.least}, ${waitFit.at100k} * POW(MAX(lines, 1) / 100000.0, ${waitFit.power}))`;

const pairsSql = `${SIDES},
ranked AS (
  SELECT practice, has, ${forSizeSql} AS for_size,
    ROW_NUMBER() OVER (PARTITION BY practice, has ORDER BY ${forSizeSql}) AS k,
    COUNT(*) OVER (PARTITION BY practice, has) AS n
  FROM sides
  WHERE has IS NOT NULL AND wait_p50 > 0 AND lines > 0
)
SELECT practice, has, n,
  AVG(CASE WHEN k IN ((n + 1) / 2, (n + 2) / 2) THEN for_size END) AS median
FROM ranked
GROUP BY practice, has, n`;

/** How much shorter the wait with a practice is than without it, as a share: negative if longer. */
export const gapOf = (pair: Pick<Pair, 'with' | 'without'>) =>
  1 - pair.with.median / pair.without.median;

/**
 * How many practices come with a longer wait, said after the note's first sentence, or nothing
 * where none does.
 */
const backwardsWords = (count: number) => {
  if (count === 0) return '';

  const which =
    count === 1
      ? '1 practice goes the other way: its'
      : `${count} practices go the other way: their`;

  return ` ${which} repos wait longer for their size. The repos that take up a practice may be the slow ones, not slowed by it.`;
};

interface PairRow {
  readonly practice: string;
  readonly has: number;
  readonly n: number;
  readonly median: number;
}

/**
 * Wait for size with each practice and without it, each side's median: the practice whose repos
 * wait the least for their size against the rest, among those with enough repos on both sides,
 * or that none comes with a gap past `SMALL`; and how many go the other way.
 */
const practicePairs = async (query: Query): Promise<Finding | undefined> => {
  const rows = await query<PairRow>(pairsSql);
  const sides = new Map(rows.map((row) => [`${row.practice}/${row.has}`, row]));
  const pairs = columns
    .flatMap(({ column }) => {
      const found = sides.get(`${column}/1`);
      const missing = sides.get(`${column}/0`);
      if (found === undefined || missing === undefined) return [];

      return [
        {
          column,
          name: practiceNames.get(column) ?? column,
          with: { n: found.n, median: found.median },
          without: { n: missing.n, median: missing.median },
          enough: found.n >= ENOUGH && missing.n >= ENOUGH,
        },
      ];
    })
    .toSorted((a, b) => gapOf(b) - gapOf(a));
  const leaning = pairs.filter((pair) => pair.enough);
  const best = leaning.at(0);
  if (best === undefined) return undefined;

  const backwards = leaning.filter((pair) => gapOf(pair) <= -SMALL).length;
  const gap = gapOf(best);

  return {
    id: 'practices-and-wait',
    claim:
      gap < SMALL
        ? `No practice comes with a wait for size more than ${percent(SMALL)} shorter`
        : `Repos with ${nouns.get(best.column)} wait ${percent(gap)} less for their size than repos without`,
    about: `Each practice: the median repo's PR wait over what's usual for its size, with the practice and without. 1× is usual; under it is faster, to the right. Practices with under ${ENOUGH} repos on a side are faint.`,
    cohort: 'scored repos with a PR wait and lines counted',
    n: Math.max(...pairs.map((pair) => pair.with.n + pair.without.n)),
    note: `Medians across repos: correlations, not causes.${backwardsWords(backwards)}`,
    sql: pairsSql,
    figure: {
      kind: 'pairs',
      pairs: pairs.map(({ name, with: found, without, enough }) => ({
        name,
        with: found,
        without,
        enough,
      })),
      enough: ENOUGH,
    },
  };
};

/** A histogram's bar: its label, and the highest value it takes, the last taking the rest. */
interface Edge {
  readonly label: string;
  readonly upTo: number;
}

/** The SQL that sorts each repo's `column` into `edges`' bars, by index, the last for the rest. */
const binsSql = (column: string, edges: ReadonlyArray<Edge>) => `${SCORED}
SELECT CASE
${edges.map((edge, index) => `    WHEN ${column} <= ${edge.upTo} THEN ${index}`).join('\n')}
    ELSE ${edges.length}
  END AS bin, COUNT(*) AS repos
FROM scored
WHERE ${column} IS NOT NULL
GROUP BY bin
ORDER BY bin`;

/** A histogram finding: what it reads, its bars and how its claim and words are made. */
interface Histogram {
  readonly id: string;
  readonly column: string;
  readonly edges: ReadonlyArray<Edge>;
  /** The last bar's label: what's past the last edge. */
  readonly rest: string;
  /** The bars from this index on are what the claim counts. */
  readonly from: number;
  readonly claim: (share: string) => string;
  readonly about: string;
  readonly cohort: string;
}

interface BinRow {
  readonly bin: number;
  readonly repos: number;
}

/** Repos by a share, in bars; the share of them from the marked bar on, as the claim says. */
const histogram =
  ({ id, column, edges, rest, from, claim, about, cohort }: Histogram) =>
  async (query: Query): Promise<Finding | undefined> => {
    const sql = binsSql(column, edges);
    const rows = await query<BinRow>(sql);
    const counted = new Map(rows.map((row) => [row.bin, row.repos]));
    const bins = [...edges.map((edge) => edge.label), rest].map((label, index) => ({
      label,
      repos: counted.get(index) ?? 0,
    }));
    const n = bins.reduce((sum, bin) => sum + bin.repos, 0);
    if (n === 0) return undefined;

    const past = bins.slice(from).reduce((sum, bin) => sum + bin.repos, 0);

    return {
      id,
      claim: claim(percent(past / n)),
      about,
      cohort,
      n,
      sql,
      figure: { kind: 'bins', bins, marked: from },
    };
  };

/** How often PR heads go green only on a rerun: past 3%, the report says to fix flakes. */
const flakes = histogram({
  id: 'flakes',
  column: 'passed_on_rerun_rate',
  edges: [
    { label: 'None', upTo: 0 },
    { label: '1% or less', upTo: 0.01 },
    { label: '1–3%', upTo: 0.03 },
    { label: '3–12%', upTo: 0.12 },
  ],
  rest: 'Over 12%',
  from: 3,
  claim: (share) => `${share} of repos see over 3% of PR heads go green only on a rerun`,
  about:
    'Repos by the share of PR heads that failed, then passed when rerun. Past 3%, a report says to fix flakes; at 12%, the measure scores nothing.',
  cohort: 'scored repos',
});

/** How often main is red: past 1 run in 5. */
const mainRed = histogram({
  id: 'main-red',
  column: 'main_red_rate',
  edges: [
    { label: 'None', upTo: 0 },
    { label: '5% or less', upTo: 0.05 },
    { label: '5–20%', upTo: 0.2 },
    { label: '20–40%', upTo: 0.4 },
  ],
  rest: 'Over 40%',
  from: 3,
  claim: (share) => `Main fails more than 1 run in 5 in ${share} of repos`,
  about:
    "Repos by the share of their main branch's runs that failed. Full marks take 5% or less; at 40%, the measure scores nothing.",
  cohort: 'scored repos with runs on main',
});

/** How much of job time setup takes: past 35%, the report says to cache and build once. */
const setup = histogram({
  id: 'setup',
  column: 'setup_share',
  edges: [
    { label: '20% or less', upTo: 0.2 },
    { label: '20–35%', upTo: 0.35 },
    { label: '35–50%', upTo: 0.5 },
    { label: '50–70%', upTo: 0.7 },
  ],
  rest: 'Over 70%',
  from: 2,
  claim: (share) => `Setup takes over 35% of job time in ${share} of repos`,
  about:
    "Repos by the share of a sampled run's job time spent in setup steps. Past 35%, a report says to cache dependencies and build once.",
  cohort: 'scored repos with a sampled run',
});

/** Every finding, in the page's order: the score, the wait, practices, then reliability and setup. */
const finders: ReadonlyArray<(query: Query) => Promise<Finding | undefined>> = [
  scoreSpread,
  waitBySize,
  waitAndScore,
  practicePairs,
  practiceShares,
  flakes,
  mainRed,
  setup,
];

/** How many scored repos there are, and the dates their newest reports span. */
export const cohortSql = `${SCORED}
SELECT COUNT(*) AS scored, MIN(date) AS first, MAX(date) AS last
FROM scored`;

interface CohortRow {
  readonly scored: number;
  readonly first: string | null;
  readonly last: string | null;
}

/**
 * Every finding the stored reports support, read through `query` on `read`, YYYY-MM-DD: each one's
 * claim from its rows, and none where the rows are too few to say it.
 */
export const findingsOf = async (query: Query, read: string): Promise<FindingsRead> => {
  const [cohort, found] = await Promise.all([
    query<CohortRow>(cohortSql),
    Promise.all(finders.map(async (finder) => await finder(query))),
  ]);

  return {
    read,
    scored: cohort[0]?.scored ?? 0,
    from: cohort[0]?.first ?? null,
    to: cohort[0]?.last ?? null,
    findings: found.flatMap((finding) => (finding === undefined ? [] : [finding])),
  };
};
