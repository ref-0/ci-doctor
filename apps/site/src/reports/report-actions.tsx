import {
  Button,
  CopyButton,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLinkItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@ref0/ui';
import { useCopyFeedback } from '@ref0/ui/hooks';
import { ArrowOutIcon, ChevronDownIcon, CopyIcon, ModelMark } from '@ref0/ui/icons';
import { writeClipboard } from '@ref0/ui/lib';
import { useState } from 'react';

import { origin } from '../site';
import type { Standing, StoredReport } from './report';
import { reportMarkdown } from './report-markdown';
import { minutesWords, standingWords } from './report-words';
import { stickerEmoji, stickerOf } from './sticker';

/** How long a menu's trigger says what it just copied. */
const SAID_FOR_MS = 1500;

/**
 * The trigger's words for a moment after a menu item copies, then its own again: the latest copy's
 * words, for as long as `useCopyFeedback` shows its success.
 */
function useSaid() {
  const { copied, runCopy } = useCopyFeedback(SAID_FOR_MS);
  const [words, setWords] = useState<string | undefined>(undefined);
  const copy = (text: string, said: string) => {
    setWords(said);
    void runCopy(() => writeClipboard(text));
  };

  return { said: copied ? words : undefined, copy };
}

/**
 * The post the Share menu fills in for X, as the card words it: "My CI scores 97/100 🔥 PR checks
 * in 3.3 minutes, faster than 98% of large repos. How's yours?"
 */
export const postWords = (report: StoredReport, standing: Standing) => {
  if (report.score === null) return `ci-doctor measured ${report.repo}'s CI.`;

  const stands = standingWords(standing, report.size);
  const wait =
    report.wait.p50 === null
      ? ''
      : ` PR checks in ${minutesWords(report.wait.p50)}${stands === undefined ? '' : `, ${stands}`}.`;

  return `My CI scores ${report.score}/100 ${stickerEmoji[stickerOf(report.score)]}${wait} How's yours?`;
};

/** The README badge's Markdown, linking to the report. */
export const badgeMarkdown = (repo: string) =>
  `[![CI score](${origin}/badge/${repo}.svg)](${origin}/${repo})`;

/** What Claude or ChatGPT is asked when the report opens in it. */
const askWords = (repo: string) =>
  `Read ${origin}/${repo}.md, ci-doctor's report on ${repo}'s CI, and help me fix what it says to fix first.`;

/**
 * Copy page, a split button: the page as Markdown at one press, and in its menu, the report as
 * JSON, its Markdown address, and the report opened in Claude or ChatGPT.
 */
function CopyPage({
  report,
  standing,
}: {
  readonly report: StoredReport;
  readonly standing: Standing;
}) {
  const { said, copy } = useSaid();
  const ask = encodeURIComponent(askWords(report.repo));

  return (
    <div className="flex">
      <CopyButton
        value={reportMarkdown(report, standing)}
        label="Copy page as Markdown"
        variant="outline"
        size="default"
        className="rounded-r-none"
      >
        {said ?? 'Copy page'}
      </CopyButton>
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="outline"
              size="icon"
              aria-label="More ways to copy the page"
              className="-ml-px rounded-l-none"
            />
          }
        >
          <ChevronDownIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent aria-label="Copy the page" align="end">
          <DropdownMenuItem
            onClick={() => copy(reportMarkdown(report, standing), 'Copied Markdown')}
          >
            <CopyIcon /> Copy as Markdown
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => copy(JSON.stringify(report, null, 2), 'Copied JSON')}>
            <CopyIcon /> Copy as JSON
          </DropdownMenuItem>
          <DropdownMenuLinkItem href={`/${report.repo}.md`}>
            <ArrowOutIcon /> View as Markdown
          </DropdownMenuLinkItem>
          <DropdownMenuSeparator />
          <DropdownMenuLinkItem
            href={`https://claude.ai/new?q=${ask}`}
            target="_blank"
            rel="noreferrer"
          >
            <ModelMark family="claude" /> Open in Claude
          </DropdownMenuLinkItem>
          <DropdownMenuLinkItem
            href={`https://chatgpt.com/?q=${ask}`}
            target="_blank"
            rel="noreferrer"
          >
            <ModelMark family="gpt" /> Open in ChatGPT
          </DropdownMenuLinkItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

/**
 * Share: a menu that posts the report on X or LinkedIn, copies its link, or copies the README
 * badge. The link alone unfurls as the report's card, so this only makes posting one press.
 */
function Share({
  report,
  standing,
}: {
  readonly report: StoredReport;
  readonly standing: Standing;
}) {
  const { said, copy } = useSaid();
  const url = `${origin}/${report.repo}`;
  const post = new URLSearchParams({ text: postWords(report, standing), url });

  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>
        {said ?? 'Share'}
        <ChevronDownIcon data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label="Share the report" align="end">
        <DropdownMenuLinkItem
          href={`https://x.com/intent/post?${post.toString()}`}
          target="_blank"
          rel="noreferrer"
        >
          <ArrowOutIcon /> Post on X
        </DropdownMenuLinkItem>
        <DropdownMenuLinkItem
          href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`}
          target="_blank"
          rel="noreferrer"
        >
          <ArrowOutIcon /> Share on LinkedIn
        </DropdownMenuLinkItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => copy(url, 'Copied link')}>
          <CopyIcon /> Copy link
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => copy(badgeMarkdown(report.repo), 'Copied badge')}>
          <CopyIcon /> Copy README badge
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The report's actions, on its title's row: Share, then Copy page. */
export function ReportActions({
  report,
  standing,
}: {
  readonly report: StoredReport;
  readonly standing: Standing;
}) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      <Share report={report} standing={standing} />
      <CopyPage report={report} standing={standing} />
    </div>
  );
}
