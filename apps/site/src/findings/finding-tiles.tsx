import { Card } from '@ref0/ui';
import { countOf } from '@ref0/ui/lib';

import { skills } from '../landing/skills';
import { dateWords } from '../reports/report-words';
import type { Spread, StatKey, TileStats } from './tile-stats';

/** What a tile says of its measure: its name, its number's unit and form, what it means, and the skill that fixes it. */
interface Tile {
  readonly key: StatKey;
  readonly name: string;
  /** A value as the tile writes it, its number and its unit apart. */
  readonly shown: (value: number) => { readonly number: string; readonly unit: string };
  readonly means: string;
  readonly skill: string;
}

const oneDecimal = (value: number) => `${Math.round(value * 10) / 10}`;

const whole = new Intl.NumberFormat('en', { maximumFractionDigits: 0 });

const percent = (share: number) => ({ number: `${Math.round(share * 100)}`, unit: '%' });

/** Seconds as seconds under two minutes, minutes past that. */
const seconds = (value: number) =>
  value < 120
    ? { number: whole.format(value), unit: 's' }
    : { number: oneDecimal(value / 60), unit: 'min' };

/**
 * The tiles: setup first, then in the order the data ranks what costs most: the wait, the bill,
 * fan-out, the runner queue, then flakes. Each measure is worse the higher it is.
 */
const tiles: ReadonlyArray<Tile> = [
  {
    key: 'setup',
    name: 'Setup',
    shown: percent,
    means: 'Job time spent on checkout, installs and caches.',
    skill: 'cache-ci',
  },
  {
    key: 'wait',
    name: 'PR wait',
    shown: (value) => ({ number: oneDecimal(value), unit: 'min' }),
    means: 'Median time from push to last check (p50).',
    skill: 'speed-up-tests',
  },
  {
    key: 'minutes',
    name: 'CI per merged PR',
    shown: (value) => ({ number: whole.format(value), unit: 'job-min' }),
    means: 'Total job time across all pushes until merge.',
    skill: 'ci-runners',
  },
  {
    key: 'runs',
    name: 'Runs per merged PR',
    shown: (value) => ({ number: oneDecimal(value), unit: 'runs' }),
    means: 'Workflow runs across all pushes until merge.',
    skill: 'optimize-graphs',
  },
  {
    key: 'queue',
    name: 'Runner queue',
    shown: seconds,
    means: 'Time the slowest 10% of jobs wait for a runner (p90).',
    skill: 'ci-runners',
  },
  {
    key: 'flakes',
    name: 'Green on rerun',
    shown: percent,
    means: 'PR pushes that failed, then passed on rerun (flakes).',
    skill: 'fix-flaky-test',
  },
];

/** "18–21 Nov 2026", or one date where the reports span one day. */
const spanWords = (from: string, to: string) => {
  if (from === to) return dateWords(to);

  const [first, last] = [dateWords(from), dateWords(to)];
  const sameMonth = from.slice(0, 7) === to.slice(0, 7);

  return sameMonth ? `${first.split(' ')[0]}–${last}` : `${first} – ${last}`;
};

interface SpreadBarProps {
  readonly label: string;
  readonly share: number;
  readonly value: string;
  readonly strong: boolean;
}

/** One of a tile's two bars: what it is, how long against the worst tenth's, and its value. */
function SpreadBar({ label, share, value, strong }: SpreadBarProps) {
  return (
    <div className="grid grid-cols-[5.5rem_minmax(0,1fr)_auto] items-center gap-2 text-caption">
      <span className="text-muted-foreground">{label}</span>
      <span className="h-1.5 min-w-0 rounded-full bg-muted">
        <span
          className={`block h-full rounded-full ${strong ? 'bg-primary' : 'bg-foreground/30'}`}
          style={{ width: `${Math.max(2, share * 100).toFixed(1)}%` }}
        />
      </span>
      <span className="font-mono tabular-nums text-muted-foreground">{value}</span>
    </div>
  );
}

interface FindingTileProps {
  readonly tile: Tile;
  readonly spread: Spread;
}

