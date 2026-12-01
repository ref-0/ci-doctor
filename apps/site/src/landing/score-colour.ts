/**
 * A score's colour, ported from the score site's `colour.ts`, its one definition: red under the D
 * boundary, a quick turn through orange across D and C, green from B. Built in OKLCH and kept
 * inside sRGB at 92% of the gamut's chroma, so every step is as vivid as screens show. Agreed
 * 18 Nov. The number always goes with it.
 */
type Stop = readonly [score: number, lightness: number, hue: number];

const stops: Record<'dark' | 'light', readonly Stop[]> = {
  dark: [
    [0, 0.68, 29],
    [45, 0.68, 29],
    [62, 0.74, 58],
    [75, 0.74, 145],
    [100, 0.72, 152],
  ],
  light: [
    [0, 0.5, 29],
    [45, 0.5, 29],
    [62, 0.52, 50],
    [75, 0.5, 145],
    [100, 0.48, 152],
  ],
};

/** OKLCH to linear sRGB. */
const toLinear = (l: number, c: number, h: number) => {
  const a = c * Math.cos((h * Math.PI) / 180);
  const b = c * Math.sin((h * Math.PI) / 180);
  const l1 = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m1 = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s1 = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;

  return [
    4.0767416621 * l1 - 3.3077115913 * m1 + 0.2309699292 * s1,
    -1.2684380046 * l1 + 2.6097574011 * m1 - 0.3413193965 * s1,
    -0.0041960863 * l1 - 0.7034186147 * m1 + 1.707614701 * s1,
  ];
};

/** The most chroma a lightness and hue can take inside sRGB, by bisection. */
const maxChroma = (l: number, h: number) => {
  let lo = 0;
  let hi = 0.4;

  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (toLinear(l, mid, h).every((v) => v >= -1e-4 && v <= 1 + 1e-4)) lo = mid;
    else hi = mid;
  }

  return lo;
};

const encode = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

const hex = (v: number) =>
  Math.round(Math.min(1, Math.max(0, encode(v))) * 255)
    .toString(16)
    .padStart(2, '0');

/** A score's colour on a dark or a light ground, as `#rrggbb`. */
export const scoreColour = (score: number, ground: 'dark' | 'light'): string => {
  const ramp = stops[ground];
  const s = Math.min(100, Math.max(0, score));
  const i = Math.max(
    1,
    ramp.findIndex(([at]) => at >= s),
  );
  const [a, la, ha] = ramp[i - 1]!;
  const [b, lb, hb] = ramp[i]!;

  const t = b === a ? 0 : (s - a) / (b - a);
  const l = la + (lb - la) * t;
  const h = ha + (hb - ha) * t;

  return `#${toLinear(l, maxChroma(l, h) * 0.92, h)
    .map(hex)
    .join('')}`;
};
