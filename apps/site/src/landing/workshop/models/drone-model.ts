import {
  AdditiveBlending,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  MathUtils,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';

import {
  bake,
  ball,
  box,
  cylinder,
  groupOf,
  lampOf,
  type Materials,
  onePass,
  part,
  rounded,
} from '../kit/parts';
import { barrelOf, type DroneKind, lensOf, liveries } from './drone-paint';
import type { Flight } from './drones';

const sides = [-1, 1] as const;

const half = Math.PI / 2;

const rim = (radius: number, tube: number) => new TorusGeometry(radius, tube, 6, 36);

/** A duct pivots at the shoulder. The motor and its swept, tipped blades turn inside it. */
const fanOf = (materials: Materials, coat: MeshStandardMaterial, side: number) => {
  const { graphite, copper, aluminium, rubber } = materials;
  const rotor = groupOf(
    Array.from({ length: 5 }, (_, i) =>
      groupOf(
        [
          part(rounded(0.057, 0.004, 0.023, 0.002), graphite, [0.041, 0, 0.005], [0.26, -0.24, 0]),
          part(box(0.005, 0.004, 0.021), aluminium, [0.066, 0, 0.011], [0.26, -0.24, 0]),
        ],
        [0, 0, 0],
        [0, (i * Math.PI * 2) / 5, 0],
      ),
    ),
    [side * 0.122, 0, 0],
  );
  const duct = groupOf(
    [
      part(new CylinderGeometry(0.085, 0.081, 0.037, 36, 1, true), coat),
      part(rim(0.081, 0.008), aluminium, [0, 0.017, 0], [half, 0, 0]),
      part(rim(0.078, 0.008), rubber, [0, -0.016, 0], [half, 0, 0]),
      part(rim(0.077, 0.003), copper, [0, 0.01, 0], [half, 0, 0]),
      part(cylinder(0.019, 0.022, 0.044), graphite),
      part(cylinder(0.011, 0.014, 0.008), copper, [0, 0.024, 0]),
      part(rounded(0.155, 0.008, 0.012, 0.004), graphite, [0, -0.019, 0]),
      part(
        rounded(0.042, 0.009, 0.007, 0.003),
        side < 0 ? materials.fault : materials.ready,
        [0, 0, 0.084],
      ),
    ],
    [side * 0.122, 0, 0],
  );
  const joint = groupOf(
    [
      rotor,
      duct,
      part(cylinder(0.025, 0.025, 0.05), graphite, [side * 0.02, 0, 0], [0, 0, half]),
      part(cylinder(0.027, 0.027, 0.009), copper, [side * 0.023, 0, 0], [0, 0, half]),
    ],
    [side * 0.16, 0.032, -0.018],
  );
  bake(rotor);
  bake(joint, [rotor]);

  return { joint, rotor, side };
};

/** Azimuth runs from the belly, over the crown and back. Each door keeps its slice of the print. */
const armourOf = (from: number, to: number) => {
  const segments = Math.ceil((to - from) * 64);
  const arc = new SphereGeometry(
    0.18,
    segments,
    22,
    from * 2 * Math.PI,
    (to - from) * 2 * Math.PI,
    0.79,
    1.78,
  );
  arc.rotateX(half).rotateZ(half);
  const uv = arc.getAttribute('uv');

  for (let i = 0; i < uv.count; i += 1) {
    uv.setXY(i, 1 - from - uv.getX(i) * (to - from), 1 - uv.getY(i));
  }

  return arc;
};

/** Two clamshell doors swing clear of the cargo cradle or the scanner's extending prism. */
const bayOf = (materials: Materials, barrel: MeshStandardMaterial, kind: DroneKind) => {
  const doors = sides.map((side) => {
    const leaf = side > 0 ? armourOf(0.002, 0.117) : armourOf(0.883, 0.998);
    const x = side * 0.12;
    const y = -0.129;
    // Turn the inner skin inwards. Rolled lips finish the edges exposed as it opens.
    const backing = leaf.clone().scale(0.956, 0.956, 0.956);
    const triangles = backing.getIndex();

    if (triangles !== null) {
      for (let i = 0; i < triangles.count; i += 3) {
        const a = triangles.getX(i);
        triangles.setX(i, triangles.getX(i + 1));
        triangles.setX(i + 1, a);
      }
    }

    backing.computeVertexNormals();
    const lip = new TorusGeometry(0.176, 0.0045, 6, 24, 1.78)
      .rotateZ(0.79)
      .rotateX(Math.PI)
      .rotateY(-half)
      .rotateZ(side * 0.012);
    const door = groupOf(
      [
        part(leaf, barrel, [-x, -y, 0]),
        part(backing, materials.graphite, [-x, -y, 0]),
        part(lip, materials.aluminium, [-x, -y, 0]),
        part(
          new TorusGeometry(0.125, 0.005, 6, 12, 0.71),
          materials.steel,
          [-x, -y, 0.125],
          [0, 0, -half + (side < 0 ? -0.725 : 0.015)],
        ),
        part(cylinder(0.012, 0.012, 0.116), materials.steel, [0, 0, -0.01], [half, 0, 0]),
        part(cylinder(0.014, 0.014, 0.019), materials.copper, [0, 0, 0.038], [half, 0, 0]),
      ],
      [x, y, 0],
    );

    return { side, door: bake(door) };
  });
  const claws =
    kind === 'courier'
      ? sides.map((side) => {
          const finger = groupOf(
            [
              part(rounded(0.017, 0.061, 0.048, 0.006), materials.steel, [0, -0.028, 0]),
              part(rounded(0.02, 0.023, 0.052, 0.005), materials.rubber, [
                -side * 0.004,
                -0.048,
                0,
              ]),
              part(cylinder(0.012, 0.012, 0.055, 12), materials.copper, [0, 0, 0], [half, 0, 0]),
            ],
            [side * 0.065, 0.01, 0],
          );

          return { side, finger: bake(finger) };
        })
      : [];
  const fingers = claws.map(({ finger }) => finger);
  const tool = groupOf(
    kind === 'courier'
      ? [
          part(rounded(0.139, 0.031, 0.089, 0.012), materials.graphite, [0, 0.021, 0]),
          part(rounded(0.091, 0.006, 0.032, 0.003), materials.amber, [0, 0.005, 0]),
          ...fingers,
        ]
      : [
          part(cylinder(0.06, 0.046, 0.051), materials.graphite),
          part(cylinder(0.051, 0.051, 0.009), materials.copper, [0, -0.019, 0]),
          part(cylinder(0.046, 0.038, 0.012), materials.trim, [0, -0.029, 0]),
          part(ball(0.033), materials.glass, [0, -0.017, 0]),
        ],
  );

  tool.add(
    part(cylinder(0.028, 0.028, 0.064, 16), materials.steel, [0, 0.055, 0]),
    part(cylinder(0.042, 0.042, 0.01, 16), materials.copper, [0, 0.038, 0]),
  );

  return { doors, claws, tool: bake(tool, fingers) };
};

/** The visor is a spherical bearing. Lids ride just outside it, each hinged about the same axle. */
const visorOf = (materials: Materials, coat: MeshStandardMaterial, kind: DroneKind) => {
  const glow = liveries[kind].glow;
  const eyes = groupOf([]);

  if (kind === 'camera') {
    const optic = new SphereGeometry(0.12, 48, 12, 0, 2 * Math.PI, 0, 0.696).rotateX(half);
    const uv = optic.getAttribute('uv');
    const position = optic.getAttribute('position');

    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(i, 0.5 + position.getX(i) / 0.154, 0.5 + position.getY(i) / 0.154);
    }

    eyes.add(
      part(optic, new MeshBasicMaterial({ map: lensOf(glow), toneMapped: false })),
      part(rim(0.077, 0.003), materials.steel, [0, 0, 0.09]),
    );
  } else {
    const screen = new MeshBasicMaterial({
      color: new Color(glow).multiplyScalar(1.55),
      toneMapped: false,
    });
    sides.forEach((side) => {
      const pupil =
        kind === 'scanner'
          ? part(rounded(0.03, 0.06, 0.022, 0.011), screen, [0, 0.002, 0.118])
          : part(new TorusGeometry(0.0215, 0.0075, 8, 20, Math.PI), screen, [0, -0.011, 0.12]);

      if (kind === 'courier') {
        for (const yaw of [0.49, 0.61]) {
          eyes.add(
            groupOf(
              [
                part(
                  rounded(0.006, 0.014, 0.005, 0.002),
                  materials.fault,
                  [0, 0, 0.119],
                  [0, 0, -0.45],
                ),
              ],
              [0, 0, 0],
              [0.27, side * yaw, 0],
            ),
          );
        }
      }

      eyes.add(groupOf([pupil], [0, 0, 0], [0, side * 0.34, 0]));
    });
  }

  const lids = sides.map((side) => {
    const arc = new SphereGeometry(0.129, 32, 12, side > 0 ? 0 : Math.PI, Math.PI, 0, 1.22).rotateX(
      half,
    );
    const lid = groupOf([
      part(arc, coat),
      part(
        new TorusGeometry(0.129, 0.0025, 6, 28, 2.44),
        materials.graphite,
        [0, 0, 0],
        [half, 0, half - 1.22],
      ),
    ]);

    return { side, lid: bake(lid) };
  });

  const dial = groupOf(
    Array.from({ length: 40 }, (_, i) => {
      const turn = (i * Math.PI) / 20;
      const finish = i === 0 ? materials.fault : materials.aluminium;

      return part(
        box(0.003, i % 5 === 0 ? 0.011 : 0.005, 0.002),
        finish,
        [0.115 * Math.sin(turn), 0.115 * Math.cos(turn), 0.061],
        [0, 0, -turn],
      );
    }),
  );
  bake(dial);
  const lens = groupOf(
    [
      part(new SphereGeometry(0.118, 40, 24), materials.glass),
      part(cylinder(0.119, 0.117, 0.036, 48), materials.graphite, [0, 0, 0.041], [half, 0, 0]),
      part(rim(0.12, 0.007), materials.steel, [0, 0, 0.055]),
      part(rim(0.11, 0.003), materials.copper, [0, 0, 0.061]),
      dial,
      ...lids.map(({ lid }) => lid),
      eyes,
    ],
    [0, 0, 0.072],
  );
  bake(eyes);
  bake(lens, [eyes, dial, ...lids.map(({ lid }) => lid)]);

  return { lens, lids, eyes, dial };
};

