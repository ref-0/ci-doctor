/**
 * docs-budget-parity.test.ts: the copyable `scripts/docs/docs-budget.ts` against `@ref0/workspace`'s
 * own `ref0-workspace docs-budget`, so the two budgets can't drift apart unnoticed.
 *
 *     pnpm run test:docs-budget
 *
 * The standalone script stays: it's what a reader copies, with no install, and its CONFIG block
 * takes a skills folder other than `.agents/skills/`, as this repo's `skills/` needs. The shared
 * command has no such setting and no exported module, so this test reads its built file beside the
 * `./lint/config` entry. It's the repo's own, outside `scripts/docs/`, and needs the root's
 * `pnpm install`; without `@ref0/workspace` installed it skips. `scripts/check.ts` doesn't run it,
 * since the release job runs that with no install.
 *
 * Both default to `.agents/skills/`, `skills-lock.json`, `RULES.md` and `GLOSSARY.md`, so each case
 * runs through both with no layout passed. A message is compared by its first sentence, what broke;
 * the advice after it may differ. The known differences are the tests named "differs". The rest is
 * held only for the inputs tried here.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import * as standalone from './docs/docs-budget.ts';

interface Doc {
  readonly path: string;
  readonly text: string;
}

interface Shared {
  readonly budgets: typeof standalone.budgets & { readonly repoGuide: number };
  readonly description: (text: string) => string | undefined;
  readonly sections: (text: string) => ReadonlyArray<{ heading: string; size: number }>;
  readonly problems: (
    docs: ReadonlyArray<Doc>,
    upstream: ReadonlySet<string>,
  ) => ReadonlyArray<string>;
  readonly warnings: (
    docs: ReadonlyArray<Doc>,
    upstream: ReadonlySet<string>,
  ) => ReadonlyArray<string>;
}

/** The shared check's module, or undefined when the root's install hasn't run. */
const load = async (): Promise<Shared | undefined> => {
  let entry: string;
  try {
    entry = import.meta.resolve('@ref0/workspace/lint/config');
  } catch {
    return undefined;
  }
  return (await import(new URL('../docs-budget.mjs', entry).href)) as Shared;
};

const shared = await load();
const skip =
  shared === undefined ? '@ref0/workspace is not installed: run pnpm install at the root' : false;

/** A `SKILL.md` at `.agents/skills/<name>/` with `about` as its description, `size` bytes long. */
const skill = (name: string, about: string, size = 0): Doc => {
  const head = `---\nname: ${name}\ndescription: "${about}"\n---\n\n## Steps\n\n`;
  return {
    path: `.agents/skills/${name}/SKILL.md`,
    text: head + 'x'.repeat(Math.max(0, size - head.length)),
  };
};

const sized = (path: string, size: number): Doc => ({ path, text: 'x'.repeat(size) });

/**
 * Each message's first sentence, the file and what it breaks, with what it quotes left out: the
 * shared command quotes a history line's date alone, the standalone its verb too.
 */
