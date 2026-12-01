/** The site's one origin, which its cards' absolute URLs start from. */
export const origin = 'https://ci-doctor.ref0.dev';

/** ci-doctor's repo on GitHub, where its README, guides and skills render for people. */
export const repo = 'https://github.com/ref-0/ci-doctor';

/** ci-doctor-db on GitHub: the public reports behind the scores, where `--submit` opens its pull request. */
export const dataRepo = 'https://github.com/ref-0/ci-doctor-db';

/** A file in ci-doctor's repo, on `main`, by its path there: "docs/pages/01-principles.md". */
export const repoFile = (path: string) => `${repo}/blob/main/${path}`;

/** ci-doctor's guides, their folder on GitHub, whose README lists them. */
export const guidesHref = `${repo}/tree/main/docs`;

/** ci-doctor's skills, their folder on GitHub. */
export const skillsHref = `${repo}/tree/main/skills`;

/** The site's name, which every page's title ends with but the home's. */
export const siteName = 'ci-doctor';

/**
 * A page's title as a tab and a link's preview show it: what the page is, then ci-doctor. The
 * home's is the site's name, then its maker's: "ci-doctor | ref0".
 */
export const titled = (page: string) =>
  page === siteName ? `${siteName} | ref0` : `${page} | ${siteName}`;
