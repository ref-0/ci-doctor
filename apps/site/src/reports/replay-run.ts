import { countOf, groupBy } from '@ref0/ui/lib';

import type { JobGraph, RunJob, SampledRun } from './replay-data';
import { shortName } from './graphs-jobs';
import { minutesWords } from './report-words';

/** The most rows a replay draws: past it, matrices fold into their slowest leg, then short jobs go. */
export const MOST_ROWS = 20;

/** A stretch of a run, in minutes from its start. */
export interface Stretch {
  readonly from: number;
  readonly to: number;
}

/** One row of the replay: a job, or a matrix's legs folded into the one that matters. */
export interface ReplayRow {
  readonly name: string;
  /** How many other jobs this row stands for: its matrix's other legs, folded into it. */
  readonly also: number;
  /** On the chain of jobs that set the run's span. */
  readonly onPath: boolean;
  /** The job on that chain that took longest, from when it showed to when it ended. */
  readonly setsWait: boolean;
  /** Ready, but not yet created by GitHub. */
  readonly late: Stretch | null;
  /** Created, waiting for a runner. */
  readonly queued: Stretch | null;
  readonly setup: Stretch | null;
  readonly work: Stretch | null;
  /** Ended, its matrix's slowest leg still running, with a job waiting on them all. */
  readonly waiting: Stretch | null;
  /** When it first shows: ready to run, created or started. */
  readonly appears: number;
  readonly ends: number;
}

/** The job that held back the most, across the sampled runs. */
export interface ReplayBlocker {
  readonly name: string;
  readonly heldJobs: number;
  readonly runs: number;
  readonly of: number;
}

/** The sampled PR run a report replays, drawn as rows on one minutes axis. */
export interface Replay {
  readonly id: number;
  /** How many sampled runs it was picked from. */
  readonly runs: number;
  readonly spanMin: number;
  readonly jobs: number;
  readonly rows: ReadonlyArray<ReplayRow>;
  /** The jobs left out to keep the rows few, and the longest of them. */
  readonly unshown: { readonly jobs: number; readonly longestMin: number } | null;
  /** The numbers that matter, each a short phrase, in order. */
  readonly facts: ReadonlyArray<string>;
  readonly blocker: ReplayBlocker | null;
}

/** A shard's number in its name, "(darwin, 2)", "shard 3", "4/10", and not "arm64" or "3.11". */
const shardNumber = /(?<![\w.])(\d+)(?:\/\d+)?(?![\w.])/g;

/** Two times this close, in minutes, are the same moment, as the scorer rounds them. */
const SAME_MOMENT = 0.2;

const isTimed = (job: RunJob) =>
  [job.startMin, job.endMin, job.queueMin, job.hiddenMin, job.setupMin, job.readyMin].every(
    (minutes) => Number.isFinite(minutes),
  );

/** The middle value, or the lower of the two middle ones, as the scorer's p50s are. */
const lowerMedian = (values: ReadonlyArray<number>) =>
  [...values].sort((a, b) => a - b)[Math.floor((values.length - 1) / 2)] ?? 0;

const median = (values: ReadonlyArray<number>) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length / 2;

  return sorted.length % 2 === 1
    ? (sorted[Math.floor(middle)] ?? 0)
    : ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2;
};

const stretch = (from: number, to: number): Stretch | null => (to > from ? { from, to } : null);

const lengthOf = (part: Stretch | null) => (part === null ? 0 : part.to - part.from);

/**
 * The run to replay: of the runs whose jobs fit the job graph (or all, when none do), the one whose
 * span is nearest the median wait, the more jobs breaking a tie.
 */
export const pickRun = (graph: JobGraph): SampledRun | undefined => {
  const usable = (graph.perRun ?? []).filter(
    (run) => Array.isArray(run.jobs) && run.jobs.some(isTimed) && Number.isFinite(run.spanMin),
  );
  const fitting = usable.filter((run) => run.fits);
  const pool = fitting.length > 0 ? fitting : usable;
  const target = graph.pathMinP50 ?? lowerMedian(pool.map((run) => run.spanMin));

  return [...pool].sort(
    (a, b) =>
      Math.abs(a.spanMin - target) - Math.abs(b.spanMin - target) || b.jobs.length - a.jobs.length,
  )[0];
};

/**
 * The run's shards: jobs whose names differ only in a number that counts 1 to n, or 0 to n − 1,
 * as a matrix's shards do. "Python 3.11" and "3.12" are versions, not shards.
 */
