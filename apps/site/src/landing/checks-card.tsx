import {
  cellInks,
  Dialog,
  DialogBody,
  DialogContent,
  DialogTitle,
  DialogTrigger,
  Button,
  Flag,
  Lamp,
  type NodeState,
  State,
} from '@ref0/ui';
import { BranchIcon, CheckIcon, CpuIcon, RunIcon } from '@ref0/ui/icons';
import { cn } from '@ref0/ui/lib';
import { type CSSProperties, useEffect, useRef, useState } from 'react';

import { ciDuration, clockDuration, fixes, flaky, type Placed, rows, runs, slice } from './checks';
import { restWorkshop } from './workshop-rest';

const endOf = (run: ReadonlyArray<Placed> = []) => Math.max(...run.map(({ end }) => end));

/** The timeline's length in cells, the run before's: every run is drawn on it. */
const axis = endOf(runs[0]);

/**
 * The story: it opens on the slow run already done, and holds to be read. Each fix then goes cause before
 * effect: the pill names its skill and holds to be read, the skill outlines what it's about to fix,
 * then its run lands, the cells moving for 900 ms, and holds a second. Then the pill names
 * ci-doctor again and the fast run plays from its start, and once it has passed the pill ends
 * green, a tick and Optimized. About 35 seconds; reduced motion keeps the steps and holds, without
 * the movement.
 */
const steps: ReadonlyArray<{
  run: number;
  fix?: number;
  mark?: boolean;
  tick?: number;
  hold?: number;
}> = [
  { run: 0, hold: 700 },
  ...fixes.flatMap((_, fix) => [
    { run: fix, fix, hold: 900 },
    { run: fix, fix, mark: true, hold: 1200 },
    { run: fix + 1, fix, hold: 1900 },
  ]),
  { run: fixes.length, hold: 900 },
  { run: fixes.length, tick: 330 },
  { run: fixes.length },
];

const last = steps.length - 1;

/** A step at its start: a run that plays starts at its first cell; any other is done. */
const at = (step: number) => ({ step, clock: steps[step]?.tick === undefined ? Infinity : 0 });

/** The run that fixes a slow test lands in: from it on, the test is drawn a lighter amber. */
const settles = (id: string) => fixes.findIndex(({ cells }) => cells?.includes(id) === true) + 1;

/** Every cell any run has, and where it is in each. */
const cellIds = [...new Set(runs.flat().flatMap(({ cells }) => cells))];

/** Each run's cells, and each one's place: an ID a job lists several times is one cell that wide. */
const cellsIn = runs.map((run) => {
  const cells = run.flatMap((job) =>
    job.cells.map((id, i) => ({ id, job, row: job.row, col: job.start + i })),
  );

  return new Map(
    cells
      .toReversed()
      .map((cell) => [cell.id, { ...cell, span: cells.filter(({ id }) => id === cell.id).length }]),
  );
});

/**
 * A cell's place in a run. One the run has gone without shrinks into the last of its kind still
 * there, `install-7` into `install-0`, or fades where it was; one yet to come waits where it will be.
 */
const placeOf = (r: number, id: string) => {
  const here = cellsIn[r];
  const was = cellsIn.slice(0, r).findLast((map) => map.has(id));
  if (here?.has(id) === true || was === undefined)
    return [here, ...cellsIn.slice(r + 1)].find((map) => map?.has(id))?.get(id);

  const [, kind, n] = /^(.+)-(\d+)$/.exec(id) ?? [];
  const kin = Array.from({ length: Number(n ?? 0) }, (_, m) => here?.get(`${kind}-${m}`));

  return kin.findLast((place) => place !== undefined) ?? was.get(id);
};

/**
 * Each fix's outlines, on the run it's about to change: one round each stretch of a marked job's
 * cells, its row, first column and length.
 */
const marksOf = fixes.map(({ marks, cells }, fix) =>
  (runs[fix] ?? []).flatMap((job) => {
    const hit = (i: number) => {
      const id = job.cells[i];

      return marks.includes(job.key) && id !== undefined && (cells?.includes(id) ?? true);
    };

    return job.cells.flatMap((_, i) => {
      if (!hit(i) || hit(i - 1)) return [];

      const end = job.cells.findIndex((__, k) => k > i && !hit(k));

      return [
        {
          key: `${job.key}-${i}`,
          row: job.row,
          col: job.start + i,
          length: (end < 0 ? job.cells.length : end) - i,
        },
      ];
    });
  }),
);

