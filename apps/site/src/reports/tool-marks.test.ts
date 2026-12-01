import { BunMark, NpmMark, PnpmMark } from '@ref0/ui/icons';
import { expect, it } from 'vite-plus/test';

import { toolMark } from './tool-marks';

it("finds a tool's mark by the name its stack gives it, in any case", () => {
  expect(toolMark('pnpm')).toBe(PnpmMark);
  expect(toolMark('npm workspaces')).toBe(NpmMark);
  expect(toolMark('Bun test')).toBe(BunMark);
  expect(toolMark('Yarn Berry')).toBe(toolMark('yarn'));
  expect(toolMark('Vite+')).toBe(toolMark('vite'));
});

it("finds a scoped library by its scope's mark, and a language's tools by its mark", () => {
  expect(toolMark('@babel/core')).toBeDefined();
  expect(toolMark('@babel/core')).toBe(toolMark('@babel/preset-env'));
  expect(toolMark('cargo nextest')).toBe(toolMark('Rust'));
  expect(toolMark('golangci-lint')).toBe(toolMark('Go'));
  expect(toolMark('TypeScript')).toBeDefined();
});

it('has no mark for a tool Simple Icons has none for, or a runner of its own', () => {
  expect(toolMark('Playwright')).toBeUndefined();
  expect(toolMark('self-hosted')).toBeUndefined();
  expect(toolMark('@acme/widgets')).toBeUndefined();
});
