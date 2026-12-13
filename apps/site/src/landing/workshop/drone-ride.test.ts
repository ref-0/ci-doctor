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
  it('can fly right up to a keeper for a photo until the arms are extended', () => {
    const { ride, right, move, tumble } = lift(60);
    move(1.9, 1, 0.8);
    expect(ride.extended).toBe(false);
    expect(right.mode).toBe('active');
    ride.toggle();
    expect(ride.extended).toBe(true);
    move(1.9, 1, 0.55);
    expect(ride.rider).toBe(right);
    move(-3.7, 3.2, 0.9);
    expect(right.body.position.x).toBeCloseTo(-3.7, 1);
    expect(right.body.position.y).toBeCloseTo(3.2 - 0.96, 2);
    ride.toggle();
    expect(ride.rider).toBeNull();
    expect(ride.extended).toBe(false);
    expect(right.mode).toBe('flying');
    expect(tumble).toHaveBeenCalledOnce();
    move(1.9, 1, 6);
    expect(right.mode).toBe('active');
    expect(ride.rider).toBeNull();
  });

  it('keeps the arms open after a miss and ignores passes underneath the floor', () => {
    const { ride, left, move } = lift(60);
    ride.toggle();
    move(-1.8, -0.45, 0.7);
    expect(ride.rider).toBeNull();
    move(-1.8, 1, 0.24);
    move(-1.8, 2, 0.4);
    expect(ride.extended).toBe(true);
    expect(left.mode).toBe('active');
    move(-1.8, 1, 0.6);
    expect(ride.rider).toBe(left);
    ride.toggle();
    expect(left.mode).toBe('active');
    expect(ride.extended).toBe(false);
  });

  it('can cross the other keeper and lets the bodies separate on a crowded landing', () => {
    const { ride, left, right, move, tumble } = lift(60);
    ride.toggle();
    move(-1.8, 1, 0.6);
    move(1.91, 1, 1.2);
    expect(ride.rider).toBe(left);
    expect(left.body.position.x).toBeCloseTo(right.body.position.x, 1);
    ride.toggle();
    expect(tumble).toHaveBeenCalledOnce();
    move(0, 2, 0.2);
    const { x, y, z } = right.body.position;
    const at = left.body.position;
    expect(Math.hypot(at.x - x, at.y - y, at.z - z)).toBeGreaterThanOrEqual(2 * robotRadius - 0.01);
    move(0, 2, 7);
    expect(left.mode).toBe('active');
    expect(left.body.position.x).toBeLessThan(-1.8);
  });

  it('hangs below the front of the slab and comes back up with both hands still attached', () => {
    const { ride, right, move, flight } = lift(60);
    ride.toggle();
    move(1.85, 0.9, 0.6);
    move(0, -1.2, 0.9);
    expect(flight.position.y).toBeCloseTo(-1.2);
    expect(right.body.position.y).toBeCloseTo(-1.2 - 0.96);
    move(0, 2.8, 1 / 60);
    expect(right.body.position.y).toBeCloseTo(flight.position.y - 0.96, 2);
    move(0, 2.8, 0.7);
    expect(ride.rider).toBe(right);
    expect(ride.grip).toBe(1);
    expect(right.body.position.y).toBeGreaterThan(1.8);
  });

  it('ignores a flyby, makes a visible attempt, then lets a missed grab go', () => {
    const { ride, right, move, tumble } = lift(60);
    ride.toggle();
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
      ride.toggle();
      move(-1.75, 0.85, 0.6);
      expect(ride.rider).toBe(left);
      expect(ride.grip).toBe(1);
      move(-1.7, 1.8, 0.55);
      expect(left.body.position.y).toBeGreaterThan(robotRadius + 0.4);
      expect(left.motion).toBe('dangle');
      move(-0.9, 1.7, 0.1);
      expect(left.body.position.x).toBeLessThan(flight.position.x);
      move(3.4, 2.7, 0.7);
      expect(right.mode).toBe('active');
      expect(ride.rider).toBe(left);
      expect(left.body.position.x - right.body.position.x).toBeGreaterThan(2 * robotRadius);
      expect(flight.position.x).toBeCloseTo(3.4, 2);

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
      expect(ride.extended).toBe(true);
      ride.release();
      expect(ride.extended).toBe(false);
      expect(tumble).toHaveBeenCalledTimes(1);

      move(0, 1.8, 7);
      expect(left.mode).toBe('active');
      expect(left.body.position.x).toBeLessThan(-1.8);
    },
  );

  it('distinguishes small corrections and slow turns from an up-and-down shake', () => {
    const { ride, move, left, tumble } = lift(60);
    ride.toggle();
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
    ride.toggle();
    move(1.8, 1, 0.5);
    move(1.7, 1.8, 0.5);
    expect(ride.rider).toBe(right);
    expect(ride.target(null, 0)).toBeNull();
    expect(ride.extended).toBe(false);
    expect(right.mode).toBe('flying');
    expect(ride.grip).toBe(0);
    ride.release();
    expect(tumble).toHaveBeenCalledOnce();
  });

  it('sets the keeper down gently, or lets it fall if the drag ends aloft', () => {
    const { ride, right, move, tumble } = lift(60);
    ride.toggle();
    move(1.9, 0.8, 0.55);
    move(1.5, 1.8, 0.7);
    move(1.7, 0.8, 0.5);
    expect(ride.rider).toBe(right);
    ride.release();
    expect(right.mode).toBe('active');
    expect(right.body.position.y).toBe(robotRadius);
    expect(tumble).not.toHaveBeenCalled();

    ride.toggle();
    move(1.8, 1, 0.6);
    move(1.7, 1.8, 0.5);
    ride.release();
    expect(ride.rider).toBeNull();
    expect(right.mode).toBe('flying');
    expect(tumble).toHaveBeenCalledOnce();
  });
});
