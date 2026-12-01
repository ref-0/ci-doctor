import { cn } from '@ref0/ui/lib';
import { type CSSProperties, useEffect, useRef, useState } from 'react';

// The stickers are Twemoji's (CC-BY 4.0, © Twitter), as the score site's card renderer draws them.
import fire from './emoji/fire.svg?url';
import turtle from './emoji/turtle.svg?url';
import { afterLoad } from './after-load';
import { scoreColour } from './score-colour';
import { onWorkshopRest } from './workshop-rest';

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

/** The score's colour on each ground, picked by the page's theme through `light-dark()`. */
const tone = (score: number): CSSProperties & { readonly '--tone': string } => ({
  '--tone': `light-dark(${scoreColour(score, 'light')}, ${scoreColour(score, 'dark')})`,
});

/** One score card: the wait at its top right, the score at its bottom left, and its sticker. */
function ScoreCard({ side, live }: { readonly side: Side; readonly live: boolean }) {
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
 * Where the stage is in its life: not yet asked for, being built or blanked by a lost graphics
 * context, drawing, or given up on, where the cards stay.
 */
type Staged = 'waiting' | 'loading' | 'ready' | 'flat';

/** The score stage's code, three.js with it. The Worker's build leaves it out, as only the browser draws it. */
const stageCode = () =>
  import.meta.env.SSR
    ? Promise.reject(new Error('The score stage draws only in the browser.'))
    : import('./workshop/score-stage');

/** How far below the window the stage is when it starts to load. */
const ahead = '900px';

/**
 * The home card's score cards: a repo's CI before ci-doctor, dimmed with a 🐢, an arrow with
 * `/ci-doctor` on it, and after, glowing in its score's colour with a 🔥. Drawn as the
 * score site's `render.mjs home` draws them, without its paste box. A screen reader hears it as one
 * sentence. From 768 px, where WebGL can draw, the same change plays on a strip of the workshop's
 * floor, `workshop/score-stage.ts`, wider than the page's column: the cards hold its place, in
 * its middle, until it has loaded as the visitor nears it, once the page has loaded and the
 * browser is idle (`afterLoad`), then fade out as it fades in, and stay if it can't be drawn.
 * They come back while the browser has taken the stage's graphics context away, until a new
 * stage has drawn once it gives it back.
 */
export function ScoreCards() {
  const sentence = `Example: a score of ${before.score} and ${before.minutes}-minute PR checks before, ${after.score} and ${after.minutes} minutes after ci-doctor`;
  const host = useRef<HTMLDivElement>(null);
  const [staged, setStaged] = useState<Staged>('waiting');

  useEffect(() => {
    const stage = host.current;
    if (stage === null || !matchMedia('(min-width: 768px)').matches) return;

    let gone = false;
    let dispose: (() => void) | undefined;
    let wake: (() => void) | undefined;
    const close = () => {
      wake?.();
      dispose?.();
      [wake, dispose] = [undefined, undefined];
    };

    const open = () => {
      setStaged('loading');
      void stageCode()
        .then(({ openScoreStage }) =>
          openScoreStage({
            host: stage,
            before: { ...before, colour: scoreColour(before.score, 'dark'), sticker: turtle },
            after: { ...after, colour: scoreColour(after.score, 'dark'), sticker: fire },
            command,
            still: matchMedia('(prefers-reduced-motion: reduce)').matches,
            onLost: () => {
              if (!gone) setStaged('loading');
            },
            onRestored: () => {
              if (gone) return;

              close();
              open();
            },
          }),
        )
        .then((made) => {
          if (gone) return made.dispose();

          dispose = made.dispose;
          wake = onWorkshopRest(made.rest);
          setStaged('ready');
        })
        .catch(() => {
          if (!gone) setStaged('flat');
        });
    };

    const near = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;

        near.disconnect();
        open();
      },
      { rootMargin: ahead },
    );
    const callOff = afterLoad(() => near.observe(stage));

    return () => {
      gone = true;
      callOff();
      near.disconnect();
      close();
    };
  }, []);

  return (
    <div className="score-cards" data-staged={staged === 'flat' ? undefined : ''}>
      <div
        ref={host}
        aria-hidden="true"
        className={cn('score-stage', staged === 'ready' && 'score-stage-ready')}
      />
      <div
        role="img"
        aria-label={sentence}
        className={cn('score-cards-row', staged === 'ready' && 'score-cards-staged')}
      >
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
