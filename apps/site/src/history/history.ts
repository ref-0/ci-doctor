/** A wait this many times another's, or less, is about the same time. */
const ABOUT_THE_SAME = 1.1;

const DAY_MS = 86_400_000;

/** One stored report of a repo, as D1's row holds it. */
export interface HistoryReport {
  readonly id: string;
  readonly date: string;
  /** 0 for a measured report, 1 for a rescore of it. */
  readonly seq: number;
  readonly score: number | null;
  readonly unscored: string | null;
  readonly waitP50: number | null;
  readonly waitP90: number | null;
  readonly runs: number | null;
  readonly rescoredFrom: string | null;
  readonly scoreWas: number | null;
}

/** A public sign the repo adopted ci-doctor, as the `adoption` table holds it. */
export interface Adoption {
  readonly signal: string;
  readonly firstSeen: string;
  readonly evidence: string;
}

/** A repo's history page's data: every stored report, oldest first, and its adoption, or none stored. */
export type HistoryRead =
  | {
      readonly kind: 'history';
      readonly repo: string;
      readonly language: string | null;
      readonly reports: ReadonlyArray<HistoryReport>;
      readonly adoption: ReadonlyArray<Adoption>;
    }
  | { readonly kind: 'missing'; readonly repo: string };

/** `/<owner>/<repo>/history`'s repo, or undefined for any other path. */
export const historyRepo = (pathname: string) => {
  const match = /^\/([\w.-]+)\/([\w.-]+)\/history$/.exec(pathname);

  return match === null ? undefined : `${match[1]}/${match[2]}`;
};

/** Reports in the store's order: by date, then a rescore after the report it rescored. */
export const inOrder = (reports: ReadonlyArray<HistoryReport>) =>
  reports.toSorted((a, b) => a.date.localeCompare(b.date) || a.seq - b.seq);

/**
 * One point a date: the date's newest report, a rescore over the measure it rescored, so a point
 * is on the newest scale the store has for that date.
 */
export const pointsOf = (reports: ReadonlyArray<HistoryReport>) => [
  ...new Map(inOrder(reports).map((report) => [report.date, report])).values(),
];

/** Whole days from one date to another. */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);

/**
 * The first measured date against the latest, by PR wait p50: the days between, the minutes a PR
 * waits less (more, below 0), and how many times faster or slower, to one decimal; under 1.1×
 * either way, about the same. None with fewer than two dates, or a date without a wait.
 */
export type BeforeAfter = {
  readonly before: HistoryReport;
  readonly after: HistoryReport;
  readonly days: number;
  readonly saved: number;
} & ({ readonly kind: 'faster' | 'slower'; readonly times: string } | { readonly kind: 'same' });

/** The before and after, or none with fewer than two dates or a date without a wait. */
export const beforeAfterOf = (reports: ReadonlyArray<HistoryReport>): BeforeAfter | undefined => {
  const points = pointsOf(reports);
  const before = points[0];
  const after = points.at(-1);
  if (points.length < 2 || before === undefined || after === undefined) return undefined;

  const was = before.waitP50;
  const now = after.waitP50;
  if (was === null || now === null || was <= 0 || now <= 0) return undefined;

  const shared = { before, after, days: daysBetween(before.date, after.date), saved: was - now };
  const times = Math.max(was, now) / Math.min(was, now);
  if (times < ABOUT_THE_SAME) return { ...shared, kind: 'same' };

  return { ...shared, kind: was > now ? 'faster' : 'slower', times: times.toFixed(1) };
};

/** A signed change to one decimal, or whole: "+5", "−0.1". */
const signed = (change: number, decimals: number) => {
  const shown = Math.round(Math.abs(change) * 10 ** decimals) / 10 ** decimals;

  return `${change < 0 ? '−' : '+'}${shown}`;
};

/**
 * What each report changed, against the report before it: the first, the first check; a rescore,
 * its old score and new, on the scorer's current scale; a later check, its score's and PR wait's
 * moves, or no change.
 */
export const changesOf = (reports: ReadonlyArray<HistoryReport>) => {
  const ordered = inOrder(reports);

  return ordered.map((report, i) => {
    const previous = ordered[i - 1];
    if (previous === undefined) return { report, change: 'First check' };

    if (report.rescoredFrom !== null)
      return {
        report,
        change:
          report.scoreWas === report.score
            ? `Rescored by a newer scorer: still ${report.score ?? 'unscored'}`
            : `Rescored by a newer scorer, from ${report.scoreWas ?? '–'} to ${report.score ?? '–'}`,
      };

    const moves = [
      report.score !== null && previous.score !== null && report.score !== previous.score
        ? `score ${signed(report.score - previous.score, 0)}`
        : undefined,
      report.waitP50 !== null &&
      previous.waitP50 !== null &&
      Math.abs(report.waitP50 - previous.waitP50) >= 0.05
        ? `PR wait p50 ${signed(report.waitP50 - previous.waitP50, 1)} min`
        : undefined,
    ].flatMap((move) => (move === undefined ? [] : [move]));
    const words = moves.join(', ');

    return {
      report,
      change: moves.length === 0 ? 'Checked again: no change' : `Checked again: ${words}`,
    };
  });
};

/** A chart's scale: where a value sits from 0 at its foot to 1 at its top, and its ticks. */
export interface Scale {
  readonly top: number;
  readonly ticks: ReadonlyArray<number>;
}

/** Steps a minutes axis's ticks can take, the first that gives at most 4 ticks winning. */
const STEPS = [0.5, 1, 2, 5, 10, 15, 20, 30, 60, 120];

/** A minutes axis from 0 up to a round tick at or above the longest wait. */
export const minutesScale = (waits: ReadonlyArray<number>): Scale => {
  const most = Math.max(1, ...waits);
  const step = STEPS.find((each) => most / each <= 4) ?? Math.ceil(most / 4);
  const top = Math.ceil(most / step) * step;

  return { top, ticks: Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step) };
};

/** Where each date sits along a chart, from 0 at the first date to 1 at the last. */
export const datePlaces = (dates: ReadonlyArray<string>) => {
  const first = dates[0];
  const last = dates.at(-1);
  const span = first === undefined || last === undefined ? 0 : daysBetween(first, last);

  return dates.map((date) =>
    span === 0 || first === undefined ? 0.5 : daysBetween(first, date) / span,
  );
};
