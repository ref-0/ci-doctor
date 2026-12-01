import { origin } from '../site';
import { costLines } from './cost';
import { ciReport, gradeOf, movesWords, type Standing, type StoredReport } from './report';
import { measuredLine, minutesWords, repoLine, standingWords } from './report-words';
import { submittedLine, submittedOf } from './submitted';
import { repoFacts, stackFacts } from './repo-facts';
import { partsOf, practicesOf } from './score-parts';

/** A table cell's text, its pipes escaped so they don't end the cell. */
const cell = (text: string) => text.replaceAll('|', '\\|');

/** Who sent a submitted report, and when, as a paragraph; nothing for one the site measured. */
const submittedLines = (report: StoredReport) => {
  const submitted = submittedOf(report);

  return submitted === undefined ? [] : [submittedLine(submitted), ''];
};

/** The score's lines: the score and grade, the wait and its standing; or why it isn't scored. */
const scoreLines = (report: StoredReport, standing: Standing) => {
  if (report.score === null) return [`**Not scored:** ${report.unscored ?? 'too little history'}.`];

  const stands = standingWords(standing, report.size);

  return [
    `**Score ${report.score}/100, grade ${gradeOf(report.score)}.**`,
    ...(report.wait.p50 === null
      ? []
      : [
          `A PR waits ${minutesWords(report.wait.p50)} for CI${stands === undefined ? '' : `, ${stands}`}.`,
        ]),
  ];
};

/** How the score adds up, as a table a part's measures a row each. */
const breakdownLines = (report: StoredReport) => [
  '## How the score adds up',
  '',
  '| Part | Measure | Points | Weight | What it measured |',
  '| --- | --- | --- | --- | --- |',
  ...partsOf(report).flatMap((part) =>
    part.measures.map(
      (measure) =>
        `| ${part.name} ${part.score ?? '–'} | ${measure.name} | ${measure.points ?? '–'} | ${
          measure.points === null ? '–' : `${Math.round(measure.weight * 10) / 10}%`
        } | ${cell(measure.fact)} |`,
    ),
  ),
];

/** What the repo's CI does and doesn't, as two lists. */
const practiceLines = (report: StoredReport) => {
  const found = practicesOf(report.practices);
  if (found === undefined) return [];

  return [
    '## What its CI does',
    '',
    `In place: ${found.inPlace.map((practice) => practice.name).join(', ') || 'none found'}.`,
    '',
    `Missing: ${found.missing.map((practice) => (practice.guide === undefined ? practice.name : `[${practice.name}](${practice.guide})`)).join(', ') || 'none'}.`,
  ];
};

/** What to fix first, numbered, each linked to the guide, then the notes. */
const fixLines = (report: StoredReport) => [
  '## Fix first',
  '',
  ...(report.fixes.length === 0
    ? ['Nothing in the run data points at a fix.']
    : report.fixes.map(
        (fix, i) =>
          `${i + 1}. ${fix.text}. [How](${fix.guide})${movesWords(fix) === '' ? '' : ` (${movesWords(fix)})`}`,
      )),
  ...(report.notes ?? []).flatMap((note) => ['', `Note: ${note.text}. [How](${note.guide})`]),
];

/** A panel's facts as a list, a fact a line. */
const factLines = (
  title: string,
  facts: ReadonlyArray<{ readonly name: string; readonly value: string; readonly note?: string }>,
) =>
  facts.length === 0
    ? []
    : [
        `## ${title}`,
        '',
        ...facts.map(
          ({ name, value, note }) => `- ${name}: ${value}${note === undefined ? '' : ` (${note})`}`,
        ),
      ];

/** The slowest test files, a file a line, with its time. */
const testLines = (report: StoredReport) =>
  report.tests === undefined || report.tests === null || report.tests.top.length === 0
    ? []
    : [
        '## Slowest tests',
        '',
        ...report.tests.top.map(
          (test) => `- \`${test.file}\`: ${Math.round(test.sec * 10) / 10} s`,
        ),
      ];

/**
 * A repo's report as Markdown, for agents and for pasting: what its page says, in its order, with
 * the `<ci-report>` block the prompt hands an agent, and every link a full address.
 */
export const reportMarkdown = (report: StoredReport, standing: Standing) =>
  [
    `# ${report.repo}'s CI score`,
    '',
    `${repoLine(report)}. ${measuredLine(report)}. ${origin}/${report.repo}`,
    '',
    ...submittedLines(report),
    ...scoreLines(report, standing),
    ...(report.score === null ? [] : ['', ...breakdownLines(report)]),
    ...['', ...practiceLines(report)],
    '',
    ...fixLines(report),
    ...['', ...costLines(report)],
    ...['', ...factLines('Repo', repoFacts(report))],
    ...['', ...factLines('The stack', stackFacts(report))],
    ...['', ...testLines(report)],
    ...(report.score === null ? [] : ['', '## For your agent', '', '```', ciReport(report), '```']),
    '',
    `The report as JSON: ${origin}/${report.repo}.json`,
    '',
  ]
    .join('\n')
    .replaceAll(/\n{3,}/g, '\n\n');