export const shardsOf = (jobs: ReadonlyArray<RunJob>): ReadonlyArray<ReadonlyArray<RunJob>> => {
  const numbered = jobs.flatMap((job) => {
    const last = [...job.name.matchAll(shardNumber)].at(-1);
    if (last === undefined) return [];

    const key = `${job.name.slice(0, last.index)}#${job.name.slice(last.index + last[0].length)}`;

    return [{ key, job, at: Number(last[1]) }];
  });

  return groupBy(numbered, ({ key }) => key).flatMap(([, members]) => {
    const numbers = members.map(({ at }) => at).sort((a, b) => a - b);
    const first = numbers[0] ?? -1;
    const counts = numbers.every((at, index) => at === first + index) && first <= 1;

    return members.length >= 2 && counts ? [members.map(({ job }) => job)] : [];
  });
};

/** A matrix leg's job, its name without the leg: "test (linux, 2)" → "test", "test 3" → "test #". */
const matrixKey = (name: string) => {
  const leg = /\s*\([^()]*\)$/.exec(name);
  if (leg !== null) return name.slice(0, leg.index);

  const last = [...name.matchAll(shardNumber)].at(-1);

  return last === undefined
    ? name
    : `${name.slice(0, last.index)}#${name.slice(last.index + last[0].length)}`;
};

/** The run's matrices: two or more jobs that are legs of one, "build (arm)" and "build (amd)". */
export const matricesOf = (jobs: ReadonlyArray<RunJob>): ReadonlyArray<ReadonlyArray<RunJob>> =>
  groupBy(
    jobs.filter((job) => matrixKey(job.name) !== job.name),
    (job) => matrixKey(job.name),
  ).flatMap(([, legs]) => (legs.length >= 2 ? [legs] : []));

/** The path's row that took longest, from when it showed to when it ended. */
const longestOnPath = (rows: ReadonlyArray<ReplayRow>) =>
  rows
    .filter((row) => row.onPath)
    .reduce<ReplayRow | undefined>(
      (most, row) =>
        most === undefined || row.ends - row.appears > most.ends - most.appears ? row : most,
      undefined,
    );

interface RowContext {
  readonly onPath: boolean;
  readonly waitsUntil: number;
}

/** A job's row: its stretches clamped so each starts where the one before it ends. */
const rowOf = (job: RunJob, { onPath, waitsUntil }: RowContext): ReplayRow => {
  const start = Math.max(job.startMin, 0);
  const end = Math.max(job.endMin, start);
  const queued = Math.min(Math.max(job.queueMin, 0), start);
  const late = Math.min(Math.max(job.hiddenMin, 0), start - queued);
  const setup = Math.min(Math.max(job.setupMin, 0), end - start);

  return {
    name: job.name,
    also: 0,
    onPath,
    setsWait: false,
    late: stretch(start - queued - late, start - queued),
    queued: stretch(start - queued, start),
    setup: stretch(start, start + setup),
    work: stretch(start + setup, end),
    waiting: waitsUntil > end + 0.05 ? { from: end, to: waitsUntil } : null,
    appears: start - queued - late,
    ends: end,
  };
};

/**
 * When each matrix leg that ended early waited until: its slowest leg's end, where a job became
 * ready then, or the run ended then, so something waited on them all.
 */
const waitsOf = (jobs: ReadonlyArray<RunJob>, matrices: ReadonlyArray<ReadonlyArray<RunJob>>) => {
  const runEnd = Math.max(...jobs.map((job) => job.endMin));
  const until = new Map<RunJob, number>();

  for (const group of matrices) {
    const slowest = Math.max(...group.map((job) => job.endMin));
    const waitedOn =
      Math.abs(runEnd - slowest) <= SAME_MOMENT ||
      jobs.some((job) => !group.includes(job) && Math.abs(job.readyMin - slowest) <= SAME_MOMENT);
    if (!waitedOn) continue;

    for (const job of group) until.set(job, slowest);
  }

  return until;
};

/** The most legs of the path's matrix a replay keeps as rows of their own, to show them wait. */
const MOST_PATH_LEGS = 10;

/**
 * One group folded into one row, its leg on the path or else the one that ended last, standing
 * for the rest; but the path's group keeps its rows, up to `MOST_PATH_LEGS`, so its wait shows.
 */
const foldGroup = (rows: ReadonlyArray<ReplayRow>, group: ReadonlyArray<RunJob>) => {
  const names = new Set(group.map((job) => job.name));
  const members = rows.filter((row) => names.has(row.name));
  const keep = members.find((row) => row.onPath) ?? members.toSorted((a, b) => b.ends - a.ends)[0];
  if (keep === undefined || members.length < 2) return rows;

  if (keep.onPath && members.length <= MOST_PATH_LEGS) return rows;

  const also = members.reduce((sum, row) => sum + 1 + row.also, 0) - 1;

  return rows.flatMap((row) =>
    row === keep ? [{ ...row, also }] : names.has(row.name) ? [] : [row],
  );
};