interface ShownNumber {
  readonly number: string;
  readonly unit: string;
}

/**
 * One measure as a tile: its name; the typical repo's number, large; what it means; the typical
 * repo's and the worst tenth's as two bars, so the spread shows; then the skill that fixes it.
 */
function FindingTile({ tile, spread }: FindingTileProps) {
  const typical = tile.shown(spread.typical);
  const tenth = tile.shown(spread.tenth);
  const words = (shown: ShownNumber) =>
    shown.unit === '%' ? `${shown.number}%` : `${shown.number} ${shown.unit}`;
  const skill = skills.find(({ name }) => name === tile.skill);

  return (
    <Card render={<li />} size="sm" className="gap-3 px-(--card-spacing)">
      <h3 className="text-body-s text-muted-foreground">{tile.name}</h3>
      <p className={`flex items-baseline ${typical.unit === '%' ? 'gap-0.5' : 'gap-1.5'}`}>
        <span className="font-mono text-h2 font-medium tabular-nums">{typical.number}</span>
        <span className="text-body-m text-muted-foreground">{typical.unit}</span>
        <span className="sr-only">median repo, {words(tenth)} in the worst 10%</span>
      </p>
      <p className="text-body-s text-muted-foreground [text-wrap:pretty]">{tile.means}</p>
      <div aria-hidden="true" className="flex flex-col gap-1.5">
        <SpreadBar
          label="Median"
          share={spread.tenth > 0 ? spread.typical / spread.tenth : 0}
          value={words(typical)}
          strong
        />
        <SpreadBar label="Worst 10%" share={1} value={words(tenth)} strong={false} />
      </div>
      {skill !== undefined && (
        <a
          href={skill.page}
          className="mt-auto inline-flex w-fit items-center gap-1.5 rounded-sm bg-muted px-2 py-1 font-mono text-mono-s text-foreground inset-ring inset-ring-border hover:bg-accent"
        >
          <skill.icon aria-hidden="true" className="size-3.5" />
          {skill.name}
        </a>
      )}
    </Card>
  );
}

/** Each tile the stats have enough repos for, with its spread, in the tiles' order. */
const shownOf = (stats: TileStats) =>
  tiles.flatMap((tile) => {
    const spread = stats.spreads[tile.key];

    return spread === undefined ? [] : [{ tile, spread }];
  });

interface FindingTilesProps {
  readonly stats: TileStats | null | undefined;
}

/**
 * A glimpse of the findings, for the Scores page: the first tile alone, setup where the stats
 * have it. Nothing read, or too few repos for any measure, and it draws nothing.
 */
export function FindingTilesGlimpse({ stats }: FindingTilesProps) {
  const shown = stats === null || stats === undefined ? [] : shownOf(stats).slice(0, 1);
  if (shown.length === 0) return null;

  return (
    <ul className="grid grid-cols-1">
      {shown.map(({ tile, spread }) => (
        <FindingTile key={tile.key} tile={tile} spread={spread} />
      ))}
    </ul>
  );
}

/**
 * What CI costs the scored repos, at the findings page's top: each measure a tile, three across
 * from 768 px, with how many repos and when. Nothing read, or too few repos
 * for any measure, and it draws nothing.
 */
export function FindingTiles({ stats }: FindingTilesProps) {
  const shown = stats === null || stats === undefined ? [] : shownOf(stats);
  if (stats === null || stats === undefined || shown.length === 0) return null;

  return (
    <section aria-labelledby="costs" className="flex flex-col gap-3">
      <h2 id="costs" className="text-h3">
        What CI costs a repo
      </h2>
      <p className="text-body-s text-muted-foreground">
        Median vs. worst 10% across {countOf(stats.scored, 'public repo', 'public repos')}
        &rsquo; GitHub Actions
        {stats.from !== null && stats.to !== null
          ? `, measured ${spanWords(stats.from, stats.to)}`
          : ''}
        .
      </p>
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-3">
        {shown.map(({ tile, spread }) => (
          <FindingTile key={tile.key} tile={tile} spread={spread} />
        ))}
      </ul>
    </section>
  );
}