const what = (lines: ReadonlyArray<string>) =>
  lines
    .map((line) => (/^.*?\.(?= |$)/.exec(line)?.[0] ?? line).replace(/"[^"]*"/g, '"…"'))
    .toSorted();

const { budgets } = standalone;

/** Each budget at its limit and one past it, the warning band, history and upstream copies. */
const docs: ReadonlyArray<Doc> = [
  skill('at-description', 'd'.repeat(budgets.description)),
  skill('past-description', 'd'.repeat(budgets.description + 1)),
  skill('at-skill', 'Short.', budgets.skill),
  skill('past-skill', 'Short.', budgets.skill + 1),
  skill('at-warning', 'Short.', budgets.skillWarning),
  skill('past-warning', 'Short.', budgets.skillWarning + 1),
  skill('upstream-copy', 'Short.', budgets.skill + 1),
  skill('upstream-long', 'd'.repeat(budgets.description + 1)),
  sized('AGENTS.md', budgets.rootAgents),
  sized('apps/a/AGENTS.md', budgets.agents),
  sized('apps/b/AGENTS.md', budgets.agents + 1),
  sized('RULES.md', budgets.rules + 1),
  sized('README.md', budgets.rootAgents * 2),
  {
    path: 'GLOSSARY.md',
    text: `**Short**: fine.\n**Long**: ${'g'.repeat(budgets.glossaryEntry)}\n| a | b |\n`,
  },
  { path: 'apps/c/AGENTS.md', text: 'Changed 15 Oct 2026: the rule.\n' },
];
const upstream = new Set(['upstream-copy', 'upstream-long']);

describe('docs budget parity with @ref0/workspace', { skip }, () => {
  it('has the same budgets, and the shared command one more', () => {
    assert.deepEqual({ ...standalone.budgets, repoGuide: 12_000 }, { ...shared?.budgets });
  });

  it('reads descriptions the same way', () => {
    for (const text of [
      '---\nname: a\ndescription: Plain words.\n---\n',
      "---\ndescription: 'Single quoted.'\nname: a\n---\n",
      '---\nname: a\ndescription: >-\n  Folded over\n  two lines.\n---\n',
      '---\nname: a\n---\n',
    ])
      assert.equal(standalone.description(text), shared?.description(text), text);
  });

  it('ranks sections the same way, fenced headings left out', () => {
    // The sizes can differ by the final newline's byte, so the order is what's compared.
    const text =
      '# T\n\n## Small\n\na\n\n## Large\n\n### Sub\n\n```md\n## Not one\n```\n\nbbbbbbbb\n';
    const headings = (found: ReadonlyArray<{ heading: string }> = []) =>
      found.map(({ heading }) => heading);
    assert.deepEqual(headings(standalone.sections(text)), headings(shared?.sections(text)));
  });

  it('fails the same files for the same reasons', () => {
    const mine = what(standalone.problems(docs, upstream));
    assert.deepEqual(mine, what(shared?.problems(docs, upstream) ?? []));
    assert.equal(mine.length, 8, mine.join('\n'));
  });

  it('warns on the same skills', () => {
    const mine = what(standalone.warnings(docs, upstream));
    assert.deepEqual(mine, what(shared?.warnings(docs, upstream) ?? []));
    assert.equal(mine.length, 2, mine.join('\n'));
  });

  it('differs where the shared command checks more', () => {
    // A full date outside code is history to the shared command; the standalone script wants a
    // verb before it, such as "Changed". The shared command also checks a skill's `model-tier` and
    // the size of each guide in `.agents/repo/`.
    const extra: ReadonlyArray<Doc> = [
      { path: 'apps/d/AGENTS.md', text: 'Ruled out on 19 Nov 2026.\n' },
      {
        path: '.agents/skills/tiered/SKILL.md',
        text: '---\nname: tiered\ndescription: Short.\nmodel-tier: huge\n---\n',
      },
      sized('.agents/repo/at-guide.md', 12_000),
      sized('.agents/repo/past-guide.md', 12_001),
    ];
    assert.deepEqual(standalone.problems(extra, new Set()), []);
    assert.deepEqual(
      what(shared?.problems(extra, new Set()) ?? []).map((line) => line.split(':')[0]),
      ['.agents/repo/past-guide.md', '.agents/skills/tiered/SKILL.md', 'apps/d/AGENTS.md'],
    );
  });

  it("differs on Cloudflare's skills, which only the shared command leaves as their source wrote them", () => {
    // The standalone script takes such prefixes from `upstreamPrefixes` in its CONFIG block.
    const cloudflare = [
      skill('cf-near', 'Short.', budgets.skillWarning + 1),
      skill('cf-past', 'Short.', budgets.skill + 1),
    ];
    assert.equal(standalone.warnings(cloudflare, new Set()).length, 1);
    assert.equal(standalone.problems(cloudflare, new Set()).length, 1);
    assert.deepEqual(shared?.warnings(cloudflare, new Set()), []);
    assert.deepEqual(shared?.problems(cloudflare, new Set()), []);

    const shape = { ...standalone.layout, upstreamPrefixes: ['cf-'] };
    assert.deepEqual(standalone.warnings(cloudflare, new Set(), shape), []);
    assert.deepEqual(standalone.problems(cloudflare, new Set(), shape), []);
  });

  it('differs on CRLF frontmatter, whose description only the shared command reads', () => {
    const { path, text } = skill('crlf', 'd'.repeat(budgets.description + 1));
    const crlf = [{ path, text: text.replaceAll('\n', '\r\n') }];
    assert.deepEqual(standalone.problems(crlf, new Set()), []);
    assert.equal(shared?.problems(crlf, new Set()).length, 1);
  });
});
