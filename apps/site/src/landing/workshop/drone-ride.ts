import { MathUtils, Vector3 } from 'three';

import { robotRadius } from './layout';
import type { Flight } from './models/drones';
import { type Keeper, liftKeeper, setDownKeeper, throwKeeper } from './shelf-keepers';

/** Pause within arm's reach, then give the keeper time to plant its feet and close both gloves. */
const reach = { pause: 0.09, catch: 0.4, width: 0.52, high: 1.42, drop: 0.96 } as const;

/** Measure the drone's travel, independent of how many pointer events a device sends.
 * A fast lift, a single turn and little corrections should all keep the passenger. */
const shakeOf = () => {
  let x = 0;
  let y = 0;
  let since = Infinity;
  let lastTurn = Infinity;

  return (flight: Flight, seconds: number) => {
    since += seconds;
    lastTurn += seconds;
    const { velocity } = flight;
    const speed = Math.hypot(velocity.x, velocity.y);
    if (speed < 2.35) return false;

    const dx = velocity.x / speed;
    const dy = velocity.y / speed;

    if (since < 0.34 && dx * x + dy * y < -0.58) {
      if (lastTurn < 0.42) return true;
      lastTurn = 0;
    }

    x = dx;
    y = dy;
    since = 0;

    return false;
  };
};

/** One visitor holds Iris. At most one worker can hang from her landing rails. */
export const rideOf = (
  keepers: ReadonlyArray<Keeper>,
  tumble: (keeper: Keeper, sideways: number) => void,
) => {
  const aim = new Vector3();
  let rider: Keeper | null = null;
  let time = 0;
  let cooldown = 0;
  let shaken = shakeOf();

  const release = (shake = false) => {
    if (rider === null) return;
    const keeper = rider;
    rider = null;
    time = 0;

    if (keeper.mode !== 'held') return;

    if (!shake && keeper.body.grounded) {
      setDownKeeper(keeper);

      return;
    }

    const { x, y } = keeper.body.velocity;
    // A vertical shake should still toss the rider clear of the descending camera.
    const away = keeper.body.position.x > 0 ? -1 : 1;
    const sideways = shake && Math.abs(x) < 1.5 ? away * 1.8 : MathUtils.clamp(x, -4, 4);
    throwKeeper(keeper, sideways, shake ? 2.3 : MathUtils.clamp(y, -2, 2));
    tumble(keeper, sideways);
    cooldown = 0.65;
  };

  const target = (point: Vector3 | null, seconds: number) => {
    cooldown = Math.max(0, cooldown - seconds);

    if (point === null) {
      release();

      return null;
    }

    if (time < reach.catch) {
      const near = (keeper: Keeper) =>
        Math.abs(point.x - keeper.body.position.x) < reach.width && point.y < reach.high;
      if (rider !== null && (!near(rider) || (rider.mode === 'active' && rider.photo !== null)))
        release();

      if (rider === null && cooldown === 0) {
        rider =
          keepers.find(
            (keeper) =>
              keeper.mode === 'active' &&
              !keeper.reading &&
              !keeper.tickled &&
              !keeper.surprised &&
              keeper.photo === null &&
              near(keeper),
          ) ?? null;
      }
    }

    if (rider === null) return point;

    time += seconds;

    if (rider.mode === 'active' && time >= reach.pause) {
      liftKeeper(rider, 'drone');
      shaken = shakeOf();
    }

    // Keep the gloves in shot at home. At the far end ease to a stop beside
    // the other worker, leaving enough room to land without standing on it.
    const raising = MathUtils.smoothstep(time, reach.pause, reach.catch - 0.08);
    const across = point.x * rider.side;
    const stop = across < -1 ? -1 + (across + 1) * 0.16 : Math.min(across, 1.73);
    aim.copy(point);
    aim.x = MathUtils.lerp(point.x, stop * rider.side, raising);
    aim.y = MathUtils.lerp(point.y, Math.max(point.y, robotRadius + reach.drop - 0.03), raising);

    return aim;
  };

  const follow = (flight: Flight, seconds: number) => {
    if (rider?.mode !== 'held' || seconds === 0) return;
    const { body } = rider;
    const { position, velocity } = body;
    const at = flight.position;
    const caught = time >= reach.catch;

    if (caught && shaken(flight, seconds)) {
      release(true);

      return;
    }

    rider.heading = flight.heading;
    position.z = MathUtils.damp(position.z, at.z - 0.15, 15, seconds);

    if (!caught) {
      position.x = MathUtils.damp(position.x, aim.x, 13, seconds);
      velocity.x = velocity.y = velocity.z = 0;

      return;
    }

    // A damped pendulum in the drag plane. The feet lag behind a turn and
    // swing back past centre, with the length of the arms limiting travel.
    const dx = at.x - position.x;
    velocity.x += (92 * dx - 8 * velocity.x) * seconds;
    velocity.x = MathUtils.clamp(velocity.x, -4, 4);
    position.x = MathUtils.clamp(position.x + velocity.x * seconds, at.x - 0.26, at.x + 0.26);
    const offset = at.x - position.x;
    const height = Math.max(robotRadius, at.y - Math.sqrt(reach.drop ** 2 - offset ** 2));
    velocity.y = (height - position.y) / seconds;
    position.y = height;
    body.grounded = height === robotRadius;
  };

  return {
    target,
    follow,
    release,
    get rider() {
      return rider?.mode === 'held' ? rider : null;
    },
    get grip() {
      return MathUtils.smoothstep(time, reach.pause, reach.catch);
    },
  };
};
