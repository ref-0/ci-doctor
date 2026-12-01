import { expect, it } from 'vite-plus/test';

import { repoOf } from './repo-input';

it('takes owner/repo from what a visitor types or pastes', () => {
  expect(repoOf('honojs/hono')).toBe('honojs/hono');
  expect(repoOf(' https://github.com/honojs/hono/pulls?q=1 ')).toBe('honojs/hono');
  expect(repoOf('github.com/vercel/next.js.git')).toBe('vercel/next.js');
});

it('names no repo for an owner alone, a bad owner, or another host', () => {
  expect(repoOf('honojs')).toBeUndefined();
  expect(repoOf('-bad/repo')).toBeUndefined();
  expect(repoOf('https://gitlab.com/a/b')).toBeUndefined();
});
