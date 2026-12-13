import {
  AdditiveBlending,
  type Blending,
  BufferAttribute,
  BufferGeometry,
  Points,
  PointsMaterial,
  type Vector3,
} from 'three';

/**
 * A small pool of bits that fly and fall: glowing sparks off the anvil, dust off a hard landing,
 * or, blended as paint is rather than glowing, drops of oil. It sends its bits to the screen only
 * while some are flying.
 */
export const sparksOf = (
  color: string,
  size: number,
  count: number,
  blending: Blending = AdditiveBlending,
) => {
  const positions = new Float32Array(count * 3).fill(-50);
  const velocities = new Float32Array(count * 3);
  const life = new Float32Array(count);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  const points = new Points(
    geometry,
    new PointsMaterial({
      color,
      size,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      blending,
    }),
  );
  points.frustumCulled = false;
  let next = 0;

  return {
    points,
    emit: (at: Vector3, amount: number, spread: number, up: number) => {
      for (let index = 0; index < amount; index++) {
        const slot = next;
        next = (next + 1) % count;
        positions.set([at.x, at.y, at.z], slot * 3);
        velocities.set(
          [
            (Math.random() - 0.5) * spread,
            up * (0.6 + Math.random() * 0.6),
            (Math.random() - 0.5) * spread,
          ],
          slot * 3,
        );
        life[slot] = 0.5 + Math.random() * 0.4;
      }
    },
    step: (seconds: number) => {
      let flying = false;

      for (let slot = 0; slot < count; slot++) {
        if ((life[slot] ?? 0) <= 0) continue;

        flying = true;
        life[slot] = (life[slot] ?? 0) - seconds;
        velocities[slot * 3 + 1] = (velocities[slot * 3 + 1] ?? 0) - 9 * seconds;

        for (let axis = 0; axis < 3; axis++)
          positions[slot * 3 + axis] =
            (positions[slot * 3 + axis] ?? 0) + (velocities[slot * 3 + axis] ?? 0) * seconds;

        if ((life[slot] ?? 0) <= 0 || (positions[slot * 3 + 1] ?? 0) < 0)
          positions[slot * 3 + 1] = -50;
      }

      const moved = geometry.attributes['position'];
      if (moved !== undefined && flying) moved.needsUpdate = true;
    },
  };
};
