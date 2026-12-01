import { describe, expect, it } from 'vite-plus/test';

import type { JobNode } from './graphs-data';
import { jobUnits, needsOf, shortName } from './graphs-jobs';

/** The needs of each job, by name, as sorted lists. */
const needsByName = (jobs: ReadonlyArray<JobNode>, chain: ReadonlyArray<string> = []) =>
  Object.fromEntries([...needsOf(jobs, chain)].map(([id, needs]) => [id, needs.toSorted()]));

describe('needsOf', () => {
  it('matches a key to a job by its name, or by a reusable workflow it calls', () => {
    const needs = needsByName([
      { id: 'Config Workflow' },
      { id: 'linux-x64 / build / build', needs: ['config_workflow'] },
      { id: 'linux-x64 / test / test (linux, 1)', needs: ['linux-x64/build@linux-x64'] },
      { id: 'GitHub Actions Completed', needs: ['linux-x64'] },
    ]);

    expect(needs['linux-x64 / build / build']).toEqual(['Config Workflow']);
    expect(needs['linux-x64 / test / test (linux, 1)']).toEqual(['linux-x64 / build / build']);
    expect(needs['GitHub Actions Completed']).toEqual([
      'linux-x64 / build / build',
      'linux-x64 / test / test (linux, 1)',
    ]);
  });

  it('matches a key no name gives by the chain, each job waiting on the one before it', () => {
    const needs = needsByName(
      [
        { id: 'Determine tests matrix' },
        { id: 'E2E: Build analytics', needs: ['create-test-matrix'] },
        { id: 'post-connection e2e tests', needs: ['create-test-matrix', 'build-projects'] },
      ],
      ['Determine tests matrix', 'E2E: Build analytics', 'post-connection e2e tests'],
    );

    expect(needs['post-connection e2e tests']).toEqual([
      'Determine tests matrix',
      'E2E: Build analytics',
    ]);
  });

  it('takes the chain’s job’s matrix with it, where the key names the legs', () => {
    const needs = needsByName(
      [
        { id: 'build' },
        { id: 'comments e2e tests', needs: ['build'] },
        { id: 'forms e2e tests', needs: ['build'] },
        { id: 'lint', needs: ['build'] },
        { id: 'Test report', needs: ['e2e-tests'] },
      ],
      ['build', 'forms e2e tests', 'Test report'],
    );

    expect(needs['Test report']).toEqual(['comments e2e tests', 'forms e2e tests']);
  });

  it('matches a key by its words, to the job that ended as its dependents could start', () => {
    const needs = needsByName([
      { id: 'Build Release Tool on Linux', blockedMin: 0.3, workMin: 17 },
      { id: 'Build Tests on Linux', blockedMin: 0.3, workMin: 18.8 },
      { id: 'Repeat Tests on Linux (pass 1)', needs: ['linux-build'], blockedMin: 19.1 },
    ]);

    expect(needs['Repeat Tests on Linux (pass 1)']).toEqual(['Build Tests on Linux']);
  });

  it('leaves out a key that names no sampled job', () => {
    expect(needsByName([{ id: 'Finish Workflow', needs: ['build_amd_msan'] }])).toEqual({
      'Finish Workflow': [],
    });
  });
});

describe('jobUnits', () => {
  it('folds a matrix’s legs into one box, keeping the values they share', () => {
    const { units, links } = jobUnits({
      nodes: [
        { id: 'build', workMin: 9 },
        ...[1, 2, 3].map((leg) => ({ id: `test (linux, ${leg})`, needs: ['build'] })),
      ],
      chain: ['build', 'test (linux, 2)'],
    });
    const test = units.find((unit) => unit.legs.length === 3);

    expect(test?.name).toBe('test (linux)');
    expect(test?.onChain).toBe(true);
    expect(links).toEqual([{ from: 'build', to: test?.id, onChain: true }]);
  });

  it('folds jobs whose names share two words, and a reusable workflow’s callers off the chain', () => {
    const { units } = jobUnits({
      nodes: [
        { id: 'checkout' },
        { id: 'E2E: Build core', needs: ['checkout'] },
        { id: 'E2E: Build analytics', needs: ['checkout'] },
        { id: 'linux-x64 / build / build', needs: ['checkout'] },
        { id: 'linux-arm64 / build / build', needs: ['checkout'] },
        { id: 'macos-x64 / build / build', needs: ['checkout'] },
        { id: 'macos-arm64 / build / build', needs: ['checkout'] },
      ],
      chain: ['checkout', 'macos-x64 / build / build'],
    });

    expect(units.map((unit) => [unit.name, unit.legs.length])).toEqual([
      ['checkout', 1],
      ['E2E: Build …', 2],
      ['linux-… / build / build', 2],
      ['macos-x64 / build / build', 1],
      ['macos-arm64 / build / build', 1],
    ]);
  });

  it('draws the chain’s jobs and links where an older report sampled none', () => {
    const { units, links } = jobUnits({ chain: ['setup', 'build', 'report'] });

    expect(units.map((unit) => unit.id)).toEqual(['setup', 'build', 'report']);
    expect(links.every((link) => link.onChain)).toBe(true);
    expect(jobUnits(null).units).toEqual([]);
  });

  it('flags the jobs a top blocker’s matrix name covers', () => {
    const { units } = jobUnits({
      nodes: [{ id: 'E2E: Build core' }, { id: 'report', needs: ['E2E: Build core'] }],
      chain: ['E2E: Build core', 'report'],
      flags: [{ kind: 'top-blocker', subject: 'E2E: Build …' }],
    });

    expect(units.map((unit) => unit.flagged)).toEqual([true, false]);
  });
});

describe('shortName', () => {
  it('drops a reusable workflow’s repeated parts', () => {
    expect(shortName('macos-x64 / test / test (darwin, 1)')).toBe('macos-x64 / test (darwin, 1)');
    expect(shortName('linux-gn-check / gn-check')).toBe('linux-gn-check');
    expect(shortName('lint / Lint')).toBe('Lint');
    expect(shortName('build-siso-linux / build')).toBe('build-siso-linux / build');
  });
});
