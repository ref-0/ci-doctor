import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@ref0/ui';
import { DarkThemeIcon, LightThemeIcon, SystemThemeIcon } from '@ref0/ui/icons';
import { useEffect, useState } from 'react';

import { choiceOf, type ThemeChoice, themeKey, themeOf } from './theme';

const dark = '(prefers-color-scheme: dark)';

/** The picks, in the menu's order, each with its mark. */
const choices = [
  { value: 'system', words: 'System', Mark: SystemThemeIcon },
  { value: 'light', words: 'Light', Mark: LightThemeIcon },
  { value: 'dark', words: 'Dark', Mark: DarkThemeIcon },
] as const;

/** Sets the page's theme from a pick. */
function draw(choice: ThemeChoice) {
  document.documentElement.dataset.theme = themeOf(choice, matchMedia(dark).matches);
}

/**
 * Keeps a pick in the visitor's browser, or forgets it for the system's, and says whether it could:
 * where storage is blocked, the pick lasts this page.
 */
function keep(choice: ThemeChoice): boolean {
  try {
    if (choice === 'system') localStorage.removeItem(themeKey);
    else localStorage.setItem(themeKey, choice);

    return true;
  } catch {
    return false;
  }
}

/** The visitor's kept pick, or the system's where none is kept or storage is blocked. */
function kept(): ThemeChoice {
  try {
    return choiceOf(localStorage.getItem(themeKey));
  } catch {
    return 'system';
  }
}

/**
 * The header's theme menu: a button showing the theme the page draws, a sun or a moon, from
 * `data-theme` so it's right before React runs, opening System, Light and Dark. A pick draws at
 * once and is kept; on System the page follows the system as it changes.
 */
export function ThemeMenu() {
  const [choice, setChoice] = useState<ThemeChoice>('system');

  useEffect(() => setChoice(kept()), []);

  useEffect(() => {
    if (choice !== 'system') return;

    const media = matchMedia(dark);
    const follow = () => draw('system');
    media.addEventListener('change', follow);

    return () => media.removeEventListener('change', follow);
  }, [choice]);

  const pick = (value: ThemeChoice) => {
    setChoice(value);
    keep(value);
    draw(value);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label="Theme"
            className="text-muted-foreground hover:text-foreground"
          />
        }
      >
        <LightThemeIcon className="in-data-[theme=dark]:hidden" />
        <DarkThemeIcon className="hidden in-data-[theme=dark]:block" />
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label="Theme" align="end">
        <DropdownMenuRadioGroup
          value={choice}
          onValueChange={(value: string) => pick(choiceOf(value))}
        >
          {choices.map(({ value, words, Mark }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Mark /> {words}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
