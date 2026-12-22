import { Act, ToggleGroup, ToggleGroupItem } from '@ref0/ui';
import { cn, countOf, systemReducesMotion } from '@ref0/ui/lib';
import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';

import type { StoredReport } from './report';
import { ReportCard } from './report-card';
import { minutesWords } from './report-words';
import {
  introWords,
  type Replay as ReplayData,
  type ReplayRow,
  replayLabel,
  replayOf,
  rowWords,
  type Stretch,
  ticksOf,
} from './replay-run';

/** How fast a replay plays: in real time, or 50, 100 or 200 times as fast. */
const speeds = new Map([
  ['1', 1],
  ['50', 50],
  ['100', 100],
  ['200', 200],
]);

/** Each part of a bar, as its legend names it and how it's drawn. */
const parts = {
  late: {
    words: 'Not yet created',
    className: 'border border-dashed border-muted-foreground bg-transparent',
  },
  queued: {
    words: 'Queued',
    className: 'border border-dotted border-muted-foreground bg-transparent',
  },
  setup: { words: 'Setup', className: 'bg-chart-4' },
  work: { words: 'Work', className: 'bg-chart-1' },
};

/** The parts in the order a bar draws them. */
const partKeys: ReadonlyArray<keyof typeof parts> = ['late', 'queued', 'setup', 'work'];

/** Where a minute sits on the axis, as a share of its width. */
const at = (minutes: number, span: number) => `${(Math.min(minutes / span, 1) * 100).toFixed(3)}%`;

/** A stretch's part shown by `now`: none before it starts, cut at `now` while it runs. */
const shownBy = (part: Stretch | null, now: number | null): Stretch | null => {
  if (part === null || now === null) return part;

  if (part.from >= now) return null;

  return { from: part.from, to: Math.min(part.to, now) };
};

interface PartProps {
  readonly part: Stretch | null;
  readonly span: number;
  readonly className: string;
}

/** One bar's part, placed on its track. */
function Part({ part, span, className }: PartProps) {
  if (part === null) return null;

  return (
    <span
      className={cn('absolute top-1/2 h-3 -translate-y-1/2 rounded-xs', className)}
      style={{ left: at(part.from, span), width: at(part.to - part.from, span), minWidth: 2 }}
    />
  );
}

/** About how wide a caption draws, in px: its mono glyphs, and room either side. */
const captionWidth = (words: string) => words.length * 7.4 + 12;

/** How wide a track is taken to be before it's measured, in px. */
const unmeasured = 600;

/** Where a duration sits: after its bar, before it, or at the inside of its end. */
type Place = 'after' | 'before' | 'inside';

/** A path row's duration: what it says, and where. */
interface DurationAt {
  readonly words: string;
  readonly place: Place;
}

/**
 * Where a path row's duration goes, and what it says: after its bar where it fits, else before
 * it, else without saying it's the longest.
 */
const durationPlace = (row: ReplayRow, span: number, track: number): DurationAt => {
  const ran = minutesWords(row.ends - row.appears);
  const sayings = row.setsWait ? [`${ran}, longest on critical path`, ran] : [ran];
  const after = (row.ends / span) * track;
  const before = (row.appears / span) * track;

  for (const words of sayings) {
    if (after + captionWidth(words) <= track) return { words, place: 'after' };

    if (before - captionWidth(words) >= 0) return { words, place: 'before' };
  }

  return { words: ran, place: 'inside' };
};

/** Where each place sets a duration, beside its bar or at the inside of its end. */
const placeStyle = (place: Place, row: ReplayRow, span: number) => {
  if (place === 'after') return { left: `calc(${at(row.ends, span)} + 6px)` };

  if (place === 'before') return { right: `calc(${at(span - row.appears, span)} + 6px)` };

  return { right: `calc(${at(span - row.ends, span)} + 4px)` };
};

interface DurationProps {
  readonly row: ReplayRow;
  readonly span: number;
  readonly track: number;
}

/** A path row's duration, beside its bar where there's room for it. */
function Duration({ row, span, track }: DurationProps) {
  const { words, place } = durationPlace(row, span, track);

  return (
    <span
      className={cn(
        'absolute top-1/2 -translate-y-1/2 font-mono text-caption whitespace-nowrap text-muted-foreground tabular-nums',
        place === 'inside' && 'rounded-xs bg-background px-1 leading-3',
      )}
      style={placeStyle(place, row, span)}
    >
      {words}
    </span>
  );
}

interface RowProps {
  readonly row: ReplayRow;
  readonly span: number;
  readonly now: number | null;
  readonly ticks: ReadonlyArray<number>;
  readonly track: number;
  readonly pointed: boolean;
  readonly onPoint: () => void;
}

