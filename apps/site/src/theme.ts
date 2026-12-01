/**
 * What a visitor can pick for the site's theme: the system's, or light or dark whatever the system
 * says. The pick is kept in their browser; the page sets `data-theme` on `<html>` from it before it
 * paints, and the header's menu changes it.
 */
export type ThemeChoice = 'system' | 'light' | 'dark';

/** Where a visitor's pick is kept, in their browser's local storage. */
export const themeKey = 'theme';

/** A kept value as a pick: light or dark as kept, anything else the system's. */
export const choiceOf = (kept: string | null): ThemeChoice =>
  kept === 'light' || kept === 'dark' ? kept : 'system';

/** The theme a pick draws: its own, or the system's for `system`. */
export const themeOf = (choice: ThemeChoice, systemDark: boolean): 'light' | 'dark' =>
  choice === 'system' ? (systemDark ? 'dark' : 'light') : choice;

/**
 * The head's script, run before the page paints so nothing flashes: the kept pick, or the
 * system's theme where none is kept or storage can't be read. It repeats `choiceOf` and `themeOf`
 * as plain script, since it runs before any module loads.
 */
export const themeScript = `(() => {
  let kept = null;
  try { kept = localStorage.getItem('${themeKey}'); } catch {}
  const dark = kept === 'dark' || (kept !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
})();`;
