import { siteName, titled } from './site';

/** What a page says of itself to search engines and link previews. */
export interface PageHead {
  /** What the page is, before "| ci-doctor": "pip/garden's CI score". */
  readonly title: string;
  readonly description?: string | undefined;
  /** Its one public address, absolute, without a query. */
  readonly url: string;
  /** `article` for a page about one thing, `website` for the home and an index. */
  readonly type: 'article' | 'website';
  /** Its card, absolute, 1200 × 630, and what it shows, where the page has one. */
  readonly image?: { readonly url: string; readonly alt: string } | undefined;
}

/**
 * A page's head, for TanStack's `head`: its title, description and canonical address, mirrored in
 * Open Graph's and X's tags, so a search result and a shared link say the same.
 */
export const pageHead = ({ title, description, url, type, image }: PageHead) => {
  const name = titled(title);
  const described =
    description === undefined
      ? []
      : [
          { name: 'description', content: description },
          { property: 'og:description', content: description },
          { name: 'twitter:description', content: description },
        ];
  const pictured =
    image === undefined
      ? [{ name: 'twitter:card', content: 'summary' }]
      : [
          { property: 'og:image', content: image.url },
          { property: 'og:image:width', content: '1200' },
          { property: 'og:image:height', content: '630' },
          { property: 'og:image:alt', content: image.alt },
          { name: 'twitter:card', content: 'summary_large_image' },
          { name: 'twitter:image', content: image.url },
          { name: 'twitter:image:alt', content: image.alt },
        ];

  return {
    meta: [
      { title: name },
      ...described,
      { property: 'og:site_name', content: siteName },
      { property: 'og:type', content: type },
      { property: 'og:url', content: url },
      { property: 'og:title', content: name },
      { name: 'twitter:title', content: name },
      ...pictured,
    ],
    links: [{ rel: 'canonical', href: url }],
  };
};

interface MatchState {
  readonly status: string;
  readonly _notFound?: boolean | undefined;
}

/**
 * The title every page starts with, which its own route's replaces: "Not found" on a path with no
 * page, and the site's name on any other. A not-found the root draws, as every one here is, leaves
 * the root's match "success" and marks it `_notFound`, TanStack's flag for that boundary.
 */
export const rootTitle = (matches: ReadonlyArray<MatchState>) =>
  titled(
    matches.some((match) => match.status === 'notFound' || match._notFound === true)
      ? 'Not found'
      : siteName,
  );
