import { describe, expect, it } from 'vite-plus/test';

import { choiceOf, themeOf } from './theme';

describe('choiceOf', () => {
  it('reads a kept light or dark, and anything else as the system', () => {
    expect(choiceOf('light')).toBe('light');
    expect(choiceOf('dark')).toBe('dark');
    expect(choiceOf(null)).toBe('system');
    expect(choiceOf('sepia')).toBe('system');
  });
});

describe('themeOf', () => {
  it('draws the system theme on system, and a pick whatever the system says', () => {
    expect(themeOf('system', true)).toBe('dark');
    expect(themeOf('system', false)).toBe('light');
    expect(themeOf('light', true)).toBe('light');
    expect(themeOf('dark', false)).toBe('dark');
  });
});
