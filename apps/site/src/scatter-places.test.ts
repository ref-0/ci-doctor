import { expect, it } from 'vite-plus/test';

import { placeNames, type Spot } from './scatter-places';

const spot = (
  key: string,
  cx: number,
  cy: number,
  width?: number,
  prefers: Spot['prefers'] = 'right',
): Spot => ({ key, cx, cy, width, prefers });

it('puts a name on the side it prefers when nothing is in the way', () => {
  expect(placeNames([spot('mo', 100, 100, 50)], 400, 400)).toEqual(new Map([['mo', 'right']]));
});

it('turns a name to its other side where it would cover a name placed first', () => {
  expect(
    placeNames([spot('mo', 200, 100, 80), spot('pip', 360, 104, 60, 'left')], 500, 400),
  ).toEqual(
    new Map([
      ['mo', 'right'],
      ['pip', 'right'],
    ]),
  );
});

it('turns a name that would run out of the plot', () => {
  expect(placeNames([spot('edge', 20, 300, 60, 'left')], 400, 400)).toEqual(
    new Map([['edge', 'right']]),
  );
});

it('puts a name under its dot, or over it, where dots are either side of it', () => {
  const beside = [spot('a', 40, 100), spot('b', 160, 100)];

  expect(placeNames([...beside, spot('mo', 100, 100, 60)], 400, 400).get('mo')).toBe('below');
  expect(
    placeNames([...beside, spot('c', 110, 120), spot('mo', 100, 100, 60)], 400, 400).get('mo'),
  ).toBe('above');
  expect(
    placeNames(
      [...beside, spot('c', 110, 120), spot('d', 110, 80), spot('mo', 100, 100, 60)],
      400,
      400,
    ).get('mo'),
  ).toBe('none');
});

it('puts a kept name over dots where no side is clear of them', () => {
  const around = [spot('a', 40, 100), spot('b', 160, 100), spot('c', 110, 120), spot('d', 110, 80)];

  expect(
    placeNames([...around, { ...spot('mo', 100, 100, 60), kept: true }], 400, 400).get('mo'),
  ).toBe('right');
});
