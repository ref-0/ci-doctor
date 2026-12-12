import { type Group, type Material, PlaneGeometry, RingGeometry } from 'three';

import type { Inks } from '../kit/inks';
import {
  bake,
  box,
  cylinder,
  groupOf,
  lampOf,
  light,
  type Materials,
  part,
  rounded,
} from '../kit/parts';
import { type BayId, hatchArt, plateOf } from './hatch-art';
import type { Bay } from './lift-bay';

/** The floor lift and the witness lamps on its sill. */
export interface Hatch {
  readonly group: Group;
  readonly open: (share: number, clock: number, signal?: 'test' | 'blocked') => void;
}

const rim = 0.064;

const axis = 0.01;

const well = 0.134;

/** The tread plate a docked bench stands on, above the floor. */
export const hatchRaised = 0.018;

/** How far along a share of a whole runs between `from` and `to`, 0 before and 1 after. */
export const between = (share: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (share - from) / (to - from)));

/** A share eased in and out, so a move starts and ends gently. */
export const eased = (share: number) => share * share * (3 - 2 * share);

/** Reaches toward a goal by `step`, landing on it rather than past it. */
export const approach = (from: number, goal: number, step: number) =>
  from < goal ? Math.min(goal, from + step) : Math.max(goal, from - step);

/** First slide the two tongues apart under the leaves, then swing the leaves just past vertical.
 * Reversing the drive seats both plates before the lock can move across the gap. */
export const hatchTravel = (share: number) => ({
  unlock: eased(between(share, 0, 0.21)),
  swing: 1.81 * eased(between(share, 0.21, 1)),
});

/** A steel lip over a recessed shaft. The lining only faces inwards. A tray
 * at the bottom takes the feet of the bench before the ram starts to climb. */
const wellOf = (m: Materials, { wide, deep }: Bay, pilot: Material) => {
  const back = deep / 2;
  const end = wide / 2;
  const drop = 1.4;
  const parts = [
    part(new PlaneGeometry(wide, deep), m.rubber, [0, -drop, 0], [-Math.PI / 2, 0, 0]),
  ];

  for (const sign of [-1, 1]) {
    parts.push(
      part(
        new PlaneGeometry(wide, drop),
        m.rubber,
        [0, -drop / 2, sign * back],
        [0, sign > 0 ? Math.PI : 0, 0],
      ),
      part(
        new PlaneGeometry(deep, drop),
        m.rubber,
        [sign * end, -drop / 2, 0],
        [0, (-sign * Math.PI) / 2, 0],
      ),
      part(box(wide, well, 0.014), m.graphite, [0, -well / 2, sign * (back - 0.006)]),
      part(box(0.012, well, deep), m.graphite, [sign * (end - 0.005), -well / 2, 0]),
      part(box(wide - 0.05, 0.006, 0.021), m.steel, [0, -0.054, sign * (back - 0.018)]),
      part(box(wide - 0.15, 0.011, 0.008), pilot, [0, -0.082, sign * (back - 0.014)]),
      part(box(wide - 0.02, 0.02, 0.021), m.graphite, [0, -0.28, sign * (back - 0.014)]),
      part(box(wide - 0.02, 0.02, 0.021), m.graphite, [0, -0.56, sign * (back - 0.014)]),
    );

    for (const side of [-1, 1])
      parts.push(
        part(cylinder(0.011, 0.011, drop - 0.11, 8), m.copper, [
          sign * (end - 0.02),
          -(drop + 0.11) / 2,
          side * deep * 0.31,
        ]),
        part(box(0.024, 0.11, 0.044), m.steel, [sign * (end - 0.02), -0.068, side * deep * 0.31]),
        part(box(0.012, 0.013, deep * 0.3), pilot, [
          sign * (end - 0.014),
          -0.036,
          side * deep * 0.21,
        ]),
      );
  }

  return groupOf(parts);
};

