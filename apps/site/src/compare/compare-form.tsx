import {
  Button,
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@ref0/ui';
import { type FormEvent, useState } from 'react';

import { compareHref, MOST_COMPARED, swapped, typedRepo } from './compare';

/** Where the typed repo goes: added after the rest, or in place of the repo at a place. */
type Slot = 'add' | `${number}`;

interface CompareFormProps {
  readonly repos: ReadonlyArray<string>;
}

/**
 * Add a repo to the comparison, or swap one: a repo typed as `owner/name` or its GitHub address,
 * and where it goes, added while there's room for a third, or in place of one. Comparing opens the
 * new comparison's page; a repo already compared leaves it as it is, and anything else typed says
 * what it takes, beside the field.
 */
export function CompareForm({ repos }: CompareFormProps) {
  const room = repos.length < MOST_COMPARED;
  const [slot, setSlot] = useState<Slot>(room ? 'add' : `${repos.length - 1}`);
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<string | undefined>(undefined);
  const places = repos.map((_, i): Slot => `${i}`);
  const slots: ReadonlyArray<Slot> = room ? ['add', ...places] : places;
  const slotWords = (each: Slot) =>
    each === 'add' ? 'Add repo' : `Replace ${repos[Number(each)]}`;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const next = typedRepo(typed);

    if (next === undefined) {
      setError('Enter a repo as owner/repo (for example, pip/garden).');

      return;
    }

    const to = swapped(repos, next, slot === 'add' ? 'add' : Number(slot));

    if (to === repos) {
      setError(`${next} is already in this comparison.`);

      return;
    }

    window.location.assign(compareHref(to));
  };

  return (
    <form
      onSubmit={submit}
      className="flex flex-col gap-3 sm:flex-row sm:items-start"
      aria-label="Add or swap a repo"
    >
      <div className="min-w-0 sm:w-80">
        <Input
          name="repo"
          aria-label="Repo"
          placeholder="owner/repo"
          autoComplete="off"
          spellCheck={false}
          className="font-mono"
          error={error}
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
            setError(undefined);
          }}
        />
      </div>
      <Select<Slot> value={slot} onValueChange={(next) => next !== null && setSlot(next)}>
        <SelectTrigger aria-label="Position" className="sm:w-64">
          <SelectValue>{(each: Slot) => slotWords(each)}</SelectValue>
        </SelectTrigger>
        <SelectContent aria-label="Target slot">
          {slots.map((each) => (
            <SelectItem key={each} value={each}>
              {slotWords(each)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button type="submit" variant="outline">
        Compare
      </Button>
    </form>
  );
}
