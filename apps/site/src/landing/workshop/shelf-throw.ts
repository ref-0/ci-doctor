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
      const flick = MathUtils.smoothstep(velocity.length(), 1.5, 3.5);
      const moving = 1 - MathUtils.smoothstep((now - last.at) / (1 + flick), 65, 110);
      velocity.multiplyScalar(moving * (1 + 1.6 * flick));
    }

    // The pointer stops at the screen edge even when the hand keeps going.
    // Let go there to send the toy out, unless flinging back in or vertically.
    if (side && side * velocity.x >= -0.25 && Math.abs(velocity.y) < 3)
      velocity.x = side * Math.max(10, Math.abs(velocity.x));

    // Give a sideways fling a little lift so it clears the bench.
    if (!dives(velocity.x, velocity.y))
      velocity.y = Math.max(velocity.y, Math.abs(velocity.x) * 0.22);

    return velocity.clampLength(0, 14);
  };

  return {
    record,
    speed,
    reset: () => {
      samples.length = 0;
    },
  };
};
