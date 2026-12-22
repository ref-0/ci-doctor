import { notFound } from '@tanstack/react-router';

import { readHistoryPage } from './read-history';

interface HistoryPageArgs {
  readonly params: { readonly owner: string; readonly repo: string };
}

/** A history page's data, the repo's stored reports; a repo with none is a not-found, a 404. */
export const loadHistoryPage = async ({ params }: HistoryPageArgs) => {
  const read = await readHistoryPage({ data: `${params.owner}/${params.repo}` });
  if (read.kind === 'missing') throw notFound();

  return read;
};
