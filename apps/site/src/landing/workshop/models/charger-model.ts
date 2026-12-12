import {
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Vector3,
} from 'three';

import type { Inks } from '../kit/inks';
import type { Spot } from '../kit/physics';
import { tiled } from '../kit/surfaces';
import {
  bake,
  ball,
  box,
  cylinder,
  groupOf,
  lampOf,
  light,
  type Materials,
  part,
  ring,
  rounded,
  spring,
  ventOf,
} from '../kit/parts';
import { chargePad } from './charge-pad';
import { indicators } from './indicator-lights';

/** One pick covers the pad, post and plug. The light test uses elapsed time so it can
 * finish even when reduced motion has stopped the animation clock. */
export interface ChargerModel {
  readonly group: Group;
  readonly lay: (out: number, port: Vector3, facing: Vector3, clock: number) => void;
  readonly show: (level: number | null, waiting: boolean, seconds: number, still: boolean) => void;
  readonly poke: () => void;
}

const meter = { bars: 5, gap: 0.017, run: 1.18 } as const;

/**
 * The cable's make: its thickness, how many lengths and sides it's laid in, how long its plug is,
 * how many beads of charge run down it while a robot charges, and how fast they run, in cable
 * lengths a second.
 */
const cable = { radius: 0.014, lengths: 32, sides: 6, plug: 0.1, beads: 3, flow: 0.9 } as const;

/** A tube of the cable's make whose points the charger lays afresh each frame, and its index, made once. */
const tubeOf = () => {
  const { lengths, sides } = cable;
  const geometry = new BufferGeometry();
  const index: Array<number> = [];
  const stride = sides + 1;

  for (let length = 0; length < lengths; length++)
    for (let side = 0; side < sides; side++) {
      const a = length * stride + side;
      index.push(a, a + 1, a + stride, a + 1, a + stride + 1, a + stride);
    }

  // Duplicate the seam so the woven sleeve follows the bend without stretching across the last face.
  const count = (lengths + 1) * stride * 3;
  const uv = new BufferAttribute(new Float32Array((lengths + 1) * stride * 2), 2);

  for (let length = 0; length <= lengths; length += 1)
    for (let side = 0; side <= sides; side += 1)
      uv.setXY(length * stride + side, length / lengths, side / sides);
  geometry.setAttribute('uv', uv);
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(count), 3));
  geometry.setIndex(index);

  return geometry;
};

/** Points along the cable, and the frame of each, worked out each frame without making anything. */
const points = Array.from({ length: cable.lengths + 1 }, () => new Vector3());

const along = new Vector3();

const across = new Vector3();

const round = new Vector3();

const ends = {
  tail: new Vector3(),
  from: new Vector3(),
  to: new Vector3(),
  at: new Vector3(),
  way: new Vector3(),
};

const turns = { dock: new Quaternion(), plugged: new Quaternion() };

const up = new Vector3(0, 1, 0);

const ahead = new Vector3(0, 0, 1);

/** A point `share` of the way along a cubic curve from `a` to `d`, pulled toward `b` and `c`. */
const curveAt = (out: Vector3, share: number, a: Vector3, b: Vector3, c: Vector3, d: Vector3) => {
  const rest = 1 - share;

  return out
    .copy(a)
    .multiplyScalar(rest * rest * rest)
    .addScaledVector(b, 3 * rest * rest * share)
    .addScaledVector(c, 3 * rest * share * share)
    .addScaledVector(d, share * share * share);
};

/** Eases in and out: slow from rest, quick through the middle, slow to rest again. */
const smooth = (share: number) => share * share * (3 - 2 * share);

/**
 * Lays the cable's tube along its points: each ring of sides round its point, turned with the
 * cable as it bends so the tube never twists, carrying the ring before it along.
 */
const layTube = (geometry: BufferGeometry) => {
  const { lengths, sides, radius } = cable;
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');

  points.forEach((point, index) => {
    const before = points[Math.max(0, index - 1)] ?? point;
    const after = points[Math.min(lengths, index + 1)] ?? point;
    along.subVectors(after, before).normalize();

    if (index === 0)
      across.set(Math.abs(along.x) > 0.9 ? 0 : 1, Math.abs(along.x) > 0.9 ? 1 : 0, 0);

    across.addScaledVector(along, -across.dot(along)).normalize();
    ends.at.crossVectors(along, across);

    for (let side = 0; side <= sides; side++) {
      const angle = (side / sides) * Math.PI * 2;
      round.copy(across).multiplyScalar(Math.cos(angle)).addScaledVector(ends.at, Math.sin(angle));
      const slot = index * (sides + 1) + side;
      normals.setXYZ(slot, round.x, round.y, round.z);
      positions.setXYZ(
        slot,
        point.x + round.x * radius,
        point.y + round.y * radius,
        point.z + round.z * radius,
      );
    }
  });

  positions.needsUpdate = true;
  normals.needsUpdate = true;
};

