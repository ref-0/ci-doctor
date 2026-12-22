import { createFileRoute } from '@tanstack/react-router';

import { pageHead } from '../head';
import { homeCard } from '../landing/card';
import { LandingPage } from '../landing/landing-page';
import { origin } from '../site';

/** The pitch, the hero's words: time and money, then what saves them. ci-doctor's README too. */
const description =
  'Burning time and money on CI? Skills that teach your coding agents to make CI fast, reliable and efficient, and keep it that way.';

export interface RawHomeSearch {
  readonly play?: unknown;
}

export interface HomeSearch {
  readonly play?: true;
}

/** ci-doctor.ref0.dev's home, shared with its home card; `/?play` opens the dialog that plays ci-doctor fixing a slow run. */
export const Route = createFileRoute('/')({
  head: () =>
    pageHead({
      title: 'ci-doctor',
      description,
      url: `${origin}/`,
      type: 'website',
      image: homeCard,
    }),
  validateSearch: (search: RawHomeSearch): HomeSearch =>
    search.play === undefined ? {} : { play: true },
  component: Home,
});

/** The home page, the fix's story open when its query asks. */
function Home() {
  const { play } = Route.useSearch();

  return <LandingPage play={play} />;
}
