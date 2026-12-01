import { type ToolKind, toolKinds } from './models/things-model';
import { describe, expect, it } from 'vite-plus/test';

import { plays, poseOf, toolUses, type Use } from './uses';

const used = Object.keys(plays).filter((use): use is Use => use in plays);

const tools: ReadonlyArray<ToolKind> = [...toolKinds, 'extinguisher'];

/** A pose's parts, and the share of a press between two looks at it: fine enough that only a jump moves it far. */
const parts = ['lower', 'rise', 'nudge', 'x', 'y', 'z'] as const;

const step = 0.0005;

describe('using what the visitor holds', () => {
  it('gives every tool a use that plays', () => {
    for (const tool of tools) {
      const play = plays[toolUses[tool]];

      expect(play.words).not.toBe('');
      expect(play.lasts > 0 || toolUses[tool] === 'spray').toBe(true);
    }
  });

  it('ends each press back in the visitor’s hand, never jumping on the way', () => {
    for (const use of used) {
      const [start, end] = [poseOf(use, 0), poseOf(use, 1)];
      expect([start.lower, start.rise, start.nudge, end.lower, end.rise]).toEqual([0, 0, 0, 0, 0]);
      expect(Math.abs(end.nudge)).toBeLessThan(1e-9);

      for (let share = step; share <= 1; share += step) {
        const [was, now] = [poseOf(use, share - step), poseOf(use, share)];

        for (const part of parts) expect(Math.abs(now[part] - was[part])).toBeLessThan(0.05);
      }
    }
  });

  it('strikes with the hammer at its lowest, its face turned down', () => {
    const [beat] = plays.knock.beats;
    const strike = poseOf('knock', beat ?? 0);

    expect(strike.lower).toBe(1);
    expect(strike.z).toBeCloseTo(-1.5);
  });
});
