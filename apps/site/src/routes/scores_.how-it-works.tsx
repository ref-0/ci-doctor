import { createFileRoute } from '@tanstack/react-router';

import { pageHead } from '../head';
import { HowItWorksPage, howItWorksWords } from '../how-it-works/how-it-works-page';
import { readHowItWorksPage } from '../how-it-works/read-how-it-works';
import { howItWorksCard } from '../landing/card';
import { origin } from '../site';

/** How the score is measured, with the stored reports' counts, which `server.ts` read for this path. */
export const Route = createFileRoute('/scores_/how-it-works')({
  loader: async () => await readHowItWorksPage(),
  shouldReload: false,
  head: () =>
    pageHead({
      title: 'How it works',
      description: howItWorksWords,
      url: `${origin}/scores/how-it-works`,
      type: 'article',
      image: howItWorksCard,
    }),
  component: HowItWorks,
});

function HowItWorks() {
  return <HowItWorksPage read={Route.useLoaderData()} />;
}
