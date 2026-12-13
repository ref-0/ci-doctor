import { Group, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vite-plus/test';

import { rideOf } from './drone-ride';
import { robotRadius } from './layout';
import { carry, flightAt } from './models/drones';
import { keeperOf, photograph, stepKeepers } from './shelf-keepers';

/** Run the real drag, grip and floor clocks together, without a renderer. */
const lift = (fps: number) => {
  const left = keeperOf(-1, 'welder');
  const right = keeperOf(1, 'mechanic');
  const keepers = [left, right];
  const tumble = vi.fn<Parameters<typeof rideOf>[1]>();
  const ride = rideOf(keepers, tumble);
  const flight = flightAt(new Vector3(1.63, 1.58, 0.2));
  flight.mode = 'held';
  const drone = { group: new Group(), rotors: [] };
  const viewer = new Vector3(0, 2, 5);
  let clock = 0;
  const delta = 1 / fps;
  const move = (x: number, y: number, seconds: number) => {
    const point = new Vector3(x, y, 0.79);

    for (let frame = 0; frame < Math.round(seconds * fps); frame++) {
      clock += delta;
      const target = ride.target(point, delta);
      if (target === null) throw new Error('Lost the drone during a drag.');
      carry(drone, flight, target, clock, delta, viewer);
      ride.follow(flight, delta);
      stepKeepers(keepers, delta, clock, false, true);
    }
  };

  return { left, right, move, flight, ride, tumble };
};

describe('catching a ride on Iris', () => {
  it('ignores a flyby, makes a visible attempt, then lets a missed grab go', () => {
    const { ride, right, move, tumble } = lift(60);
    move(1.8, 0.9, 0.06);
    expect(ride.rider).toBeNull();
    move(0, 1, 0.2);
    move(1.85, 1.7, 0.5);
    expect(ride.grip).toBe(0);
    move(1.85, 1, 0.22);
    expect(right.motion).toBe('handsUp');
    expect(ride.grip).toBeGreaterThan(0);
    expect(ride.grip).toBeLessThan(1);
    move(1.85, 1.8, 0.2);
    expect(ride.rider).toBeNull();
    expect(right.mode).toBe('active');
    expect(right.body.grounded).toBe(true);
    expect(tumble).not.toHaveBeenCalled();
  });

  it.each([24, 30, 60, 120])(
    'carries one keeper across the shelf until a shake at %i fps',
    (fps) => {
      const { ride, left, right, move, flight, tumble } = lift(fps);
      move(-1.75, 0.85, 0.6);
      expect(ride.rider).toBe(left);
      expect(ride.grip).toBe(1);
      move(-1.7, 1.8, 0.55);
      expect(left.body.position.y).toBeGreaterThan(robotRadius + 0.4);
      expect(left.motion).toBe('dangle');
      move(-0.9, 1.7, 0.1);
      expect(left.body.position.x).toBeLessThan(flight.position.x);
      move(1.8, 1.2, 0.7);
      expect(right.mode).toBe('active');
      expect(ride.rider).toBe(left);
      expect(right.body.position.x - left.body.position.x).toBeGreaterThan(2 * robotRadius);

      photograph(left, flight.position);
      move(0, 1.8, 0.6);
      expect(left.face).toBe('dizzy');
      expect(ride.grip).toBe(1);
      move(0.5, 1.8, 0.12);
      move(-0.5, 1.8, 0.12);
      expect(tumble).not.toHaveBeenCalled();
      move(0.5, 1.8, 0.12);
      expect(ride.rider).toBeNull();
      expect(left.mode).toBe('flying');
      expect(flight.mode).toBe('held');
      ride.release();
      expect(tumble).toHaveBeenCalledTimes(1);

      move(0, 1.8, 7);
      expect(left.mode).toBe('active');
      expect(left.body.position.x).toBeLessThan(-1.8);
    },
  );

  it('distinguishes small corrections and slow turns from an up-and-down shake', () => {
    const { ride, move, left, tumble } = lift(60);
    move(-1.8, 0.9, 0.5);
    move(0, 1.8, 0.6);

    for (const x of [0.04, -0.04, 0.03, -0.04]) move(x, 1.8, 0.06);

    for (const x of [1.5, -1.5, 1.5]) move(x, 1.8, 0.6);
    expect(ride.rider).toBe(left);
    move(1.5, 1.27, 0.1);
    move(1.5, 1.8, 0.1);
    move(1.5, 1.27, 0.1);
    expect(ride.rider).toBeNull();
    expect(tumble).toHaveBeenCalledOnce();
  });

  it('can cancel the drag even when the drone is disappearing for a pause', () => {
    const { ride, move, right, tumble } = lift(60);
    move(1.8, 1, 0.5);
    move(1.7, 1.8, 0.5);
    expect(ride.rider).toBe(right);
    expect(ride.target(null, 0)).toBeNull();
    expect(right.mode).toBe('flying');
    expect(ride.grip).toBe(0);
    ride.release();
    expect(tumble).toHaveBeenCalledOnce();
  });

  it('sets the keeper down gently, or lets it fall if the drag ends aloft', () => {
    const { ride, right, move, tumble } = lift(60);
    move(1.9, 0.8, 0.55);
    move(1.5, 1.8, 0.7);
    move(1.7, 0.8, 0.5);
    expect(ride.rider).toBe(right);
    ride.release();
    expect(right.mode).toBe('active');
    expect(right.body.position.y).toBe(robotRadius);
    expect(tumble).not.toHaveBeenCalled();

    move(1.8, 1, 0.6);
    move(1.7, 1.8, 0.5);
    ride.release();
    expect(ride.rider).toBeNull();
    expect(right.mode).toBe('flying');
    expect(tumble).toHaveBeenCalledOnce();
  });
});
