// @vitest-environment happy-dom
import { act, createElement } from 'react';
import { afterEach, expect, it, vi } from 'vite-plus/test';

import { drawInRouter } from '../test-router';
import { LandingPage } from './landing-page';
import { skills } from './skills';

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true);

const unmounts: Array<() => void> = [];

afterEach(() => {
  unmounts.splice(0).forEach((unmount) => unmount());
  vi.useRealTimers();
});

const draw = async (play?: boolean) => {
  const { container, remove } = await drawInRouter(createElement(LandingPage, { play }));
  unmounts.push(remove);

  return container;
};

const checksCard = () => document.querySelector('[role="dialog"] [aria-label^="CI run animation"]');

it('opens the checks card when Pip presses See it in action', async () => {
  const page = await draw();
  const button = [...page.querySelectorAll('button')].find(
    (each) => each.textContent === 'See it in action',
  );
  expect(page.querySelector('[role="img"]')).not.toBeNull();
  expect(checksCard()).toBeNull();

  act(() => button?.click());

  expect(checksCard()).not.toBeNull();
});

it('shows every skill as a card linked to its SKILL.md, after the Quickstart', async () => {
  const page = await draw();
  const section = page.querySelector('section[aria-labelledby="skills"]');
  const links = [...(section?.querySelectorAll('a') ?? [])];

  expect(section?.previousElementSibling?.getAttribute('aria-labelledby')).toBe('agent');
  expect(links.map((link) => link.getAttribute('href'))).toEqual(skills.map(({ page }) => page));
  expect(links[0]?.textContent).toContain('ci-doctor');
});

it('marks Score your CI experimental', async () => {
  const page = await draw();
  const title = page.querySelector('#scores');

  expect(title?.parentElement?.textContent).toBe('Score your CIExperimental');
});

it('opens the checks card on load for /?play', async () => {
  await draw(true);

  expect(checksCard()).not.toBeNull();
});

/** The pill at the checks card's foot, by the words it ends on or the skill it opens on. */
const pill = () =>
  [...document.querySelectorAll('[role="dialog"] [aria-hidden="true"]')].find((each) =>
    /^(\/ci-doctor|Optimized)$/.test(each.textContent ?? ''),
  );

/** Plays the open checks card's story to its end, a second of its time at once. */
const playToEnd = () => {
  for (let second = 0; second < 120 && pill()?.textContent !== 'Optimized'; second += 1)
    act(() => {
      vi.advanceTimersByTime(1000);
    });
};

it('ends the checks card on a green Optimized with a tick, again once reopened', async () => {
  const page = await draw();
  const button = [...page.querySelectorAll('button')].find(
    (each) => each.textContent === 'See it in action',
  );
  vi.useFakeTimers();

  for (let opened = 0; opened < 2; opened += 1) {
    act(() => button?.click());
    expect(pill()?.textContent).toBe('/ci-doctor');
    expect(pill()?.hasAttribute('data-ended')).toBe(false);

    playToEnd();

    expect(pill()?.textContent).toBe('Optimized');
    expect(pill()?.hasAttribute('data-ended')).toBe(true);
    expect(pill()?.querySelector('svg[data-moment="land"]')).not.toBeNull();

    await act(async () => {
      document.querySelector<HTMLElement>('[data-slot="close-button"]')?.click();
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(checksCard()).toBeNull();
  }
});