type Status = 'queued' | 'running' | 'failed' | 'passed' | 'skipped';

const statusOf = (job: Placed, clock: number): Status =>
  job.skips !== undefined
    ? 'skipped'
    : clock < job.start
      ? 'queued'
      : clock < job.end
        ? 'running'
        : job.fails
          ? 'failed'
          : 'passed';

/** Each status's lamp, its word for screen readers, and its word in GitHub's counts. */
const lamps: Readonly<Record<Status, readonly [NodeState, string, string]>> = {
  failed: ['conflict', 'Failed', 'failing'],
  running: ['active', 'In progress', 'in progress'],
  queued: ['idle', 'Queued', 'queued'],
  passed: ['done', 'Passed', 'successful'],
  skipped: ['idle', 'Skipped', 'skipped'],
};

/** Each unfinished status's word in a phone's shorter counts. */
const brief = { failed: 'failing', running: 'running', queued: 'queued' } as const;

/**
 * What GitHub says of a PR's checks: its result, then how many are in each state; and, for a
 * phone, each said shorter, so it keeps to one line: "Checks in progress", "12 checks · 4 running".
 */
const summaryOf = (statuses: ReadonlyArray<Status>) => {
  const count = (status: Status) => statuses.filter((each) => each === status).length;
  const counts = (['failed', 'running', 'queued', 'skipped', 'passed'] as const).flatMap((each) =>
    count(each) > 0 ? [`${count(each)} ${lamps[each][2]}`] : [],
  );
  const unfinished = (['failed', 'running', 'queued'] as const).flatMap((each) =>
    count(each) > 0 ? [`${count(each)} ${brief[each]}`] : [],
  );
  const [state, title, short]: readonly [Status, string, string] =
    count('running') + count('queued') > 0
      ? ['running', 'Some checks haven’t completed yet', 'Checks in progress']
      : count('failed') > 0
        ? ['failed', 'Some checks were not successful', 'Some checks failed']
        : ['passed', 'All checks have passed', 'All checks passed'];

  return {
    state,
    title,
    short,
    counts: `${counts.join(', ')} checks`,
    shortCounts: [
      `${statuses.length} checks`,
      ...(unfinished.length > 0 ? unfinished : ['all passed']),
    ].join(' · '),
  };
};

const described = `Example: the checks on Pip's pull request, pip/faster-ci into main, ${ciDuration(axis * slice)} with one failing before ci-doctor, and ${ciDuration(endOf(runs.at(-1)) * slice)}, all passed, after. ${fixes.map(({ problem, skill, did }) => `${problem} ${skill}: ${did}`).join(' ')}`;

/** How long the time saved takes to count to its new value, as its measure glides there. */
const glide = 1500;

/**
 * A number that counts to each new value over `glide`, easing out, when it moves the way it
 * `counts`, as a fix lands; the other way, as the story starts over, or under reduced motion, it
 * jumps.
 */
function useCounted(target: number, counts: 'up' | 'down') {
  const [shown, setShown] = useState(target);
  const now = useRef(target);

  useEffect(() => {
    const show = (value: number) => {
      now.current = value;
      setShown(value);
    };

    const back = counts === 'up' ? target <= now.current : target >= now.current;

    if (back || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      show(target);

      return;
    }

    const from = now.current;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(time) {
      const t = Math.min(Math.max((time - start) / glide, 0), 1);
      show(Math.round(from + (target - from) * (1 - (1 - t) ** 3)));

      if (t < 1) frame = requestAnimationFrame(tick);
    });

    return () => cancelAnimationFrame(frame);
  }, [target]);

  return shown;
}

/**
 * The story's step and clock. It plays from the slow run, done, when drawn, as its dialog opens, and stops
 * when its dialog closes; moving the pointer over or focusing the card pauses it.
 */
