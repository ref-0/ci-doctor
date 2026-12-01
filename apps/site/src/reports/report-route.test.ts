// @vitest-environment happy-dom
import { isNotFound } from '@tanstack/react-router';
import { createElement } from 'react';
import { expect, it, vi } from 'vite-plus/test';

vi.mock('./read-report', () => ({
  readReportPage: async ({ data }: { data: string }) => ({ kind: 'missing', repo: data }),
}));

const { loadReportPage } = await import('./report-route');

const { NoReport } = await import('./report-page');

const { drawInRouter } = await import('../test-router');

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

it("answers a repo with no stored report with the route's not-found, a 404", async () => {
  await expect(loadReportPage({ params: { owner: 'mo', repo: 'kiln' } })).rejects.toSatisfy(
    isNotFound,
  );
});

it('gives the commands that score a repo with no report on the visitor’s machine and submit it', async () => {
  const { container, remove } = await drawInRouter(createElement(NoReport, { repo: 'mo/kiln' }));

  expect(container.querySelector('h1')?.textContent).toBe('No report for mo/kiln yet');
  expect([...container.querySelectorAll('pre')].map((block) => block.textContent)).toEqual([
    'npx @ref0/ci-doctor --repo mo/kiln',
    'npx @ref0/ci-doctor --repo mo/kiln --submit',
  ]);

  remove();
});
