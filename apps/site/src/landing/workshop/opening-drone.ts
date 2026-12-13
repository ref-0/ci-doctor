import { MathUtils, type Scene, Vector3 } from 'three';

import { rideOf } from './drone-ride';
import { light, type Materials } from './kit/parts';
import { cameraFlash } from './models/camera-flash';
import { droneModel } from './models/drone-model';
import { railsOf } from './models/drone-rails';
import { carry, droneHull, flightAt, fly, tumbleIn } from './models/drones';
import { holdRails } from './models/motion';
import type { keepersOf } from './models/opening-model';
import { type Keeper, photograph } from './shelf-keepers';
import { dives, shelfRoom } from './shelf-throw';

/** Iris crosses above the sign, then dips to photograph a worker, banking away after the snap. */
export const irisOf = (
  scene: Scene,
  materials: Materials,
  ink: string,
  workers: ReturnType<typeof keepersOf<Keeper>>,
  still: boolean,
) => {
  const model = droneModel(materials, ink, 'camera');
  let diving = false;
  let departing = 0;
  const tumble = tumbleIn({
    groundAt: () => (diving ? -Infinity : 0),
    roam: { halfWidth: Infinity },
    wall: { z: 0.22 },
    bench: { halfDepth: 0.94 },
  });
  const { keepers, cast } = workers;
  const rails = railsOf(model.group, materials);
  const ride = rideOf(keepers, (keeper, sideways) => {
    cast[keeper.id]?.poise.spin.set(5, 2, -sideways * 2 || keeper.side * 5);

    for (const other of keepers)
      if (other !== keeper && other.mode === 'active') other.surprised = 0.55;
  });
  const flash = cameraFlash(scene);
  scene.add(model.group);
  const at = new Vector3(1.63, 1.58, 0.2);
  const flight = flightAt(at);
  flight.heading = -0.23;
  const release = (velocity: Vector3, aim?: Vector3) => {
    ride.release();
    const { position } = flight;
    let { x, y } = velocity;

    // A busy frame can outlast the pointer samples. If Iris is still
    // chasing the hand sideways, carry that motion through a real release.
    departing = Math.abs(x) > Math.max(1.8, Math.abs(y)) ? Math.sign(x) : 0;

    if (!departing && aim && Math.abs(y) < 1.8) {
      const dx = aim.x - position.x;
      const side = Math.sign(dx);
      const following = side * flight.velocity.x > 0.75 && side * x >= 0;
      if (following && Math.abs(dx) > Math.max(0.035, Math.abs(aim.y - position.y)))
        departing = side;
    }

    if (departing) {
      x = departing * Math.max(10, Math.abs(x));
      y = Math.max(y, 2.2);
    }

    diving = dives(x, y) || position.y < droneHull;
    flight.mode = diving && Math.hypot(x, y) < 2 ? 'flying' : 'thrown';
    flight.modeFor = 0;
    flight.steady = 0;
    flight.velocity.set(x, y, 0);
    flight.spin.set(y, 3, -x);
  };

  let shutter = 0;
  let last = -1;
  const exposure = 0.36;
  const snap = (subject?: Keeper) => {
    if (still || shutter > 0) return;

    model.poke();
    shutter = exposure;

    // Iris picks one subject on her rounds. A visitor's shot takes in the whole shelf.
    for (const keeper of keepers)
      if (subject === undefined || subject === keeper) photograph(keeper, flight.position);
  };

  const pose = (
    clock: number,
    seconds: number,
    held: Vector3 | null,
    viewer: Vector3,
    noticed: boolean,
    room = shelfRoom,
  ) => {
    const leg = Math.floor(clock / 10);
    const phase = clock % 10;
    const side = leg % 2 === 0 ? 1 : -1;
    const progress = MathUtils.smootherstep(phase, 7.4, 9.65);
    const cross = side * (1 - progress * 2);
    const worker = keepers.find((keeper) => keeper.side === side);
    const photo =
      worker?.mode === 'active' &&
      !worker.reading &&
      !noticed &&
      flight.mode === 'flying' &&
      flight.steady === 1;
    const dip = photo
      ? MathUtils.smoothstep(phase, 3.7, 4.8) * (1 - MathUtils.smoothstep(phase, 5.7, 6.5))
      : 0;
    const arc = Math.sin(Math.PI * progress);
    at.set(
      1.63 * cross + 0.055 * Math.sin(clock * 1.7) + side * 0.32 * dip,
      1.6 + 0.055 * Math.sin(clock * 1.4) + 0.36 * arc - 0.045 * dip,
      0.2 + 0.12 * Math.sin(clock) + 0.29 * dip,
    );
    const face = -0.23 * cross + 0.12 * Math.sin(clock * 0.69);

    const target = ride.target(held, seconds);

    if (target !== null) {
      carry(model, flight, target, clock, seconds, viewer);
      ride.follow(flight, seconds);
      // Steady the load as the rails extend. Leave some bank in a turn.
      model.group.rotation.z *= 1 - ride.grip * 0.74;
      model.group.rotation.x *= 1 - ride.grip * 0.6;
    } else if (flight.mode === 'thrown') {
      flight.modeFor += seconds;

      // Once flung sideways, keep going until the last rotor clears the
      // chosen edge, even on a wide display or after skimming the floor.
      if (departing && flight.velocity.x * departing < 7) flight.velocity.x = departing * 7;
      tumble(model, flight, seconds);

      const { x, y } = flight.position;
      const away = departing
        ? x * departing >= room.side
        : Math.abs(x) >= room.side || y >= room.top || y <= room.bottom;

      if (away || (!departing && flight.modeFor >= (diving ? 1.2 : 0.65))) {
        flight.mode = 'flying';
        flight.steady = 0;

        if (away) flight.velocity.set(0, 0, 0);
      }
    } else {
      fly(model, flight, { at, face }, clock, seconds);

      if (phase >= 5.15 && phase < 5.3 && leg !== last && photo && worker !== undefined) {
        last = leg;
        snap(worker);
      }
    }

    shutter = Math.max(0, shutter - seconds);
    light(model.lamp, ink, shutter > 0 ? 1.3 : 0.5 + 0.2 * Math.sin(clock * 3));
    model.pose({
      clock,
      seconds,
      flight,
      noticed: noticed || dip > 0,
      working: dip > 0.45 || shutter > 0,
      shutter: Math.min(1, shutter * 5),
    });
    rails.pose(ride.extended, seconds);
    flash(model.beam, shutter / exposure);
  };

  const grasp = () => {
    const rider = ride.rider;
    const worker = rider === null ? undefined : cast[rider.id];
    if (worker !== undefined) holdRails(worker.model, rails.handles, ride.grip);
  };

  return {
    group: model.group,
    flight,
    pose,
    snap,
    grasp,
    release,
    toggleArms: ride.toggle,
    get armAction() {
      if (!ride.extended) return 'Extend arms';

      return ride.rider === null ? 'Retract arms' : 'Drop robot';
    },
  };
};