/** The tape runs along each rail in short lengths between hinge blocks. */
const sillOf = (m: Materials, art: Material, pilot: Material, { wide, deep }: Bay) => {
  const parts = [];

  for (const side of [-1, 1]) {
    for (const across of [false, true]) {
      const length = across ? wide : deep;
      const rail = groupOf([
        part(rounded(length, 0.027, rim, 0.006), m.graphite, [0, -0.002, 0]),
        part(box(length - 0.008, 0.004, 0.006), m.steel, [0, 0.011, 0.025]),
      ]);
      const count = Math.ceil(length / 0.54);
      const pitch = length / count;

      for (let i = 0; i < count; i++)
        rail.add(
          part(plateOf(pitch - 0.008, 0.037, 'band'), art, [
            (i + 0.5) * pitch - length / 2,
            0.013,
            -0.002,
          ]),
        );

      if (across) {
        rail.position.z = (side * (deep + rim)) / 2;
        rail.rotation.y = side < 0 ? Math.PI : 0;
      } else {
        rail.position.x = (side * (wide + rim)) / 2;
        rail.rotation.y = (side * Math.PI) / 2;
      }

      parts.push(rail);
    }

    for (const end of [-1, 1]) {
      const x = (end * (wide + rim)) / 2;
      const z = (side * (deep + rim)) / 2;
      parts.push(
        part(rounded(rim + 0.005, 0.027, rim + 0.005, 0.008), m.steel, [x, 0.001, z]),
        part(cylinder(0.026, 0.029, 0.008, 8), m.rubber, [x, 0.016, z]),
        part(cylinder(0.017, 0.02, 0.008, 12), pilot, [x, 0.022, z]),
      );
    }
  }

  return groupOf(parts);
};

/** One half of the split lock, with an opening for the stem or ram between its two shoes. */
const slideOf = (m: Materials, { wide, slot }: Bay, side: number) => {
  const span = (wide - slot - 0.042) / 2;
  const arc = (inner: number, outer: number) =>
    new RingGeometry(slot * inner, slot * outer, 16, 1, side > 0 ? Math.PI : 0, Math.PI).rotateX(
      -Math.PI / 2,
    );
  const parts = [
    part(arc(0.36, 0.756), m.rubber, [0, 0.0031, side * 0.001]),
    part(arc(0.415, 0.586), m.steel, [0, 0.0041, side * 0.001]),
    part(arc(0.595, 0.65), m.copper, [0, 0.0048, side * 0.001]),
  ];

  for (const end of [-1, 1]) {
    const center = (end * (slot + span)) / 2;
    parts.push(
      part(rounded(span, 0.017, slot * 0.56, 0.004), m.graphite, [
        center,
        -0.008,
        side * slot * 0.29,
      ]),
      part(box(span - 0.013, 0.004, 0.01), m.steel, [center, 0.001, side * 0.01]),
      part(box(span * 0.3, 0.003, 0.008), m.copper, [center, 0.001, side * slot * 0.28]),
    );
  }

  return bake(groupOf(parts));
};

const leafOf = (m: Materials, bay: Bay, side: number, art: Material, id: BayId) => {
  const { wide, deep, slot } = bay;
  const reach = (deep - slot) / 2;
  const middle = (-side * reach) / 2;
  const face = wide - 0.035;
  const badge = Math.min(reach * 0.59, wide * 0.16);
  const hinge = (side * deep) / 2;
  const flat = hatchRaised - axis;
  const slide = slideOf(m, bay, side);
  const parts = [
    part(rounded(wide - 0.012, 0.02, reach - 0.006, 0.004), m.graphite, [0, flat - 0.0115, middle]),
    part(plateOf(face, reach - 0.025, 'tread'), art, [0, flat, middle]),
    side > 0
      ? part(plateOf(badge, badge * 0.89, id), art, [0, flat + 0.0015, middle])
      : part(plateOf(badge, badge * 0.35, 'chevrons'), art, [0, flat + 0.0015, middle]),
    part(cylinder(0.012, 0.012, wide - 0.012, 10), m.steel, [0, 0, 0], [0, 0, Math.PI / 2]),
    part(box(face, 0.012, 0.016), m.aluminium, [0, flat - 0.005, -side * (reach - 0.008)]),
    part(rounded(face, 0.009, 0.031, 0.004), m.rubber, [0, -0.018, middle]),
    part(plateOf(badge, badge * 0.35, 'chevrons'), art, [0, -0.024, middle], [Math.PI, 0, 0]),
    slide,
  ];

  for (const end of [-1, 1]) {
    const x = end * wide * 0.34;
    const barrel = Math.min(wide * 0.16, 0.18);
    parts.push(
      part(cylinder(0.023, 0.023, barrel, 12), m.graphite, [x, 0, 0], [0, 0, Math.PI / 2]),
      part(cylinder(0.024, 0.024, barrel * 0.56, 12), m.aluminium, [x, 0, 0], [0, 0, Math.PI / 2]),
      part(box(0.023, 0.024, reach - 0.039), m.graphite, [end * face * 0.45, -0.021, middle]),
      part(box(0.023, 0.024, reach - 0.039), m.graphite, [end * face * 0.15, -0.021, middle]),
      part(box(0.012, 0.008, reach - 0.048), m.steel, [end * face * 0.15, -0.031, middle]),
    );

    for (const edge of [-1, 1]) {
      parts.push(
        part(
          cylinder(0.0245, 0.0245, 0.008, 12),
          m.copper,
          [x + edge * barrel * 0.33, 0, 0],
          [0, 0, Math.PI / 2],
        ),
        part(cylinder(0.012, 0.015, 0.004, 8), m.steel, [
          end * (wide / 2 - 0.046),
          flat,
          middle + edge * (reach / 2 - 0.043),
        ]),
      );
    }
  }

  const leaf = bake(groupOf(parts, [0, axis, hinge]), [slide]);

  return {
    leaf,
    set: ({ swing, unlock }: ReturnType<typeof hatchTravel>) => {
      slide.position.z = -hinge + side * slot * 0.65 * unlock;
      leaf.rotation.x = side * swing;
    },
  };
};

