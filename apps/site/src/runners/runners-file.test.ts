import { describe, expect, it } from 'vite-plus/test';

import { FEATURE_MEANINGS } from './catalogue';
import { runners } from './runners';
import { runnersFilePath, runnersJson, runnersMarkdown } from './runners-file';

describe('the catalogue for an agent', () => {
  it('is at /runners.json and /runners.md alone', () => {
    expect(runnersFilePath('/runners.json')).toBe('json');
    expect(runnersFilePath('/runners.md')).toBe('markdown');
    expect(runnersFilePath('/runners')).toBeUndefined();
    expect(runnersFilePath('/runners/checklane.json')).toBeUndefined();
  });

  it('holds every provider as data, with its page, prices and the source of each answer', () => {
    const { providers, meanings } = JSON.parse(runnersJson());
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
    const markdown = runnersMarkdown();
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
    const { providers, measured } = JSON.parse(runnersJson());
    const [checklane] = providers.find(({ id }: { id: string }) => id === 'checklane').measured;

    expect(measured).toMatchObject({ by: 'runnersbench', site: 'https://runnersbench.com' });
    expect(measured.metrics).toHaveLength(16);
    expect(checklane).toMatchObject({ label: 'checklane-4vcpu-ubuntu-2404', system: 'linux' });
    expect(checklane.medians.redisBuildSec).toBeGreaterThan(0);
    expect(checklane.timesGithub.redisBuildSec).toBeGreaterThan(0);
    expect(providers.find(({ id }: { id: string }) => id === 'jog').measured).toEqual([]);
  });

  it('has a Markdown table of the measured runners a system, credited', () => {
    const markdown = runnersMarkdown();

    for (const system of ['Linux x64', 'Linux arm64', 'macOS'])
      expect(markdown).toContain(`## Measured: ${system}`);
    expect(markdown).toMatch(/\| Checklane \| `checklane-4vcpu-ubuntu-2404` \| 4 \| /);
    expect(markdown).toContain('Measured by [runnersbench](https://runnersbench.com), not by');
  });
});
