#!/usr/bin/env node
/**
 * slow-test-note.ts: says, on a pull request's own run, which of the test files it added or changed
 * got slow. It compares each one's time in this run with the median of the base branch's newest runs
 * of the same file, and flags:
 *   - a new file that takes over `--new-limit` seconds (10);
 *   - a changed file that grew by more than `--grow-seconds` (5) or `--grow-ratio` (0.5) of the base
 *     branch's median, whichever is larger.
 * It never fails CI. It prints one `Slow tests` annotation a run, a notice when nothing is flagged and
 * a warning when something is, or when it couldn't read its inputs, and a table in the job's summary.
 *
 *     node slow-test-note.ts --save <baseline.json> [--prev <baseline.json>] [--sha <sha>] <records...>
 *     node slow-test-note.ts --note --changed <name-status-file> [--baseline <baseline.json>] [--only-ran] <records...>
 *
 * Where it runs: in CI. `--save` on the base branch, in a run that ran the files fresh, such as a
 * sweep; `--note` in the pull request's test job, after the tests. README.md has both steps.
 *
 * Reads: `test-record.ts`'s records, from a file of `ci-record {json}` lines (a job's log, or the
 * file `TEST_RECORDS` names) or one record as JSON (`TEST_RECORD_FILE`). A record holds only files
 * that ran, so a replay from a task cache is never taken for a time. Only a passing file's time
 * counts: a failed file's time isn't the file's. `--changed` is the output of
 * `git diff --no-renames --name-status <base>...HEAD`.
 *
 * `--only-ran` is for a job that runs one shard: it leaves out the changed files its records don't
 * name, which another shard notes. Without it, a changed file with no record is listed as not run.
 * `--save` drops a file that no longer exists under `--root`, the repo's root, which is the folder it
 * runs in unless you say otherwise.
 *
 * Configure: the flags above, `--window` (3), how many of the base branch's runs the median takes,
 * and `--tests`, the pattern a test file's path matches. `RECORD_PREFIX` must match
 * `test-record.ts`'s. Both sides must be measured the same way: the same runner size, and the same
 * workers beside the file.
 *
 * Tests: `node --test slow-test-note.test.ts`. Node 24 or later, no npm dependencies.
 *
 * Reference implementation from a production monorepo; adapt to your repo.
 */
import { appendFileSync, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { argv, env, exit, stderr, stdout } from 'node:process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

// ---- Config -------------------------------------------------------------------------------------

/** What starts each record's line in a job's log. Keep it equal to `test-record.ts`'s. */
export const RECORD_PREFIX = 'ci-record ';

/** The annotation's title, which a merge step looks for. */
export const TITLE = 'Slow tests';

/** The limits, in the units the flags take. */
export interface Limits {
  /** A new file past this many seconds is flagged. */
  readonly newLimit: number;
  /** A changed file is flagged past this many seconds over the base branch's median, */
  readonly growSeconds: number;
  /** or past this share of that median, whichever is larger. */
  readonly growRatio: number;
  /** How many of the base branch's runs of a file the median takes. */
  readonly window: number;
}

export const LIMITS: Limits = { newLimit: 10, growSeconds: 5, growRatio: 0.5, window: 3 };

/** A test file's path, unless `--tests` says otherwise. */
export const TESTS = String.raw`\.(test|spec)\.[cm]?[jt]sx?$`;

/** The most files one annotation lists: GitHub cuts a message off at about 4,000 characters. */
export const LISTED = 20;

/** The largest input file read, in bytes. */
export const MAX_BYTES = 64 * 1024 * 1024;

// ---- Reading ------------------------------------------------------------------------------------

/**
 * What a set of records says of each file: a passing file's time in ms, the files skipped whole, and
 * every file the records name, whatever its state.
 */
export interface Times {
  readonly passed: ReadonlyMap<string, number>;
  readonly skipped: ReadonlySet<string>;
  readonly ran: ReadonlySet<string>;
}

const isFileRun = (value: unknown): value is readonly [string, string, number] =>
  Array.isArray(value) &&
  typeof value[0] === 'string' &&
  typeof value[1] === 'string' &&
  typeof value[2] === 'number' &&
  Number.isFinite(value[2]) &&
  value[2] >= 0;

/** The records in `text`: each `ci-record` line's, or the whole text's when it is one record. */
const recordsIn = (text: string): unknown[] => {
  const records: unknown[] = [];

  for (const line of text.split('\n')) {
    const at = line.indexOf(RECORD_PREFIX);
    if (at === -1) continue;

    try {
      records.push(JSON.parse(line.slice(at + RECORD_PREFIX.length)));
    } catch {
      // A line cut off mid-record, as a cancelled job leaves one: the other lines still count.
    }
  }
  if (records.length > 0) return records;

  try {
    return [JSON.parse(text)];
  } catch {
    return [];
  }
};

/**
 * Each file's time from the records in `texts`. A file that ran more than once keeps its longest
 * passing time, so a second, warm run can't hide a slow first one.
 */
export const timesOf = (texts: ReadonlyArray<string>): Times => {
  const passed = new Map<string, number>();
  const skipped = new Set<string>();
  const ran = new Set<string>();

  for (const record of texts.flatMap(recordsIn)) {
    if (typeof record !== 'object' || record === null) continue;

    const { kind, files } = record as { kind?: unknown; files?: unknown };
    if (kind !== 'tests' || !Array.isArray(files)) continue;

    for (const run of files) {
      if (!isFileRun(run)) continue;

      const [file, state, millis] = run;
      ran.add(file);
      if (state === 'skipped') skipped.add(file);
      if (state === 'passed') passed.set(file, Math.max(passed.get(file) ?? 0, Math.round(millis)));
    }
  }

  for (const file of passed.keys()) skipped.delete(file);
  return { passed, skipped, ran };
};

/** A test file a pull request added (`A`) or changed (`M`). */
export interface Changed {
  readonly status: 'A' | 'M';
  readonly file: string;
}

/** The added and changed test files in `git diff --no-renames --name-status`'s output, by path. */
export const changedTests = (nameStatus: string, tests: RegExp): Changed[] => {
  const byFile = new Map<string, 'A' | 'M'>();

  for (const line of nameStatus.split('\n')) {
    const [status, file, ...rest] = line.replace(/\r$/, '').split('\t');
    if ((status !== 'A' && status !== 'M') || file === undefined || rest.length > 0) continue;
    if (tests.test(file)) byFile.set(file, status);
  }

  return [...byFile]
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([file, status]) => ({ status, file }));
};

