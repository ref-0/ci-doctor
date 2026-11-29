/**
 * slow-test-note.test.ts: tests for the note's reading, its baseline, its limits and what it prints.
 * Run with `node --test slow-test-note.test.ts`.
 * Reference implementation from a production monorepo; adapt to your repo.
 */
import { deepStrictEqual, match, ok, strictEqual } from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, test } from 'node:test';

import {
  allowance,
  annotation,
  baselineOf,
  changedTests,
  compare,
  LIMITS,
  LISTED,
  main,
  merged,
  RECORD_PREFIX,
  summary,
  TESTS,
  timesOf,
  unreadable,
} from './slow-test-note.ts';
import { RECORD_PREFIX as REPORTERS_PREFIX } from './test-record.ts';

const tests = new RegExp(TESTS, 'u');

/** One record's line, as a job's log holds it, with `files` as [path, state, ms]. */
const line = (files: ReadonlyArray<readonly [string, string, number]>) =>
  `2026-11-28T10:00:00.0000000Z ${RECORD_PREFIX}${JSON.stringify({ kind: 'tests', files, failed: [], flaky: [], errors: 0 })}`;

const times = (files: ReadonlyArray<readonly [string, string, number]>) => timesOf([line(files)]);

describe('timesOf', () => {
  test('shares the reporter’s prefix', () => strictEqual(RECORD_PREFIX, REPORTERS_PREFIX));

  test('takes a passing file’s time, and leaves a failed file’s out', () => {
    const read = times([
      ['a.test.ts', 'passed', 1200.4],
      ['b.test.ts', 'failed', 90_000],
    ]);

    deepStrictEqual([...read.passed], [['a.test.ts', 1200]]);
  });

  test('keeps the longest passing time of a file that ran twice', () => {
    const read = timesOf([
      line([['a.test.ts', 'passed', 9000]]),
      line([['a.test.ts', 'passed', 300]]),
    ]);

    strictEqual(read.passed.get('a.test.ts'), 9000);
  });

  test('lists a file skipped whole, unless another run passed it', () => {
    const read = timesOf([
      line([
        ['a.test.ts', 'skipped', 0],
        ['b.test.ts', 'skipped', 0],
      ]),
      line([['b.test.ts', 'passed', 40]]),
    ]);

    deepStrictEqual([...read.skipped], ['a.test.ts']);
  });

  test('reads one record as JSON, as TEST_RECORD_FILE holds it', () => {
    const read = timesOf([JSON.stringify({ kind: 'tests', files: [['a.test.ts', 'passed', 7]] })]);

    strictEqual(read.passed.get('a.test.ts'), 7);
  });

  test('skips a line cut off mid-record, a plan record and a malformed file entry', () => {
    const read = timesOf([
      [
        `${RECORD_PREFIX}{"kind":"tests","files":[["cut.test.ts","pas`,
        `${RECORD_PREFIX}${JSON.stringify({ kind: 'plan', files: [['plan.test.ts', 'passed', 5]] })}`,
        `${RECORD_PREFIX}${JSON.stringify({
          kind: 'tests',
          files: [
            ['bad.test.ts', 'passed', '5'],
            ['neg.test.ts', 'passed', -1],
            ['a.test.ts', 'passed', 5],
          ],
        })}`,
      ].join('\n'),
    ]);

    deepStrictEqual([...read.passed.keys()], ['a.test.ts']);
  });
});

describe('changedTests', () => {
  test('keeps added and changed test files, by path', () => {
    const changed = changedTests(
      'M\tsrc/b.test.ts\nA\tsrc/a.spec.tsx\nM\tsrc/b.ts\nD\tsrc/gone.test.ts\nR100\tx.test.ts\ty.test.ts\r\n',
      tests,
    );

    deepStrictEqual(changed, [
      { status: 'A', file: 'src/a.spec.tsx' },
      { status: 'M', file: 'src/b.test.ts' },
    ]);
  });
});

describe('the baseline', () => {
  test('puts a run’s times in front and keeps the window', () => {
    const previous = baselineOf(
      JSON.stringify({ sha: 'old', files: { 'a.test.ts': [3, 2, 1], 'b.test.ts': [9] } }),
      3,
    );
    const next = merged(previous, new Map([['a.test.ts', 4]]), 'new', 3);

    deepStrictEqual(next, { sha: 'new', files: { 'a.test.ts': [4, 3, 2], 'b.test.ts': [9] } });
  });

  test('drops a file that is gone', () => {
    const previous = baselineOf(
      JSON.stringify({ sha: 'old', files: { 'a.test.ts': [3], 'gone.test.ts': [9] } }),
      3,
    );
    const next = merged(previous, new Map(), 'new', 3, (file) => file === 'gone.test.ts');

    deepStrictEqual(Object.keys(next.files), ['a.test.ts']);
  });

  test('reads only numbers, and nothing from what isn’t a baseline', () => {
    deepStrictEqual(baselineOf('{"files":{"a.test.ts":[5,"6",null,-1,7],"b.test.ts":"x"}}', 3), {
      sha: '',
      files: { 'a.test.ts': [5, 7] },
    });
    strictEqual(baselineOf('not json', 3), undefined);
    strictEqual(baselineOf('{"files":[]}', 3), undefined);
  });
});

