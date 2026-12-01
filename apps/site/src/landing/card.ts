import findingsUrl from './findings-card.png?url';
import homeUrl from './home-card.png?url';
import howItWorksUrl from './how-it-works-card.png?url';
import scoresUrl from './scores-card.png?url';

import { origin } from '../site';

/**
 * The home card: the hero's question and line over three skill cards, ci-doctor's in the middle.
 * Each card here is drawn by the score site's card renderer (`render.mjs <kind>`, here `home`) at
 * 1200 × 630, at a hashed, immutable URL.
 */
export const homeCard = {
  url: `${origin}${homeUrl}`,
  alt: 'ci-doctor by ref0: “Burning time and money on CI?” over skill cards for your coding agents, ci-doctor in the middle.',
} as const;

/**
 * The scores card (`scores`): "Score your CI" over an example repo's CI scored before and after the
 * skills. The Scores page shares it, and so do a repo's report, its history and compare.
 */
export const scoresCard = {
  url: `${origin}${scoresUrl}`,
  alt: 'ci-doctor by ref0: “Score your CI” over an example repo’s CI scored 31 out of 100 at 24.1 minutes, then 92 at 3.2 minutes.',
} as const;

/** How it works' card (`how`): the three parts as one bar, each as wide as its weight. */
export const howItWorksCard = {
  url: `${origin}${howItWorksUrl}`,
  alt: 'ci-doctor by ref0: “How it works” over a bar split into speed, 60 points, reliability, 20, and efficiency, 20.',
} as const;

/** Findings' card (`findings`): one claim as a tile, the typical PR's wait for CI. */
export const findingsCard = {
  url: `${origin}${findingsUrl}`,
  alt: 'ci-doctor by ref0: “Findings” over one claim, how long the typical PR waits for CI.',
} as const;
