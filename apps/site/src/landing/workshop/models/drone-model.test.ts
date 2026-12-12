import { CanvasTexture, MeshPhysicalMaterial, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vite-plus/test';

import type { Materials } from '../kit/parts';
import { droneModel } from './drone-model';
import { flightAt } from './drones';

// Only the artwork needs a browser. Exercise the actual baked geometry and all its joints.
vi.mock(import('./drone-paint'), async (original) => ({
  ...(await original()),
  barrelOf: () => new MeshPhysicalMaterial(),
  lensOf: () => new CanvasTexture(),
}));

const plain = new MeshPhysicalMaterial();

const grain = new CanvasTexture();

const flat = { map: grain, roughnessMap: grain, bumpMap: grain, bumpScale: 0 };

const materials: Materials = {
  surfaces: {
    brushed: flat,
    enamel: flat,
    rubber: flat,
    walnut: flat,
    linen: flat,
    paper: flat,
    concrete: flat,
    carbon: flat,
    leather: flat,
  },
  leather: plain,
  aluminium: plain,
  graphite: plain,
  steel: plain,
  rubber: plain,
  glass: plain,
  clear: plain,
  blue: plain,
  trim: plain,
  carbon: plain,
  chrome: plain,
  copper: plain,
  ready: plain,
  amber: plain,
  fault: plain,
  shell: plain,
};

describe('the moving parts of a drone', () => {
  it('aims from the extended prism at the same spot through a bank and a turn', () => {
    const drone = droneModel(materials, '#ffffff', 'scanner');
    const flight = flightAt(new Vector3(-0.5, 3, 1.4));
    drone.group.position.copy(flight.position);
    drone.light.opacity = 0.35;
    drone.pose({ flight, clock: 1, seconds: 0.5, noticed: false, working: false, shutter: 0 });

    expect(drone.beam.visible).toBe(true);
    expect(drone.beam.position.y).toBeLessThan(-0.23);

    for (const yaw of [0, 0.75, -2.4]) {
      drone.group.rotation.set(-0.31, yaw, 0.22);

      for (const at of [new Vector3(-0.5, 0, 1.4), new Vector3(1, 0.9, 2)]) {
        const target = at.clone();
        drone.shineAt(at, 0.6);
        const spot = drone.beam.localToWorld(new Vector3(0, -1, 0));

        expect(spot.distanceTo(target)).toBeLessThan(1e-8);
        expect(at.equals(target)).toBe(true);
      }
    }
  });

  it('keeps the tool in until the doors open and folds both fans after release', () => {
    const drone = droneModel(materials, '#ffffff', 'courier');
    const flight = flightAt(new Vector3());
    flight.mode = 'held';
    const pose = (seconds: number) =>
      drone.pose({ flight, clock: 1, seconds, noticed: false, working: true, shutter: 0 });

    const { doors, tool, claws } = drone.bay;
    pose(0);
    expect(tool.visible).toBe(false);
    doors.forEach(({ door }) => expect(door.rotation.z).toBeCloseTo(0));
    pose(1 / 60);
    doors.forEach(({ door, side }) => expect(door.rotation.z * side).toBeGreaterThan(0));
    expect(tool.visible).toBe(false);
    pose(0.15);
    expect(tool.visible).toBe(true);
    expect(tool.position.y).toBeLessThan(-0.2);
    expect(claws).toHaveLength(2);
    claws.forEach(({ finger, side }) => expect(finger.rotation.z * side).toBeGreaterThan(0.8));

    const wings = () => drone.rotors.map((fan) => fan.parent?.rotation.z ?? 0);
    const lifted = wings();
    expect(lifted[0]).toBeLessThan(0);
    expect(lifted[1]).toBeGreaterThan(0);
    flight.mode = 'thrown';
    pose(1 / 60);
    expect(wings()[0]).toBeLessThan(0);
    pose(0.09);
    expect(tool.visible).toBe(false);
    doors.forEach(({ door }) => expect(Math.abs(door.rotation.z)).toBeGreaterThan(0.1));
    pose(0.5);
    expect(wings()[0]).toBeGreaterThan(0);
    expect(wings()[1]).toBeLessThan(0);
    doors.forEach(({ door }) => expect(Math.abs(door.rotation.z)).toBeLessThan(0.001));
    expect(drone.beam.visible).toBe(false);
  });

  it('holds the cargo rail until the instant a loaded courier releases a build', () => {
    const drone = droneModel(materials, '#ffffff', 'courier');
    const flight = flightAt(new Vector3());
    flight.mode = 'flying';
    flight.rotors = 1;
    const pose = (loaded: boolean, seconds: number) =>
      drone.pose({ flight, clock: 1, seconds, noticed: false, working: true, shutter: 0, loaded });
    const { tool, claws } = drone.bay;
    pose(true, 0.45);
    expect(tool.visible).toBe(true);
    expect(tool.position.y).toBeCloseTo(-0.212);

    for (const { finger } of claws) expect(finger.rotation.z).toBeCloseTo(0);
    pose(false, 0.08);

    for (const { finger, side } of claws) expect(finger.rotation.z * side).toBeGreaterThan(0.7);
    pose(true, 0.25);

    for (const { finger } of claws) expect(finger.rotation.z).toBeCloseTo(0);
  });

  it('slides the lens out to focus, shuts the lids for a photo, and opens them again', () => {
    const drone = droneModel(materials, '#ffffff', 'camera');
    const flight = flightAt(new Vector3());
    const { lens, eyes, lids } = drone.visor;
    const rest = lens.position.z;
    const pose = (shutter: number) =>
      drone.pose({ flight, clock: 2, seconds: 0.45, noticed: true, working: false, shutter });

    pose(0);
    expect(lens.position.z).toBeGreaterThan(rest);
    expect(eyes.visible).toBe(true);
    pose(1);
    expect(eyes.visible).toBe(false);
    lids.forEach(({ lid }) => expect(lid.rotation.x).toBeCloseTo(0));
    pose(0);
    expect(eyes.visible).toBe(true);
    lids.forEach(({ lid, side }) => expect(lid.rotation.x * side).toBeGreaterThan(1));
  });
});
