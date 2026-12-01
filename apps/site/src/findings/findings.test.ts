import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

import { beforeEach, expect, it } from 'vite-plus/test';

import { type Finding, findingsOf, gapOf, type Query } from './findings';

/** D1 as the findings read it, over SQLite in memory, with the site's migration applied. */
const db = new DatabaseSync(':memory:');

for (const file of ['0001_reports.sql', '0002_cost.sql'])
  db.exec(readFileSync(new URL(`../../migrations/${file}`, import.meta.url), 'utf8'));

// SAFETY: node:sqlite's rows are the columns each query selects, which its row type names.
const query = (async (sql: string) => db.prepare(sql).all()) as Query;

/** A repo's newest report: its score, size, wait, lines and what else the row sets. */
interface Row {
  readonly score: number | null;
  readonly size?: string;
  readonly wait?: number;
  readonly lines?: number;
  readonly depCache?: number | null;
  readonly timeouts?: number | null;
  readonly flakes?: number;
}

let stored = 0;

/** Stores `row` as a new repo's newest report, and an older report of it that's not counted. */
const store = ({
  score,
  size = 'small',
  wait = 10,
  lines = 100_000,
  depCache = null,
  timeouts = null,
  flakes = 0,
}: Row) => {
  stored += 1;
  const repo = `pip/repo-${stored}`;
  const insert = db.prepare(
    `INSERT INTO reports (id, repo, date, seq, path, sha256, score, size, wait_p50, lines,
       dep_cache, timeouts, passed_on_rerun_rate)
     VALUES (?, ?, ?, 0, ?, '', ?, ?, ?, ?, ?, ?, ?)`,
  );
  insert.run(`${repo}/old`, repo, '2026-11-01', 'old', 0, size, 500, lines, 1, 1, 1);
  insert.run(
    `${repo}/new`,
    repo,
    '2026-11-20',
    'new',
    score,
    size,
    wait,
    lines,
    depCache,
    timeouts,
    flakes,
  );
  db.prepare(`INSERT INTO repos VALUES (?, '2026-11-01', '2026-11-20', 2, ?, NULL)`).run(
    repo,
    `${repo}/new`,
  );
};

beforeEach(() => {
  db.exec('DELETE FROM repos; DELETE FROM reports;');
});

/** The finding of `id`, as read now. */
const findingOf = async (id: string): Promise<Finding | undefined> =>
  (await findingsOf(query, '2026-11-21')).findings.find((finding) => finding.id === id);

it('reads no finding from no scored repos, and says how many were scored', async () => {
  store({ score: null });

  const read = await findingsOf(query, '2026-11-21');

  expect(read).toEqual({
    read: '2026-11-21',
    scored: 0,
    from: null,
    to: null,
    findings: [],
  });
});

it("counts each repo by its newest report only, and scores by the colour's bands", async () => {
  for (const score of [96, 80, 75, 74, 50, 49, 12]) store({ score });

  const finding = await findingOf('scores');

  expect(finding?.claim).toBe('3 of 7 repos score 75 or more, and 2 score under 50');
  expect(finding?.n).toBe(7);
  expect(finding?.figure).toMatchObject({
    kind: 'scores',
    bins: expect.arrayContaining([
      { from: 95, repos: 1 },
      { from: 10, repos: 1 },
      { from: 0, repos: 0 },
    ]),
  });
});

it('names the lowest score a fast wait takes and the highest a slow one reaches', async () => {
  store({ score: 90, wait: 2 });
  store({ score: 81, wait: 5 });
  store({ score: 70, wait: 12 });
  store({ score: 48, wait: 20 });
  store({ score: 30, wait: 60 });

  expect((await findingOf('wait-and-score'))?.claim).toBe(
    'A PR wait of 5 minutes or less scores at least 81; 20 minutes or more, at most 48',
  );
});

it('leaves the wait and score out when no repo is slow', async () => {
  store({ score: 90, wait: 2 });

  expect(await findingOf('wait-and-score')).toBeUndefined();
});

