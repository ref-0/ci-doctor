import { type Group, MathUtils, Vector3 } from 'three';

import { bake, cylinder, groupOf, type Materials, part } from '../kit/parts';

/** A pair of telescoping landing rails under the fan mounts. The camera can still
 * open between them. Each rubber grip is also the target for the corresponding palm. */
export const railsOf = (drone: Group, materials: Materials) => {
  const { steel, graphite, copper, rubber } = materials;
  const cross = [0, 0, Math.PI / 2] as const;
  const rail = (side: -1 | 1) => {
    const from = new Vector3(side * 0.15, 0, -0.018);
    const travel = new Vector3(side * 0.116, -0.282, 0.08);
    const length = travel.length();
    const rod = bake(
      groupOf([
        part(cylinder(0.013, 0.013, length, 12), steel, [0, -length / 2, 0]),
        part(cylinder(0.022, 0.018, length * 0.55, 12), graphite, [0, -length * 0.275, 0]),
        part(cylinder(0.021, 0.021, 0.019, 12), copper, [0, -length * 0.55, 0]),
      ]),
    );
    rod.position.copy(from);
    rod.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), travel.clone().normalize());
    const grip = bake(
      groupOf([
        part(cylinder(0.021, 0.021, 0.17, 16), rubber, [0, 0, 0], cross),
        ...[-1, 1].flatMap((end) => [
          part(cylinder(0.027, 0.027, 0.018, 16), steel, [end * 0.074, 0, 0], cross),
          part(cylinder(0.023, 0.023, 0.008, 16), copper, [end * 0.06, 0, 0], cross),
        ]),
      ]),
    );
    drone.add(rod, grip);

    return {
      grip,
      extend: (share: number) => {
        rod.visible = grip.visible = share > 0;
        rod.scale.y = share;
        grip.position.copy(from).addScaledVector(travel, share);
        grip.position.x += side * 0.074;
      },
    };
  };

  const left = rail(-1);
  const right = rail(1);
  let extension = 0;

  return {
    handles: [left.grip, right.grip] as const,
    pose: (extended: boolean, seconds: number) => {
      extension = MathUtils.clamp(extension + seconds * (extended ? 4 : -5), 0, 1);
      const share = MathUtils.smoothstep(extension, 0, 1);
      left.extend(share);
      right.extend(share);
    },
  };
};
