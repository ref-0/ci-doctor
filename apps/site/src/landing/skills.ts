import {
  BillIcon,
  CacheIcon,
  CiDoctorIcon,
  ColumnsIcon,
  EvidenceIcon,
  FlakeIcon,
  KnowledgeIcon,
  MapIcon,
  MergeIcon,
  ProofTiersIcon,
  ReviewingIcon,
  SlowTestsIcon,
  TestValueIcon,
  WorkflowIcon,
  type Icon,
} from '@ref0/ui/icons';

import { repoFile } from '../site';

/** One skill's card in the deck: its mark, its name, the problem it handles and its `SKILL.md`. */
export interface Skill {
  readonly name: string;
  /** The mark beside its name, decorative: the name says it. A skill shares its block's. */
  readonly icon: Icon;
  readonly words: string;
  /** Its `SKILL.md` on GitHub, on `main`. */
  readonly page: string;
}

const skill = (name: string, icon: Icon, words: string): Skill => ({
  name,
  icon,
  words,
  page: repoFile(`skills/${name}/SKILL.md`),
});

/**
 * Every skill in ci-doctor's `skills/` on `main`, its latest release, each line written here, not
 * copied from the skill's description. The hub first, as
 * the whole plan; then what costs CI most (the bill, shards, tests, installs, runs, flakes); then the rest.
 */
export const skills: ReadonlyArray<Skill> = [
  skill(
    'ci-doctor',
    CiDoctorIcon,
    'The whole plan: your agent measures your CI, writes a plan for you to review, then works through it.',
  ),
  skill(
    'ci-runners',
    BillIcon,
    'A high bill, or jobs that wait to start: sizes runners, caps spend, compares providers for the same wait, and runs on Blacksmith.',
  ),
  skill(
    'shard-tests',
    ColumnsIcon,
    'Shards that end minutes apart: splits the tests by their recorded time, slowest first, so every shard ends together.',
  ),
  skill(
    'speed-up-tests',
    SlowTestsIcon,
    'Slow tests: finds the files that hold up every run in CI’s records, and takes out what they wait on without proving less.',
  ),
  skill(
    'cache-ci',
    CacheIcon,
    'CI that spends its time installing: caches dependencies, toolchains and builds by every input that can change them, and fixes caches that never hit.',
  ),
  skill(
    'optimize-graphs',
    MapIcon,
    'An edit that reruns most of the workspace: tightens the package, import and job graphs so a change reaches only what it touches.',
  ),
  skill(
    'fix-flaky-test',
    FlakeIcon,
    'Tests that pass only on a retry: proves the cause, fixes it, and proves the fix with retries off.',
  ),
  skill(
    'ci-workflows',
    WorkflowIcon,
    'Editing a workflow: adds jobs, splits tiers and moves tests off PRs without making CI slower or cost more.',
  ),
  skill(
    'test-audit',
    TestValueIcon,
    'Tests that prove little: judges each new test, and finds weak or duplicate coverage and code that exists only for tests.',
  ),
  skill(
    'proof-tiers',
    ProofTiersIcon,
    'Model checks and property tests that pass while proving nothing: keeps them honest in every tier they run in.',
  ),
  skill(
    'prove-it',
    EvidenceIcon,
    'A claim that something got faster, costs less or is fixed: checks the evidence before anyone quotes it.',
  ),
  skill(
    'review-gate',
    ReviewingIcon,
    'Reviews a PR while it’s a draft, so its one CI run tests reviewed code.',
  ),
  skill(
    'ci-merge-workflow',
    MergeIcon,
    'Takes a PR from draft to merged on one CI run, then checks main, deploys and releases.',
  ),
  skill(
    'agent-knowledge',
    KnowledgeIcon,
    'AGENTS.md, CLAUDE.md and skills gone stale or contradicting each other: puts each lesson where agents will find it, and keeps it current.',
  ),
];