describe('compare', () => {
  const baseline = { sha: 'main', files: { 'm.test.ts': [20_000, 2000, 4000] } };
  const verdict = (status: 'A' | 'M', ms: number, base = baseline) =>
    compare([{ status, file: 'm.test.ts' }], times([['m.test.ts', 'passed', ms]]), base, LIMITS)[0]!
      .verdict;

  test('flags a new file only past its limit', () => {
    strictEqual(verdict('A', 10_000), 'ok');
    strictEqual(verdict('A', 10_001), 'new');
  });

  test('compares a changed file with the median of the base’s runs, not the newest', () => {
    // The median is 4 s, so the allowance is 5 s: 9 s is the last time inside it.
    strictEqual(verdict('M', 9000), 'ok');
    strictEqual(verdict('M', 9001), 'grew');
  });

  test('allows a long file its share rather than five seconds', () => {
    const long = { sha: 'main', files: { 'm.test.ts': [40_000] } };

    strictEqual(allowance(40_000, LIMITS), 20_000);
    strictEqual(verdict('M', 60_000, long), 'ok');
    strictEqual(verdict('M', 60_001, long), 'grew');
  });

  test('takes only the window’s newest runs', () => {
    const deep = { sha: 'main', files: { 'm.test.ts': [1000, 1000, 1000, 90_000, 90_000] } };

    strictEqual(verdict('M', 7000, deep), 'grew');
  });

  test('says what it couldn’t compare instead of passing it', () => {
    const changed = [
      { status: 'M', file: 'nobase.test.ts' },
      { status: 'M', file: 'failed.test.ts' },
      { status: 'A', file: 'skipped.test.ts' },
    ] as const;
    const read = times([
      ['nobase.test.ts', 'passed', 50_000],
      ['failed.test.ts', 'failed', 50_000],
      ['skipped.test.ts', 'skipped', 0],
    ]);

    deepStrictEqual(
      compare(changed, read, baseline, LIMITS).map((row) => row.verdict),
      ['no-baseline', 'not-run', 'skipped'],
    );
  });
});