/** One job's row: its name, and its bar's parts on the minutes axis as far as `now`. */
function Row({ row, span, now, ticks, track, pointed, onPoint }: RowProps) {
  const waiting = shownBy(row.waiting, now);
  const ended = now === null || now >= row.ends;

  return (
    <li
      tabIndex={0}
      data-pointed={pointed ? '' : undefined}
      className="grid grid-cols-1 gap-x-4 outline-none hover:bg-muted/60 focus-visible:outline-[1.5px] focus-visible:outline-ring focus-visible:outline-solid data-pointed:bg-muted/60 sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]"
      onPointerEnter={onPoint}
      onFocus={onPoint}
      onClick={onPoint}
    >
      <span className="flex min-w-0 items-center gap-2 pt-1 sm:pt-0">
        <span
          aria-hidden
          className={cn('size-1.5 shrink-0', row.onPath ? 'bg-foreground' : 'bg-transparent')}
        />
        <span
          className={cn(
            'truncate font-mono text-mono-s',
            row.onPath ? 'text-foreground' : 'text-muted-foreground',
          )}
        >
          <span className="sm:hidden">{replayLabel(row.name, row.also, 60)}</span>
          <span className="hidden sm:inline">{replayLabel(row.name, row.also, 30)}</span>
        </span>
        <span className="sr-only">{rowWords(row)}</span>
      </span>
      <span aria-hidden className="relative h-6 sm:h-7">
        {ticks.map((tick) => (
          <span
            key={tick}
            className="absolute inset-y-0 w-px bg-border"
            style={{ left: at(tick, span) }}
          />
        ))}
        <span className={cn('absolute inset-0', !row.onPath && 'opacity-55')}>
          {waiting !== null && (
            <span
              className="absolute top-1/2 h-0 border-t-[1.5px] border-dotted border-muted-foreground"
              style={{ left: at(waiting.from, span), width: at(waiting.to - waiting.from, span) }}
            />
          )}
          <Part part={shownBy(row.late, now)} span={span} className={parts.late.className} />
          <Part part={shownBy(row.queued, now)} span={span} className={parts.queued.className} />
          <Part part={shownBy(row.setup, now)} span={span} className={parts.setup.className} />
          <Part part={shownBy(row.work, now)} span={span} className={parts.work.className} />
        </span>
        {row.onPath && ended && <Duration row={row} span={span} track={track} />}
        {now !== null && (
          <span
            className="absolute inset-y-0 w-px bg-line-strong"
            style={{ left: at(now, span) }}
          />
        )}
      </span>
    </li>
  );
}

interface AxisProps {
  readonly span: number;
  readonly ticks: ReadonlyArray<number>;
  readonly now: number | null;
  readonly jobs: number;
  readonly axis: RefObject<HTMLSpanElement | null>;
}

/** The minutes axis: its ticks, the last saying its unit, and while it plays, the time. */
function Axis({ span, ticks, now, jobs, axis }: AxisProps) {
  return (
    <div
      aria-hidden
      className="grid grid-cols-1 gap-x-4 border-b border-border pb-1 font-mono text-caption text-muted-foreground tabular-nums sm:grid-cols-[minmax(0,15rem)_minmax(0,1fr)]"
    >
      <span className="hidden sm:block">{countOf(jobs, 'job', 'jobs')}</span>
      <span ref={axis} className="relative h-4">
        {ticks.map((tick, index) => (
          <span
            key={tick}
            className={cn(
              'absolute top-0 whitespace-nowrap',
              index > 0 && '-translate-x-1/2',
              index === ticks.length - 1 && tick / span > 0.85 && '-translate-x-full',
              now !== null && Math.abs(tick - now) / span < 0.12 && 'invisible',
            )}
            style={{ left: at(tick, span) }}
          >
            {index === ticks.length - 1 ? `${tick} minutes` : tick}
          </span>
        ))}
        {now !== null && (
          <span
            className="absolute top-0 -translate-x-1/2 bg-background px-1 whitespace-nowrap text-foreground"
            style={{ left: at(now, span) }}
          >
            {minutesWords(now)}
          </span>
        )}
      </span>
    </div>
  );
}

interface ReplayDataProps {
  readonly replay: ReplayData;
}

/** The legend: each part the run's bars hold, the wait on a slowest leg, and the path's mark. */
function Legend({ replay }: ReplayDataProps) {
  const keys = partKeys.filter((key) => replay.rows.some((row) => row[key] !== null));

  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-body-s text-muted-foreground">
      {keys.map((key) => (
        <li key={key} className="flex items-center gap-1.5">
          <span aria-hidden className={cn('h-3 w-3 rounded-xs', parts[key].className)} />
          {parts[key].words}
        </li>
      ))}
      {replay.rows.some((row) => row.waiting !== null) && (
        <li className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="w-4 border-t-[1.5px] border-dotted border-muted-foreground"
          />
          Waiting on slowest leg
        </li>
      )}
      {replay.rows.some((row) => row.onPath) && (
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="size-1.5 bg-foreground" />
          Critical path
        </li>
      )}
    </ul>
  );
}

