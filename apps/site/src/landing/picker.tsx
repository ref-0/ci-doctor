import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@ref0/ui';
import { type ReactNode, useEffect, useState } from 'react';

/**
 * A pick kept in `localStorage` under `key`. The server and a first visit show `fallback`; a return
 * visit shows the kept pick once the page hydrates. `named` reads a stored value, so one that names
 * no option, or storage that's blocked or throws, leaves `fallback`.
 */
export function useKeptPick<T extends string>(
  key: string,
  fallback: T,
  named: (value: string | null) => T | undefined,
) {
  const [picked, setPicked] = useState<T>(fallback);

  useEffect(() => {
    try {
      const kept = named(window.localStorage.getItem(key));
      if (kept !== undefined) setPicked(kept);
    } catch {
      // Storage is unavailable: the fallback stands.
    }
  }, [key, named]);

  const pick = (value: T | null) => {
    if (value === null) return;
    setPicked(value);

    try {
      window.localStorage.setItem(key, value);
    } catch {
      // Storage is unavailable: the pick lasts this visit only.
    }
  };

  return [picked, pick] as const;
}

interface PickerProps<T extends string> {
  /** What the trigger is, for a screen reader: "Agent". */
  readonly label: string;
  /** What the list is: "Agents". */
  readonly listLabel: string;
  readonly value: T;
  readonly options: ReadonlyArray<T>;
  readonly onPick: (value: T | null) => void;
  /** An option's mark and name. */
  readonly named: (value: T) => ReactNode;
}

/**
 * A prompt block's picker: a small Select at the bar's right, each option its mark and name, in the
 * list and in the trigger.
 */
export function Picker<T extends string>({
  label,
  listLabel,
  value,
  options,
  onPick,
  named,
}: PickerProps<T>) {
  return (
    <Select<T> value={value} onValueChange={onPick}>
      <SelectTrigger size="sm" aria-label={label}>
        <SelectValue className="gap-1.5">{(each: T) => named(each)}</SelectValue>
      </SelectTrigger>
      <SelectContent aria-label={listLabel} align="end">
        {options.map((each) => (
          <SelectItem key={each} value={each}>
            {named(each)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
