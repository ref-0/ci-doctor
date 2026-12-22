import type { Inks } from '../kit/inks';
import type { Spot } from '../kit/physics';
import {
  apart,
  bake,
  box,
  cylinder,
  groupOf,
  lampOf,
  light,
  type Materials,
  part,
  rounded,
  ventOf,
} from '../kit/parts';
import { hatchArt, plateOf } from './hatch-art';
import { terminalPanel } from './terminal-panel';
import { crateSize } from './things-model';

interface WaitingBuild {
  readonly hash: string;
  readonly body: { readonly position: { readonly y: number; readonly z: number } };
}

interface HopperPlace extends Spot {
  readonly third: number;
}

/** Open at the back for the incoming roller bed. The two sliding reader heads
 * bracket a selected build on its way up the magazine. */
export const hopperModel = (
  m: Materials,
  inks: Inks,
  anisotropy: number,
  hopper: HopperPlace,
  top: number,
) => {
  const art = hatchArt(m, inks, anisotropy);
  const panel = terminalPanel(m, inks, anisotropy, 0.418, 0.12);
  panel.group.position.set(0, 0.168, 0.314);
  const height = hopper.third + crateSize / 2 + 0.029;
  const cage = 0.247;
  const lamp = lampOf();
  const lift = apart(
    bake(
      groupOf(
        [
          part(rounded(0.455, 0.035, 0.459, 0.01), m.aluminium, [0, -0.02, 0]),
          part(plateOf(0.424, 0.416, 'tread'), art, [0, -0.001, 0]),
          part(cylinder(0.05, 0.05, 0.28, 16), m.chrome, [0, -0.17, 0]),
        ],
        [0, top, 0],
      ),
    ),
  );
  const rail = apart(
    bake(
      groupOf(
        [-1, 1].flatMap((side) => [
          part(rounded(0.083, 0.095, 0.038, 0.008), m.graphite, [side * cage, 0, 0.282]),
          part(box(0.068, 0.034, 0.015), lamp, [side * (cage - 0.012), 0, 0.306]),
          part(rounded(0.044, 0.115, 0.05, 0.009), m.steel, [side * 0.271, 0, 0.246]),
        ]),
      ),
    ),
  );
  const group = groupOf(
    [
      part(rounded(0.628, top - 0.024, 0.624, 0.032), m.graphite, [0, top / 2, 0]),
      part(rounded(0.652, 0.061, 0.643, 0.019), m.steel, [0, 0.042, 0]),
      part(rounded(0.657, 0.031, 0.648, 0.008), m.rubber, [0, 0.019, 0]),
      part(rounded(0.646, 0.055, 0.649, 0.016), m.aluminium, [0, top - 0.046, 0]),
      part(plateOf(0.62, 0.04, 'band'), art, [0, top - 0.046, 0.326], [Math.PI / 2, 0, 0]),
      part(rounded(0.55, 0.062, 0.065, 0.01), m.graphite, [0, height, cage]),
      part(box(0.39, 0.016, 0.009), lamp, [0, height, 0.282]),
      panel.group,
      lift,
      rail,
    ],
    [hopper.x, 0, hopper.z],
  );

  for (const side of [-1, 1]) {
    const x = side * cage;
    const yaw = (side * Math.PI) / 2;
    group.add(
      part(rounded(0.022, 0.152, 0.016, 0.006), m.trim, [side * 0.269, 0.167, 0.31]),
      part(rounded(0.014, 0.18, 0.468, 0.005), m.steel, [side * 0.315, 0.161, 0]),
      groupOf([ventOf(m, 0.379, 0.127, 6)], [side * 0.323, 0.16, 0], [0, yaw, 0]),
      part(rounded(0.05, 0.036, 0.519, 0.007), m.steel, [x, height, 0]),
      part(rounded(0.055, 0.035, 0.511, 0.008), m.graphite, [x, top + crateSize + 0.006, 0]),
      part(
        plateOf(0.411, 0.026, 'band'),
        art,
        [side * (cage + 0.029), top + crateSize + 0.006, 0],
        [Math.PI / 2, 0, -yaw],
      ),
      part(cylinder(0.01, 0.01, height - top, 10), m.copper, [
        side * 0.285,
        (height + top) / 2,
        cage,
      ]),
      part(box(0.007, height - top, 0.006), m.trim, [x, (height + top) / 2, cage + 0.021]),
    );

    for (const end of [-1, 1]) {
      const z = end * cage;
      group.add(
        part(rounded(0.04, height - top, 0.04, 0.008), m.aluminium, [x, (height + top) / 2, z]),
        part(rounded(0.076, 0.113, 0.073, 0.011), m.steel, [x, top + 0.038, z]),
        part(rounded(0.076, 0.073, 0.072, 0.012), m.graphite, [x, height, z]),
        part(cylinder(0.026, 0.024, 0.012, 8), m.copper, [x, height + 0.038, z]),
        part(cylinder(0.012, 0.013, 0.012, 6), m.steel, [x, height + 0.046, z]),
      );
    }
  }

  let selected: string | undefined;
  let hold = 0;
  const poke = (stack: ReadonlyArray<WaitingBuild>) => {
    const at = stack.findIndex((build) => build.hash === selected);
    selected = stack[at + 1]?.hash ?? stack[0]?.hash;
    hold = 2.65;
  };

  const show = (stack: ReadonlyArray<WaitingBuild>, seconds: number, still: boolean) => {
    hold = Math.max(0, hold - seconds);

    if (hold === 0) selected = undefined;
    const level = selected === undefined ? -1 : stack.findIndex((each) => each.hash === selected);
    const build = stack[level] ?? stack[0];
    const rising = stack.some((crate) => Math.abs(crate.body.position.z - hopper.z) > 0.05);
    const focus = hold > 0;
    const colour = focus ? '#ffcb58' : rising ? inks.attention : '#72e4e7';
    const at = Math.max(top + 0.09, Math.min(height - 0.079, build?.body.position.y ?? top + 0.09));
    rail.position.y += (at - rail.position.y) * (still ? 1 : 1 - Math.exp(-seconds * 13));
    lift.position.y = top + Math.max(0, stack.length - 1) * 0.004;
    light(lamp, colour, focus ? 1.42 : 0.58);
    const count = stack.length;
    if (focus && build !== undefined)
      panel.write(
        `#${Math.max(0, level) + 1}`,
        build.hash,
        colour,
        (Math.max(0, level) + 1) / count,
      );
    else
      panel.write('IN', count ? `${count} PR${count > 1 ? 's' : ''}` : 'READY', colour, count / 3);
  };

  return { group, poke, show };
};
