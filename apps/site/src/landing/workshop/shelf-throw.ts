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

/** Use the last part of a swipe. A single tiny final movement or a duplicate
 * pointer event at the edge shouldn't kill the throw, but holding still should. */
export const throwTrail = () => {
  const samples: Array<{ at: number; x: number; y: number }> = [];
  const record = (at: number, { x, y }: Vector3) => {
    const last = samples.at(-1);
    if (last?.x === x && last.y === y) return;

    // On a busy frame a whole flick can arrive in one move after a long hold.
    while (samples.length > 1 && at - (samples[0]?.at ?? at) > 90) samples.shift();

    if (last !== undefined && at - last.at > 90) last.at = at - 90;
    samples.push({ at, x, y });
  };

  const speed = (now: number) => {
    const first = samples[0];
    const last = samples.at(-1);
    if (first === undefined || last === undefined) return new Vector3();
    const moving = 1 - MathUtils.smoothstep(now - last.at, 36, 100);
    const span = Math.max(16, last.at - first.at);
    const velocity = new Vector3(last.x - first.x, last.y - first.y, 0);
    velocity.multiplyScalar((1000 * moving) / span);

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
