import { expect, it } from 'vite-plus/test';

import { ciReport, type StoredReport } from './report';
import { report } from './report.fixture';
import { reportMarkdown } from './report-markdown';
import { submittedOf } from './submitted';

/** The fixture as Pip sent it with `ci-doctor --submit`. */
const sent: StoredReport = {
  ...report,
  submitted: { by: 'pip', at: '2026-11-24T18:02:11.000Z' },
};

/** What a submitted report says of itself, in its Markdown and its block. */
const line = "Submitted by @pip on 24 Nov 2026. ci-doctor didn't measure this one itself.";

it('says who submitted a report, and the day, from its own file', () => {
  expect(submittedOf(sent)).toEqual({
    by: 'pip',
    at: '2026-11-24T18:02:11.000Z',
    on: '24 Nov 2026',
  });
  expect(reportMarkdown(sent, { slower: 0, of: 0 })).toContain(`\n\n${line}\n\n`);
  expect(ciReport(sent).split('\n')[1]).toBe(line);
});

it('says nothing of who for a report the site measured itself', () => {
  expect(submittedOf(report)).toBeUndefined();
  expect(reportMarkdown(report, { slower: 0, of: 0 })).not.toContain('Submitted by');
  expect(ciReport(report)).not.toContain('Submitted by');
});

it("shows no mark where the file's login isn't a GitHub login, or its time isn't a time", () => {
  const as = (by: string, at = '2026-11-24T18:02:11.000Z') =>
    submittedOf({ ...report, submitted: { by, at } });

  expect(as('<img src=x onerror=alert(1)>')).toBeUndefined();
  expect(as('pip/garden')).toBeUndefined();
  expect(as('')).toBeUndefined();
  expect(as('m'.repeat(40))).toBeUndefined();
  expect(as('pip', 'soon')).toBeUndefined();
  expect(as('Mo-1')?.by).toBe('Mo-1');
});
