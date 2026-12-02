import { runners } from './runners/runners';
import { origin } from './site';

/**
 * `/robots.txt`: every path open to every crawler, and where the sitemap is. Cloudflare's managed
 * robots.txt, where the zone turns it on, puts its own lines before these, since this answers 200.
 */
export const robots = `User-agent: *
Allow: /

Sitemap: ${origin}/sitemap.xml
`;

const escapeXml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** `/sitemap.xml`: each public page's one address: the home, the Scores pages, Runners and each provider's page. */
export const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${[
  '/',
  '/scores',
  '/scores/how-it-works',
  '/scores/findings',
  '/runners',
  ...runners.map(({ id }) => `/runners/${id}`),
]
  .map((path) => `  <url><loc>${escapeXml(`${origin}${path}`)}</loc></url>`)
  .join('\n')}
</urlset>
`;