/** Where the charger stands and how tall it is, and the middle of the pad it charges robots on. */
export interface ChargerPlaces {
  readonly charger: Spot & { readonly top: number };
  readonly pad: Spot & { readonly radius: number };
}

/**
 * Builds the charger at `charger`: a dark post on a round foot, turned to face the pad, with a band in the
 * site's blue, a lamp on its cap, a clip on its front where the plug rests upright, and a cable
 * from high on its front to the plug, which hangs in a loop while it rests. `lay` reaches the plug
 * `out` of the way from its clip, in an arc, to the socket at `port` on the back of a robot's
 * head, turned into the way the head `facing` faces, and lays the cable to it, sagging. Plugged
 * in, beads of charge run down the cable, the lamps glow and both meters track the charge
 * until the cable retracts. A steel coil wraps the post's foot, an edge-lit ring
 * rims the foot and vents sit under the cap. The post and the plug are each baked on their own.
 */
export const chargerModel = (
  materials: Materials,
  inks: Inks,
  { charger, pad }: ChargerPlaces,
  anisotropy: number,
): ChargerModel => {
  const turn = Math.atan2(pad.x - charger.x, pad.z - charger.z);
  const lamp = lampOf();
  const plate = chargePad(materials, inks, anisotropy, pad);
  const bars = indicators(
    Array.from({ length: meter.bars }, (_, i) =>
      new BoxGeometry(0.064, 0.011, 0.004).translate(0, 0.251 + i * meter.gap, 0.082),
    ),
  );
  const post = groupOf(
    [
      bars.mesh,
      part(rounded(0.085, meter.bars * meter.gap + 0.01, 0.006, 0.003), materials.graphite, [
        0,
        0.25 + ((meter.bars - 1) * meter.gap) / 2,
        0.076,
      ]),
      part(spring(0.09, 0.007, 0.1, 5), materials.copper, [0, 0.09, 0]),
      part(cylinder(0.108, 0.118, 0.025, 32), materials.steel, [0, 0.049, 0]),
      part(cylinder(0.101, 0.112, 0.025, 32), materials.aluminium, [0, 0.154, 0]),
      part(cylinder(0.106, 0.106, 0.01, 32), materials.rubber, [0, 0.164, 0]),
      part(rounded(0.173, 0.323, 0.137, 0.025), materials.shell, [0, 0.514, -0.023]),
      part(rounded(0.165, 0.061, 0.164, 0.012), materials.graphite, [0, 0.675, 0]),
      part(rounded(0.166, 0.019, 0.165, 0.009), materials.amber, [0, 0.689, 0]),
      ...[-1, 1].flatMap((side) => [
        part(rounded(0.014, 0.255, 0.023, 0.006), materials.steel, [side * 0.068, 0.493, 0.056]),
        groupOf(
          [ventOf(materials, 0.081, 0.075, 5)],
          [side * 0.087, 0.572, -0.023],
          [0, (side * Math.PI) / 2, 0],
        ),
        part(rounded(0.006, 0.097, 0.046, 0.002), materials.graphite, [
          side * 0.087,
          0.445,
          -0.023,
        ]),
        part(box(0.007, 0.056, 0.011), materials.trim, [side * 0.089, 0.445, -0.023]),
      ]),
      part(ring(0.13, 0.004), materials.trim, [0, 0.031, 0], [Math.PI / 2, 0, 0]),
      groupOf([ventOf(materials, 0.1, 0.05, 4)], [0, charger.top - 0.075, -0.077], [0, Math.PI, 0]),
      part(cylinder(0.12, 0.14, 0.03, 24), materials.graphite, [0, 0.015, 0]),
      part(rounded(0.15, charger.top - 0.06, 0.15, 0.03), materials.graphite, [
        0,
        (charger.top - 0.06) / 2 + 0.03,
        0,
      ]),
      part(rounded(0.155, 0.06, 0.155, 0.02), materials.blue, [0, 0.2, 0]),
      part(rounded(0.17, 0.035, 0.17, 0.015), materials.steel, [0, charger.top - 0.0175, 0]),
      part(cylinder(0.052, 0.06, 0.016, 20), materials.graphite, [0, charger.top + 0.006, 0]),
      part(cylinder(0.038, 0.041, 0.022, 20), lamp, [0, charger.top + 0.023, 0]),
      part(cylinder(0.025, 0.037, 0.008, 20), materials.chrome, [0, charger.top + 0.036, 0]),
      part(cylinder(0.026, 0.026, 0.04, 14), materials.steel, [0, 0.37, 0.1]),
      part(rounded(0.06, 0.02, 0.04, 0.008), materials.graphite, [0, 0.36, 0.08]),
      part(
        cylinder(0.024, 0.024, 0.03, 14),
        materials.rubber,
        [0, charger.top - 0.08, 0.08],
        [Math.PI / 2, 0, 0],
      ),
    ],
    [charger.x, 0, charger.z],
    [0, turn, 0],
  );

  const plugLamp = lampOf();
  const plug = groupOf([
    part(rounded(0.052, 0.052, cable.plug - 0.02, 0.012), materials.shell, [0, 0, -0.01]),
    part(rounded(0.057, 0.057, 0.019, 0.008), materials.copper, [0, 0, -0.022]),
    ...[0, 1, 2].map((i) => part(ring(0.017, 0.003), materials.rubber, [0, 0, -0.051 - i * 0.008])),
    part(
      cylinder(0.014, 0.014, 0.03, 10),
      materials.steel,
      [0, 0, cable.plug / 2],
      [Math.PI / 2, 0, 0],
    ),
    part(
      cylinder(0.028, 0.028, 0.01, 16),
      plugLamp,
      [0, 0, cable.plug / 2 - 0.022],
      [Math.PI / 2, 0, 0],
    ),
  ]);

  const tube = new Mesh(
    tubeOf(),
    new MeshStandardMaterial({
      ...tiled(materials.surfaces.carbon, 10, 1),
      color: '#424952',
      metalness: 0.13,
      roughness: 0.7,
    }),
  );
  tube.castShadow = true;
  tube.receiveShadow = true;
  tube.frustumCulled = false;

  const bead = lampOf();
  const beads = Array.from({ length: cable.beads }, () => {
    const mesh = new Mesh(ball(0.02), bead);
    mesh.visible = false;

    return mesh;
  });

  const facing = new Vector3(Math.sin(turn), 0, Math.cos(turn));
  const local = (x: number, y: number, z: number) =>
    new Vector3(
      charger.x + facing.x * z + facing.z * x,
      y,
      charger.z + facing.z * z - facing.x * x,
    );
  const exit = local(0, charger.top - 0.08, 0.1);
  const dock = local(0, 0.42, 0.1);
  const pull = exit
    .clone()
    .addScaledVector(facing, 0.18)
    .add(new Vector3(0, -0.12, 0));
  turns.dock.setFromUnitVectors(ahead, up);
  let laid = -1;

  let since: number = meter.run;
  const show = (level: number | null, waiting: boolean, seconds: number, still: boolean) => {
    const test = since >= meter.run ? -1 : still ? 1 : since / meter.run;
    since = Math.min(meter.run, since + seconds);
    plate.show(level, waiting, test);
    bars.lights.forEach((set, i) => {
      if (test >= 0 && (still || i <= test * meter.bars)) set('#fbfff0');
      else if (level !== null) set(i < level * meter.bars ? '#65ffc5' : '#1e3b43');
      else if (waiting) set(inks.attention);
      else set(i < 3 ? '#99eaff' : '#193140');
    });
    light(
      lamp,
      test >= 0 ? '#dbffff' : level !== null ? inks.done : waiting ? inks.attention : inks.primary,
      test >= 0 ? 2 : 0.68,
    );
  };

  const lay = (out: number, port: Vector3, toward: Vector3, clock: number) => {
    const plugged = out >= 1;
    if (out === 0 && laid === 0) return;

    laid = out;
    const reach = smooth(out);
    turns.plugged.setFromUnitVectors(ahead, toward);
    plug.quaternion.slerpQuaternions(turns.dock, turns.plugged, reach);
    ends.to.copy(port).addScaledVector(toward, 0.015 - cable.plug / 2);
    plug.position
      .lerpVectors(dock, ends.to, reach)
      .addScaledVector(up, Math.sin(reach * Math.PI) * 0.22)
      .addScaledVector(toward, -Math.sin(reach * Math.PI) * 0.14);

    ends.way.copy(ahead).applyQuaternion(plug.quaternion);
    ends.tail.copy(plug.position).addScaledVector(ends.way, -cable.plug / 2);
    ends.from.copy(ends.tail).addScaledVector(ends.way, -0.22).addScaledVector(up, -0.04);
    points.forEach((point, index) =>
      curveAt(point, index / cable.lengths, exit, pull, ends.from, ends.tail),
    );
    layTube(tube.geometry);

    beads.forEach((mesh, index) => {
      mesh.visible = plugged;

      if (!plugged) return;

      const share = (clock * cable.flow + index / cable.beads) % 1;
      curveAt(mesh.position, share, exit, pull, ends.from, ends.tail);
    });
    light(bead, inks.primary, plugged ? 1 : 0);
    light(plugLamp, inks.done, plugged ? 0.6 + 0.3 * Math.sin(clock * 4) : 0);
  };

  show(null, false, 0, true);
  lay(0, dock, up, 0);

  return {
    group: groupOf([bake(plate.group), bake(post), bake(plug), tube, ...beads]),
    show,
    lay,
    poke: () => {
      since = 0;
    },
  };
};