function useStory() {
  const [now, setNow] = useState(at(0));
  const [play, setPlay] = useState<'waiting' | 'playing' | 'done'>('waiting');
  const [paused, setPaused] = useState(false);

  useEffect(() => setPlay('playing'), []);

  useEffect(() => {
    const step = steps[now.step];
    if (play !== 'playing' || paused || step === undefined) return;

    if (now.step === last) return setPlay('done');

    const running = step.tick !== undefined && now.clock < endOf(runs[step.run]);
    const timer = setTimeout(
      () => setNow(running ? { ...now, clock: now.clock + 1 } : at(now.step + 1)),
      running ? step.tick : step.hold,
    );

    return () => clearTimeout(timer);
  }, [play, paused, now]);

  return { now, paused, setPaused };
}

/**
 * An example pull request's checks, as CI lists them, telling how ci-doctor makes a slow run fast,
 * tagged Example where anyone sees it, as its numbers are made up. Each row is a job, its machine
 * and load, and its bar a run of cells on one timeline, the slow run's length, a cell a slice of
 * time; a row no job has, once ci-workflows merges five, waits empty for the shards. Every moment
 * draws one run at one clock: the slow run, done, its slow tests' cells amber, and one shard fails
 * on a flaky test, red; each fix is named in the pill at the foot, outlines what it's about to fix,
 * and the machines it resizes or adds, then lands, its cells moving to their new places; then the
 * fast run plays and passes, and the pill ends on done's green, a tick landing by Optimized, in the
 * box the skills had. While a run plays the total is its clock; once done, it counts down as
 * a fix lands, in step with the time saved, a green band up to the dashed old end. The header's
 * lines keep one line each and their widest widths, and a machine's load bar stays, empty while
 * queued, so nothing moves as they change. Only a pointer coming in from the dialog pauses it, not
 * one the dialog opened under. A screen reader hears each step's words as it comes.
 */
