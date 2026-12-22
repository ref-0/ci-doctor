import { type Object3D, Vector3 } from 'three';

import { bench, bin, hopper, groundAt, heavy as box, pad, type StationKind } from './layout';
import { between, eased } from './models/hatch-model';
import type { Carrier, Cargo } from './models/hauler-model';
import type { Floodlight } from './models/lamps-model';

/** Where to look on a machine and how much of the floor around it to keep in the shot. */
export interface EquipmentFrame {
  readonly at: Vector3;
  readonly height: number;
  readonly width: number;
  readonly turn: number;
  readonly pitch: number;
  readonly wide?: number;
}

interface Lens {
  readonly aspect: number;
  readonly fov: number;
}

interface RestView {
  readonly position: Vector3;
  readonly target: Vector3;
}

/** Shoot along the machine's own axes, leaving the visitor's drag free to orbit it.
 * The hauler hands off its box beyond the wide shot. Ease back there as it leaves. */
export const equipmentEye = (
  frame: EquipmentFrame,
  { aspect, fov }: Lens,
  orbit: number,
  rest: RestView,
) => {
  const { at, pitch, turn } = frame;
  const distance =
    Math.max(frame.height, frame.width / aspect) / (2 * Math.tan((fov * Math.PI) / 360));
  const reach = distance * Math.cos(pitch);
  const position = new Vector3(
    Math.sin(turn + orbit) * reach,
    distance * Math.sin(pitch),
    Math.cos(turn + orbit) * reach,
  );

  const wide = frame.wide ?? 0;

  return {
    position: position.add(at).lerp(rest.position, wide),
    target: at.clone().lerp(rest.target, wide),
  };
};

/** The load rises out ahead of the cab, then draws in over the nose. Look back into the room as the hauler leaves it. */
export const haulerFrame = (tug: Carrier, load: Cargo): EquipmentFrame => {
  const { x, z, driver, lift } = tug;
  const loaded = load.state === 'held';
  const working = driver !== null || loaded;
  const dx = load.x - x;
  const dz = load.z - z;
  const gap = Math.hypot(dx, dz);
  const approaching = tug.phase === 'fetching' && load.state === 'waiting';
  const near = approaching ? 1 - eased(between(gap, 1.46, 3.18)) : 0;
  const reach = loaded ? 1 : near;
  const up = Math.max(lift, reach);
  const at = new Vector3(
    x + dx * 0.39 * reach,
    groundAt(x) + (working ? 0.723 : 0.41) + 0.089 * up,
    z + dz * 0.39 * reach,
  );

  // Ease broadside for the lift. Finish the move before the driver turns to leave,
  // so the camera never swings round with the steering.
  const side = (dx * 0.28 - dz) / Math.max(0.01, gap);
  const across = reach * (1 - eased(between(lift, 0.63, 1)));

  return {
    at,
    height: (working ? 2.06 : 1.49) + 0.46 * up,
    width: (working ? 2.13 : 1.77) + 0.91 * up,
    turn: working ? side * across : -0.26,
    pitch: 0.36 + 0.178 * up,
    wide: eased(between(-x, bench.halfWidth - 0.9, bench.halfWidth + 1.16)),
  };
};

/** Stay with a heavy box while it falls, then widen to the whole lift as the beam takes it. */
export const cargoFrame = (tug: Carrier, load: Cargo): EquipmentFrame =>
  load.state === 'held' || load.state === 'none'
    ? haulerFrame(tug, load)
    : {
        at: new Vector3(load.x, load.y + box.half, load.z),
        height: 1.14,
        width: 1.17,
        turn: -0.32,
        pitch: 0.36,
      };

/** Frame the hatch from above, easing down to face the lenses as they clear the floor. */
export const floodFrame = ({ stand, aim }: Floodlight, raised: number): EquipmentFrame => {
  const up = eased(between(raised, 0.105, 0.547));
  const yaw = Math.atan2(aim.x - stand.x, aim.z - stand.z);

  return {
    at: new Vector3(stand.x, 0.047 + up * 0.61, stand.z),
    height: 1.18 + up * 0.69,
    width: 1.24,
    turn: yaw - Math.sign(stand.x) * (0.684 - 0.285 * up),
    pitch: 0.754 - 0.552 * up,
  };
};

/** The work surface and the separately pickable machine on it share one composition. */
export const benchFrame = (
  kind: Exclude<StationKind, 'hub'>,
  { position, rotation }: Pick<Object3D, 'position' | 'rotation'>,
): EquipmentFrame => {
  const tall = kind !== 'electronics';
  const at = position.clone();
  at.y += kind === 'welding' ? 0.65 : tall ? 0.565 : 0.46;

  return {
    at,
    height: kind === 'welding' ? 2.05 : tall ? 1.881 : 1.68,
    width: 2.17,
    turn: rotation.y + (kind === 'assembly' ? -0.243 : 0.196),
    pitch: tall ? 0.34 : 0.417,
  };
};

/** Back up for taller stacks. As the deck goes down, tip the camera over the
 * near rail to expose the pocket under the two retracting leaves. */
export const elevatorFrame = (depth: number, load: number): EquipmentFrame => {
  const open = eased(between(depth, 0.04, 0.99));
  const high = (1 - open) * (load > 8 ? 0.54 : load > 4 ? 0.26 : 0);

  return {
    at: new Vector3(bin.x + 0.148, 0.499 + high * 0.55 - open * 0.498, bin.z + 0.251),
    width: 2.192,
    height: 1.725 + high + open * 0.86,
    turn: 0.309 * (1 - open) + 0.095,
    pitch: 0.509 + 0.686 * open,
  };
};

export const hopperFrame = (count: number): EquipmentFrame => ({
  at: new Vector3(hopper.x, count > 3 ? 1.012 : 0.824, hopper.z),
  width: 1.746,
  height: count > 3 ? 2.426 : 2.106,
  turn: -0.437,
  pitch: 0.272,
});

/** Approach from the open edge. Ease from the printed insert to the whole worker
 * as it steps up, including the propeller and the mark above its helmet. */
export const chargeFrame = (distance: number): EquipmentFrame => {
  const here = 1 - eased(between(distance, 0.83, 2.11));

  return {
    at: new Vector3(pad.x - 0.153 + here * 0.052, 0.314 + here * 0.21, pad.z),
    width: 1.654 + 0.17 * here,
    height: 1.292 + here * 0.437,
    turn: -0.176,
    pitch: 0.698 - here * 0.16,
  };
};

/** The projection is posed on the GPU. Frame it from the emitter and the current
 * magnification so the camera keeps the crown, raised hands and caption together. */
export const consoleFrame = (hologram: Object3D, size: number, turn: number): EquipmentFrame => {
  const gone = size === 0;
  const at = hologram.getWorldPosition(new Vector3());
  if (gone) at.y -= 0.391;
  else
    at.addScaledVector(
      new Vector3().setFromMatrixColumn(hologram.matrixWorld, 1).normalize(),
      0.349 * size,
    );

  return {
    at,
    height: gone ? 1.72 : 1.834 * size,
    width: gone ? 2.34 : 1.884 * size,
    turn: turn + (gone ? 0.295 : 0.145),
    pitch: gone ? 0.485 : 0.357,
  };
};
