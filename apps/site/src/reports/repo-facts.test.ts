import { expect, it } from 'vite-plus/test';

import type { StoredReport } from './report';
import { badgeMarkdown, postWords } from './report-actions';
import { report } from './report.fixture';
import { fileParts, repoDetails, repoFacts, stackFacts, stackParts } from './repo-facts';
import { repoLine } from './report-words';

it('says the repo in facts, leaving out what the report has no number for', () => {
  const facts = repoFacts({ ...report, profile: { ...report.profile, pace: null } });

  expect(facts.map((fact) => fact.name)).toEqual([
    'Lines of code',
    'Test code',
    'Commits per week',
    'Packages',
    'Contributors (28d)',
    'PRs merged per week',
    'PR runs per merge',
  ]);
  expect(facts[2]?.value).toBe('≥125');
  expect(facts[4]?.value).toBe('≥101');
});

it("leaves out the PRs merged per week where the scorer couldn't count them", () => {
  const uncounted: StoredReport = {
    ...report,
    profile: { ...report.profile, prsMergedPerWeek: null },
  };

  expect(repoDetails(uncounted).map((fact) => fact.name)).not.toContain('PRs merged per week');
  expect(repoLine(uncounted)).toBe('2.7M lines · 140 npm packages, 3 crates');
});

it("reads the stack from the report's stack, and from its practices where an older scorer read none", () => {
  const withStack: StoredReport = {
    ...report,
    stack: {
      workspace: { packageManagers: ['pnpm'], tools: ['Turborepo'] },
      testRunners: ['Vitest', 'Playwright'],
      libraries: [
        { name: 'react', ecosystem: 'npm', packages: 54 },
        { name: 'tokio', ecosystem: 'cargo', packages: 9 },
      ],
      runners: [['Blacksmith', 83]],
    },
  };

  expect(stackFacts(withStack)).toContainEqual({
    name: 'Libraries',
    value: 'react · tokio (Rust)',
  });
  expect(stackFacts(withStack)).toContainEqual({
    name: 'CI runners',
    value: 'Blacksmith (83 jobs)',
  });
  expect(stackFacts(report)).toContainEqual({ name: 'Workspace', value: 'pnpm · Vite+' });
  expect(stackFacts(report)).toContainEqual({
    name: 'Agent files',
    value: 'AGENTS.md · CLAUDE.md',
  });
});

it('groups the stack for its card, every library kept and only groups with items', () => {
  const libraries = Array.from({ length: 12 }, (_, i) => ({
    name: `lib-${i}`,
    ecosystem: 'npm',
    packages: 12 - i,
  }));
  const parts = stackParts({
    ...report,
    stack: {
      languages: [
        ['TypeScript', 97],
        ['MDX', 2],
        ['CSS', 0.4],
      ],
      testRunners: ['Vitest'],
      libraries,
      runners: [['GitHub-hosted', 12]],
    },
  });

  expect(parts.languages).toEqual([
    { name: 'TypeScript', share: 97 },
    { name: 'MDX', share: 2 },
  ]);
  expect(parts.groups.map((group) => group.name)).toEqual([
    'Workspace',
    'Tests',
    'CI runners',
    'Libraries',
    'Agent files',
  ]);
  expect(parts.groups.find((group) => group.name === 'Libraries')?.items).toHaveLength(12);
  expect(parts.groups.find((group) => group.name === 'CI runners')?.items).toEqual([
    { name: 'GitHub-hosted', note: '12 jobs' },
  ]);
});

it('says the rest of the repo under its figures, leaving out what it has no number for', () => {
  const details = repoDetails({
    ...report,
    profile: { ...report.profile, pace: null, runsPerMergedPr: null },
  });

  expect(details.map((detail) => detail.name)).toEqual([
    'Packages',
    'Contributors (28d)',
    'PRs merged per week',
  ]);
  expect(details[1]?.value).toBe('≥101');
});

it("splits a test file's path into its folder and its name", () => {
  expect(fileParts('src/git/GitManager.test.ts')).toEqual({
    folder: 'src/git/',
    name: 'GitManager.test.ts',
  });
  expect(fileParts('setup.test.ts')).toEqual({ folder: '', name: 'setup.test.ts' });
});

it("words the post on X as the card does, with the band's emoji and where the wait stands", () => {
  expect(postWords(report, { slower: 94, of: 100 })).toBe(
    "My CI scores 98/100 🔥 PR checks in 3.3 minutes, faster than 94% of large repos. How's yours?",
  );
  expect(postWords({ ...report, score: 42 }, { slower: 0, of: 2 })).toBe(
    "My CI scores 42/100 🐢 PR checks in 3.3 minutes. How's yours?",
  );
  expect(
    [92, 83, 55].map(
      (score) => postWords({ ...report, score }, { slower: 0, of: 2 }).split(' PR checks')[0],
    ),
  ).toEqual(['My CI scores 92/100 🚀', 'My CI scores 83/100 👍', 'My CI scores 55/100 😬']);
  expect(badgeMarkdown('pip/garden')).toBe(
    '[![CI score](https://ci-doctor.ref0.dev/badge/pip/garden.svg)](https://ci-doctor.ref0.dev/pip/garden)',
  );
});
