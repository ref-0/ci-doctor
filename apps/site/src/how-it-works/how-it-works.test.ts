import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import { beforeEach, expect, it } from 'vite-plus/test';

import type { Query } from '../findings/findings';
import { measuredOf } from './how-it-works';

/** D1 as the page reads it, over SQLite in memory, with the site's migration applied. */
const db = new DatabaseSync(':memory:');

for (const file of ['0001_reports.sql', '0002_cost.sql'])
  db.exec(readFileSync(new URL(`../../migrations/${file}`, import.meta.url), 'utf8'));

// SAFETY: node:sqlite's rows are the columns each query selects, which its row type names.
const query = (async (sql: string) => db.prepare(sql).all()) as Query;

/** A repo's newest report, scored or not, with how its window and logs went. */
const store = (
  repo: string,
  {
    score,
    size = 'large',
    truncated = 0,
    days = 7,
    logs = 1,
    timed = 0,
    calls = 30,
  }: {
    readonly score: number | null;
    readonly size?: string;
    readonly truncated?: number;
    readonly days?: number;
    readonly logs?: number;
    readonly timed?: number;
    readonly calls?: number | null;
  },
) => {
  db.prepare(
    `INSERT INTO reports (id, repo, date, seq, path, sha256, score, size, window_truncated,
       window_days, logs_read, files_timed, api_calls)
     VALUES (?, ?, '2026-11-20', 0, '', '', ?, ?, ?, ?, ?, ?, ?)`,
  ).run(`${repo}/new`, repo, score, size, truncated, days, logs, timed, calls);
  db.prepare(`INSERT INTO repos VALUES (?, '2026-11-20', '2026-11-20', 1, ?, NULL)`).run(
    repo,
    `${repo}/new`,
  );
};

beforeEach(() => {
  db.exec('DELETE FROM repos; DELETE FROM reports;');
});

it('says nothing was measured before any repo is', async () => {
  expect(await measuredOf(query)).toBeUndefined();
});

it("counts the scored repos' windows, logs and size classes, and every repo's calls", async () => {
  store('pip/app', { score: 80, truncated: 1, days: 0.5, timed: 2, calls: 20 });
  store('pip/cli', { score: 60, size: 'small', truncated: 1, days: 2, calls: 40 });
  store('mo/site', { score: null, size: 'tiny', truncated: 1, days: 0.2, calls: 90 });

  expect(await measuredOf(query)).toEqual({
    repos: 3,
    scored: 2,
    latest: '2026-11-20',
    capped: 2,
    underADay: 1,
    logsRead: 2,
    timed: 1,
    callsP50: 40,
    sizes: [
      { size: 'tiny', repos: 0 },
      { size: 'small', repos: 1 },
      { size: 'medium', repos: 0 },
      { size: 'large', repos: 1 },
    ],
  });
});
