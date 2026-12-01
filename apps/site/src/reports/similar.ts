import type { Peer, PeerRow, Stack, StoredReport } from './report';

/** How many similar repos the table shows, and the plot labels. */
export const SIMILAR = 10;

/** A language takes part in a repo's mix from this share, in percent: under it, it's a stray file. */
export const LANGUAGE_SHARE = 10;

/** What a stack item in common takes off a repo's distance, and the most all of them can. */
export const STACK_STEP = 0.1;

export const STACK_MOST = 1;

/** What sharing no language adds to a repo's distance: as far as e times the lines. */
export const NO_LANGUAGE = 1;

/** What an unknown PR traffic adds to a repo's distance. */
export const NO_TRAFFIC = 1;

/**
 * What a stack is built with, as names to compare, in the order its chips show: workspace tools,
 * package managers, test runners, lint and format, then libraries.
 */
export const stackNames = (stack: Stack | null | undefined): ReadonlyArray<string> => [
  ...new Set([
    ...(stack?.workspace?.tools ?? []),
    ...(stack?.workspace?.packageManagers ?? []),
    ...(stack?.testRunners ?? []),
    ...(stack?.lintFormat ?? []),
    ...(stack?.libraries ?? []).map((library) => library.name),
  ]),
];

/** What `theirs` shares with `ours`, in `ours`' order. */
export const sharedStack = (ours: ReadonlyArray<string>, theirs: ReadonlyArray<string>) => {
  const them = new Set(theirs);

  return ours.filter((name) => them.has(name));
};

/** A mix's languages that take part in it, its largest always among them. */
const languagesOf = (languages: ReadonlyArray<readonly [string, number]>) =>
  languages.flatMap(([name, share], index) =>
    index === 0 || share >= LANGUAGE_SHARE ? [name] : [],
  );

/** How far apart two counts are, as the log of their ratio, or undefined where either isn't one. */
const apart = (a: number | null, b: number) =>
  a === null || a <= 0 || b <= 0 ? undefined : Math.abs(Math.log(a / b));

/**
 * How far a peer is from the report, smaller nearer: lines of code and PR traffic, each as the log
 * of their ratio, then one more where they share no main language, less a tenth for each stack
 * item in common.
 */
const distanceOf = (
  row: PeerRow,
  shared: number,
  report: StoredReport,
  ourLanguages: ReadonlySet<string>,
) => {
  const theirLanguages = [
    ...(row.language === null ? [] : [row.language]),
    ...languagesOf(row.stack.languages ?? []),
  ];
  const overlaps = theirLanguages.some((name) => ourLanguages.has(name));

  return (
    (apart(row.lines, report.profile.linesOfCode) ?? 0) +
    (apart(row.headsPerWeek, report.headsPerWeek) ?? NO_TRAFFIC) +
    (overlaps ? 0 : NO_LANGUAGE) -
    Math.min(STACK_MOST, shared * STACK_STEP)
  );
};

/**
 * The scored repos of the report's size, nearest first: in lines of code and PR traffic, sharing a
 * main language, then with the most stack in common, each with what its stack shares with the
 * report's. Every one comes back, so the plot can draw the rest faint: the first `SIMILAR` are the
 * similar repos. A repo with no lines counted is left out, since nothing places it.
 */
export const similarOf = (
  report: StoredReport,
  rows: ReadonlyArray<PeerRow>,
): ReadonlyArray<Peer> => {
  const ours = stackNames(report.stack);
  const ourLanguages = new Set(languagesOf(report.profile.languages));

  return rows
    .flatMap((row) => {
      if (row.lines === null || row.lines <= 0) return [];

      const shared = sharedStack(ours, stackNames(row.stack));

      return [{ row, shared, distance: distanceOf(row, shared.length, report, ourLanguages) }];
    })
    .toSorted((a, b) => a.distance - b.distance || a.row.repo.localeCompare(b.row.repo))
    .map(({ row, shared }) => ({
      repo: row.repo,
      lines: row.lines,
      language: row.language,
      waitP50: row.waitP50,
      minutesPerMergedPr: row.minutesPerMergedPr,
      usdPerMergedPr: row.usdPerMergedPr,
      score: row.score,
      shared,
    }));
};
