import { notFound } from '@tanstack/react-router';

import { readComparePage } from './read-compare';

/**
 * A comparison page's data, its repos' newest stored reports; a path with an odd count of
 * segments, fewer than 2 repos or more than 3 is a not-found, a 404.
 */
export const loadComparePage = async () => {
  const read = await readComparePage();
  if (read.kind === 'invalid') throw notFound();

  return read;
};
