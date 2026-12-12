import { clearBetween } from './kit/paths';
import { bench } from './layout';
import type { Aside } from './models/motion';
import type { Robot, World } from './world';

/** A glance has a start time, so a reply can follow a greeting even when the frame rate changes. */
interface Look {
  readonly other: Robot;
  readonly at: number;
  readonly kind: Aside['kind'];
  readonly side: -1 | 1;
}

const distance = (robot: Robot, other: Robot) => {
  const a = robot.body.position;
  const b = other.body.position;

  return Math.hypot(a.x - b.x, a.z - b.z);
};

/** Is the other robot ahead, in the corner of an eye, or already behind? */
const ahead = (robot: Robot, other: Robot) => {
  const a = robot.body.position;
  const b = other.body.position;

  return (b.x - a.x) * Math.sin(robot.heading) + (b.z - a.z) * Math.cos(robot.heading);
};

const available = (robot: Robot) =>
  robot.mode === 'active' &&
  Math.abs(robot.body.position.x) < bench.halfWidth &&
  !robot.caked &&
  !robot.dancing &&
  robot.glance === null &&
  robot.say === null &&
  (robot.face === 'calm' || robot.face === 'happy' || robot.face === 'proud') &&
  (robot.motion === 'stand' || robot.motion === 'walk') &&
  (robot.job.length === 0 || robot.job[0]?.do === 'go') &&
  !robot.job.some((step) => step.do === 'delivery');

/**
 * Passersby acknowledge each other without stopping their jobs. The first one with a free
 * hand waves, the other nods back a beat later. A tumble gets a double take from a witness.
 * One exchange at a time keeps a busy aisle from turning into a procession of waves.
 */
export const coworkersOf = (world: World) => {
  const looks = new Map<Robot, Look>();
  const again = new Map<Robot, number>();
  let next = 0;

  const notice = (robot: Robot, other: Robot, kind: Look['kind'], delay: number) => {
    const a = robot.body.position;
    const b = other.body.position;
    const right = (b.x - a.x) * Math.cos(robot.heading) - (b.z - a.z) * Math.sin(robot.heading);
    looks.set(robot, { at: world.time + delay, other, kind, side: right < 0 ? -1 : 1 });
    again.set(robot, world.time + 6.5);
    next = world.time + 1.8;
  };

  const step = () => {
    if (!world.lively || world.prelude || world.dancing) {
      looks.clear();

      return;
    }

    for (const [robot, look] of looks) {
      const { other, kind, at } = look;
      const interrupted = kind === 'startle' ? other.mode === 'held' : !available(other);
      if (
        interrupted ||
        !available(robot) ||
        world.time - at >= 0.88 ||
        distance(robot, other) > 3.2
      )
        looks.delete(robot);
    }

    if (world.time < next) return;

    next = world.time + 0.12;
    const free = world.robots.filter(
      (robot) => available(robot) && (again.get(robot) ?? 0) <= world.time,
    );
    if (free.length === 0) return;

    const falling = world.robots.find((robot) => robot.mode === 'flying' && robot.modeFor < 0.4);

    if (falling !== undefined) {
      const witness = free.find(
        (robot) =>
          distance(robot, falling) < 2.5 &&
          ahead(robot, falling) > -0.25 &&
          clearBetween(world.grid, robot.body.position, falling.body.position),
      );

      if (witness !== undefined) {
        notice(witness, falling, 'startle', 0);

        return;
      }
    }

    for (const walker of free) {
      if (
        walker.motion !== 'walk' ||
        Math.hypot(walker.body.velocity.x, walker.body.velocity.z) < 0.3
      )
        continue;

      for (const other of free) {
        if (other === walker) continue;

        const gap = distance(walker, other);
        if (
          gap < 1.15 ||
          gap > 2.55 ||
          ahead(walker, other) < 0.45 ||
          ahead(other, walker) < -0.28 ||
          !clearBetween(world.grid, walker.body.position, other.body.position)
        )
          continue;

        const [first, second] = walker.carrying === null ? [walker, other] : [other, walker];
        notice(first, second, first.carrying === null ? 'hello' : 'nod', 0);
        notice(second, first, 'nod', 0.19);

        return;
      }
    }
  };

  const reaction = (robot: Robot) => {
    const look = looks.get(robot);
    if (look === undefined || look.at > world.time) return null;

    const { other, kind, side } = look;
    const aside: Aside = { kind, side, time: world.time - look.at };

    return { aside, toward: other.body.position, watch: ahead(robot, other) > -0.4 };
  };

  return { step, reaction };
};
