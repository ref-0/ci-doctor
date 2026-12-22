import type { CSSProperties } from 'react';

// The stickers are Twemoji's (CC-BY 4.0, © Twitter), as the score site's card renderer draws them.
import fire from './emoji/fire.svg?url';
import turtle from './emoji/turtle.svg?url';
import { scoreColour } from './score-colour';

/** One side of the change: a score out of 100 and the PR checks' p50 wait, in minutes. */
interface Side {
  readonly score: number;
  readonly minutes: number;
}

/**
 * An example, not a measured repo: replace it with a real adopter's before and after once there is
 * one, as the score site's home card says.
 */
const before: Side = { score: 31, minutes: 24.1 };

const after: Side = { score: 92, minutes: 3.2 };

interface ToneStyle extends CSSProperties {
  readonly '--tone': string;
}

/** The score's colour on each ground, picked by the page's theme through `light-dark()`. */
const tone = (score: number): ToneStyle => ({
  '--tone': `light-dark(${scoreColour(score, 'light')}, ${scoreColour(score, 'dark')})`,
});

interface ScoreCardProps {
  readonly side: Side;
  readonly live: boolean;
}

/** One score card: the wait at its top right, the score at its bottom left, and its sticker. */
function ScoreCard({ side, live }: ScoreCardProps) {
  return (
    <div className="score-card squircle" data-live={live || undefined} style={tone(side.score)}>
      <p className="score-card-wait">
        <b>{side.minutes.toFixed(1)}</b> min
      </p>
      <p className="score-card-score">
        <span className="score-card-number">{side.score}</span>
        <span className="score-card-out-of">/100</span>
      </p>
      <img className="score-card-sticker" src={live ? fire : turtle} alt="" />
    </div>
  );
}

/** The skill the cards name as what changed the score. */
const command = '/ci-doctor';

/**
 * The home card's score cards: a repo's CI before ci-doctor, dimmed with a 🐢, an arrow with
 * `/ci-doctor` on it, and after, glowing in its score's colour with a 🔥. Drawn as the
 * score site's `render.mjs home` draws them, without its paste box, on every screen. A screen
 * reader hears it as one sentence.
 */
export function ScoreCards() {
  const sentence = `Example: a score of ${before.score} and ${before.minutes}-minute PR checks before, ${after.score} and ${after.minutes} minutes after ci-doctor`;

  return (
    <div className="score-cards">
      <div role="img" aria-label={sentence} className="score-cards-row">
        <ScoreCard side={before} live={false} />
        <div className="score-cards-change">
          <p className="score-cards-pill">
            <code className="font-mono">{command}</code>
          </p>
          <svg className="score-cards-arrow" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 12h15M13 6l6 6-6 6" />
          </svg>
        </div>
        <ScoreCard side={after} live />
      </div>
    </div>
  );
}