// ---- The baseline -------------------------------------------------------------------------------

/** The base branch's times: each file's newest runs in ms, newest first, and the commit of the newest. */
export interface Baseline {
  readonly sha: string;
  readonly files: Readonly<Record<string, ReadonlyArray<number>>>;
}

/** A baseline from its JSON, or nothing when it isn't one. Times that aren't numbers are dropped. */
export const baselineOf = (text: string, window: number): Baseline | undefined => {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return undefined;
  }
  if (typeof parsed !== 'object' || parsed === null) return undefined;

  const { sha, files } = parsed as { sha?: unknown; files?: unknown };
  if (typeof files !== 'object' || files === null || Array.isArray(files)) return undefined;

  const kept: Record<string, number[]> = {};
  for (const [file, samples] of Object.entries(files)) {
    if (!Array.isArray(samples)) continue;

    const clean = samples.filter(
      (ms): ms is number => typeof ms === 'number' && Number.isFinite(ms) && ms >= 0,
    );
    if (clean.length > 0) kept[file] = clean.slice(0, window);
  }

  return { sha: typeof sha === 'string' ? sha : '', files: kept };
};

/**
 * `previous` with one more run's times in front. A file this run didn't run keeps the times it had,
 * since a run that selects by the diff runs few files, unless `gone` names it as deleted.
 */
export const merged = (
  previous: Baseline | undefined,
  run: ReadonlyMap<string, number>,
  sha: string,
  window: number,
  gone: (file: string) => boolean = () => false,
): Baseline => {
  const files: Record<string, ReadonlyArray<number>> = {};

  for (const [file, samples] of Object.entries(previous?.files ?? {})) {
    if (!gone(file)) files[file] = samples.slice(0, window);
  }
  for (const [file, ms] of run) files[file] = [ms, ...(files[file] ?? [])].slice(0, window);

  return {
    sha,
    files: Object.fromEntries(
      Object.entries(files).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    ),
  };
};

/** The median: the middle value, or the mean of the middle two. */
export const median = (values: ReadonlyArray<number>) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;

  if (sorted.length === 0) throw new Error('no median of no values');
  if (sorted.length % 2) return sorted[middle]!;
  return (sorted[middle - 1]! + sorted[middle]!) / 2;
};

// ---- The comparison -----------------------------------------------------------------------------

/**
 * What the note says of one file:
 *   - `new`: added, and past the limit for a new file;
 *   - `grew`: changed, and past its allowance over the base branch's median;
 *   - `ok`: within its limit;
 *   - `no-baseline`: changed, but the base branch has no time for it, so nothing was compared;
 *   - `skipped`: every test in it was skipped here;
 *   - `not-run`: the records have no passing time for it: it failed, or the run never selected it.
 */
export type Verdict = 'new' | 'grew' | 'ok' | 'no-baseline' | 'skipped' | 'not-run';