interface Expression {
  readonly flight: Flight;
  readonly clock: number;
  readonly seconds: number;
  readonly noticed: boolean;
  readonly working: boolean;
  readonly loaded?: boolean;
  readonly shutter: number;
}

/** A spherical inspection bot, its optics, landing doors, folding impellers and work light. */
export const droneModel = (materials: Materials, ink: string, kind: DroneKind) => {
  const { graphite, aluminium, copper, steel, rubber } = materials;
  const { paint, id } = liveries[kind];
  const coat = new MeshStandardMaterial({
    ...materials.surfaces.enamel,
    color: paint,
    roughness: 0.37,
    metalness: 0.18,
  });
  const barrel = barrelOf(materials.surfaces.enamel, kind);
  const fans = sides.map((side) => fanOf(materials, coat, side));
  const visor = visorOf(materials, coat, kind);
  const bay = bayOf(materials, barrel, kind);
  const { lens, lids, eyes, dial } = visor;
  const { doors, claws, tool } = bay;
  const lamp = lampOf();
  const aerial = groupOf(
    [
      part(cylinder(0.006, 0.008, 0.093, 12), steel, [0, 0.041, 0]),
      part(cylinder(0.013, 0.017, 0.03, 16), graphite, [0, 0.014, 0]),
      part(ball(0.019), copper, [0, 0.087, 0]),
      part(ball(0.016), lamp, [0, 0.093, 0.006]),
    ],
    [-0.085, 0.14, -0.022],
    [0, 0, 0.48],
  );

  if (kind === 'courier') {
    // A postal flag on the mast, its envelope picked out in steel wire.
    aerial.add(
      part(rounded(0.07, 0.044, 0.01, 0.005), materials.shell, [-0.04, 0.061, 0]),
      ...sides.map((side) =>
        part(
          box(0.037, 0.0045, 0.002),
          materials.graphite,
          [-0.04 + side * 0.015, 0.065, 0.005],
          [0, 0, side * 0.55],
        ),
      ),
    );
  } else if (kind === 'scanner') {
    aerial.add(
      part(rim(0.033, 0.004), copper, [0, 0.091, 0]),
      part(rim(0.027, 0.0025), materials.ready, [0, 0.091, 0]),
    );
  }

  bake(aerial);

  const light = new MeshBasicMaterial({
    color: ink,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: DoubleSide,
    ...onePass,
    blending: AdditiveBlending,
  });
  const cone = part(new ConeGeometry(0.3, 1, 32, 1, true), light, [0, -0.5, 0]);
  cone.castShadow = cone.receiveShadow = false;
  const beam = groupOf([cone]);
  const moving = [
    beam,
    lens,
    aerial,
    tool,
    ...doors.map(({ door }) => door),
    ...fans.map(({ joint }) => joint),
  ];
  const group = groupOf([
    part(new SphereGeometry(0.17, 32, 20), graphite),
    part(armourOf(0.12, 0.88), barrel),
    part(rim(0.129, 0.008), rubber, [0, 0, 0.122]),
    part(rim(0.13, 0.004), aluminium, [0, 0, 0.127]),
    part(rim(0.096, 0.008), steel, [0, 0, -0.148]),
    part(cylinder(0.089, 0.089, 0.023, 36), rubber, [0, 0, -0.151], [half, 0, 0]),
    part(rim(0.066, 0.004), copper, [0, 0, -0.164]),
    ...Array.from({ length: 7 }, (_, i) =>
      part(rounded(0.12 - (i - 3) ** 2 * 0.006, 0.008, 0.012, 0.003), graphite, [
        0,
        (i - 3) * 0.017,
        -0.165,
      ]),
    ),
    ...sides.flatMap((side) => [
      part(cylinder(0.061, 0.061, 0.029, 32), rubber, [side * 0.164, 0.032, -0.018], [0, 0, half]),
      part(rim(0.051, 0.005), steel, [side * 0.178, 0.032, -0.018], [0, half, 0]),
      part(rounded(0.022, 0.036, 0.122, 0.011), graphite, [side * 0.101, -0.144, 0]),
      part(rounded(0.026, 0.014, 0.133, 0.007), rubber, [side * 0.101, -0.168, 0]),
    ]),
    ...moving,
  ]);
  group.rotation.order = 'YXZ';
  bake(group, moving);

  // Aim from the end of the moving tool. Banking the hull mustn't move the spot off the build.
  const down = new Vector3(0, -1, 0);
  const way = new Vector3();
  const shineAt = (target: Vector3, width: number) => {
    way.copy(target);
    group.worldToLocal(way).sub(beam.position);
    beam.scale.set(width, way.length(), width);
    beam.quaternion.setFromUnitVectors(down, way.normalize());
  };

  let spread = 1;
  let attention = 0;
  let startled = 0;
  let open = 0;
  const phase = Number(id) * 1.9;
  const pose = ({
    flight,
    clock,
    seconds,
    noticed,
    working,
    shutter,
    loaded = false,
  }: Expression) => {
    const dead = flight.mode === 'wrecked';
    const loose = flight.mode === 'thrown';
    const held = flight.mode === 'held';
    const flying = flight.mode === 'flying' && flight.rotors > 0.5;
    const t = clock + phase;
    startled = Math.max(0, startled - seconds);
    const alert = !dead && !loose && (held || noticed || startled > 0 || working);
    const extend = held || flying;
    spread = MathUtils.damp(spread, extend ? 1 : 0, 7, seconds);
    const deploying = extend && (loaded || working || startled > 0.55 || light.opacity > 0.035);
    attention = MathUtils.damp(attention, alert ? 1 : 0, 8, seconds);
    open = MathUtils.damp(open, deploying ? 1 : 0, deploying ? 22 : 10, seconds);

    // Keep the cradle inside until its doors have cleared it, and retract it first.
    const travel = MathUtils.smoothstep(open, 0.42, 0.94);
    doors.forEach(({ side, door }) => {
      door.rotation.z = side * MathUtils.smoothstep(open, 0, 0.66) * 1.15;
    });
    claws.forEach(({ side, finger }) => {
      const apart = loaded ? 0 : MathUtils.smoothstep(open, 0.81, 0.99) * 0.86;
      finger.rotation.z = MathUtils.damp(finger.rotation.z, side * apart, 30, seconds);
    });
    tool.position.y = -0.1 - travel * 0.112;
    tool.visible = travel > 0;
    beam.visible = light.opacity > 0.001;
    beam.position.y = Math.min(-0.17, tool.position.y - (kind === 'courier' ? 0 : 0.05));

    const blink = Math.max(0, 1 - Math.abs((t % 4.3) - 0.72) / 0.15);
    const shut = dead ? 1 : Math.max(loose ? 0.84 : 0, blink, shutter);
    const squint = 0.99 + 0.15 * attention + 0.045 * Math.sin(t * 2);
    dial.rotation.z = attention * 0.54 + travel * 0.75;

    if (kind === 'scanner') dial.rotation.z += clock * 0.4;
    lids.forEach(({ lid, side }) => {
      lid.rotation.x = side * (1 - shut) * squint;
    });
    eyes.visible = shut < 0.98;
    eyes.rotation.y = (1 - attention) * Math.sin(t * 2.3) * 0.16;
    eyes.rotation.x = (1 - attention) * Math.sin(t * 1.5) * 0.085 - attention * 0.14;

    if (kind === 'scanner') eyes.rotation.y += travel * Math.sin(t * 8) * 0.26;

    if (kind === 'courier') eyes.rotation.z = attention * Math.sin(t * 7) * 0.12;
    lens.position.z = 0.072 + attention * (kind === 'camera' ? 0.029 : 0.009);
    aerial.rotation.z = 0.48 - 0.24 * attention + 0.06 * Math.sin(t * 4);

    if (kind === 'courier') aerial.rotation.z -= travel * 0.36;
    aerial.rotation.x = dead ? -1.4 : -0.23 + 0.14 * Math.sin(t * 2.5);
    fans.forEach(({ joint, side }) => {
      const lift = 0.19 + attention * 0.39 + Math.sin(3 * t + side) * 0.06;
      joint.rotation.z = side * MathUtils.lerp(-0.45, lift, spread);
      joint.rotation.x = 0.29 + attention * 0.29 + 0.1 * Math.cos(t * 2 + side);
    });
  };

  return {
    group,
    rotors: fans.map(({ rotor }) => rotor),
    visor,
    bay,
    beam,
    light,
    lamp,
    pose,
    shineAt,
    poke: () => {
      startled = 1.1;
    },
  };
};
