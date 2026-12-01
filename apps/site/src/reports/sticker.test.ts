import { expect, it } from 'vite-plus/test';

import { stickerEmoji, stickerOf } from './sticker';

it("gives a score its grade's letter's sticker, a plus wearing its letter's", () => {
  expect([100, 95, 94, 90, 89, 75, 74, 60, 59, 50, 49, 0].map(stickerOf)).toEqual([
    'fire',
    'fire',
    'rocket',
    'rocket',
    'thumbs-up',
    'thumbs-up',
    'neutral',
    'neutral',
    'grimace',
    'grimace',
    'turtle',
    'turtle',
  ]);
  expect(stickerEmoji[stickerOf(83)]).toBe('👍');
});
