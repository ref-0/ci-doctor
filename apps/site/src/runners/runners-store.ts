import { env } from 'cloudflare:workers';

import {
  countsOf,
  reposOn,
  type RunnerRead,
  type RunnersRead,
  type StoredUse,
  usesBy,
} from './runners';

/**
 * Every measured repo's newest report's runners, a row a provider: the report's own `runners`, and,
 * for a report from before it had them, the providers its stack names, with nothing more.
 */
const usesSql = `SELECT repos.repo, r.score,
    json_extract(used.value, '$.name') AS name,
    json_extract(used.value, '$.label') AS label,
    json_extract(used.value, '$.minutesShare') AS minutesShare,
    json_extract(used.value, '$.queueP50Sec') AS queueP50Sec,
    json_extract(used.value, '$.queueP90Sec') AS queueP90Sec
  FROM repos JOIN reports r ON r.id = repos.latest_report, json_each(r.runners) AS used
  UNION ALL
  SELECT repos.repo, r.score, json_extract(named.value, '$[0]') AS name,
    NULL AS label, NULL AS minutesShare, NULL AS queueP50Sec, NULL AS queueP90Sec
  FROM repos JOIN reports r ON r.id = repos.latest_report, json_each(r.stack, '$.runners') AS named
  WHERE json_array_length(r.runners) = 0`;

const readUses = async () => {
  const { results } = await env.DB.prepare(usesSql).all<StoredUse>();

  return usesBy(results);
};

/** What the Runners page reads of the store: how many scored repos are on each provider, from D1. */
export const readRunners = async (): Promise<RunnersRead> => countsOf(await readUses());

/** What the page of the provider named `name` reads of the store: the scored repos on it, from D1. */
export const readRunner = async (name: string): Promise<RunnerRead> =>
  reposOn(await readUses(), name);
