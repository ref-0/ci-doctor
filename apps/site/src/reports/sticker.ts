import { gradeOf } from './report';

/** The stickers a score can wear, one for each grade's letter. */
export type Sticker = 'fire' | 'rocket' | 'thumbs-up' | 'neutral' | 'grimace' | 'turtle';

/** Each grade's letter with its sticker; an F has the turtle. */
const byLetter = new Map<string, Sticker>([
  ['S', 'fire'],
  ['A', 'rocket'],
  ['B', 'thumbs-up'],
  ['C', 'neutral'],
  ['D', 'grimace'],
]);

/**
 * A score's sticker, by its grade's letter, so a plus wears its letter's: 🔥 for S+, 🚀 for an A,
 * 👍 for a B, 😐 for a C, 😬 for a D and 🐢 for an F.
 */
export const stickerOf = (score: number): Sticker =>
  byLetter.get(gradeOf(score).charAt(0)) ?? 'turtle';

/** Each sticker as the emoji a post carries. */
export const stickerEmoji: Readonly<Record<Sticker, string>> = {
  fire: '🔥',
  rocket: '🚀',
  'thumbs-up': '👍',
  neutral: '😐',
  grimace: '😬',
  turtle: '🐢',
};
