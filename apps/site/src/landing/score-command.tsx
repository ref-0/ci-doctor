import {
  CopyMark,
  InputGroup,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ref0/ui';
import { useCopyFeedback } from '@ref0/ui/hooks';
import { writeClipboard } from '@ref0/ui/lib';

import { PromptBlock } from '../prompt-block';
import { Picker, useKeptPick } from './picker';
import {
  defaultPackageManager,
  type PackageManager,
  packageManagerNamed,
  packageManagers,
  scoreCommands,
} from './quickstart';

/** One package manager's mark and name, in the list and in the trigger. */
function managerName(manager: PackageManager) {
  const { name, mark: Mark } = scoreCommands[manager];

  return (
    <>
      <Mark />
      {name}
    </>
  );
}

/**
 * The command that scores a repo on the visitor's machine, as one row shaped like the repo field
 * beside it: the package manager to pick at its left, the command, read-only and selected whole
 * on focus, and Copy, in ink as Check is, at its right, its mark the green tick every copy draws
 * in, for 1.5 s. The field's ring shows only while the command has focus, not the picker. The server and
 * a first visit show npm's; a pick is kept as the agent's is.
 */
export function ScoreCommand() {
  const [manager, pick] = useKeptPick(
    'ci-doctor.package-manager',
    defaultPackageManager,
    packageManagerNamed,
  );
  const { command } = scoreCommands[manager];
  const { copied, runCopy } = useCopyFeedback(1500);

  return (
    <>
      <InputGroup
        size="lg"
        className="w-full max-w-[32rem] cursor-default [&>[data-slot=input-group-container-zone]:not(:has(input:focus))]:border-border"
      >
        <InputGroup.Addon>
          <Select<PackageManager> value={manager} onValueChange={pick}>
            <SelectTrigger
              size="sm"
              aria-label="Package manager"
              className="text-foreground inset-ring-0"
            >
              <SelectValue className="gap-1.5">
                {(each: PackageManager) => managerName(each)}
              </SelectValue>
            </SelectTrigger>
            <SelectContent aria-label="Package managers" align="start">
              {packageManagers.map((each) => (
                <SelectItem key={each} value={each}>
                  {managerName(each)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </InputGroup.Addon>
        <InputGroup.Input
          readOnly
          value={command}
          aria-label="Command"
          className="font-mono text-mono-s"
          onFocus={(event) => event.currentTarget.select()}
        />
        <InputGroup.Button
          variant="default"
          aria-label="Copy command"
          className="bg-foreground text-background hover:bg-foreground/85"
          onClick={() =>
            void runCopy(
              () => writeClipboard(command),
              (error) => console.warn('Copy failed', error),
            )
          }
        >
          <CopyMark copied={copied} aria-hidden="true" />
        </InputGroup.Button>
      </InputGroup>
      <span className="sr-only" aria-live="polite">
        {copied ? 'Copied' : ''}
      </span>
    </>
  );
}

/**
 * The same command as a terminal block, as the Quickstart's prompt is drawn: a bar naming it, with
 * the package manager to pick and Copy, over the command in mono. The pick is the one `ScoreCommand`
 * keeps, so it's the same on every page.
 */
export function ScoreBlock() {
  const [manager, pick] = useKeptPick(
    'ci-doctor.package-manager',
    defaultPackageManager,
    packageManagerNamed,
  );

  return (
    <PromptBlock
      prompt={scoreCommands[manager].command}
      name="Terminal"
      copyLabel="Copy command"
      picker={
        <Picker
          label="Package manager"
          listLabel="Package managers"
          value={manager}
          options={packageManagers}
          onPick={pick}
          named={managerName}
        />
      }
    />
  );
}
