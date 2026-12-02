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
      const elements = [...text.matchAll(/<\s*([A-Za-z][\w:-]*)/g)].map(([, name = '']) =>
        name.toLowerCase(),
      );
      const outside = [
        ...text.matchAll(/href\s*=\s*["']([^"']*)/g),
        ...text.matchAll(/url\(\s*["']?([^)"']+)/g),
      ].flatMap(([, target = '']) => (target.startsWith('#') ? [] : [target]));
      const found = [
        ...elements.flatMap((name) => (drawn.has(name) ? [] : [`<${name}>`])),
        ...outside,
        ...(/\son\w+\s*=/i.test(text) ? ['a handler'] : []),
        ...(/javascript:|<!entity|<!doctype|@import|data:/i.test(text) ? ['a loader'] : []),
        ...(text.includes('viewBox') ? [] : ['no viewBox']),
      ];

      return found.length === 0 ? [] : [{ path, found }];
    });

    expect(Object.keys(svgs).length).toBeGreaterThan(10);
    expect(wrong).toEqual([]);
  });
});
