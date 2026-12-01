import {
  BunMark,
  type Harness,
  type Icon,
  NpmMark,
  PnpmMark,
  TerminalIcon,
  VsCodeMark,
} from '@ref0/ui/icons';

/**
 * An agent the prompt is written for: a harness with its own mark, VS Code, or any other agent
 * that `npx skills` installs into.
 */
export type Agent =
  | Extract<Harness, 'claude-code' | 'codex' | 'cursor' | 'antigravity' | 'opencode'>
  | 'vscode'
  | 'other';

/** One agent's prompt: its name, its mark, and the words Copy takes. */
export interface Quickstart {
  readonly name: string;
  /** A harness's own mark, by `HarnessMark`; VS Code's `VsCodeMark`; any other agent ref0's icon. */
  readonly mark: { readonly harness: Harness } | { readonly icon: Icon };
  readonly prompt: string;
}

const start = 'Then use the ci-doctor skill to start its plan for this repo.';

const skillsAdd = (agent: string) =>
  `Install the ci-doctor skills: run \`npx skills add https://github.com/ref-0/ci-doctor\` and select ${agent} when it asks. ${start}`;

/** The install step through `npx skills` for an agent it knows, named outright by `skills`' name for it, so there's nothing to select. */
const skillsFor = (agent: string) =>
  `Install the ci-doctor skills: run \`npx skills add https://github.com/ref-0/ci-doctor --agent ${agent}\`. ${start}`;

/**
 * Each agent's prompt: that agent's install steps alone, then the plan. The steps follow ci-doctor's
 * README at its `v0.2.0` tag, its Installing section; Antigravity and OpenCode take its "Any other
 * agent" route, since `npx skills` names them. Their prompts pass `--agent` with the name
 * `skills` 1.9.0 gives each, since both install into `.agents/skills`, which that version's agent
 * prompt always includes and folds out of sight, leaving nothing to select. When a release changes
 * those steps, these change.
 */
export const quickstarts: Readonly<Record<Agent, Quickstart>> = {
  'claude-code': {
    name: 'Claude Code',
    mark: { harness: 'claude-code' },
    prompt: `Install the ci-doctor skills: run \`claude plugin marketplace add ref-0/ci-doctor\`, then \`claude plugin install ci-doctor@ref0\`, and start a new session or run \`/reload-plugins\`. ${start}`,
  },
  codex: {
    name: 'Codex',
    mark: { harness: 'codex' },
    prompt: `Install the ci-doctor skills: run \`codex plugin marketplace add ref-0/ci-doctor\`, then \`codex plugin add ci-doctor@ref0\`, and start a new Codex session. ${start}`,
  },
  cursor: {
    name: 'Cursor',
    mark: { harness: 'cursor' },
    prompt: `Install the ci-doctor skills: in Cursor, open Customize, select Plugins, choose From GitHub Repository, and enter \`https://github.com/ref-0/ci-doctor\`. ${start}`,
  },
  vscode: {
    name: 'VS Code',
    mark: { icon: VsCodeMark },
    prompt: `Install the ci-doctor skills: enable \`chat.plugins.enabled\` in VS Code's settings, run Chat: Install Plugin From Source from the Command Palette, and enter \`https://github.com/ref-0/ci-doctor\`. ${start}`,
  },
  antigravity: {
    name: 'Antigravity',
    mark: { harness: 'antigravity' },
    prompt: skillsFor('antigravity'),
  },
  opencode: { name: 'OpenCode', mark: { harness: 'opencode' }, prompt: skillsFor('opencode') },
  other: {
    name: 'Other agent',
    mark: { icon: TerminalIcon },
    prompt: skillsAdd('your agent'),
  },
};

/** The agents in the order the picker lists them. */
export const agents: ReadonlyArray<Agent> = [
  'claude-code',
  'codex',
  'cursor',
  'vscode',
  'antigravity',
  'opencode',
  'other',
];

/** The agent a first visit, and the server's render, shows. */
export const defaultAgent: Agent = 'claude-code';

/** The agent a stored value names, or none where it names none of them. */
export const agentNamed = (value: string | null): Agent | undefined =>
  agents.find((agent) => agent === value);

/** A package manager whose runner fetches and runs the scorer. */
export type PackageManager = 'npm' | 'pnpm' | 'bun';

/** The scorer, as npm publishes it. */
const scorer = '@ref0/ci-doctor';

/**
 * Each package manager's name, mark and command that scores a repo on the person's machine. Each
 * runs the scorer's `node` bin, so every one needs Node 24.
 */
export const scoreCommands: Readonly<
  Record<PackageManager, { readonly name: string; readonly mark: Icon; readonly command: string }>
> = {
  npm: { name: 'npm', mark: NpmMark, command: `npx ${scorer}` },
  pnpm: { name: 'pnpm', mark: PnpmMark, command: `pnpm dlx ${scorer}` },
  bun: { name: 'Bun', mark: BunMark, command: `bunx ${scorer}` },
};

/** The package managers in the order the picker lists them, npm first and by default. */
export const packageManagers: ReadonlyArray<PackageManager> = ['npm', 'pnpm', 'bun'];

/** The package manager a first visit, and the server's render, shows. */
export const defaultPackageManager: PackageManager = 'npm';

/** The package manager a stored value names, or none where it names none of them. */
export const packageManagerNamed = (value: string | null): PackageManager | undefined =>
  packageManagers.find((manager) => manager === value);
