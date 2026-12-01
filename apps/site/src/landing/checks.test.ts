import { expect, it } from 'vite-plus/test';

import { fixes, runs } from './checks';

const totals = runs.map((run) => Math.max(...run.map(({ end }) => end)));

it('never makes a run slower than the one before it, from 15m 30s down to 2m 30s', () => {
  totals.slice(1).forEach((total, i) => expect(total).toBeLessThanOrEqual(totals[i] ?? 0));
  expect([totals[0], totals.at(-1)]).toEqual([31, 5]);
});

it('never runs a test again once optimize-graphs finds Pip’s change can’t reach it', () => {
  const landed = fixes.findIndex(({ does }) => does === 'reached') + 1;
  const unreached = new Set(fixes[landed - 1]?.cells);

  runs
    .slice(landed)
    .forEach((run) =>
      expect(run.flatMap(({ cells }) => cells).filter((id) => unreached.has(id))).toEqual([]),
    );
});
