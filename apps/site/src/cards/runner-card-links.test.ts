import { describe, expect, it } from 'vite-plus/test';

import { isCardPath } from './card-file';
import { runnerCard, runnersCard } from './runner-card-links';

const site = 'https://ci-doctor.ref0.dev';

describe('a runners page names its card', () => {
  it('the Runners page, with none or one picked', () => {
    expect(runnersCard().url).toBe(`${site}/runners.png`);
    expect(runnersCard(['depot']).url).toBe(`${site}/runners.png`);
  });

  it('the picked providers side by side, named in the order the table has them', () => {
    const card = runnersCard(['depot', 'github']);

    expect(card.url).toBe(`${site}/runners.png?with=depot,github`);
    expect(card.alt).toContain('Depot, GitHub side by side');
  });

  it('one provider', () => {
    expect(runnerCard('checklane', 'Checklane')).toEqual({
      url: `${site}/runners/checklane.png`,
      alt: expect.stringContaining('Checklane'),
    });
  });

  it('at a path the Worker takes for a card', () => {
    for (const { url } of [
      runnersCard(),
      runnersCard(['depot', 'github']),
      runnerCard('run-cloud', 'x'),
    ])
      expect(isCardPath(new URL(url).pathname)).toBe(true);

    for (const path of [
      '/runners',
      '/runners/depot',
      '/runners/a/b.png',
      '/runners/A.png',
      '/x.png',
    ])
      expect(isCardPath(path)).toBe(false);
  });
});
