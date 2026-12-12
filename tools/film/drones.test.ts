import { describe, expect, it, vi } from 'vite-plus/test';
import { lampOf, type Materials } from '../../apps/site/src/landing/workshop/kit/parts';
import { filmDrones } from './drones';

// Use the real geometry, bearings and hinges. No paint needs rasterizing in Node.
vi.mock('../../apps/site/src/landing/workshop/models/drone-paint', async (original) => ({
  ...(await original()),
  barrelOf: () => lampOf(),
  lensOf: () => null,
}));

const metal = lampOf();

// SAFETY: Only the materials read by droneModel are needed here. Both canvas painters are mocked above.
const materials = {
  surfaces: { enamel: {} },
  graphite: metal,
  aluminium: metal,
  copper: metal,
  rubber: metal,
  ready: metal,
  fault: metal,
  steel: metal,
  glass: metal,
  shell: metal,
  trim: metal,
  amber: metal,
} as Materials;

const rig = () => filmDrones(materials, '#8ab4ff');

describe('the CI Doctor flight', () => {
  it('makes the two changes in the doorways and hides all three rigs outside the shot', () => {
    const drones = rig();

    for (const [frame, name] of [
      [0, null],
      [1066, null],
      [1067, 'Zip'],
      [1582, 'Zip'],
      [1583, 'Pip'],
      [1859, 'Pip'],
      [1860, 'Iris'],
      [2300, 'Iris'],
      [2301, null],
      [2972, null],
    ] as const) {
      const actor = drones.at(frame);
      expect(actor?.model.group.name ?? null).toBe(name);
      expect(
        drones.group.children.filter((child) => child.visible).map((child) => child.name),
      ).toEqual(name ? [name] : []);
    }

    expect(() => drones.at(2.5)).toThrow(RangeError);
  });

  it('opens the courier, gives the score room, and fires the camera shutter', () => {
    const { at, group } = rig();
    group.position.set(3, 2, -4);
    expect(at(1102)?.model.bay.tool.visible).toBe(true);
    expect(at(1170)?.model.bay.tool.visible).toBe(false);
    expect(at(1690)).toMatchObject({ kind: 'scanner', dip: 1, rise: 0 });
    expect(at(1760)).toMatchObject({ kind: 'scanner', dip: 0, rise: 1 });
    expect(at(2012)?.model.visor.eyes.visible).toBe(false);
    expect(at(2018)?.model.visor.eyes.visible).toBe(true);
    expect(group.position.toArray()).toEqual([3, 2, -4]);
  });

  it('matches sequential playback when a worker seeks back, skips a shot or repeats a frame', () => {
    const continuous = rig();
    const worker = rig();
    const frames = [
      1101, 1125, 1245, 1432, 1583, 1629, 1739, 1742, 1860, 1899, 2012, 2062, 2244, 2290,
    ];
    const matrices = (fleet: ReturnType<typeof rig>) => {
      const result: number[] = [];
      fleet.group.updateMatrixWorld(true);
      fleet.group.traverseVisible((child) => result.push(...child.matrixWorld.elements));

      return result;
    };

    const expected = new Map<number, number[]>();

    for (let n = 1067; n <= 2300; n++) {
      continuous.at(n);

      if (frames.includes(n)) expected.set(n, matrices(continuous));
    }

    for (const n of [...frames.reverse(), 1101, 1101, 2244, 1629, 1742]) {
      worker.at(n);
      expect(matrices(worker)).toEqual(expected.get(n));
    }
  });
});
