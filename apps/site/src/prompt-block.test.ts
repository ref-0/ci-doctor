import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vite-plus/test';

import { quickstarts } from './landing/quickstart';
import { PromptBlock } from './prompt-block';

/** The prompt's text as it's drawn, its tags and break points dropped. */
const drawn = (markup: string) =>
  /<code>(?<code>.*)<\/code>/s
    .exec(markup)
    ?.groups?.['code']?.replace(/<[^>]+>/g, '')
    .replaceAll('&#x27;', "'");

const quickstart = quickstarts['claude-code'].prompt;

describe('PromptBlock', () => {
  const markup = renderToStaticMarkup(createElement(PromptBlock, { prompt: quickstart }));

  it('draws the prompt word for word', () => {
    expect(drawn(markup)).toBe(quickstart);
  });

  it('lets a line break at a slash between names, never inside a URL’s scheme or a command’s first slash', () => {
    expect(markup).toContain('ref-0</span>/<wbr/><span class="whitespace-nowrap">ci-doctor');
    expect(markup).not.toMatch(/https:<\/span>\/<wbr/);
    expect(markup).toContain('`</span>/<span class="whitespace-nowrap">reload-plugins');
  });
});
