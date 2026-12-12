import { MeshStandardMaterial, Vector2 } from 'three';

import {
  apart,
  bake,
  ball,
  box,
  cylinder,
  groupOf,
  type Materials,
  part,
  ring,
} from '../kit/parts';
import type { Spot } from '../kit/physics';

/** The toy swims in pool coordinates. Clamp a tap on the tube to the waterline.
 * With a swimmer in the middle, follow the outside arc instead of cutting across. */
export const crossing = (radius: number) => {
  const at = new Vector2(-0.146, 0.052);
  const target = at.clone();
  const toward = new Vector2();
  let heading = 0.59;
  let speed = 0;
  let wound = 0;
  const tap = ({ x, z }: Spot, still: boolean) => {
    target.set(x, z).clampLength(0, radius);

    if (still) at.copy(target);
    wound = 1;
  };

  const advance = (seconds: number, swimmer: Spot | null) => {
    if (swimmer === null) {
      toward.copy(target).sub(at);
    } else {
      // A duck ring takes up most of the middle. Move round the swimmer to the far side.
      const away = Math.atan2(-swimmer.x, -swimmer.z);
      const here = at.lengthSq() < 0.036 ? away : Math.atan2(at.x, at.y);
      const turn = Math.atan2(Math.sin(away - here), Math.cos(away - here));
      const next = here + Math.max(-0.7, Math.min(0.7, turn));
      toward.set(Math.sin(next), Math.cos(next)).multiplyScalar(radius).sub(at);
    }

    const distance = toward.length();
    const aim = distance > 0.014 ? Math.atan2(toward.x, toward.y) : 0.59;
    const angle = Math.atan2(Math.sin(aim - heading), Math.cos(aim - heading));
    const dodge = swimmer !== null && Math.hypot(swimmer.x - at.x, swimmer.z - at.y) < 0.55;
    heading += angle * (1 - Math.exp(-seconds * (dodge ? 16 : 8.5)));
    const pace = dodge ? 1.72 : Math.min(distance * 4.8, 0.42) * Math.max(0.12, Math.cos(angle));
    speed += (pace - speed) * (1 - Math.exp(-seconds * (dodge ? 14 : 7)));
    at.addScaledVector(toward, Math.min(1, (speed * seconds) / Math.max(0.0001, distance)));
    wound = Math.max(0, wound - seconds * 1.36);
  };

  return { tap, advance, at, heading: () => heading, speed: () => speed, wound: () => wound };
};

/** A tiny clockwork companion for the doctor's duck ring. The key unwinds as the
 * paddles turn. The head rocks on its own pivot while the hull rides the wake. */
export const paddleDuck = (m: Materials, radius: number) => {
  const sunny = new MeshStandardMaterial({
    ...m.surfaces.enamel,
    color: '#ffcf29',
    roughness: 0.34,
    metalness: 0.08,
  });
  const orange = new MeshStandardMaterial({
    ...m.surfaces.enamel,
    color: '#ff7a24',
    roughness: 0.29,
  });
  const bill = part(ball(0.036), orange, [0, -0.011, 0.06]);
  bill.scale.set(1.12, 0.38, 1.06);
  const lower = part(ball(0.034), orange, [0, -0.022, 0.058]);
  lower.scale.set(1.06, 0.27, 1);
  const head = apart(
    bake(
      groupOf(
        [
          part(ball(0.066), sunny),
          part(ball(0.019), sunny, [0, 0.053, -0.016]),
          part(ball(0.013), sunny, [0, 0.063, -0.025]),
          bill,
          lower,
          ...[-1, 1].flatMap((s) => [
            part(ball(0.0095), m.glass, [s * 0.04, 0.008, 0.049]),
            part(ball(0.0033), m.shell, [s * 0.042, 0.012, 0.056]),
            part(ball(0.0027), m.graphite, [s * 0.012, 0.0003, 0.076]),
          ]),
        ],
        [0, 0.108, 0.033],
      ),
    ),
  );
  const hull = part(ball(0.086), sunny, [0, 0.035, 0]);
  hull.scale.set(0.96, 0.736, 1.265);
  const key = apart(
    bake(
      groupOf(
        [
          part(cylinder(0.005, 0.005, 0.062, 8), m.copper, [0, -0.025, 0]),
          ...[-1, 1].map((side) => part(ring(0.015, 0.004), m.copper, [side * 0.015, 0, 0])),
        ],
        [0, 0.129, -0.069],
      ),
    ),
  );
  const wheels = apart(
    bake(
      groupOf(
        [-1, 1].flatMap((side) => [
          part(cylinder(0.02, 0.02, 0.013, 12), orange, [side * 0.074, 0, 0], [0, 0, Math.PI / 2]),
          ...[0, 1, 2].map((i) =>
            part(box(0.021, 0.065, 0.004), orange, [side * 0.082, 0, 0], [(Math.PI * i) / 3, 0, 0]),
          ),
        ]),
        [0, 0.012, -0.048],
      ),
    ),
  );
  const wings = [-1, 1].map((side) => {
    const wing = part(ball(0.049), sunny, [side * 0.067, 0.05, -0.016], [0.26, 0, 0]);
    wing.scale.set(0.51, 0.636, 1.32);

    return wing;
  });
  const group = apart(bake(groupOf([head, hull, key, wheels, ...wings])));
  const path = crossing(radius - 0.147);
  const pose = (time: number, seconds: number, swimmer: Spot | null, still: boolean) => {
    if (
      still &&
      swimmer !== null &&
      Math.hypot(swimmer.x - path.at.x, swimmer.z - path.at.y) < 0.46
    )
      path.tap({ x: -swimmer.x * 3, z: -swimmer.z * 3 }, true);
    path.advance(seconds, swimmer);
    const speed = path.speed();
    const nod = still ? 0 : Math.sin((1 - path.wound()) * Math.PI * 3) * path.wound();
    group.position.set(path.at.x, 0.006 * Math.sin(time * 4) + 0.012 * nod, path.at.y);
    group.rotation.set(-speed * 0.21 + 0.045 * Math.sin(time * 3), path.heading(), 0, 'YXZ');
    head.rotation.y = Math.sin(time * 2.1) * 0.23;
    head.rotation.x = nod * 0.37;
    key.rotation.y += seconds * (speed * 16 + path.wound() * 7);
    wheels.rotation.x -= seconds * speed * 39;

    return Math.min(speed, 0.54);
  };

  return { group, pose, tap: path.tap };
};
