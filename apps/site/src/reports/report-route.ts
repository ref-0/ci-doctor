import { notFound } from '@tanstack/react-router';

import { readReportPage } from './read-report';

/**
 * A report page's data, its newest stored report and standing, for the repo its path names; a repo
 * with none is a not-found, a 404, whose page says how to score it.
 */
export const loadReportPage = async ({
  params,
}: {
  readonly params: { readonly owner: string; readonly repo: string };
}) => {
  const read = await readReportPage({ data: `${params.owner}/${params.repo}` });
  if (read.kind === 'missing') throw notFound();

  return read;
};
