import { describe, expect, it } from 'vite-plus/test';

import type { PeerRow } from './report';
import { report } from './report.fixture';
import { similarOf, stackNames } from './similar';

/** A scored peer of pip/garden's size, like it unless a test says otherwise. */
const peer = (repo: string, fields: Partial<PeerRow> = {}): PeerRow => ({
  repo,
  lines: report.profile.linesOfCode,
  language: 'TypeScript',
  headsPerWeek: report.headsPerWeek,
  waitP50: 12,
  minutesPerMergedPr: 40,
  usdPerMergedPr: null,
  score: 80,
  stack: {},
  ...fields,
});

const garden = {
  ...report,
  stack: {
    workspace: { packageManagers: ['pnpm'], tools: ['turbo'] },
    testRunners: ['vitest'],
    lintFormat: ['oxlint'],
  },
};

describe('similarOf', () => {
  it('puts the repo nearest in lines and PR traffic first', () => {
    const order = similarOf(report, [
      peer('mo/far', { lines: report.profile.linesOfCode * 40 }),
      peer('mo/kiln'),
      peer('mo/quiet', { headsPerWeek: report.headsPerWeek / 10 }),
    ]).map((similar) => similar.repo);

    expect(order).toEqual(['mo/kiln', 'mo/quiet', 'mo/far']);
  });

  it('puts a repo sharing a main language ahead of one that shares none', () => {
    const order = similarOf(report, [peer('mo/rust', { language: 'Rust' }), peer('mo/kiln')]).map(
      (similar) => similar.repo,
    );

    expect(order).toEqual(['mo/kiln', 'mo/rust']);
  });

  it('breaks a tie on the stack in common, and names what it shares', () => {
    const similar = similarOf(garden, [
      peer('mo/bare'),
      peer('mo/kiln', {
        stack: {
          workspace: { packageManagers: ['pnpm'] },
          testRunners: ['vitest'],
        },
      }),
    ]);

    expect(similar.map((one) => [one.repo, one.shared])).toEqual([
      ['mo/kiln', ['pnpm', 'vitest']],
      ['mo/bare', []],
    ]);
  });

  it('leaves out a repo with no lines counted, and returns every other one', () => {
    const rows = Array.from({ length: 14 }, (_, index) => peer(`mo/kiln-${index}`));

    expect(similarOf(report, [...rows, peer('mo/empty', { lines: null })])).toHaveLength(14);
  });

  it("reads an older report's missing stack, and a peer's empty one, as nothing shared", () => {
    const { stack: _, ...older } = report;

    expect(similarOf(older, [peer('mo/kiln')]).map((one) => one.shared)).toEqual([[]]);
    expect(similarOf(garden, [peer('mo/kiln')]).map((one) => one.shared)).toEqual([[]]);
  });
});

describe('stackNames', () => {
  it('lists tools, package managers, test runners, lint and libraries once each', () => {
    const names = stackNames({
      workspace: { tools: ['turbo'], packageManagers: ['pnpm'] },
      testRunners: ['vitest'],
      lintFormat: ['oxlint', 'vitest'],
      libraries: [{ name: 'react', ecosystem: 'npm', packages: 3 }],
    });

    expect(names).toEqual(['turbo', 'pnpm', 'vitest', 'oxlint', 'react']);
  });
});