/**
 * The run played back: `now` in minutes from its start while it plays or is paused, null for the
 * whole run. Under reduced motion, Replay shows the whole run at once.
 */
const usePlayback = (span: number) => {
  const [now, setNow] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState('200');
  const rate = speeds.get(speed) ?? 200;

  useEffect(() => {
    if (!playing) return;

    let last = performance.now();
    let frame = requestAnimationFrame(function tick(time) {
      const minutes = ((time - last) / 60_000) * rate;
      last = time;
      setNow((was) => Math.min((was ?? 0) + minutes, span));
      frame = requestAnimationFrame(tick);
    });

    return () => cancelAnimationFrame(frame);
  }, [playing, rate, span]);

  useEffect(() => {
    if (now === null || now < span) return;

    setPlaying(false);
    setNow(null);
  }, [now, span]);

  const press = () => {
    if (playing) return setPlaying(false);

    if (systemReducesMotion()) return setNow(null);

    setNow((was) => was ?? 0);
    setPlaying(true);
  };

  return { now, playing, speed, setSpeed, press };
};

/** What the playback's button says: Pause while it plays, Play while paused, else Replay. */
const actWords = (playing: boolean, now: number | null) => {
  if (playing) return 'Pause';

  return now === null ? 'Replay' : 'Play';
};

interface ReplayProps {
  readonly report: StoredReport;
}

/** Replay a PR run: one sampled run's jobs on a timeline, played back. */
export function Replay({ report }: ReplayProps) {
  const replay = useMemo(() => replayOf(report.jobGraph), [report.jobGraph]);
  if (replay === undefined) return null;

  return <ReplayRun replay={replay} />;
}

function ReplayRun({ replay }: ReplayDataProps) {
  const span = Math.max(replay.spanMin, 0.1);
  const ticks = useMemo(() => ticksOf(span), [span]);
  const { now, playing, speed, setSpeed, press } = usePlayback(span);
  const act = actWords(playing, now);
  const axis = useRef<HTMLSpanElement>(null);
  const [track, setTrack] = useState(unmeasured);
  /** The row pointed at, by its place: two jobs of one run can share a name. */
  const [pointed, setPointed] = useState<number | null>(null);
  const readout =
    (pointed === null ? undefined : replay.rows[pointed]) ??
    replay.rows.find((row) => row.setsWait);

  useEffect(() => {
    const measured = axis.current;
    if (measured === null) return;

    const observer = new ResizeObserver(([entry]) =>
      setTrack(Math.round(entry?.contentRect.width ?? unmeasured)),
    );
    observer.observe(measured);

    return () => observer.disconnect();
  }, []);

  return (
    <ReportCard
      id="replay"
      title="PR run replay"
      description={introWords(replay)}
      action={
        <div className="flex items-center gap-3 motion-reduce:hidden">
          <Act onClick={press}>{act}</Act>
          <ToggleGroup
            variant="segmented"
            size="sm"
            aria-label="Speed"
            value={[speed]}
            onValueChange={(value) => {
              const [picked] = value;
              if (picked !== undefined) setSpeed(picked);
            }}
          >
            {[...speeds.keys()].map((key) => (
              <ToggleGroupItem key={key} value={key} className="font-mono text-mono-s">
                {key}×
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>
      }
    >
      <Legend replay={replay} />

      <figure className="flex flex-col gap-1">
        <Axis span={span} ticks={ticks} now={now} jobs={replay.jobs} axis={axis} />
        <ol aria-label="Jobs" className="flex flex-col" onPointerLeave={() => setPointed(null)}>
          {replay.rows.map((row, at) => (
            <Row
              key={`${at} ${row.name}`}
              row={row}
              span={span}
              now={now}
              ticks={ticks}
              track={track}
              pointed={at === pointed}
              onPoint={() => setPointed(at)}
            />
          ))}
        </ol>
        {replay.unshown !== null && (
          <figcaption className="pt-1 text-body-s text-muted-foreground">
            {`Plus ${countOf(replay.unshown.jobs, 'shorter job', 'shorter jobs')} (none over ${minutesWords(replay.unshown.longestMin)}).`}
          </figcaption>
        )}
        {readout !== undefined && (
          <p aria-hidden className="min-h-10 pt-2 text-body-s text-muted-foreground">
            <span className="font-mono text-mono-s text-foreground">{readout.name}</span>
            {` · ${rowWords(readout)}`}
          </p>
        )}
      </figure>

      {(replay.facts.length > 0 || replay.blocker !== null) && (
        <p className="text-body-m">
          {replay.facts.join(' · ')}
          {replay.facts.length > 0 && replay.blocker !== null && ' · '}
          {replay.blocker !== null && (
            <>
              <span className="font-mono text-mono-s">{replay.blocker.name}</span>
              {` blocks ${countOf(replay.blocker.heldJobs, 'job', 'jobs')} in ${replay.blocker.runs} of ${replay.blocker.of} runs`}
            </>
          )}
        </p>
      )}
    </ReportCard>
  );
}
