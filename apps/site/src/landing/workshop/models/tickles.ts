import { Color } from 'three';

/** The same seven-tickle joke on the public shelf and on the workshop floor. */
const ticklish = { blows: 7, fizz: 4, within: 0.9, cools: 1.5, soot: 7 } as const;

const hot = new Color('#ff4a2e');

const sooty = new Color('#1b1a19');

/** Each robot keeps its own paint. Changing robots or pausing breaks the streak. */
export const ticklesOf = (shells: ReadonlyArray<Color>) => {
  const paints = shells.map((shell) => ({ shell, base: shell.clone(), heat: 0, soot: 0 }));
  let last = -1;
  let at = -Infinity;
  let count = 0;

  return {
    /** Heat from zero to one. At one the caller releases and launches the robot. */
    press: (id: number, now: number) => {
      const paint = paints[id];
      if (paint === undefined) return 0;

      count = last === id && now - at < ticklish.within ? count + 1 : 1;
      last = id;
      at = now;

      if (count < ticklish.fizz) return 0;

      if (count === ticklish.blows) {
        last = -1;
        paint.heat = 0;
        paint.soot = ticklish.soot;

        return 1;
      }

      paint.heat = (count - ticklish.fizz + 1) / (ticklish.blows - ticklish.fizz + 1);

      return paint.heat;
    },
    step: (id: number, now: number, seconds: number) => {
      const paint = paints[id];
      if (paint === undefined || (paint.heat === 0 && paint.soot === 0)) return;

      if (last !== id || now - at >= ticklish.within)
        paint.heat = Math.max(0, paint.heat - seconds / ticklish.cools);
      paint.soot = Math.max(0, paint.soot - seconds);
      paint.shell
        .copy(paint.base)
        .lerp(hot, paint.heat)
        .lerp(sooty, Math.min(1, paint.soot / 2));

      return paint;
    },
    wash: (id: number) => {
      const paint = paints[id];
      if (paint !== undefined) paint.soot = Math.min(paint.soot, 0.4);
    },
  };
};