/**
 * The rows to draw: every job, or past `MOST_ROWS`, groups folded, the largest first, shards
 * before whole matrices, until they fit; then the path and the longest of the rest.
 */
const rowsToDraw = (
  rows: ReadonlyArray<ReplayRow>,
  groups: ReadonlyArray<ReadonlyArray<RunJob>>,
) => {
  let folded = rows;

  for (const group of groups) {
    if (folded.length <= MOST_ROWS) break;
    folded = foldGroup(folded, group);
  }

  if (folded.length <= MOST_ROWS) return { shown: folded, unshown: null };

  const longest = folded
    .filter((row) => !row.onPath)
    .toSorted((a, b) => b.ends - b.appears - (a.ends - a.appears));
  const room = Math.max(MOST_ROWS - folded.filter((row) => row.onPath).length, 0);
  const left = longest.slice(room);
  const dropped = new Set(left);

  return {
    shown: folded.filter((row) => !dropped.has(row)),
    unshown:
      left.length === 0
        ? null
        : {
            jobs: left.reduce((sum, row) => sum + 1 + row.also, 0),
            longestMin: Math.max(...left.map((row) => row.ends - row.appears)),
          },
  };
};

/**
 * The shards a fact speaks of: those on the path, or else the most shards of one job, where no
 * other job has as many, so the fact names one set.
 */
const shardsToTell = (shards: ReadonlyArray<ReadonlyArray<RunJob>>, path: ReadonlySet<string>) => {
  const onPath = shards.find((group) => group.some((job) => path.has(job.name)));
  if (onPath !== undefined) return onPath;

  const [most, next] = shards.toSorted((a, b) => b.length - a.length);

  return most !== undefined && most.length !== next?.length ? most : undefined;
};

/** How the slowest of a run's shards compares with their median: "slowest of 3 shards 1.46× the median". */
const shardFact = (shards: ReadonlyArray<ReadonlyArray<RunJob>>, path: ReadonlySet<string>) => {
  const group = shardsToTell(shards, path);
  if (group === undefined) return [];

  const took = group.map((job) => Math.max(job.endMin - job.startMin, 0));
  const middle = median(took);
  const ratio = middle > 0 ? Math.max(...took) / middle : 0;

  return ratio >= 1.05 ? [`slowest of ${group.length} shards is ${ratio.toFixed(2)}× median`] : [];
};

/** The run's numbers that matter, only those its data has. */
const factsOf = (
  rows: ReadonlyArray<ReplayRow>,
  shards: ReadonlyArray<ReadonlyArray<RunJob>>,
  path: ReadonlySet<string>,
) => {
  const setup = rows.reduce((sum, row) => sum + lengthOf(row.setup), 0);
  const ran = rows.reduce((sum, row) => sum + lengthOf(row.setup) + lengthOf(row.work), 0);
  const setupShare = ran > 0 ? Math.round((setup / ran) * 100) : 0;
  const onPath = rows.filter((row) => row.onPath);
  const pathQueued = onPath.reduce((sum, row) => sum + lengthOf(row.queued), 0);
  const pathLate = onPath.reduce((sum, row) => sum + lengthOf(row.late), 0);

  const facts = [
    ...shardFact(shards, path),
    ...(setupShare >= 5 ? [`setup is ${setupShare}% of job time`] : []),
    ...(pathQueued >= 0.5 ? [`${minutesWords(pathQueued)} queued on critical path`] : []),
    ...(pathLate >= 0.5
      ? [`${minutesWords(pathLate)} before GitHub created critical-path jobs`]
      : []),
  ];

  return facts.map((fact, index) =>
    index === 0 ? `${fact.charAt(0).toUpperCase()}${fact.slice(1)}` : fact,
  );
};

/**
 * The top blocker across the sampled runs, where the scorer named one and it ran in the replayed
 * run by that name: a matrix's name, "Tests (… - Partition …)", names no one job.
 */
const blockerOf = (
  graph: JobGraph,
  runs: number,
  jobs: ReadonlyArray<RunJob>,
): ReplayBlocker | null => {
  const top = graph.topBlockers?.[0];
  if (top === undefined || !jobs.some((job) => job.name === top.name)) return null;

  if (!(top.heldJobs >= 1) || !(top.runs >= 1)) return null;

  return { name: top.name, heldJobs: top.heldJobs, runs: top.runs, of: graph.runsUsed ?? runs };
};

