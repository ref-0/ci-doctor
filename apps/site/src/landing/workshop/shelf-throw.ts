import { MathUtils, type PerspectiveCamera, Vector3 } from 'three';

/** Just in front of the cabinet, where the visitor holds a toy. */
export const dragDepth = 0.79;

/** Leave enough room beyond the picture for the last boot or rotor to disappear. */
export const throwRoom = (view: PerspectiveCamera) => {
  const ray = new Vector3();
  const height = (edge: number) => {
    ray.set(0, edge, 0).unproject(view).sub(view.position);

    return view.position.y + (ray.y * (dragDepth - view.position.z)) / ray.z;
  };

  return {
    side: 1 / ray.set(1, 0, dragDepth).project(view).x + 0.95,
    top: Math.max(2.2, height(1)) + 0.65,
    bottom: Math.min(0, height(-1)) - 1.1,
  };
};

export type ThrowRoom = ReturnType<typeof throwRoom>;

export const shelfRoom: ThrowRoom = { side: 3.3, bottom: -1.1, top: 3 };

/** A hard downward flick goes over the lip. A slow drop still lands on the concrete. */
export const dives = (x: number, y: number) => y < -5 && -y > Math.abs(x);

/** Use the last part of a swipe, ignoring small corrections and duplicate events. */
export const throwTrail = () => {
  const samples: Array<{ at: number; x: number; y: number }> = [];
  const record = (at: number, { x, y }: Vector3) => {
    const last = samples.at(-1);
    if (last && Math.hypot(x - last.x, y - last.y) < 0.01) return;

    // Keep the start of the first movement in the window. A whole flick
    // can arrive in one busy frame after a long hold, followed by a tiny nudge.
    while (samples[1] && at - samples[1].at >= 90) samples.shift();
    samples.push({ at, x, y });
  };

  const speed = (now: number, side: -1 | 0 | 1 = 0) => {
    const last = samples.at(-1);
    const velocity = new Vector3();

    if (last) {
      // Work back to the last turn. Pulling away from an edge should send
      // the toy back in, even if the outward swipe was much longer.
      let first = last;

      for (let i = samples.length - 2; i >= 0; i--) {
        const earlier = samples[i];
        if (!earlier) break;
        const dx = last.x - first.x;
        const dy = last.y - first.y;
        if (
          Math.hypot(dx, dy) > 0.05 &&
          dx * (earlier.x - first.x) + dy * (earlier.y - first.y) > 0
        )
          break;
        first = earlier;
      }

      const span = MathUtils.clamp(last.at - first.at, 32, 90);
      velocity.set(last.x - first.x, last.y - first.y, 0).multiplyScalar(1000 / span);
      // A flick lasts through a late button release. A slow correction
      // keeps its original speed and settles as soon as the hand stops.
      const flick = MathUtils.smoothstep(velocity.length(), 1, 3.8);
      // A pointer can run out of screen before release. Remember that
      // outward motion a little longer without inventing a minimum speed.
      const edge = side * velocity.x > Math.abs(velocity.y);
      const moving =
        1 - MathUtils.smoothstep((now - last.at) / (1 + flick * (edge ? 5 : 1)), 65, 110);
      velocity.multiplyScalar(moving * (1 + 1.4 * flick));
    }

    // Give a sideways fling a little lift so it clears the bench.
    if (!dives(velocity.x, velocity.y))
      velocity.y = Math.max(velocity.y, Math.abs(velocity.x) * 0.22);

    return velocity.clampLength(0, 14);
  };

  return {
    record,
    speed,
    translate: (dx: number, dy: number) => {
      for (const sample of samples) {
        sample.x += dx;
        sample.y += dy;
      }
    },
    reset: () => {
      samples.length = 0;
    },
  };
};
