import { describe, expect, it } from 'vite-plus/test';

import { gridOf, pathBetween, takenAt } from './kit/paths';
import {
  alarm,
  bench,
  bookSpot,
  danceFloor,
  extinguisher,
  fixtures,
  floor,
  gateSpot,
  lookouts,
  pad,
  robotRadius,
  shelf,
  slotSpot,
  sprayFrom,
  stations,
  switchSpot,
} from './layout';
import { homeOf, worldOf } from './world';

describe("the workshop's floor", () => {
  it("reaches every spot a robot works at on the floor, from the floor's middle", () => {
    const grid = gridOf(floor, robotRadius, [
      ...fixtures,
      ...stations.map(({ station }) => station.block),
    ]);
    const from = { x: -2, z: 0.5 };
    const world = worldOf([], { lively: false, random: () => 0.5, opening: 'fixed' });
    const restSpots = world.tools.map((tool) => homeOf(world, tool).stand);
    const spots = [
      ...stations.map(({ station }) => station.spot),
      ...Array.from({ length: 14 }, (_, book) => bookSpot(book)),
      ...restSpots,
      ...Array.from({ length: 13 }, (_, slot) => slotSpot(slot)),
      ...[...lookouts.values()].map(({ stand }) => stand),
      ...Array.from({ length: 6 }, (_, place) => ({
        x: danceFloor.x + Math.sin((place / 6) * Math.PI * 2 + 0.4) * danceFloor.across,
        z: danceFloor.z + Math.cos((place / 6) * Math.PI * 2 + 0.4) * danceFloor.deep,
      })),
      switchSpot,
      extinguisher.spot,
      gateSpot,
      sprayFrom,
      pad,
    ];

    expect(takenAt(grid, from)).toBe(false);

    const missed = spots.filter((spot) => {
      const end = pathBetween(grid, from, spot).at(-1);
      const short = end === undefined ? Infinity : Math.hypot(end.x - spot.x, end.z - spot.z);

      return takenAt(grid, spot) || short >= 0.2;
    });

    expect(missed).toEqual([]);
  });

  it("stands the skills' shelf flush against the floor's right edge, facing the middle, well clear of the alarm", () => {
    expect(shelf.x + shelf.halfDepth).toBeGreaterThan(bench.halfWidth - 0.3);
    expect(Math.sin(shelf.turn)).toBeCloseTo(-1);
    expect(shelf.z - shelf.halfWidth - alarm.z).toBeGreaterThan(2);
  });
});
