import { env } from 'cloudflare:workers';

import {
  countsOf,
  reposOn,
  type RunnerRead,
  type RunnersRead,
  type StoredUse,
  usesBy,
  usesSql,
} from './runners';
import { type Scored, scoredOf } from './runners-file';

const readUses = async () => {
  const { results } = await env.DB.prepare(usesSql).all<StoredUse>();

  return usesBy(results);
};

/** What the Runners page reads of the store: how many scored repos are on each provider, from D1. */
export const readRunners = async (): Promise<RunnersRead> => countsOf(await readUses());

/** What the page of the provider named `name` reads of the store: the scored repos on it, from D1. */
export const readRunner = async (name: string): Promise<RunnerRead> =>
  reposOn(await readUses(), name);

/** What `/runners.json` and `/runners.md` read of the store: the scored repos on each provider and their queue, from D1. */
export const readScored = async (): Promise<Scored> => scoredOf(await readUses());