function ChecksCard() {
  const story = useStory();
  const { step, clock } = story.now;
  const { run, fix, mark } = steps[step] ?? { run: 0 };
  const jobs = runs[run] ?? [];
  const summary = summaryOf(jobs.map((job) => statusOf(job, clock)));
  const total = endOf(jobs);
  const saved = clockDuration(useCounted((axis - total) * slice, 'up'));
  const landed = useCounted(total * slice, 'down');
  const shownTotal = clockDuration(clock < total ? clock * slice : landed);
  const said = fix === undefined ? undefined : fixes[fix];
  const skill = `/${said?.skill ?? 'ci-doctor'}`;
  const ended = step === last;
  const resized = new Set(
    fix !== undefined && (mark === true || run === fix + 1) ? (said?.machines ?? []) : [],
  );

  return (
    <div className="checks-card flex min-h-0 flex-col">
      <DialogBody className="pb-3">
        <DialogTitle className="sr-only">How ci-doctor fixes a slow run</DialogTitle>
        <figure
          tabIndex={0}
          aria-label={`CI run animation, press Space to ${story.paused ? 'play' : 'pause'}`}
          className="checks-card-figure flex shrink-0 flex-col gap-6 rounded-md text-body-s outline-offset-4 focus-visible:outline-2 focus-visible:outline-ring"
          onMouseEnter={(event) =>
            story.setPaused(
              event.relatedTarget instanceof Node &&
                event.currentTarget.closest('[role=dialog]')?.contains(event.relatedTarget) ===
                  true,
            )
          }
          onMouseLeave={() => story.setPaused(false)}
          onFocus={() => story.setPaused(true)}
          onBlur={() => story.setPaused(false)}
          onKeyDown={(event) => {
            if (event.key !== ' ' && event.key !== 'Enter') return;

            event.preventDefault();
            story.setPaused(!story.paused);
          }}
        >
          <figcaption className="sr-only">{described}</figcaption>
          <div className="checks-card-head">
            <span aria-hidden="true" className="checks-card-lamp flex h-5.5 items-center">
              <Lamp state={lamps[summary.state][0]} size={16} />
            </span>
            <p className="checks-card-title truncate text-h4">
              <span className="checks-card-wide">{summary.title}</span>
              <span className="checks-card-narrow">{summary.short}</span>
            </p>
            <p className="checks-card-counts truncate text-body-s text-muted-foreground tabular-nums">
              <span className="checks-card-wide">{summary.counts}</span>
              <span className="checks-card-narrow">{summary.shortCounts}</span>
            </p>
            <p className="checks-card-branch flex items-center gap-2 truncate font-mono text-mono-s text-muted-foreground">
              <span className="shrink-0 rounded-xs px-1 font-sans text-caption inset-ring inset-ring-border">
                Example
              </span>
              <span className="flex min-w-0 items-center gap-1">
                <BranchIcon aria-hidden="true" size={12} className="shrink-0" />
                <span className="truncate">pip/faster-ci → main</span>
              </span>
            </p>
            <p className="checks-card-total">
              <span className="text-body-s whitespace-nowrap text-muted-foreground">
                Total duration
              </span>
              <span className="flex items-center gap-2">
                <Flag
                  tone="done"
                  data-shown={total < axis || undefined}
                  className="checks-card-saved font-mono whitespace-nowrap tabular-nums"
                >
                  <span className="inline-block w-[8ch] text-center">−{saved}</span>
                </Flag>
                <span className="inline-block min-w-[7ch] text-right font-mono text-mono-m whitespace-nowrap tabular-nums">
                  {shownTotal}
                </span>
              </span>
            </p>
          </div>
          <div
            className="checks-card-timeline"
            // SAFETY: a custom property, which React's CSSProperties doesn't list.
            style={{ '--cols': axis, '--rows': rows } as CSSProperties}
          >
            <p
              aria-hidden="true"
              className="checks-card-grid pb-1 text-caption text-muted-foreground"
            >
              <span className="col-start-2">Job</span>
              <span>Machine</span>
              {total < axis && (
                <span className="checks-card-was checks-card-fade text-right font-mono">
                  was {ciDuration(axis * slice)}
                </span>
              )}
              <span className="checks-card-time">Time</span>
            </p>
            <div className="checks-card-body relative">
              <ol>
                {Array.from({ length: rows }, (_, row) => {
                  const job = jobs.find((each) => each.row === row);
                  if (job === undefined)
                    return <li key={row} className="checks-card-grid checks-card-row" />;

                  const status = statusOf(job, clock);
                  const ran = Math.min(Math.max(clock - job.start, 0), job.cells.length);

                  return (
                    <li key={row} className="checks-card-grid checks-card-row">
                      <State state={lamps[status][0]} quiet>
                        {lamps[status][1]}
                      </State>
                      <span
                        key={job.key}
                        className={cn(
                          'checks-card-fade truncate text-body-s',
                          status === 'skipped' && 'text-muted-foreground',
                        )}
                      >
                        {job.name}
                      </span>
                      {job.skips === undefined ? (
                        <span
                          className="checks-card-machine"
                          data-marked={resized.has(job.key) || undefined}
                        >
                          <span className="flex items-center gap-1 font-mono text-mono-s whitespace-nowrap tabular-nums">
                            <CpuIcon
                              aria-hidden="true"
                              size={12}
                              className="text-muted-foreground"
                            />
                            {job.vcpus} vCPU
                            <span className="sr-only">
                              {status === 'queued' ? ', queued' : `, ${job.load}% busy`}
                            </span>
                          </span>
                          <span aria-hidden="true" className="checks-card-load">
                            <span
                              data-busy={job.load >= 50 || undefined}
                              style={{ width: `${status === 'queued' ? 0 : job.load}%` }}
                            />
                          </span>
                        </span>
                      ) : (
                        <span className="checks-card-fade flex items-center gap-1 font-mono text-mono-s whitespace-nowrap text-muted-foreground">
                          <BranchIcon aria-hidden="true" size={12} />
                          {job.skips}
                        </span>
                      )}
                      <span className="checks-card-time font-mono text-mono-s text-muted-foreground tabular-nums">
                        {status === 'skipped'
                          ? 'Skipped'
                          : (status === 'passed' || status === 'failed') && ciDuration(ran * slice)}
                      </span>
                    </li>
                  );
                })}
              </ol>
              <div className="checks-card-cells" aria-hidden="true">
                <span className="checks-card-marker" data-shown={total < axis || undefined} />
                <span
                  className="checks-card-measure"
                  data-shown={total < axis || undefined}
                  style={{
                    translate: `calc(${total} * var(--step)) 0`,
                    width: `calc(${axis - total} * var(--step))`,
                  }}
                >
                  −{saved}
                </span>
                {marksOf.flatMap((marks, each) =>
                  marks.map((marked) => (
                    <span
                      key={`${each}-${marked.key}`}
                      className="checks-card-cell checks-card-mark"
                      style={{
                        translate: `calc(${marked.col} * var(--step)) calc(${marked.row} * var(--row-h) + var(--cell-y))`,
                        // SAFETY: a custom property, which React's CSSProperties doesn't list.
                        ...({ '--length': marked.length } as CSSProperties),
                        opacity: mark === true && fix === each ? 1 : 0,
                      }}
                    />
                  )),
                )}
                {cellIds.map((id) => {
                  const place = placeOf(run, id);
                  if (place === undefined) return null;

                  const ran = place.col < clock;
                  const slow =
                    ran && id.startsWith('slow-') ? (run < settles(id) ? 'now' : 'was') : undefined;
                  const ink = /^(install|setup)-/.test(id) ? cellInks[2] : cellInks[3];
                  const failing = ran && id === flaky && run < settles(id);

                  return (
                    <span
                      key={id}
                      className="checks-card-cell"
                      data-slow={slow}
                      data-failing={failing || undefined}
                      data-gone={!cellsIn[run]?.has(id) || undefined}
                      style={{
                        translate: `calc(${place.col} * var(--step)) calc(${place.row} * var(--row-h) + var(--cell-y))`,
                        width: `calc(${place.span - 1} * var(--step) + var(--side))`,
                        opacity: !cellsIn[run]?.has(id)
                          ? 0
                          : !ran
                            ? cellInks[0]
                            : slow || failing
                              ? 1
                              : ink,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </figure>
      </DialogBody>
      <p aria-live="polite" className="sr-only">
        {said === undefined
          ? run === 0
            ? `Before ci-doctor: ${ciDuration(axis * slice)}, one check failing.`
            : `${ended ? 'Optimized' : 'After ci-doctor'}: ${ciDuration(endOf(runs.at(-1)) * slice)}, all checks passed.`
          : `Step ${(fix ?? 0) + 1} of ${fixes.length}, ${said.skill}: ${said.problem} ${said.did}`}
      </p>
      <div
        aria-hidden="true"
        data-ended={ended || undefined}
        className="checks-card-pill mx-auto mb-5 flex h-10 w-[calc(17ch+2.5rem)] shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted px-5 font-mono text-mono-l text-foreground inset-ring inset-ring-border data-ended:bg-done/6 data-ended:text-done data-ended:inset-ring-done/20"
      >
        {ended ? (
          <span key="optimized" className="checks-card-skill flex items-center gap-2">
            <CheckIcon data-moment="land" size={16} className="shrink-0" />
            Optimized
          </span>
        ) : (
          <span key={skill} className="checks-card-skill">
            {skill}
          </span>
        )}
      </div>
    </div>
  );
}

interface WatchFixProps {
  readonly open?: boolean | undefined;
}

/**
 * "See it in action": the hero's one action, a rounded outline button, as the Scores page's Learn more is, that opens the checks card in a
 * dialog, the card's width or, on a phone, a sheet the screen's width at its foot. `open` opens it on load, for `/?play`.
 * While it's open the workshop behind it rests, and the page behind is blurred, so nothing moves or shows through but the card.
 */
export function WatchFix({ open }: WatchFixProps) {
  useEffect(() => {
    if (open === true) restWorkshop(true);

    return () => restWorkshop(false);
  }, [open]);

  return (
    <Dialog defaultOpen={open} onOpenChange={restWorkshop}>
      <DialogTrigger render={<Button variant="outline" size="lg" className="rounded-full" />}>
        <RunIcon data-icon="inline-start" />
        See it in action
      </DialogTrigger>
      <DialogContent className="checks-card-dialog max-sm:top-auto max-sm:right-0 max-sm:bottom-0 max-sm:left-0 max-sm:max-h-[calc(100%-1rem)] max-sm:max-w-none max-sm:translate-x-0 max-sm:rounded-b-none max-sm:pb-[env(safe-area-inset-bottom)] sm:max-w-[48rem]">
        <ChecksCard />
      </DialogContent>
    </Dialog>
  );
}
