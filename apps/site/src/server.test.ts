import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';

/** The guide Worker's `llms` files, as ci-doctor's build writes them, by path. */
const files = new Map([
  [
    '/llms.txt',
    '# ci-doctor\n\nhttps://ci-doctor.ref0.dev/guide/llms-full.txt holds the guides whole.\n\n## Guide\n\n- [4. Run only what a change can reach](https://ci-doctor.ref0.dev/guide/docs/pages/04-run-only-what-a-change-can-reach.md)\n',
  ],
  [
    '/guide/llms-full.txt',
    '# 4. Run only what a change can reach\n\nSee [the README](https://ci-doctor.ref0.dev/guide/docs/README.md).\n',
  ],
]);

const { render, guide } = vi.hoisted(() => ({
  render: vi.fn<(request: Request, options?: { readonly context?: unknown }) => Promise<Response>>(
    async () => new Response('page', { headers: { 'content-type': 'text/html; charset=utf-8' } }),
  ),
  guide: vi.fn<(request: Request) => Promise<Response>>(),
}));

vi.mock('@tanstack/react-start/server-entry', () => ({
  default: { fetch: render },
  createServerEntry: <T>(entry: T) => entry,
}));

/** An empty D1: every query finds no rows, so each data page renders its empty state. */
const statement = {
  bind: () => statement,
  all: async () => ({ results: [] }),
  first: async () => null,
};

/** The renderer's WebAssembly doesn't load in a test: a card's bytes stand in for it. */
vi.mock('./cards/png', () => ({ pngOf: async () => new TextEncoder().encode('png').buffer }));

vi.mock('cloudflare:workers', () => ({
  env: { GUIDE: { fetch: guide }, DB: { prepare: () => statement } },
}));

const { default: entry } = await import('./server');

const { runners } = await import('./runners/runners');

/** The Worker as the runtime calls it, with no context: `server.ts` makes each page's. */
const worker = { fetch: async (request: Request) => await entry.fetch(request, { context: {} }) };

const site = 'https://ci-doctor.ref0.dev';

const repo = 'https://github.com/ref-0/ci-doctor';

beforeEach(() => {
  render.mockClear();
  guide.mockReset();
  guide.mockImplementation(async (request) => {
    const body = files.get(new URL(request.url).pathname);

    return body === undefined
      ? new Response(null, { status: 404 })
      : new Response(body, { headers: { 'content-type': 'text/plain; charset=utf-8' } });
  });
});

const get = async (path: string) => await worker.fetch(new Request(`${site}${path}`));

describe('the llms files', () => {
  it('serves llms.txt, its links at GitHub but llms-full.txt, which stays here', async () => {
    const response = await get('/llms.txt');

    expect(render).not.toHaveBeenCalled();
    expect(response.headers.get('content-type')).toBe('text/plain; charset=utf-8');
    expect(await response.text()).toBe(
      `# ci-doctor\n\n${site}/llms-full.txt holds the guides whole.\n\n## Guide\n\n- [4. Run only what a change can reach](${repo}/blob/main/docs/pages/04-run-only-what-a-change-can-reach.md)\n`,
    );
  });

  it('serves llms-full.txt from the guide Worker’s /guide, its links at GitHub', async () => {
    const response = await get('/llms-full.txt');

    expect(await response.text()).toContain(`(${repo}/blob/main/docs/README.md)`);
  });

  it('passes on the guide Worker’s failure as it came', async () => {
    guide.mockResolvedValueOnce(new Response(null, { status: 503 }));

    expect((await get('/llms.txt')).status).toBe(503);
  });
});

