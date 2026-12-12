import { DynamicDrawUsage, type Group, InstancedMesh, type Material, Matrix4 } from 'three';

import { box, cylinder, groupOf, type Materials, part, ring, rounded, twinOf } from '../kit/parts';

const axle = 0.12;

const radius = 0.068;

const halfLoop = 2 * axle + Math.PI * radius;

const pads = 26;

const pitch = (2 * halfLoop) / pads;

/** From the top run, over the nose, then the same path upside down on the way back. */
export const placePad = (matrix: Matrix4, distance: number) => {
  const at = distance % halfLoop;
  const up = Math.floor(distance / halfLoop) % 2 === 0;
  const sign = up ? 1 : -1;
  const angle = Math.max(0, at - 2 * axle) / radius;
  const y = radius * Math.cos(angle);
  const z = Math.min(at - axle, axle) + radius * Math.sin(angle);

  matrix.makeRotationX(up ? angle : angle + Math.PI).setPosition(0, sign * y, sign * z);
};

/** The wheels stay separate through the bake. The pads on each track draw in a single call. */
export const tracksOf = (materials: Materials, enamel: Material, feet: number) => {
  const { rubber, graphite, steel, copper, aluminium } = materials;
  const tread = twinOf(graphite);
  const wheels: Array<Group> = [];
  const belts: Array<InstancedMesh> = [];
  const track = (side: number) => {
    const belt = new InstancedMesh(box(0.15, 0.014, 0.025), tread, pads);
    belt.instanceMatrix.setUsage(DynamicDrawUsage);
    belt.receiveShadow = true;
    belts.push(belt);
    const spokes = [-axle, 0, axle].map((z) => {
      const wheel = groupOf(
        [
          part(cylinder(0.052, 0.052, 0.014, 20), steel, [0, 0, 0], [0, 0, Math.PI / 2]),
          part(ring(0.043, 0.005), graphite, [side * 0.008, 0, 0], [0, Math.PI / 2, 0]),
          part(
            cylinder(0.022, 0.022, 0.013, 12),
            copper,
            [side * 0.012, 0, 0],
            [0, 0, Math.PI / 2],
          ),
          part(
            cylinder(0.012, 0.012, 0.007, 6),
            graphite,
            [side * 0.019, 0, 0],
            [0, 0, Math.PI / 2],
          ),
          ...[0, 1, 2].map((n) => {
            const a = (n * Math.PI * 2) / 3;

            return part(
              box(0.006, 0.022, 0.009),
              aluminium,
              [side * 0.01, 0.03 * Math.cos(a), 0.03 * Math.sin(a)],
              [a, 0, 0],
            );
          }),
        ],
        [side * 0.076, 0, z],
      );
      wheels.push(wheel);

      return wheel;
    });

    return groupOf(
      [
        part(box(0.14, 0.13, axle * 2), rubber),
        ...[-axle, axle].map((z) =>
          part(cylinder(0.065, 0.065, 0.14, 24), rubber, [0, 0, z], [0, 0, Math.PI / 2]),
        ),
        part(rounded(0.16, 0.028, 0.292, 0.013), enamel, [0, 0.09, 0]),
        part(box(0.108, 0.012, 0.009), graphite, [0, 0.09, 0.144]),
        part(box(0.082, 0.006, 0.009), materials.amber, [0, 0.09, 0.147]),
        belt,
        ...spokes,
      ],
      [side * 0.13, -feet + 0.075, 0],
    );
  };

  const legs = [track(-1), track(1)] as const;
  const matrix = new Matrix4();
  const roll = (distance: number) => {
    for (let index = 0; index < pads; index++) {
      placePad(matrix, index * pitch + (distance % pitch));

      for (const belt of belts) belt.setMatrixAt(index, matrix);
    }

    for (const belt of belts) belt.instanceMatrix.needsUpdate = true;

    for (const wheel of wheels) wheel.rotation.x = distance / 0.052;
  };

  roll(0);

  return { legs, wheels, roll };
};

export type Tracks = ReturnType<typeof tracksOf>;
