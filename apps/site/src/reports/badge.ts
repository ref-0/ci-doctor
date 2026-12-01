import fire from '../landing/emoji/fire.svg?raw';
import grimace from '../landing/emoji/grimace.svg?raw';
import neutral from '../landing/emoji/neutral.svg?raw';
import rocket from '../landing/emoji/rocket.svg?raw';
import thumbsUp from '../landing/emoji/thumbs-up.svg?raw';
import turtle from '../landing/emoji/turtle.svg?raw';
import { type Sticker, stickerOf } from './sticker';
import { scoreColour } from '../landing/score-colour';

/** The badge's ground and label ink, the dark ground's, as the score card's. */
const GROUND = '#111113';

const LABEL_INK = '#a1a1aa';

const RULE = '#2c2c30';

/** The label's words and width, measured for Verdana 11 px, as shields.io's badges set them. */
const LABEL = 'CI score';

const LABEL_WIDTH = 50;

/** How wide each digit draws in Verdana 11 px, bold. */
const DIGIT_WIDTH = 7.6;

/** Space at each end of a half and between the score and its sticker. */
const PAD = 6;

const GAP = 4;

const STICKER = 12;

/** Each sticker's SVG, drawn inline. */
const stickers: Readonly<Record<Sticker, string>> = {
  fire,
  rocket,
  'thumbs-up': thumbsUp,
  neutral,
  grimace,
  turtle,
};

/** A sticker's SVG, placed at `x`, `y` and sized `size`, nested in the badge's. */
const placed = (svg: string, x: number, y: number, size: number) =>
  svg.replace('<svg ', `<svg x="${x}" y="${y}" width="${size}" height="${size}" `);

/** One badge: the label's half, then the value's, each its words, on the dark ground. */
const badge = (value: string, valueWidth: number, ink: string, after = '') => {
  const left = PAD + LABEL_WIDTH + PAD;
  const width = left + PAD + valueWidth + PAD;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="20" viewBox="0 0 ${width} 20" role="img" aria-label="${LABEL}: ${value}">
<title>${LABEL}: ${value}</title>
<rect width="${width}" height="20" rx="3" fill="${GROUND}"/>
<rect x="${left}" width="1" height="20" fill="${RULE}"/>
<g font-family="Verdana,Geneva,DejaVu Sans,sans-serif" font-size="11" text-rendering="geometricPrecision">
<text x="${PAD}" y="14" fill="${LABEL_INK}" textLength="${LABEL_WIDTH}">${LABEL}</text>
<text x="${left + PAD}" y="14" fill="${ink}" font-weight="bold">${value}</text>
</g>${after}
</svg>
`;
};

/**
 * A repo's README badge, from its newest report's score: the score in its colour on the dark
 * ground, then its grade's sticker. A repo with no score yet says "check", in the label's ink, so a
 * badge added first still reads.
 */
export const badgeSvg = (score: number | null) => {
  if (score === null) return badge('check', 34, LABEL_INK);

  const digits = `${score}`.length * DIGIT_WIDTH;
  const left = PAD + LABEL_WIDTH + PAD;

  return badge(
    `${score}`,
    digits + GAP + STICKER,
    scoreColour(score, 'dark'),
    placed(stickers[stickerOf(score)], left + PAD + digits + GAP, 4, STICKER),
  );
};
