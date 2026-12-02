import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import { beforeEach, expect, it } from 'vite-plus/test';

import type { Query } from '../findings/findings';
import { countsOf, GITHUB, type StoredUse, usesBy, usesSql } from './runners';

/** D1 as the page reads it, over SQLite in memory, with the site's migrations applied. */
const db = new DatabaseSync(':memory:');

for (const file of ['0001_reports.sql', '0002_cost.sql'])
  db.exec(readFileSync(new URL(`../../migrations/${file}`, import.meta.url), 'utf8'));

// SAFETY: node:sqlite's rows are the columns each query selects, which its row type names.
const query = (async (sql: string) => db.prepare(sql).all()) as Query;

const read = async () => usesBy(await query<StoredUse>(usesSql));

/** A repo's newest report: its score, the runners it measured and the ones its stack names. */
const store = (
  repo: string,
  score: number | null,
  runners: ReadonlyArray<Partial<StoredUse>>,
  stack: ReadonlyArray<string> = [],
) => {
  db.prepare(
    `INSERT INTO reports (id, repo, date, seq, path, sha256, score, runners, stack)
     VALUES (?, ?, '2026-11-20', 0, '', '', ?, ?, ?)`,
  ).run(
    `${repo}/new`,
    repo,
    score,
    JSON.stringify(runners),
    JSON.stringify({ runners: stack.map((name) => [name, 1]) }),
  );
  db.prepare(`INSERT INTO repos VALUES (?, '2026-11-20', '2026-11-20', 1, ?, NULL)`).run(
    repo,
    `${repo}/new`,
  );
};

beforeEach(() => {
  db.exec('DELETE FROM repos; DELETE FROM reports;');
});

it('reads the runners a scored report measured, and its stack’s where it measured none', async () => {
  store('pip/app', 80, [{ name: 'Blacksmith', label: 'blacksmith-4vcpu-ubuntu-2404' }], ['Depot']);
  store('mo/app', 70, [], ['Depot']);

  expect(countsOf(await read()).counts).toEqual({ Blacksmith: 1, Depot: 1 });
});

it('leaves out a repo whose newest report has no score, as the page counts scored repos', async () => {
  store('pip/app', null, [{ name: 'GitHub-hosted', label: 'ubuntu-latest', minutesShare: 1 }]);
  store('mo/app', null, [], ['Depot']);
  store('pip/cli', 90, [{ name: 'GitHub-hosted', label: 'ubuntu-latest', minutesShare: 1 }]);

  expect(countsOf(await read()).counts).toEqual({ [GITHUB]: 1 });
});
