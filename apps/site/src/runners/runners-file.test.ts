import { describe, expect, it, vi } from 'vite-plus/test';

import { FEATURE_MEANINGS } from './catalogue';
import { type RepoOn, runners } from './runners';
import { runnersFilePath, runnersJson, runnersMarkdown, scoredOf } from './runners-file';

/**
 * runnersbench's copy without Jog's medians, so Jog stands for a provider it hasn't measured
 * whatever the newest copy holds. Every other provider's medians are the real copy's.
 */
vi.mock('./bench/runnersbench', async (original) => {
  const { snapshot } = await original<typeof import('./bench/runnersbench')>();

  return {
    snapshot: {
      ...snapshot,
      runners: snapshot.runners.filter(({ provider }) => provider !== 'jog'),
    },
  };
});

const on = (repo: string, queueP90Sec: number | null): RepoOn => ({
  repo,
  score: 80,
  label: null,
  minutesShare: 1,
  queueP50Sec: null,
  queueP90Sec,
});

/** Ten repos with a queue on Checklane, from 1 s to 10 s, and three on Jog, too few for a spread. */
const scored = scoredOf({
  Checklane: Array.from({ length: 10 }, (_, i) => on(`o/c${i}`, i + 1)),
  Jog: [on('o/j0', 4), on('o/j1', null), on('o/j2', 600)],
});

describe('the catalogue for an agent', () => {
  it('is at /runners.json and /runners.md alone', () => {
    expect(runnersFilePath('/runners.json')).toBe('json');
    expect(runnersFilePath('/runners.md')).toBe('markdown');
    expect(runnersFilePath('/runners')).toBeUndefined();
    expect(runnersFilePath('/runners/checklane.json')).toBeUndefined();
  });

  it('holds every provider as data, with its page, prices and the source of each answer', () => {
    const { providers, meanings } = JSON.parse(runnersJson(scored));
    const checklane = providers.find(({ id }: { id: string }) => id === 'checklane');

    expect(providers).toHaveLength(runners.length);
    expect(meanings).toHaveLength(FEATURE_MEANINGS.length);
    expect(checklane).toMatchObject({
      name: 'Checklane',
      page: 'https://ci-doctor.ref0.dev/runners/checklane',
      billedBy: 'second',
      usdPerMinuteAt4Vcpus: 0.004,
      features: {
        spendLimit: { value: 'cap', source: 'https://checklane.sh/docs/billing/spend.md' },
      },
    });
    // A provider whose pages don't say how it bills holds null, never a guess.
    expect(providers.find(({ id }: { id: string }) => id === 'monk-ci').billedBy).toBeNull();
  });

  it('is one Markdown table, a row a provider, with ? where its pages don’t say', () => {
    const markdown = runnersMarkdown(scored);
    const rows = markdown.split('\n').filter((line) => line.startsWith('| ['));

    expect(rows).toHaveLength(runners.length);
    expect(rows.find((line) => line.startsWith('| [Checklane]'))).toBe(
      '| [Checklane](https://ci-doctor.ref0.dev/runners/checklane) | 0.004 | second | x64 | soon | soon | yes | ? | ? | yes | cap | ? | yes | ? | ? |',
    );
    expect(rows.find((line) => line.startsWith('| [FlameWill]'))).toContain('| 0.0022 (arm64) |');
    expect(rows.find((line) => line.startsWith('| [Bitrise]'))).toContain('| no list price | ? |');

    for (const { name } of FEATURE_MEANINGS) expect(markdown).toContain(`- **${name}**: `);
  });

  it('holds what runnersbench measured of each provider, with whose numbers they are', () => {
    const { providers, measured } = JSON.parse(runnersJson(scored));
    const [checklane] = providers.find(({ id }: { id: string }) => id === 'checklane').measured;

    expect(measured).toMatchObject({ by: 'runnersbench', site: 'https://runnersbench.com' });
    expect(measured.metrics).toHaveLength(16);
    expect(checklane).toMatchObject({ label: 'checklane-4vcpu-ubuntu-2404', system: 'linux' });
    expect(checklane.medians.redisBuildSec).toBeGreaterThan(0);
    expect(checklane.timesGithub.redisBuildSec).toBeGreaterThan(0);
    expect(providers.find(({ id }: { id: string }) => id === 'jog').measured).toEqual([]);
  });

  it('has a Markdown table of the measured runners a system, credited', () => {
    const markdown = runnersMarkdown(scored);

    for (const system of ['Linux x64', 'Linux arm64', 'macOS'])
      expect(markdown).toContain(`## Measured: ${system}`);
    expect(markdown).toMatch(/\| Checklane \| `checklane-4vcpu-ubuntu-2404` \| 4 \| /);
    expect(markdown).toContain('Measured by [runnersbench](https://runnersbench.com), not');
  });

  it('holds each provider’s queue in the scored repos, where enough of them have one', () => {
    const { providers, scored: about } = JSON.parse(runnersJson(scored));
    const of = (id: string) => providers.find((each: { id: string }) => id === each.id).scored;

    expect(about.by).toBe('ci-doctor');
    expect(of('checklane')).toEqual({
      repos: 10,
      queueP90Sec: { repos: 10, medianRepo: 5.5, slowestTenth: 9.1 },
    });
    expect(of('jog')).toEqual({ repos: 3, queueP90Sec: null });
    expect(of('monk-ci')).toEqual({ repos: 0, queueP90Sec: null });
  });

  it('has a Markdown table of the queues in the scored repos, without a provider with too few', () => {
    const markdown = runnersMarkdown(scored);
    expect(markdown).toContain('## Seen in scored repos');
    // The queue table alone: Jog may have a row in a Measured table above it.
    const queues = markdown.slice(markdown.indexOf('## Seen in scored repos'));

    expect(queues).toMatch(/\| Checklane \| 10 \| 6 s \| 9 s \|/);
    expect(queues).not.toMatch(/^\| Jog \|/m);
    expect(runnersMarkdown(scoredOf({}))).not.toContain('## Seen in scored repos');
  });
});
