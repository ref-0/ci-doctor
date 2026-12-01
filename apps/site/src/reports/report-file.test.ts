import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import { beforeEach, expect, it, vi } from 'vite-plus/test';

import thumbsUp from '../landing/emoji/thumbs-up.svg?raw';

/** D1 as `report-file.ts` asks it, over SQLite in memory, with the site's migration applied. */
const db = new DatabaseSync(':memory:');

for (const file of ['0001_reports.sql', '0002_cost.sql'])
  db.exec(readFileSync(new URL(`../../migrations/${file}`, import.meta.url), 'utf8'));

/** R2's objects by key, each read back as `get` answers, its ETag a hash of its text. */
const objects = new Map<string, string>();

vi.mock('cloudflare:workers', () => ({
  env: {
    DB: {
      prepare: (sql: string) => ({
        bind: (...values: ReadonlyArray<SQLInputValue>) => ({
          first: async () => db.prepare(sql).get(...values) ?? null,
          all: async () => ({ results: db.prepare(sql).all(...values) }),
        }),
      }),
    },
    REPORTS: {
      get: async (key: string) => {
        const text = objects.get(key);

        return text === undefined
          ? null
          : {
              body: text,
              httpEtag: `"${createHash('sha256').update(text).digest('hex')}"`,
              json: async () => JSON.parse(text),
            };
      },
    },
    GUIDE: { fetch: async () => new Response("the guide's file") },
  },
}));

vi.mock('@tanstack/react-start/server-entry', () => ({
  default: {
    fetch: async (_request: Request, opts: { context: unknown }) =>
      new Response(JSON.stringify(opts.context)),
  },
  createServerEntry: <T>(entry: T) => entry,
}));

const { badgeRepo, reportJsonRepo, reportMarkdownRepo, reportPageRepo } =
  await import('./report-file');

const { report: fixture } = await import('./report.fixture');

const { default: entry } = await import('../server');

/**
 * A check of `repo` on `date`, scoring `score` (none for unscored), a repo of `size` whose PRs wait
 * `wait` minutes, stored as its latest report.
 */
const storeCheck = (
  repo: string,
  date: string,
  score: number | null,
  wait = 10,
  size = 'small',
) => {
  const id = `${repo}/${date}`;
  const path = `${repo.replace('/', '__')}/${date}.json`;

  db.prepare(
    `INSERT INTO reports (id, repo, date, seq, path, sha256, score, size, wait_p50)
     VALUES (?, ?, ?, 0, ?, ?, ?, ?, ?)`,
  ).run(id, repo, date, path, date, score, size, wait);
  db.prepare(
    `INSERT INTO repos VALUES (?1, ?2, ?2, 1, ?3, NULL)
     ON CONFLICT (repo) DO UPDATE SET last_checked = ?2, latest_report = ?3`,
  ).run(repo, date, id);
  objects.set(path, JSON.stringify({ ...fixture, repo, date, score }));
};

/** A check of Pip's repo on `date`, scoring `score`, stored as its latest report. */
const storePipsCheck = (date: string, score: number) => storeCheck('pip/garden', date, score);

/** Pip's repo checked on two days, the second its latest, and nothing else stored. */
const storePipsTwoChecks = () => {
  db.exec('DELETE FROM repos; DELETE FROM reports;');
  objects.clear();

  storePipsCheck('2026-11-19', 71);
  storePipsCheck('2026-11-20', 88);
};

beforeEach(storePipsTwoChecks);

/** The Worker's answer to `path`, as the runtime asks it. */
const ask = async (path: string, headers: HeadersInit = {}, method = 'GET') =>
  await entry.fetch(new Request(`https://ci-doctor.ref0.dev${path}`, { headers, method }), {
    context: {},
  });

it('names a repo for each of its addresses, dots in the name kept, and each address only its own', () => {
  expect(reportJsonRepo('/vercel/next.js.json')).toBe('vercel/next.js');
  expect(reportJsonRepo('/pip/garden')).toBeUndefined();
  expect(reportJsonRepo('/pip/garden/history.json')).toBeUndefined();
  expect(reportMarkdownRepo('/vercel/next.js.md')).toBe('vercel/next.js');
  expect(reportPageRepo('/vercel/next.js')).toBe('vercel/next.js');
  expect(reportPageRepo('/pip/garden.md')).toBeUndefined();
  expect(reportPageRepo('/pip/garden.json')).toBeUndefined();
  expect(badgeRepo('/badge/pip/garden.svg')).toBe('pip/garden');
  expect(badgeRepo('/pip/garden.svg')).toBeUndefined();
});

it("answers a repo's newest report, in any case, cached for an hour", async () => {
  const answer = await ask('/Pip/Garden.json');

  expect(answer.status).toBe(200);
  expect(answer.headers.get('content-type')).toBe('application/json; charset=utf-8');
  expect(answer.headers.get('cache-control')).toBe('public, max-age=3600');
  expect(await answer.json()).toMatchObject({ repo: 'pip/garden', score: 88 });
});

it('answers 304 to a copy that is current, and no body to a HEAD', async () => {
  const etag = (await ask('/pip/garden.json')).headers.get('etag') ?? '';

  expect((await ask('/pip/garden.json', { 'if-none-match': etag })).status).toBe(304);
  expect(await (await ask('/pip/garden.json', {}, 'HEAD')).text()).toBe('');
});

it('answers the newer report to a copy of the one it replaced', async () => {
  const etag = (await ask('/pip/garden.json')).headers.get('etag') ?? '';
  storePipsCheck('2026-11-21', 93);

  const answer = await ask('/pip/garden.json', { 'if-none-match': etag });

  expect(answer.status).toBe(200);
  expect(answer.headers.get('etag')).not.toBe(etag);
  expect(await answer.json()).toMatchObject({ score: 93 });
});

