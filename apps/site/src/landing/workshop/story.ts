import type { Reading } from './layout';
import { upgrades } from './upgrades';
import { brokenLine, type Line, type Mark, stackOf, type Upgrade, type World } from './world';

/** The score the line starts at, with nothing fixed. */
const startScore = 58;

/** How long the line stays fixed before new code lands and breaks some of it, in seconds. */
const driftAfter = 42;

/** How many minutes of a real CI run each second of the line stands for, so its numbers read as a CI's. */
const minutesEach = 3.4;

/** Whether an upgrade is fitted and working. */
export const working = (upgrade: Upgrade) => upgrade.state === 'fitted' && !upgrade.broken;

/** How the line runs in the opening's chaos: the belt racing, far faster than the gate can check, and the robots scrambling. */
const chaosLine: Line = { ...brokenLine, beltSpeed: 2.4, checkSeconds: 9, pace: 1.35 };

/** How the line runs now: racing in the opening's chaos, else the broken line, with each working upgrade's effect. */
export const lineOf = (world: World): Line =>
  world.chaos
    ? chaosLine
    : world.upgrades.reduce(
        (line, upgrade) => (working(upgrade) ? upgrades[upgrade.skill].effect(line) : line),
        brokenLine,
      );

/** ci-doctor's score for the line: 58, and each working upgrade's points. */
export const scoreOf = (world: World) =>
  world.upgrades.reduce(
    (score, upgrade) => score + (working(upgrade) ? upgrades[upgrade.skill].points : 0),
    startScore,
  );

/** How many builds wait to be checked: on the hopper's stack, past it, queued on the belt before the gate, and going round the retry loop. */
export const backlogOf = (world: World) =>
  world.overflow +
  stackOf(world).length +
  world.crates.filter(
    (crate) => (crate.place === 'belt' && crate.check === 'new') || crate.place === 'looped',
  ).length;

/** A span of the line's seconds as a CI's minutes, at least one. */
export const minutesOf = (seconds: number) => Math.max(1, Math.round(seconds * minutesEach));

/** Tells the story what a robot's step marked. */
export const markStory = (world: World, mark: Mark) => {
  const { story } = world;

  switch (mark) {
    case 'noticed':
      story.phase = 'measuring';
      story.since = world.time;
      story.toRead = story.drifts === 0 ? ['backlog', 'checks', 'merges'] : ['checks'];
      break;
    case 'planned':
      story.planned = true;
      story.phase = 'fixing';
      story.since = world.time;
      break;
    case 'cheered':
      story.cheered = true;
      break;
    default:
      read(world, mark);
  }
};

/** ci-doctor measured a reading: its number shows from now on, and it's off the list. */
const read = (world: World, reading: Reading) => {
  world.story.read.add(reading);
  world.story.toRead = world.story.toRead.filter((each) => each !== reading);
};

/**
 * Moves the story on. With every upgrade working, the line is fixed; when one comes out of its
 * socket, as the visitor can pull it, the line is being fixed again until it's back. A while after
 * the line is fixed, new code lands and breaks two or three upgrades, for ci-doctor to notice.
 */
export const stepStory = (world: World) => {
  const { story } = world;
  if (!world.lively) return;

  const fixed = world.upgrades.every(working);

  if (story.phase === 'fixing' && fixed) {
    story.phase = 'healthy';
    story.since = world.time;
  } else if (story.phase === 'healthy' && !fixed) {
    story.phase = 'fixing';
    story.since = world.time;
  } else if (story.phase === 'healthy' && world.time - story.since > driftAfter) drift(world);
};

/** New code lands: two or three working upgrades break, the plan needs writing again, and the line slows. */
const drift = (world: World) => {
  const { story } = world;
  const live = world.upgrades.filter(working);
  const count = Math.min(live.length, 2 + Math.floor(world.random() * 2));

  for (let index = 0; index < count; index++) {
    const [upgrade] = live.splice(Math.floor(world.random() * live.length), 1);
    if (upgrade === undefined) continue;

    upgrade.broken = true;
    upgrade.checked = false;
  }

  story.phase = 'drifting';
  story.since = world.time;
  story.planned = false;
  story.cheered = false;
  story.drifts++;
};

/** A signal a caption or a number shows in: a problem, a warning, work going on, or all's well. */
export type Tone = 'conflict' | 'attention' | 'active' | 'done';

/** One of the line's numbers as the caption shows it: its value, or a dash until ci-doctor measured it, its label and its tone. */
export interface Metric {
  readonly value: string;
  readonly label: string;
  readonly tone: Tone;
}

/** What the caption over the workshop says: a line on where the story is, in its tone, and the line's numbers. */
export interface Caption {
  readonly tone: Tone;
  readonly title: string;
  readonly metrics: ReadonlyArray<Metric>;
}

/** A number's tone: done at or under `good`, a warning at or under `poor`, a problem past it. */
const toneOf = (value: number, good: number, poor: number): Tone => {
  if (value <= good) return 'done';

  return value <= poor ? 'attention' : 'conflict';
};

/** The backlog's tone: a problem while it grows, a warning while a fast line clears it. */
const waitingTone = (world: World, backlog: number): Tone => {
  const tone = toneOf(backlog, 3, 8);

  return world.story.phase === 'healthy' && tone === 'conflict' ? 'attention' : tone;
};

/** The caption's line for where the story is. */
const titleOf = (world: World): readonly [Tone, string] => {
  const { story } = world;
  const done = world.upgrades.filter(working).length;
  const broken = world.upgrades.filter((upgrade) => upgrade.broken).length;
  if (world.chaos)
    return [
      'conflict',
      world.fire.level > 0 ? 'The line is burning money' : 'The line is out of control',
    ];

  switch (story.phase) {
    case 'overwhelmed':
      return ['conflict', 'The line is backed up'];
    case 'measuring':
      return ['attention', 'ci-doctor is measuring the line'];
    case 'fixing':
      return ['active', `Fixing the line: ${done} of ${world.upgrades.length} upgrades in`];
    case 'healthy':
      return [
        'done',
        backlogOf(world) > 3
          ? 'The line is fast and clearing its backlog'
          : 'The line is fast and green',
      ];
    case 'drifting':
      return ['attention', `New code landed and broke ${broken} upgrades`];
  }
};

/** The caption for the workshop now: where the story is, and each number ci-doctor has measured. */
export const captionOf = (world: World): Caption => {
  const { line, story } = world;
  const [tone, title] = titleOf(world);
  const shown = (reading: Reading, value: string) => (story.read.has(reading) ? value : '—');
  const backlog = backlogOf(world);
  const [check, merge] = [minutesOf(line.checkSeconds), minutesOf(line.mergeSeconds)];
  const flaky = Math.round(line.flakyShare * 100);

  return {
    tone,
    title,
    metrics: [
      {
        value: shown('backlog', String(backlog)),
        label: 'waiting',
        tone: waitingTone(world, backlog),
      },
      { value: shown('checks', `${check} min`), label: 'checks', tone: toneOf(check, 6, 12) },
      { value: shown('checks', `${flaky}%`), label: 'flaky', tone: toneOf(flaky, 4, 10) },
      { value: shown('merges', `${merge} min`), label: 'to merge', tone: toneOf(merge, 3, 6) },
    ],
  };
};