export interface Checked {
  readonly file: string;
  readonly status: 'A' | 'M';
  readonly verdict: Verdict;
  /** This run's time, in ms. */
  readonly here?: number;
  /** The base branch's median, in ms, and how many runs it is the median of. */
  readonly base?: number;
  readonly samples: number;
}

/** How far over its base median a changed file may go, in ms. */
export const allowance = (base: number, limits: Limits) =>
  Math.max(limits.growSeconds * 1000, base * limits.growRatio);

/** Each changed test file's verdict. */
export const compare = (
  changed: ReadonlyArray<Changed>,
  times: Times,
  baseline: Baseline | undefined,
  limits: Limits,
): Checked[] =>
  changed.map(({ file, status }) => {
    const here = times.passed.get(file);
    const history = status === 'M' ? (baseline?.files[file] ?? []).slice(0, limits.window) : [];
    const base = history.length > 0 ? median(history) : undefined;
    const row = { file, status, samples: history.length, ...(base === undefined ? {} : { base }) };

    if (here === undefined)
      return { ...row, verdict: times.skipped.has(file) ? 'skipped' : 'not-run' };
    if (status === 'A')
      return { ...row, here, verdict: here > limits.newLimit * 1000 ? 'new' : 'ok' };
    if (base === undefined) return { ...row, here, verdict: 'no-baseline' };
    return { ...row, here, verdict: here - base > allowance(base, limits) ? 'grew' : 'ok' };
  });

// ---- Output -------------------------------------------------------------------------------------

/** Milliseconds as seconds, to a tenth. */
export const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} s`;

/** A path as it may be printed: control characters, backticks and bars removed, and cut at 200. */
const shown = (file: string) => file.replace(/[\u0000-\u001f\u007f`|]/g, '?').slice(0, 200);

/** A workflow command's message, with what GitHub reads as the command's own syntax escaped. */
const escaped = (message: string) =>
  message.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');

const detail = (row: Checked, limits: Limits) => {
  if (row.verdict === 'new') return `new, ${seconds(row.here!)}, over ${limits.newLimit} s`;
  return `${seconds(row.here!)}, from a median of ${seconds(row.base!)} over ${row.samples} of the base branch's runs`;
};

/**
 * The run's one annotation. A file the note couldn't compare is counted in it, so "nothing flagged"
 * never reads as "everything checked".
 */
export const annotation = (checked: ReadonlyArray<Checked>, limits: Limits): string => {
  const flagged = checked.filter(({ verdict }) => verdict === 'new' || verdict === 'grew');
  const unread = checked.filter(
    ({ verdict }) => verdict === 'no-baseline' || verdict === 'not-run',
  ).length;
  const also = unread > 0 ? `, ${unread} not compared` : '';
  if (flagged.length === 0) {
    return `::notice title=${TITLE}::${escaped(`none of ${checked.length} added or changed test files flagged${also}`)}`;
  }

  const lines = flagged.slice(0, LISTED).map((row) => `${shown(row.file)}: ${detail(row, limits)}`);
  const more =
    flagged.length > LISTED ? [`and ${flagged.length - LISTED} more, in the job's summary`] : [];
  const head = `${flagged.length} of ${checked.length} added or changed test files flagged${also}. Make each faster, or say in the pull request why its time is real work.`;

  return `::warning title=${TITLE}::${escaped([head, ...lines, ...more].join('\n'))}`;
};

/** The annotation for a run whose inputs couldn't be read. It warns, so a broken note isn't a clean one. */
export const unreadable = (why: string) =>
  `::warning title=${TITLE}::${escaped(`not checked: ${why}`)}`;

const LABELS: Readonly<Record<Verdict, string>> = {
  new: '**slow, new**',
  grew: '**slow, grew**',
  ok: 'ok',
  'no-baseline': 'no base time',
  skipped: 'skipped here',
  'not-run': 'no passing time here',
};

/** The job summary's table, the flagged files first. */
export const summary = (
  checked: ReadonlyArray<Checked>,
  baseline: Baseline | undefined,
): string => {
  if (checked.length === 0) return `### ${TITLE}\n\nNo test file added or changed.\n`;

  const rank = (row: Checked) =>
    row.verdict === 'new' || row.verdict === 'grew' ? 0 : row.verdict === 'ok' ? 2 : 1;
  const rows = [...checked]
    .sort((a, b) => rank(a) - rank(b) || (a.file < b.file ? -1 : 1))
    .map(
      (row) =>
        `| \`${shown(row.file)}\` | ${row.here === undefined ? '' : seconds(row.here)} | ${
          row.base === undefined ? '' : `${seconds(row.base)} (${row.samples})`
        } | ${LABELS[row.verdict]} |`,
    );
  const from =
    baseline === undefined
      ? 'No base times were found.'
      : `Base times as of \`${shown(baseline.sha).slice(0, 12) || 'an unnamed commit'}\`.`;

  return `### ${TITLE}\n\n${from}\n\n| File | Here | Base median (runs) | |\n| --- | --- | --- | --- |\n${rows.join('\n')}\n`;
};

