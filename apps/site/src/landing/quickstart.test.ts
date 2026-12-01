import { describe, expect, it } from 'vite-plus/test';

import {
  type Agent,
  agents,
  defaultAgent,
  defaultPackageManager,
  quickstarts,
  scoreCommands,
} from './quickstart';

const repo = 'https://github.com/ref-0/ci-doctor';

const skillsAdd = `npx skills add ${repo}`;

/** What each route in ci-doctor's README at `v0.2.0` names: its commands, settings and URL. */
const routes: Record<Agent, ReadonlyArray<string>> = {
  'claude-code': [
    'claude plugin marketplace add ref-0/ci-doctor',
    'claude plugin install ci-doctor@ref0',
    '/reload-plugins',
  ],
  codex: ['codex plugin marketplace add ref-0/ci-doctor', 'codex plugin add ci-doctor@ref0'],
  cursor: ['Customize', 'Plugins', 'From GitHub Repository', repo],
  vscode: ['chat.plugins.enabled', 'Chat: Install Plugin From Source', repo],
  antigravity: [`${skillsAdd} --agent antigravity`],
  opencode: [`${skillsAdd} --agent opencode`],
  other: [skillsAdd, 'select your agent'],
};

/** A command that belongs to one route alone, so no other agent's prompt names it. */
const ownCommands = ['claude plugin', 'codex plugin', 'npx skills', 'chat.plugins.enabled'];

describe('quickstarts', () => {
  it.each(agents)('%s names its README route, no other, then starts the plan', (agent) => {
    const { prompt } = quickstarts[agent];
    const others = ownCommands.filter(
      (command) => !routes[agent].some((step) => step.includes(command)),
    );

    for (const step of routes[agent]) expect(prompt).toContain(step);

    for (const command of others) expect(prompt).not.toContain(command);
    expect(prompt).toMatch(/Then use the ci-doctor skill to start its plan for this repo\.$/);
  });

  it('shows Claude Code first and by default', () => {
    expect(defaultAgent).toBe('claude-code');
    expect(agents[0]).toBe('claude-code');
  });

  it('scores with npx by default, or pnpm dlx or bunx', () => {
    expect(scoreCommands[defaultPackageManager].command).toBe('npx @ref0/ci-doctor');
    expect(scoreCommands.pnpm.command).toBe('pnpm dlx @ref0/ci-doctor');
    expect(scoreCommands.bun.command).toBe('bunx @ref0/ci-doctor');
  });
});
