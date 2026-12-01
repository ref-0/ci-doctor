/**
 * The colours the workshop draws with, read through the page's tokens as its dark theme sets
 * them: the workshop is one place whatever the theme, and only the time of day changes it.
 */
export interface Inks {
  readonly primary: string;
  readonly active: string;
  readonly done: string;
  readonly attention: string;
  readonly conflict: string;
  readonly merged: string;
  readonly sans: string;
  readonly mono: string;
}

/** A CSS colour as `rgb()`, which three.js and a canvas read where they can't read `oklch()`. */
const rgbOf = (color: string) => {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context === null) return color;

  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;

  return `rgb(${red ?? 0}, ${green ?? 0}, ${blue ?? 0})`;
};

/** Reads the workshop's inks from the page's tokens, under `host`, as the dark theme sets them. */
export const inksOf = (host: HTMLElement): Inks => {
  const probe = document.createElement('span');
  probe.dataset['theme'] = 'dark';
  host.appendChild(probe);
  const read = (token: string) => {
    probe.style.color = `var(${token})`;

    return rgbOf(getComputedStyle(probe).color);
  };

  const root = getComputedStyle(document.documentElement);
  const inks = {
    primary: read('--primary'),
    active: read('--color-active'),
    done: read('--color-done'),
    attention: read('--color-attention'),
    conflict: read('--color-conflict'),
    merged: read('--color-merged'),
    sans: root.getPropertyValue('--font-sans').trim() || 'sans-serif',
    mono: root.getPropertyValue('--font-mono').trim() || 'monospace',
  };
  probe.remove();

  return inks;
};

/** Whether it's night in the workshop: the page's theme set to dark, or left to a system that prefers dark. */
export const nightOf = () => {
  const theme = document.documentElement.dataset['theme'];

  return (
    theme === 'dark' || (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches)
  );
};
