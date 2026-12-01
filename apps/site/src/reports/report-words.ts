import { countOf } from '@ref0/ui/lib';

import { linesWords, packagesWords, type Standing, type StoredReport } from './report';
import { dayWords } from './submitted';

/** Fewer repos of a size than this, and a standing among them says too little to show. */
export const FEWEST_TO_STAND_AMONG = 5;

/** Minutes in words, to one decimal under 100: "27.4 minutes", "1 minute". */
export const minutesWords = (minutes: number) => {
  const shown = minutes < 100 ? Math.round(minutes * 10) / 10 : Math.round(minutes);

  return `${shown} minute${shown === 1 ? '' : 's'}`;
};

/** Names as a list in words: "oxc and biome", "oxc, biome and ruff". */
export const listWords = (names: ReadonlyArray<string>) =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

/** A report's date as people read it: "19 Nov 2026". */
export const dateWords = (date: string) => dayWords(new Date(`${date}T00:00:00Z`));

/**
 * Where a repo's PR wait stands among the scored repos of its size: "faster than 61% of large
 * repos" once it waits less than half of them, "slower than 39%" otherwise, or nothing among too
 * few to say.
 */
export const standingWords = ({ slower, of }: Standing, size: StoredReport['size']) => {
  if (of < FEWEST_TO_STAND_AMONG) return undefined;

  const faster = slower / of;

  return faster >= 0.5
    ? `faster than ${Math.round(faster * 100)}% of ${size} repos`
    : `slower than ${Math.round((1 - faster) * 100)}% of ${size} repos`;
};

/**
 * The repo in one line: "2.7M lines · 274 npm packages, 73 crates · 158 PRs merged a week", without
 * the PRs where the scorer couldn't count them.
 */
export const repoLine = ({ profile }: StoredReport) =>
  [
    `${linesWords(profile.linesOfCode)} line${profile.linesOfCode === 1 ? '' : 's'}`,
    packagesWords(profile.packages),
    ...(profile.prsMergedPerWeek === null
      ? []
      : [`${countOf(profile.prsMergedPerWeek, 'PR', 'PRs')} merged a week`]),
  ].join(' · ');

/** A window of history in words: "2.3 days", or in whole hours under a day, "3 hours". */
export const windowWords = (days: number) =>
  days >= 1
    ? `${days} day${days === 1 ? '' : 's'}`
    : countOf(Math.max(1, Math.round(days * 24)), 'hour', 'hours');

/** What the numbers came from: "Measured 19 Nov 2026 from 1,000 PR runs over 2.3 days". */
export const measuredLine = ({ date, window }: StoredReport) =>
  `Measured ${dateWords(date)} from ${countOf(window.runs, 'PR run', 'PR runs')} over ${windowWords(window.days)}`;

/** The page's description for search and link previews: the score, the wait and its standing. */
export const reportDescription = (report: StoredReport, standing: Standing) => {
  if (report.score === null)
    return `${report.repo}'s CI isn't scored: ${report.unscored ?? 'too little history.'}`;

  const stands = standingWords(standing, report.size);
  const wait =
    report.wait.p50 === null
      ? ''
      : ` A PR waits ${minutesWords(report.wait.p50)} for CI${stands ? `, ${stands}` : ''}.`;

  return `${report.repo}'s CI scores ${report.score}/100.${wait} What to fix first, and a prompt for your coding agent.`;
};

/** The runs a report's numbers came from: "From 1,000 PR runs over 2.3 days". */
export const sampleLine = ({ window }: StoredReport) =>
  `From ${countOf(window.runs, 'PR run', 'PR runs')} over ${windowWords(window.days)}`;