it('compares the size classes with enough repos, and sets a class of too few aside', async () => {
  for (const wait of [2, 4, 6, 8, 10]) store({ score: 80, size: 'small', wait });

  for (const wait of [10, 15, 18, 20, 40]) store({ score: 60, size: 'large', wait });
  store({ score: 99, size: 'tiny', wait: 1 });

  const finding = await findingOf('wait-by-size');

  expect(finding?.claim).toBe("Large repos' PRs wait 3× as long as small repos'");
  expect(finding?.figure).toEqual({
    kind: 'ranges',
    ranges: [
      { size: 'small', n: 5, p25: 4, p50: 6, p75: 8 },
      { size: 'large', n: 5, p25: 15, p50: 18, p75: 20 },
    ],
    thin: [{ size: 'tiny', n: 1 }],
  });
});

it('says size classes wait about as long when their medians are close', async () => {
  for (const wait of [10, 10, 10, 10]) store({ score: 70, size: 'small', wait });

  for (const wait of [11, 11, 11, 11, 11]) store({ score: 70, size: 'large', wait });
  store({ score: 70, size: 'small', wait: 10 });

  expect((await findingOf('wait-by-size'))?.claim).toBe(
    "Large and small repos' PRs wait about as long",
  );
});

it('counts a practice among the repos that could say, the most and least common named', async () => {
  for (const depCache of [1, 1, 1, 0, null]) store({ score: 70, depCache, timeouts: 0 });

  const finding = await findingOf('practices');

  expect(finding?.claim).toBe('75% of repos have a dependency cache; 0% have job timeouts');
  expect(finding?.figure).toEqual({
    kind: 'shares',
    shares: [
      { name: 'Caches dependencies', found: 3, read: 4 },
      { name: 'Job timeouts', found: 0, read: 5 },
    ],
  });
});

it("compares the wait for size with a practice and without, by each side's median", async () => {
  for (let i = 0; i < 20; i++) store({ score: 80, wait: 5.45, depCache: 1 });

  for (let i = 0; i < 20; i++) store({ score: 60, wait: 10.9, depCache: 0 });

  const finding = await findingOf('practices-and-wait');

  expect(finding?.claim).toBe(
    'Repos with a dependency cache wait 50% less for their size than repos without',
  );
  expect(finding?.note).toBe('Medians across repos: correlations, not causes.');
});

it('says no practice comes with a large gap when the difference is small', async () => {
  for (let i = 0; i < 20; i++) store({ score: 80, wait: 10, depCache: 1 });

  for (let i = 0; i < 20; i++) store({ score: 60, wait: 11, depCache: 0 });

  expect((await findingOf('practices-and-wait'))?.claim).toBe(
    'No practice comes with a wait for size more than 15% shorter',
  );
});

it('leaves out a practice comparison with too few repos on a side', async () => {
  for (let i = 0; i < 3; i++) store({ score: 80, wait: 3, depCache: 1 });

  for (let i = 0; i < 20; i++) store({ score: 60, wait: 11, depCache: 0 });

  expect(await findingOf('practices-and-wait')).toBeUndefined();
});

it("measures a practice's gap as how much shorter its side waits", () => {
  expect(gapOf({ with: { n: 1, median: 0.8 }, without: { n: 1, median: 1 } })).toBeCloseTo(0.2);
  expect(gapOf({ with: { n: 1, median: 1.2 }, without: { n: 1, median: 1 } })).toBeCloseTo(-0.2);
});

it('sorts repos into bars by their share, counting the marked bars in the claim', async () => {
  for (const flakes of [0, 0, 0.01, 0.02, 0.03, 0.05, 0.2, 0.3]) store({ score: 70, flakes });

  const finding = await findingOf('flakes');

  expect(finding?.claim).toBe('38% of repos see over 3% of PR heads go green only on a rerun');
  expect(finding?.figure).toEqual({
    kind: 'bins',
    bins: [
      { label: 'None', repos: 2 },
      { label: '1% or less', repos: 1 },
      { label: '1–3%', repos: 2 },
      { label: '3–12%', repos: 1 },
      { label: 'Over 12%', repos: 2 },
    ],
    marked: 3,
  });
});
