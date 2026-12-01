import type { StoredReport } from './report';

/** A day as people read it, in UTC: "19 Nov 2026". */
export const dayWords = (day: Date) =>
  day.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** What the site takes for a GitHub login from a submitted file: letters, digits and hyphens, 39 at most. */
const LOGIN = /^[A-Za-z0-9-]{1,39}$/;

/** Who submitted a report, by their GitHub login, and the day, in words and as its time. */
export interface Submitted {
  readonly by: string;
  readonly at: string;
  readonly on: string;
}

/**
 * Who sent the report with `ci-doctor --submit`, and when, from the report's own file; undefined
 * for a report the site measured itself, or one whose login or time isn't one.
 */
export const submittedOf = ({ submitted }: StoredReport): Submitted | undefined => {
  const by = submitted?.by;
  const at = submitted?.at;
  if (by === undefined || !LOGIN.test(by) || at === undefined) return undefined;

  const time = Date.parse(at);
  if (!Number.isFinite(time)) return undefined;

  return { by, at, on: dayWords(new Date(time)) };
};

/** A submitted report's line: "Submitted by @pip on 24 Nov 2026. ci-doctor didn't measure this one itself." */
export const submittedLine = ({ by, on }: Submitted) =>
  `Submitted by @${by} on ${on}. ci-doctor didn't measure this one itself.`;
