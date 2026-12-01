import { guidesHref } from './site';
import { SitePage } from './site-page';

/** A path with no page: says so, and leads home and to the guides, on GitHub. */
export function NotFound() {
  return (
    <SitePage>
      <div className="flex flex-col items-start gap-3 pt-16">
        <h1 className="text-h2">No page here</h1>
        <p className="text-body-m text-muted-foreground">
          <a href="/" className="text-link underline underline-offset-[0.15em]">
            Score your repo&rsquo;s CI
          </a>{' '}
          from the home page, or{' '}
          <a href={guidesHref} className="text-link underline underline-offset-[0.15em]">
            read the guides
          </a>
          .
        </p>
      </div>
    </SitePage>
  );
}