it('answers 404 for a repo never checked', async () => {
  const answer = await ask('/mo/kiln.json');

  expect(answer.status).toBe(404);
  expect(await answer.text()).toBe('No report for mo/kiln yet.\n');
});

it("hands a repo's page its newest report, and how many scored repos of its size wait longer, each by its newest", async () => {
  ['mo/kiln', 'mo/loom', 'mo/mill', 'mo/oven'].forEach((repo, i) =>
    storeCheck(repo, '2026-11-20', 60, 5 + i * 5),
  );
  storeCheck('mo/vat', '2026-11-19', 40, 50);
  storeCheck('mo/vat', '2026-11-20', 80, 2);
  storeCheck('mo/forge', '2026-11-20', 60, 50, 'large');
  storeCheck('mo/kettle', '2026-11-20', null, 50);

  const context: unknown = await (await ask('/Pip/Garden')).json();

  expect(context).toMatchObject({
    report: {
      kind: 'report',
      report: { repo: 'pip/garden', score: 88 },
      standing: { slower: 2, of: 5 },
      peers: { waits: expect.arrayContaining([2, 5, 10, 15, 20]) },
    },
  });
  expect(context).toMatchObject({ report: { peers: { waits: expect.not.arrayContaining([50]) } } });
});

it("answers a repo's newest report as Markdown, linked to its page, and 404 for one never checked", async () => {
  const answer = await ask('/pip/garden.md');

  expect(answer.status).toBe(200);
  expect(answer.headers.get('content-type')).toBe('text/markdown; charset=utf-8');
  const markdown = await answer.text();
  expect(markdown).toContain("# pip/garden's CI score");
  expect(markdown).toContain('**Score 88/100, grade B+.**');
  expect(markdown).toContain(
    'https://github.com/ref-0/ci-doctor/blob/main/docs/pages/10-slow-tests-the-method.md',
  );
  expect(
    (await ask('/pip/garden.md', { 'if-none-match': answer.headers.get('etag') ?? '' })).status,
  ).toBe(304);
  expect((await ask('/mo/kiln.md')).status).toBe(404);
});

it("draws a repo's badge from its newest score, and one that says check for a repo never checked", async () => {
  const answer = await ask('/badge/pip/garden.svg');

  expect(answer.headers.get('content-type')).toBe('image/svg+xml; charset=utf-8');
  expect(answer.headers.get('cache-control')).toBe('public, max-age=3600');
  const svg = await answer.text();
  expect(svg).toContain('aria-label="CI score: 88"');
  expect(svg).toContain(thumbsUp.slice(thumbsUp.indexOf('<path'), thumbsUp.indexOf('<path') + 60));
  expect(await (await ask('/badge/mo/kiln.svg')).text()).toContain('aria-label="CI score: check"');
});

it("reads each peer's stack from its row, so the page names what it shares with the repo", async () => {
  storeCheck('mo/kiln', '2026-11-20', 60);
  db.prepare(`UPDATE reports SET lines = 2000000, stack = ? WHERE repo = 'mo/kiln'`).run(
    JSON.stringify({ testRunners: ['Vitest'], workspace: { tools: ['Turborepo'] } }),
  );
  objects.set(
    'pip__garden/2026-11-20.json',
    JSON.stringify({
      ...fixture,
      repo: 'pip/garden',
      score: 88,
      stack: { testRunners: ['Vitest', 'Playwright'] },
    }),
  );

  expect(await (await ask('/pip/garden')).json()).toMatchObject({
    report: { peers: { similar: [{ repo: 'mo/kiln', shared: ['Vitest'] }] } },
  });
});

it("hands a priced report's page its cost by date, its size's costs and each provider's queue across enough repos", async () => {
  const priced = {
    ...fixture,
    repo: 'pip/garden',
    score: 88,
    efficiency: { ...fixture.efficiency, usdPerMergedPr: 1.5, runners: [] },
  };
  objects.set('pip__garden/2026-11-20.json', JSON.stringify(priced));
  db.exec(`UPDATE reports SET usd_per_merged_pr = 1.5 WHERE id = 'pip/garden/2026-11-20'`);
  Array.from({ length: 10 }, (_, i) => `mo/kiln-${i}`).forEach((repo, i) => {
    storeCheck(repo, '2026-11-20', 60);
    db.prepare(
      `UPDATE reports SET usd_per_merged_pr = ?, queue_p90_sec = ?, stack = ? WHERE repo = ?`,
    ).run(
      i + 1,
      i,
      JSON.stringify({
        runners: [
          ['Blacksmith', 9],
          ['GitHub-hosted', 2],
        ],
      }),
      repo,
    );
  });
  storeCheck('mo/loom', '2026-11-20', 60);
  db.prepare(`UPDATE reports SET queue_p90_sec = 40, runners = ? WHERE repo = 'mo/loom'`).run(
    JSON.stringify([{ name: 'Depot', queueP90Sec: 3 }]),
  );

  expect(await (await ask('/pip/garden')).json()).toMatchObject({
    report: {
      cost: {
        history: [{ date: '2026-11-20', usd: 1.5 }],
        peers: expect.arrayContaining([1, 10]),
        providers: [{ provider: 'Blacksmith', repos: 10, middleSec: 4.5 }],
      },
    },
  });
});

it('asks nothing of the costs for a report from a scorer before it wrote one', async () => {
  expect(await (await ask('/pip/garden')).json()).toMatchObject({
    report: { cost: { history: [], peers: [], providers: [] } },
  });
});

it('hands the page of a repo never checked no report, by the name asked for', async () => {
  expect(await (await ask('/mo/kiln')).json()).toEqual({
    report: { kind: 'missing', repo: 'mo/kiln' },
  });
});