/** One reversible drive per hatch, for both the bench lift and the telescopic floor light. */
export const hatchOf = (
  m: Materials,
  inks: Inks,
  anisotropy: number,
  bay: Bay,
  id: BayId,
): Hatch => {
  const art = hatchArt(m, inks, anisotropy);
  const pilot = lampOf();
  const doors = [-1, 1].map((side) => leafOf(m, bay, side, art, id));
  const hinges = doors.map(({ leaf }) => leaf);
  const group = bake(
    groupOf(
      [wellOf(m, bay, pilot), sillOf(m, art, pilot, bay), ...hinges],
      [bay.x, 0, bay.z],
      [0, bay.turn, 0],
    ),
    hinges,
  );
  const open: Hatch['open'] = (share, clock, signal) => {
    const travel = hatchTravel(share);
    doors.forEach(({ set }) => set(travel));
    const testing = signal === 'test';
    const blocked = signal === 'blocked';
    if (blocked) light(pilot, '#ff693a', 0.82);
    else if (share > 0 || testing) light(pilot, '#ffad35', 0.68 + 0.32 * Math.sin(clock * 11));
    else light(pilot, '#65dec9', 0.23);
  };

  open(0, 0);

  return { group, open };
};

/** Hard chrome piston with a split gland and replaceable rubber pads on its saddle. */
export const pistonOf = (m: Materials, bay: Bay, radius: number, meets: number) => {
  const parts = [
    part(cylinder(radius, radius, 2.2, 18), m.steel, [0, meets - 1.1, 0]),
    part(cylinder(radius + 0.019, radius + 0.012, 0.052, 16), m.graphite, [0, meets - 0.052, 0]),
    part(cylinder(radius + 0.015, radius + 0.015, 0.009, 16), m.copper, [0, meets - 0.068, 0]),
    part(rounded(0.3, 0.025, 0.22, 0.008), m.aluminium, [0, meets - 0.021, 0]),
    part(rounded(0.246, 0.023, 0.19, 0.006), m.graphite, [0, meets - 0.039, 0]),
  ];

  for (const side of [-1, 1]) {
    parts.push(
      part(rounded(0.086, 0.014, 0.185, 0.003), m.rubber, [side * 0.09, meets - 0.007, 0]),
      part(box(0.103, 0.009, 0.006), m.amber, [0, meets - 0.022, side * 0.109]),
      part(cylinder(0.011, 0.011, 0.006, 6), m.graphite, [0, meets - 0.006, side * 0.071]),
    );

    for (const end of [-1, 1])
      parts.push(
        part(cylinder(0.01, 0.01, 0.007, 8), m.steel, [side * 0.09, meets - 0.003, end * 0.066]),
      );
  }

  return bake(groupOf(parts, [bay.x, 0, bay.z], [0, bay.turn, 0]));
};
