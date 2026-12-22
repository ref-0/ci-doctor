import { InputGroup } from '@ref0/ui';
import { cn } from '@ref0/ui/lib';
import { useState } from 'react';

import { repoOf } from './repo-input';

interface RepoFieldProps {
  readonly className?: string;
}

/**
 * Score your repo's field, on the Scores page: a visitor types or pastes a GitHub repo, as
 * owner/repo or its URL, and Check, in ink, opens its report. Anything that names no repo says what to type
 * instead.
 */
export function RepoField({ className }: RepoFieldProps = {}) {
  const [typed, setTyped] = useState('');
  const [wrong, setWrong] = useState(false);

  return (
    <form
      className={cn('w-full max-w-[32rem]', className)}
      onSubmit={(event) => {
        event.preventDefault();
        const repo = repoOf(typed);
        setWrong(repo === undefined);

        if (repo !== undefined) window.location.assign(`/${repo}`);
      }}
    >
      <InputGroup
        size="lg"
        error={
          wrong
            ? { message: 'Enter a repo as owner/repo (for example, honojs/hono).', match: true }
            : undefined
        }
      >
        <InputGroup.Input
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
            setWrong(false);
          }}
          placeholder="owner/repo"
          aria-label="GitHub repo"
          autoComplete="off"
          spellCheck={false}
        />
        <InputGroup.Button
          type="submit"
          variant="default"
          className="bg-foreground text-background hover:bg-foreground/85"
        >
          Check
        </InputGroup.Button>
      </InputGroup>
    </form>
  );
}