// ---- Command line -------------------------------------------------------------------------------

const USAGE = `usage: node slow-test-note.ts --save <baseline.json> [--prev <baseline.json>] [--sha <sha>] [--root <dir>] [--window <n>] <records...>
       node slow-test-note.ts --note --changed <name-status-file> [--baseline <baseline.json>] [--only-ran] [--new-limit <s>]
                              [--grow-seconds <s>] [--grow-ratio <share>] [--window <n>] [--tests <pattern>] <records...>
`;

const read = (path: string) => {
  const { size } = statSync(path);
  if (size > MAX_BYTES)
    throw new Error(`${path} is ${size} bytes, over the ${MAX_BYTES} read here`);

  return readFileSync(path, 'utf8');
};

const number = (given: string | undefined, fallback: number, name: string) => {
  if (given === undefined) return fallback;

  const value = Number(given);
  if (given.trim() === '' || !Number.isFinite(value) || value < 0)
    throw new Error(`--${name} takes a number, not '${given}'`);
  return value;
};

/** Runs the command line and returns its exit code: 2 for a bad command line, otherwise 0. */
export const main = (args: ReadonlyArray<string>): number => {
  let parsed;
  let limits: Limits;
  try {
    parsed = parseArgs({
      args: [...args],
      allowPositionals: true,
      strict: true,
      options: {
        save: { type: 'string' },
        prev: { type: 'string' },
        sha: { type: 'string' },
        root: { type: 'string' },
        note: { type: 'boolean' },
        'only-ran': { type: 'boolean' },
        changed: { type: 'string' },
        baseline: { type: 'string' },
        tests: { type: 'string' },
        window: { type: 'string' },
        'new-limit': { type: 'string' },
        'grow-seconds': { type: 'string' },
        'grow-ratio': { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
    });
    const { values } = parsed;
    limits = {
      newLimit: number(values['new-limit'], LIMITS.newLimit, 'new-limit'),
      growSeconds: number(values['grow-seconds'], LIMITS.growSeconds, 'grow-seconds'),
      growRatio: number(values['grow-ratio'], LIMITS.growRatio, 'grow-ratio'),
      window: Math.max(1, Math.floor(number(values.window, LIMITS.window, 'window'))),
    };
    if (!values.help && (values.save === undefined) === (values.note !== true))
      throw new Error('give one of --save and --note');
    if (values.note && values.changed === undefined) throw new Error('--note needs --changed');
    if (values.tests !== undefined) new RegExp(values.tests, 'u');
  } catch (error) {
    stderr.write(`error: ${(error as Error).message}\n${USAGE}`);
    return 2;
  }

  const { values, positionals } = parsed;
  if (values.help) {
    stdout.write(USAGE);
    return 0;
  }

  if (values.save !== undefined) {
    const times = timesOf(positionals.map(read));
    const previous =
      values.prev !== undefined && existsSync(values.prev)
        ? baselineOf(read(values.prev), limits.window)
        : undefined;
    const next = merged(
      previous,
      times.passed,
      values.sha ?? env['GITHUB_SHA'] ?? '',
      limits.window,
      (file) => !existsSync(resolve(values.root ?? '.', file)),
    );

    writeFileSync(values.save, `${JSON.stringify(next)}\n`);
    stdout.write(
      `${times.passed.size} files timed in this run; ${Object.keys(next.files).length} in ${values.save}\n`,
    );
    return 0;
  }

  // The note never fails the job: whatever goes wrong becomes a warning that says it wasn't checked.
  try {
    const changed = changedTests(read(values.changed!), new RegExp(values.tests ?? TESTS, 'u'));
    const baseline =
      values.baseline !== undefined && existsSync(values.baseline)
        ? baselineOf(read(values.baseline), limits.window)
        : undefined;
    const times = timesOf(positionals.filter((path) => existsSync(path)).map(read));
    const mine = values['only-ran'] ? changed.filter(({ file }) => times.ran.has(file)) : changed;
    const checked = compare(mine, times, baseline, limits);

    stdout.write(`${annotation(checked, limits)}\n`);
    const summaryFile = env['GITHUB_STEP_SUMMARY'];
    if (summaryFile) appendFileSync(summaryFile, summary(checked, baseline));
    else stdout.write(summary(checked, baseline));
  } catch (error) {
    stdout.write(`${unreadable((error as Error).message)}\n`);
  }

  return 0;
};

if (argv[1] !== undefined && fileURLToPath(import.meta.url) === resolve(argv[1]))
  exit(main(argv.slice(2)));