/**
 * The replay of a report's job graph: the sampled PR run nearest the median wait, each job's
 * queue, setup and work as stretches on one minutes axis, the jobs on the path that set the wait,
 * the matrix legs that waited on their slowest, and the numbers that matter. None where the
 * report has no sampled runs, as an older scorer's doesn't.
 */
export const replayOf = (graph: JobGraph | null | undefined): Replay | undefined => {
  const run = graph === null || graph === undefined ? undefined : pickRun(graph);
  if (graph === null || graph === undefined || run === undefined) return undefined;

  const jobs = run.jobs.filter(isTimed);
  const path = new Set(Array.isArray(run.path) ? run.path : []);
  const shards = shardsOf(jobs);
  const matrices = matricesOf(jobs);
  const until = waitsOf(jobs, matrices);
  const timed = jobs
    .map((job) => rowOf(job, { onPath: path.has(job.name), waitsUntil: until.get(job) ?? 0 }))
    .toSorted((a, b) => a.appears - b.appears || a.name.localeCompare(b.name));
  const longest = longestOnPath(timed);
  const rows = timed.map((row) => (row === longest ? { ...row, setsWait: true } : row));
  const { shown, unshown } = rowsToDraw(rows, [
    ...shards.toSorted((a, b) => b.length - a.length),
    ...matrices.toSorted((a, b) => b.length - a.length),
  ]);
  const runs = graph.perRun?.length ?? 1;

  return {
    id: run.id,
    runs,
    spanMin: Math.max(run.spanMin, ...rows.map((row) => row.ends)),
    jobs: jobs.length,
    rows: shown,
    unshown,
    facts: factsOf(rows, shards, path),
    blocker: blockerOf(graph, runs, jobs),
  };
};

/** Steps an axis may take, in minutes. */
const steps = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 20, 30, 60, 120, 180, 240, 360];

/** The axis's ticks, in minutes from 0, at most six, at a round step. */
export const ticksOf = (span: number) => {
  const step = steps.find((each) => span / each <= 5) ?? Math.ceil(span / 5);
  const count = Math.floor(span / step + 1e-9);

  return Array.from({ length: count + 1 }, (_, index) => Math.round(index * step * 10) / 10);
};

/** What the replay is: "Median of 6 sampled PR runs: 54.6 minutes, 48 jobs." */
export const introWords = ({ runs, spanMin, jobs }: Replay) =>
  `${runs === 1 ? 'Sampled PR run' : `Median of ${runs} sampled PR runs`}: ${minutesWords(spanMin)}, ${countOf(jobs, 'job', 'jobs')}.`;

/** A row's times in words, for its tooltip and a screen reader: "queued 0.2 minutes · work 1.3 minutes". */
export const rowWords = (row: ReplayRow) => {
  const parts: ReadonlyArray<readonly [number, string]> = [
    [lengthOf(row.late), 'created late'],
    [lengthOf(row.queued), 'queued'],
    [lengthOf(row.setup), 'setup'],
    [lengthOf(row.work), 'work'],
    [lengthOf(row.waiting), 'waited on slowest leg'],
  ];
  const said = parts.flatMap(([minutes, what]) =>
    minutes >= 0.05 ? [`${what} ${minutesWords(minutes)}`] : [],
  );

  return [
    ...said,
    ...(row.also > 0 ? [`plus ${countOf(row.also, 'similar leg', 'similar legs')}`] : []),
    ...(row.onPath ? ['critical path'] : []),
  ].join(' · ');
};

/**
 * A row's name as the replay labels it, in at most `most` characters: a reusable workflow's
 * repeated parts dropped, as the graph's boxes do; a folded group's leg values dropped for its
 * count; and a name still too long cut at the end of its first part, so the job's own name shows
 * whole: "linux-x64-asan / test / test (linux, 1)" and 2 more → "linux-x64-asan / test ×3".
 */
export const replayLabel = (name: string, also: number, most: number) => {
  const short = shortName(name);
  const named = also > 0 ? `${short.replace(/ \([^()]*\)$/, '')} ×${also + 1}` : short;
  if (named.length <= most) return named;

  const split = named.indexOf(' / ');
  if (split === -1) return `${named.slice(0, most - 1).trimEnd()}…`;

  const rest = named.slice(split);
  const room = most - rest.length - 1;

  return room >= 4
    ? `${named.slice(0, room).trimEnd()}…${rest}`
    : `${named.slice(0, most - 1).trimEnd()}…`;
};
