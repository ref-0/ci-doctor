import { buttonVariants } from '@ref0/ui';
import { BrandWordmark } from '@ref0/ui/brand';
import { ArrowOutIcon, GitHubIcon } from '@ref0/ui/icons';
import { useLocation } from '@tanstack/react-router';

import { guidesHref, repo, skillsHref } from './site';
import { ThemeMenu } from './theme-menu';

/**
 * What the header links, in its order: the site's Scores page, current at its address and below
 * it, then the skills and guides, on GitHub, each opening in a new tab, as its arrow says.
 */
const pages = [
  { href: '/scores', words: 'Scores', away: false },
  { href: '/runners', words: 'Runners', away: false },
  { href: skillsHref, words: 'Skills', away: true },
  { href: guidesHref, words: 'Guides', away: true },
] as const;

/**
 * Every page's header: the "ref0 ci-doctor" lockup, home, on the left, as `DocsLayoutSidebar`
 * draws a site's name on the wordmark's baseline; Scores, Runners, Skills and Guides; and ci-doctor's repo on GitHub
 * on the right, named, since the mark alone reads faint at its size, then the theme menu. On a phone the pages take a
 * row of their own under the lockup. Each item sits on the lockup's baseline, so the links' words line up
 * with "ci-doctor", raised a pixel beside it where they share its row, as the eye reads them. The current page's link is lit, and marked for screen readers.
 */
export function SiteHeader() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const isCurrent = (href: string) =>
    pathname === href || pathname.startsWith(href.endsWith('/') ? href : `${href}/`);

  return (
    <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2 py-5">
      <a
        href="/"
        className="-mx-1 flex items-baseline gap-1.5 rounded-sm px-1 py-1 outline-none focus-visible:outline-[1.5px] focus-visible:outline-offset-2 focus-visible:outline-ring focus-visible:outline-solid"
      >
        <BrandWordmark height={20} />
        <span className="text-h4 text-muted-foreground">ci-doctor</span>
      </a>
      <nav
        aria-label="Site"
        className="order-last -ml-2 flex w-full gap-1 sm:order-none sm:ml-0 sm:w-auto sm:flex-1 sm:-translate-y-px"
      >
        {pages.map(({ href, words, away }) => (
          <a
            key={href}
            href={href}
            {...(away ? { target: '_blank', rel: 'noreferrer' } : {})}
            aria-current={!away && isCurrent(href) ? 'page' : undefined}
            className={buttonVariants({
              variant: 'ghost',
              size: 'sm',
              className:
                'text-muted-foreground hover:text-foreground aria-[current=page]:bg-primary/10 aria-[current=page]:text-primary',
            })}
          >
            {words}
            {away && (
              <>
                <ArrowOutIcon data-icon="inline-end" aria-hidden="true" className="size-3.5" />
                <span className="sr-only"> (opens in a new tab)</span>
              </>
            )}
          </a>
        ))}
      </nav>
      <div className="-mr-2.5 flex items-center gap-1">
        <a
          href={repo}
          aria-label="ci-doctor on GitHub"
          className={buttonVariants({
            variant: 'ghost',
            className: 'text-muted-foreground hover:text-foreground',
          })}
        >
          <GitHubIcon data-icon="inline-start" />
          GitHub
        </a>
        <ThemeMenu />
      </div>
    </header>
  );
}
