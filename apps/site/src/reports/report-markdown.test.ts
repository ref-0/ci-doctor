import { expect, it } from 'vite-plus/test';

import { report } from './report.fixture';
import { reportMarkdown } from './report-markdown';

it("links each missing practice to its guide page's own address on GitHub", () => {
  const missing = reportMarkdown(report, { slower: 0, of: 0 })
    .split('\n')
    .find((line) => line.startsWith('Missing: '));

  expect(missing).toContain(
    '[Runs only what a change affects](https://github.com/ref-0/ci-doctor/blob/main/docs/pages/04-run-only-what-a-change-can-reach.md)',
  );
  expect(missing).not.toContain('ci-doctor.ref0.dev');
});

it('has a breakdown row for the job graph and the package and task graphs where the scorer weighed them', () => {
  const efficiency = { ...report.detail?.efficiency, path: 67, graphs: 100 };
  const measured = {
    ...report,
    detail: { ...report.detail, efficiency },
    graphs: { jobs: { flags: [{ kind: 'top-blocker', subject: 'build' }] } },
  };
  const rows = (of: typeof report) =>
    reportMarkdown(of, { slower: 0, of: 0 })
      .split('\n')
      .filter((line) => line.startsWith('| Efficiency'));

  expect(rows(measured).slice(-2)).toEqual([
    '| Efficiency 91 | Job graph | 67 | 2.6% | 1 of 3 kinds flagged in how the jobs wait on each other: a job that holds up the rest. Full marks take no flags; each kind takes a third off. |',
    '| Efficiency 91 | Package and task graphs | 100 | 2.6% | Nothing flagged in its package and task graphs. Full marks take no flags; each kind takes a quarter off. |',
  ]);
  expect(rows(report).map((row) => row.split(' | ')[1])).not.toContain('Job graph');
});
