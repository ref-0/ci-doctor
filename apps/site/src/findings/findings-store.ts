import { env } from 'cloudflare:workers';

import { findingsOf, type Query } from './findings';

/** `/findings`, the findings page's path. */
export const isFindingsPath = (pathname: string) => pathname === '/scores/findings';

/** A read of the site's D1: the rows `sql` returns. */
export const query: Query = async <Row>(sql: string) =>
  (await env.DB.prepare(sql).all<Row>()).results;

/** Every finding, read from D1 now, dated today. */
export const readFindings = async () =>
  await findingsOf(query, new Date().toISOString().slice(0, 10));
