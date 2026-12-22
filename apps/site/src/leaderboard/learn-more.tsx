import { buttonVariants } from '@ref0/ui';
import { cn } from '@ref0/ui/lib';

interface LearnMoreProps {
  readonly href: string;
  readonly about: string;
}

/**
 * The Scores page's way to a page about scores: a rounded outline "Learn more", which a screen
 * reader hears with what it's about.
 */
export function LearnMore({ href, about }: LearnMoreProps) {
  return (
    <a
      href={href}
      className={cn(buttonVariants({ variant: 'outline', size: 'lg' }), 'shrink-0 rounded-full')}
    >
      Learn more<span className="sr-only"> about {about}</span>
    </a>
  );
}
