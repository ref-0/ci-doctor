import { describe, expect, it } from 'vite-plus/test';

import { logos } from './logos';
import { runners } from './runners';

/** Every SVG mark's text, by its path. */
const svgs = import.meta.glob<string>('./logos/*.svg', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** The elements a mark may be drawn with: shapes, their paint and their names, and nothing that runs or loads. */
const drawn = new Set([
  'svg',
  'g',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polygon',
  'polyline',
  'defs',
  'lineargradient',
  'radialgradient',
  'stop',
  'clippath',
  'mask',
  'title',
  'desc',
  'style',
]);

/** What a stylesheet in a mark may hold beside its rules: the one at-rule that only picks a theme. */
const themed = /@media\s*\(\s*prefers-color-scheme\s*:\s*(?:dark|light)\s*\)/gi;

/** What in an SVG's text is more than drawing, or none. */
const notDrawing = (text: string): ReadonlyArray<string> => {
  const elements = [...text.matchAll(/<\s*([A-Za-z][\w:-]*)/g)].map(([, name = '']) =>
    name.toLowerCase(),
  );
  const outside = [
    ...text.matchAll(/href\s*=\s*["']([^"']*)/gi),
    ...text.matchAll(/url\(\s*["']?([^)"']+)/gi),
  ].flatMap(([, target = '']) => (target.startsWith('#') ? [] : [target]));
  const styles = [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(([, css = '']) =>
    css.replace(themed, ''),
  );

  return [
    ...elements.flatMap((name) => (drawn.has(name) ? [] : [`<${name}>`])),
    ...outside,
    ...(/\son\w+\s*=/i.test(text) ? ['a handler'] : []),
    ...(/javascript:|<!entity|<!doctype|@import|data:/i.test(text) ? ['a loader'] : []),
    // A character reference spells any of the above past these checks, and a mark needs none.
    ...(text.includes('&') ? ['a character reference'] : []),
    ...(styles.some((css) => /[@\\]/.test(css)) ? ['a stylesheet that does more than paint'] : []),
    ...(text.includes('viewBox') ? [] : ['no viewBox']),
  ];
};

describe('the providers’ marks', () => {
  it('are one a provider, and none for anyone else', () => {
    expect([...logos.keys()].toSorted()).toEqual(runners.map(({ id }) => id).toSorted());
  });

  it('each have a file', () => {
    expect([...logos.values()].filter(({ src }) => src === '')).toEqual([]);
  });

  // A mark is another company's file, served from this site: it may draw, and do nothing else.
  it('hold only drawing in an SVG: no script, handler, outside link or embedded file', () => {
    const wrong = Object.entries(svgs).flatMap(([path, text]) => {
      const found = notDrawing(text);

      return found.length === 0 ? [] : [{ path, found }];
    });

    expect(Object.keys(svgs).length).toBeGreaterThan(10);
    expect(wrong).toEqual([]);
  });

  it.each([
    ['a script', '<script>1</script>'],
    ['a handler', '<path onload="1"/>'],
    ['an outside link', '<path href="https://example.com/a.svg#b"/>'],
    ['an outside paint', '<path fill="url(https://example.com/a.svg#b)"/>'],
    ['a stylesheet that loads, in capitals', '<style>.a{fill:URL(https://example.com/a)}</style>'],
    ['an import written with an escape', '<style>@\\69mport "https://example.com/a.css";</style>'],
    [
      'an import written with a reference',
      '<style>&#64;import "https://example.com/a.css";</style>',
    ],
    ['a handler’s link written with a reference', '<path href="&#106;avascript:1"/>'],
    ['an import', '<style>@import "https://example.com/a.css";</style>'],
    ['a font', '<style>@font-face{font-family:a;src:local(a)}</style>'],
    ['an embedded file', '<image href="data:image/png;base64,AAAA"/>'],
  ])('would catch %s', (_, inside) => {
    expect(notDrawing(`<svg viewBox="0 0 1 1">${inside}</svg>`)).not.toEqual([]);
  });

  it('pass a mark that only draws, its colours by theme', () => {
    const mark =
      '<svg viewBox="0 0 1 1"><style>.a{fill:#111}@media (prefers-color-scheme:dark){.a{fill:#eee}}</style><defs><linearGradient id="g"/></defs><path class="a" fill="url(#g)"/></svg>';

    expect(notDrawing(mark)).toEqual([]);
  });
});