describe('what it prints', () => {
  const baseline = { sha: 'abc123', files: { 'grew.test.ts': [2000] } };
  const checked = compare(
    [
      { status: 'M', file: 'grew.test.ts' },
      { status: 'A', file: 'new.test.ts' },
      { status: 'A', file: 'fine.test.ts' },
      { status: 'M', file: 'unknown.test.ts' },
    ],
    times([
      ['grew.test.ts', 'passed', 12_000],
      ['new.test.ts', 'passed', 31_000],
      ['fine.test.ts', 'passed', 400],
      ['unknown.test.ts', 'passed', 400],
    ]),
    baseline,
    LIMITS,
  );

  test('warns once, on one line, with each flagged file and what wasn’t compared', () => {
    const printed = annotation(checked, LIMITS);

    ok(!printed.includes('\n'));
    match(
      printed,
      /^::warning title=Slow tests::2 of 4 added or changed test files flagged, 1 not compared\./,
    );
    match(
      printed,
      /%0Agrew\.test\.ts: 12\.0 s, from a median of 2\.0 s over 1 of the base branch's runs/,
    );
    match(printed, /%0Anew\.test\.ts: new, 31\.0 s, over 10 s$/);
  });

  test('gives a notice when nothing is flagged', () => {
    const clean = compare(
      [{ status: 'A', file: 'fine.test.ts' }],
      times([['fine.test.ts', 'passed', 400]]),
      undefined,
      LIMITS,
    );

    strictEqual(
      annotation(clean, LIMITS),
      '::notice title=Slow tests::none of 1 added or changed test files flagged',
    );
    strictEqual(
      annotation([], LIMITS),
      '::notice title=Slow tests::none of 0 added or changed test files flagged',
    );
  });

  test('lists a bounded number of files and counts the rest', () => {
    const many = Array.from(
      { length: LISTED + 3 },
      (_, at) => `new-${String(at).padStart(2, '0')}.test.ts`,
    );
    const printed = annotation(
      compare(
        many.map((file) => ({ status: 'A' as const, file })),
        times(many.map((file) => [file, 'passed', 11_000] as const)),
        undefined,
        LIMITS,
      ),
      LIMITS,
    );

    strictEqual(printed.split('%0A').length, LISTED + 2);
    match(printed, /%0Aand 3 more, in the job's summary$/);
  });

  test('can’t be made to start a command of its own by a file’s name', () => {
    const file = 'a%0A::error::x`|\n.test.ts';
    const row = compare(
      [{ status: 'A', file }],
      timesOf([line([[file, 'passed', 11_000]])]),
      undefined,
      LIMITS,
    );
    const printed = annotation(row, LIMITS);

    ok(!printed.includes('\n'));
    ok(!printed.includes('%0A::error'));
    ok(!summary(row, undefined).includes('`|'));
    strictEqual(unreadable('50%\nof it'), '::warning title=Slow tests::not checked: 50%25%0Aof it');
  });

  test('tables every file in the summary, the flagged first', () => {
    const lines = summary(checked, baseline).split('\n');

    match(lines[2]!, /Base times as of `abc123`/);
    deepStrictEqual(
      lines.slice(6, 10).map((row) => row.split('|')[1]!.trim()),
      ['`grew.test.ts`', '`new.test.ts`', '`unknown.test.ts`', '`fine.test.ts`'],
    );
    match(lines[6]!, /\| 12\.0 s \| 2\.0 s \(1\) \| \*\*slow, grew\*\* \|/);
    strictEqual(summary([], undefined), '### Slow tests\n\nNo test file added or changed.\n');
  });
});

describe('main', () => {
  const root = join(import.meta.dirname, '../..');

  const inTemp = (run: (dir: string) => void) => {
    const dir = mkdtempSync(join(tmpdir(), 'slow-test-note-'));
    const { GITHUB_STEP_SUMMARY: before } = process.env;
    process.env['GITHUB_STEP_SUMMARY'] = join(dir, 'summary.md');

    try {
      run(dir);
    } finally {
      if (before === undefined) delete process.env['GITHUB_STEP_SUMMARY'];
      else process.env['GITHUB_STEP_SUMMARY'] = before;
      rmSync(dir, { recursive: true, force: true });
    }
  };

  /** What `run` writes to stdout. */
  const printedBy = (run: () => number) => {
    const write = process.stdout.write.bind(process.stdout);
    let printed = '';
    process.stdout.write = ((chunk: string) => (
      (printed += chunk),
      true
    )) as typeof process.stdout.write;

    try {
      return { code: run(), printed };
    } finally {
      process.stdout.write = write;
    }
  };

  test('saves a baseline, then notes a pull request against it', () =>
    inTemp((dir) => {
      const [log, baseline, changed] = ['main.log', 'baseline.json', 'changed.txt'].map((name) =>
        join(dir, name),
      ) as [string, string, string];
      const here = 'scripts/records/slow-test-note.test.ts';
      writeFileSync(log, `${line([[here, 'passed', 1000]])}\n`);

      strictEqual(
        printedBy(() => main(['--save', baseline, '--sha', 'abc', '--root', root, log])).code,
        0,
      );
      strictEqual(
        printedBy(() =>
          main(['--save', baseline, '--prev', baseline, '--sha', 'def', '--root', root, log]),
        ).code,
        0,
      );
      deepStrictEqual(JSON.parse(readFileSync(baseline, 'utf8')), {
        sha: 'def',
        files: { [here]: [1000, 1000] },
      });

      writeFileSync(log, `${line([['deleted.test.ts', 'passed', 5]])}\n`);
      printedBy(() =>
        main(['--save', join(dir, 'next.json'), '--prev', baseline, '--root', dir, log]),
      );
      deepStrictEqual(Object.keys(JSON.parse(readFileSync(join(dir, 'next.json'), 'utf8')).files), [
        'deleted.test.ts',
      ]);

      writeFileSync(changed, `M\t${here}\n`);
      writeFileSync(log, `${line([[here, 'passed', 8000]])}\n`);
      const noted = printedBy(() =>
        main([
          '--note',
          '--changed',
          changed,
          '--baseline',
          baseline,
          log,
          join(dir, 'no-such.log'),
        ]),
      );

      strictEqual(noted.code, 0);
      match(
        noted.printed,
        /^::warning title=Slow tests::1 of 1 added or changed test files flagged\./,
      );

      writeFileSync(changed, `M\t${here}\nA\tother-shard.test.ts\n`);
      const whole = printedBy(() =>
        main(['--note', '--changed', changed, '--baseline', baseline, log]),
      );
      const shard = printedBy(() =>
        main(['--note', '--only-ran', '--changed', changed, '--baseline', baseline, log]),
      );
      match(
        whole.printed,
        /^::warning title=Slow tests::1 of 2 added or changed test files flagged, 1 not compared\./,
      );
      match(
        shard.printed,
        /^::warning title=Slow tests::1 of 1 added or changed test files flagged\./,
      );
      match(readFileSync(join(dir, 'summary.md'), 'utf8'), /\*\*slow, grew\*\*/);
    }));

  test('warns, and still exits 0, when it can’t read what changed', () =>
    inTemp((dir) => {
      const noted = printedBy(() => main(['--note', '--changed', join(dir, 'missing.txt')]));

      strictEqual(noted.code, 0);
      match(noted.printed, /^::warning title=Slow tests::not checked: /);
    }));

  test('exits 2 on a bad command line', () => {
    const write = process.stderr.write.bind(process.stderr);
    process.stderr.write = (() => true) as typeof process.stderr.write;

    try {
      strictEqual(main([]), 2);
      strictEqual(main(['--note']), 2);
      strictEqual(main(['--note', '--save', 'x', '--changed', 'y']), 2);
      strictEqual(main(['--note', '--changed', 'y', '--window', 'three']), 2);
    } finally {
      process.stderr.write = write;
    }
  });
});
