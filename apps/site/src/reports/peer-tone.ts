import type { CSSProperties } from 'react';

import { scoreColour } from '../landing/score-colour';

interface ToneStyle extends CSSProperties {
  readonly '--tone': string;
}

/** The score's colour on each ground, as `--tone`, picked by the page's theme through `light-dark()`. */
export const toneOf = (score: number): ToneStyle => ({
  '--tone': `light-dark(${scoreColour(score, 'light')}, ${scoreColour(score, 'dark')})`,
});

/** Its name without its owner: "next.js" for "vercel/next.js". */
export const nameOf = (repo: string) => repo.slice(repo.indexOf('/') + 1);
