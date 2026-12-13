// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { afterEach, expect, it, vi } from 'vite-plus/test';

import { drawInRouter } from '../test-router';
import { BrowseSkills, SkillWorkshop, skillsId } from './skill-workshop';
import { skills } from './skills';
import { openShelf } from './workshop/opening';
import type { Shelf } from './workshop/stage';
import { restWorkshop } from './workshop-rest';

vi.mock(import('./after-load'), () => ({
  afterLoad: (run) => {
    run();

    return () => undefined;
  },
}));

vi.mock(import('./workshop/opening'), () => ({ openShelf: vi.fn<typeof openShelf>() }));

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

const unmounts: Array<() => void> = [];

afterEach(() => {
  unmounts.splice(0).forEach((unmount) => unmount());
  restWorkshop(false);
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

const mount = async (wide: boolean) => {
  const desktop = Object.assign(new EventTarget(), { matches: wide });
  vi.stubGlobal('matchMedia', (query: string) =>
    query.includes('min-width') ? desktop : Object.assign(new EventTarget(), { matches: false }),
  );
  const { container, remove } = await drawInRouter(
    createElement(
      'div',
      null,
      createElement(BrowseSkills),
      createElement(SkillWorkshop, { skills }),
      createElement('h2', { id: skillsId }, 'Skills'),
    ),
  );
  unmounts.push(remove);
  const resize = (fits: boolean) =>
    act(async () => {
      desktop.matches = fits;
      desktop.dispatchEvent(new Event('change'));
    });

  return { container, resize };
};

it('offers the books alone once loaded and rests the shelf for the checks dialog', async () => {
  const rest = vi.fn<Shelf['rest']>();
  const dispose = vi.fn<Shelf['dispose']>();
  const browse = vi.fn<Shelf['browse']>();
  vi.mocked(openShelf).mockImplementation(async ({ onFocus }) => ({
    coverColours: () => ['#1f3a8a', '#f2c14e'],
    focus: onFocus,
    point: vi.fn<Shelf['point']>(),
    browse,
    rest,
    dispose,
  }));
  const { container, resize } = await mount(true);
  const books = [...container.querySelectorAll<HTMLButtonElement>('.workshop-tag')];
  const buttons = [...container.querySelectorAll('button')].filter(
    (button) => !button.closest('[hidden]'),
  );
  const shortcuts = [...container.querySelectorAll('button[aria-keyshortcuts]')];

  expect(openShelf).toHaveBeenCalledOnce();
  expect(shortcuts.map((button) => button.getAttribute('aria-keyshortcuts'))).toEqual(['F', 'G']);
  expect(
    shortcuts.every((button) => button.matches('.workshop-tip') && button.closest('[hidden]')),
  ).toBe(true);
  expect(buttons.map((button) => button.textContent)).toEqual([
    'Browse skills',
    ...skills.map(({ name }) => name),
  ]);
  expect(books[0]?.parentElement?.hasAttribute('inert')).toBe(false);
  expect(container.querySelector('[aria-label="The radio"]')).toBeNull();
  act(() => buttons[0]?.click());
  expect(browse).toHaveBeenCalledOnce();
  act(() => books[2]?.click());
  expect(container.querySelector('#workshop-skill a')?.getAttribute('href')).toBe(skills[2]?.page);
  expect(books[2]?.getAttribute('aria-expanded')).toBe('true');
  act(() => container.querySelector<HTMLButtonElement>('#workshop-skill button')?.click());
  expect(document.activeElement).toBe(books[2]);
  expect(books[2]?.getAttribute('aria-expanded')).toBe('false');

  restWorkshop(true);
  expect(rest).toHaveBeenLastCalledWith(true);
  await resize(false);
  expect(dispose).toHaveBeenCalledOnce();
  await resize(true);
  expect(openShelf).toHaveBeenCalledTimes(2);
  expect(rest).toHaveBeenLastCalledWith(true);
});

it('browses in one row without leaving the reader or taking focus from the controls', async () => {
  vi.mocked(openShelf).mockImplementation(async ({ onFocus }) => ({
    coverColours: () => ['#1f3a8a', '#f2c14e'],
    focus: onFocus,
    point: vi.fn<Shelf['point']>(),
    browse: vi.fn<Shelf['browse']>(),
    rest: vi.fn<Shelf['rest']>(),
    dispose: vi.fn<Shelf['dispose']>(),
  }));
  const { container } = await mount(true);
  const books = [...container.querySelectorAll<HTMLButtonElement>('.workshop-tag')];
  const row = () => container.querySelector('nav[aria-label="Browse books"]');
  const key = (name: string) => {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    act(() => {
      document.activeElement?.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
  };

  const check = (index: number) => {
    const current = row()?.querySelectorAll('[aria-current]');
    expect(current).toHaveLength(1);
    expect(current?.[0]?.getAttribute('aria-label')).toBe(skills[index]?.name);
    expect(container.querySelector('#workshop-skill a')?.getAttribute('href')).toBe(
      skills[index]?.page,
    );
    expect(books[index]?.getAttribute('aria-expanded')).toBe('true');
  };

  expect(row()).toBeNull();
  act(() => books[0]?.click());
  expect(document.activeElement).toBe(container.querySelector('#workshop-skill h3'));
  const tiles = [...(row()?.querySelectorAll<HTMLButtonElement>('.workshop-book') ?? [])];
  expect(tiles.map((tile) => tile.getAttribute('aria-label'))).toEqual(
    skills.map(({ name }) => name),
  );
  check(0);
  key('ArrowLeft');
  check(skills.length - 1);
  expect(document.activeElement).toBe(tiles.at(-1));
  key('ArrowRight');
  check(0);
  key('End');
  check(skills.length - 1);
  key('Home');
  check(0);
  act(() => tiles[8]?.click());
  check(8);
  const next = row()?.querySelector<HTMLButtonElement>('[aria-label="Next book"]');
  act(() => {
    next?.focus();
    next?.click();
  });
  check(9);
  expect(document.activeElement).toBe(next);
  act(() => row()?.querySelector<HTMLButtonElement>('[aria-label="Previous book"]')?.click());
  check(8);
  expect(tiles.filter((tile) => tile.tabIndex === 0)).toEqual([tiles[8]]);
  key('Escape');
  expect(row()).toBeNull();
  expect(document.activeElement).toBe(books[8]);
});

it('uses the grid on a small screen, then falls back to it if WebGL cannot start', async () => {
  vi.mocked(openShelf).mockRejectedValue(new Error('No WebGL'));
  const { container, resize } = await mount(false);
  const grid = container.querySelector('h2');
  if (!grid) throw new Error('Missing the skills grid.');
  const scroll = vi.spyOn(grid, 'scrollIntoView');
  expect(openShelf).not.toHaveBeenCalled();
  act(() => container.querySelector('button')?.click());
  expect(scroll).toHaveBeenCalledOnce();

  await resize(true);
  expect(openShelf).toHaveBeenCalledOnce();
  act(() => container.querySelector('button')?.click());
  expect(scroll).toHaveBeenCalledTimes(2);
  expect(container.querySelector('[role="group"]')?.hasAttribute('inert')).toBe(true);
});