describe('the docs’ old addresses', () => {
  it.each([
    ['/docs', repo],
    ['/docs/', repo],
    ['/guide/index.html', repo],
    ['/docs/docs/pages/', `${repo}/tree/main/docs/pages`],
    ['/guide/docs/pages/index.html', `${repo}/tree/main/docs/pages`],
    [
      '/docs/docs/pages/04-run-only-what-a-change-can-reach',
      `${repo}/blob/main/docs/pages/04-run-only-what-a-change-can-reach.md`,
    ],
    [
      '/guide/docs/pages/04-run-only-what-a-change-can-reach.md',
      `${repo}/blob/main/docs/pages/04-run-only-what-a-change-can-reach.md`,
    ],
    ['/docs/skills/test-audit/SKILL', `${repo}/blob/main/skills/test-audit/SKILL.md`],
    ['/guide/scripts/ci-cost.ts', `${repo}/blob/main/scripts/ci-cost.ts`],
    ['/docs/llms-full.txt', `${site}/llms-full.txt`],
  ])('sends %s to %s for good', async (path, to) => {
    const response = await get(path);

    expect(render).not.toHaveBeenCalled();
    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe(to);
  });
});

describe('the rest', () => {
  it.each([
    ['/findings?ref=x', '/scores/findings?ref=x'],
    ['/how-it-works', '/scores/how-it-works'],
    ['/leaderboard', '/scores'],
  ])('sends %s on to %s for good', async (path, to) => {
    const response = await get(path);

    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe(to);
  });

  it('sends http on to https for good, with its path and query', async () => {
    const response = await worker.fetch(new Request(`http://ci-doctor.ref0.dev/scores?a=1`));

    expect(response.status).toBe(308);
    expect(response.headers.get('location')).toBe(`${site}/scores?a=1`);
  });

  it('lists the home, the Scores pages, Runners and each provider’s page in the sitemap', async () => {
    const response = await get('/sitemap.xml');

    expect(response.headers.get('content-type')).toBe('application/xml; charset=utf-8');
    expect(
      [...(await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, loc]) => loc),
    ).toEqual([
      `${site}/`,
      `${site}/scores`,
      `${site}/scores/how-it-works`,
      `${site}/scores/findings`,
      `${site}/runners`,
      ...runners.map(({ id }) => `${site}/runners/${id}`),
    ]);
  });

  it('names the sitemap in robots.txt', async () => {
    const response = await get('/robots.txt');

    expect(await response.text()).toContain(`Sitemap: ${site}/sitemap.xml`);
  });

  it.each([
    '/',
    '/scores',
    '/scores/findings',
    '/scores/how-it-works',
    '/compare/pip/app/mo/app',
    '/pip/app/history',
    '/guides',
    '/llms.txt.md',
    '/documents/',
  ])('renders %s as one of its own pages', async (path) => {
    const response = await get(path);

    expect(render).toHaveBeenCalledOnce();
    expect(guide).not.toHaveBeenCalled();
    expect(await response.text()).toBe('page');
  });
});

describe('the runners', () => {
  it.each(['/runners.png', '/runners.png?with=github,depot', '/runners/checklane.png'])(
    'answers %s with a card, kept a day',
    async (path) => {
      const response = await get(path);

      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('image/png');
      expect(response.headers.get('cache-control')).toBe('public, max-age=86400, s-maxage=86400');
      expect(await response.text()).toBe('png');
      expect(render).not.toHaveBeenCalled();
    },
  );

  it("leaves a card of a provider the catalogue doesn't hold to the pages, which answer 404", async () => {
    await get('/runners/nope.png');

    expect(render).toHaveBeenCalledOnce();
  });

  it('draws /runners with how many repos are on each provider', async () => {
    await get('/runners?need=macos');

    expect(render.mock.lastCall?.[1]).toEqual({ context: { runners: { counts: {} } } });
  });

  it('draws a provider’s page with the repos on it, ahead of the repo pages its path would match', async () => {
    await get('/runners/checklane');

    expect(render.mock.lastCall?.[1]).toEqual({ context: { runner: { count: 0, repos: [] } } });
  });

  it('reads nothing for an id that names no provider, which the router answers as not found', async () => {
    await get('/runners/nope');

    expect(render.mock.lastCall?.[1]).toEqual({ context: {} });
  });

  it.each([
    ['/runners.json', 'application/json; charset=utf-8', '"id": "checklane"'],
    ['/runners.md', 'text/markdown; charset=utf-8', '| [Checklane]('],
  ])('serves %s itself, for an agent', async (path, type, holds) => {
    const response = await get(path);

    expect(render).not.toHaveBeenCalled();
    expect(response.headers.get('content-type')).toBe(type);
    expect(await response.text()).toContain(holds);
  });
});
