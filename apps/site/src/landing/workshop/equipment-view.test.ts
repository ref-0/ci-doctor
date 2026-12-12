import { Group, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vite-plus/test';

import {
  benchFrame,
  cargoFrame,
  consoleFrame,
  chargeFrame,
  type EquipmentFrame,
  equipmentEye,
  floodFrame,
  elevatorFrame,
  hopperFrame,
  haulerFrame,
} from './equipment-view';
import {
  alarm,
  bench,
  bin,
  charger,
  floodlights,
  hauler,
  heavy,
  hopper,
  mergeButton,
  pad,
  stations,
} from './layout';
import { type Carrier, type Cargo, held } from './models/hauler-model';

const rest = { position: new Vector3(0, 18, 22), target: new Vector3(0, 0.2, 0.35) };

/** The points outside the stage, before the canvas extends past its edges. */
const cropped = (frame: EquipmentFrame, aspect: number, points: ReadonlyArray<Vector3>) => {
  const camera = new PerspectiveCamera(26, aspect, 0.1, 80);
  const { position, target } = equipmentEye(frame, camera, 0, rest);
  camera.position.copy(position);
  camera.lookAt(target);
  camera.updateMatrixWorld();

  return points.filter((point) => {
    const { x, y, z } = point.clone().project(camera);

    return !(Math.max(Math.abs(x), Math.abs(y), Math.abs(z)) < 1);
  });
};

const tug: Carrier = {
  x: -1,
  z: 1,
  heading: 0,
  phase: 'lifting',
  speed: 0,
  driver: {},
  lift: 0,
  honkedAt: -1,
};

const load: Cargo = { x: -1, z: 2.2, y: 0, turn: 0, state: 'held', nudgedAt: -1 };

describe.each([0.85, 1.5, 2.3])('equipment in a frame of aspect %s', (aspect) => {
  it('keeps the load, button, beacon and opening together through a merge', () => {
    for (const count of [0, 3, 6, 12]) {
      for (const depth of [0, 0.37, 0.69, 1]) {
        const points = [
          new Vector3(alarm.x, alarm.high, alarm.z),
          new Vector3(mergeButton.x, 0.753, mergeButton.z),
        ];
        const top = Math.max(bin.top + 0.277, bin.top + Math.ceil(count / 4) * 0.4 - depth * 1.25);

        for (const sign of [-1, 1]) {
          const x = bin.x + sign * bin.halfWidth;
          points.push(new Vector3(x, 0, bin.z + bin.halfDepth));
          points.push(new Vector3(x, top, bin.z - bin.halfDepth));
        }

        expect(cropped(elevatorFrame(depth, count), aspect, points)).toEqual([]);
      }
    }
  });

  it('includes the top crate and reader for a full hopper and an extra hand-loaded build', () => {
    for (const count of [0, 3, 4])
      expect(
        cropped(hopperFrame(count), aspect, [
          new Vector3(hopper.x - 0.32, 0, hopper.z + 0.32),
          new Vector3(hopper.x + 0.28, count === 4 ? 1.98 : 1.66, hopper.z - 0.28),
        ]),
      ).toEqual([]);
  });

  it('pulls back from the charging meter for the arriving worker and keeps the post in sight', () => {
    for (const distance of [Infinity, 2.1, 1.45, 0.9, 0]) {
      const points = [
        new Vector3(charger.x, charger.top + 0.04, charger.z),
        new Vector3(charger.x - 0.15, 0, charger.z),
        new Vector3(pad.x + pad.radius, 0, pad.z),
        new Vector3(pad.x, 0, pad.z + pad.radius),
      ];
      if (distance < 1) points.push(new Vector3(pad.x, 1.294, pad.z));
      expect(cropped(chargeFrame(distance), aspect, points)).toEqual([]);
    }
  });

  it('keeps the crown, hands and caption in view as the whole console turns and the projection grows', () => {
    const deck = new Group();
    const emitter = new Group();
    deck.add(emitter);
    deck.position.set(-1.3, 0.37, 1.9);
    deck.rotation.y = -0.93;
    emitter.position.set(0, 0.46, -0.14);
    emitter.rotation.x = -0.38;

    for (const size of [1, 2.2, 3.1]) {
      const frame = consoleFrame(emitter, size, deck.rotation.y);
      const edges = [
        new Vector3(0, 1.104, 0),
        new Vector3(-0.448, -0.101, 0.32),
        new Vector3(0.448, -0.101, 0.32),
        new Vector3(0.838, 0.43, 0.22),
        new Vector3(-0.838, 0.43, 0.22),
      ].map((v) => emitter.localToWorld(v.multiplyScalar(size)));
      expect(cropped(frame, aspect, edges)).toEqual([]);
    }

    const after = consoleFrame(emitter, 0, deck.rotation.y);
    expect(cropped(after, aspect, [deck.position])).toEqual([]);
  });

  it('looks into each raised lamp and keeps its hatch in the picture', () => {
    for (const lamp of floodlights) {
      const { stand, aim } = lamp;
      const up = floodFrame(lamp, 1);
      const { position } = equipmentEye(up, { aspect, fov: 26 }, 0, rest);
      const out = new Vector3(aim.x - stand.x, 0, aim.z - stand.z).normalize();
      expect(position.sub(up.at).normalize().dot(out)).toBeGreaterThan(0.8);

      for (const share of [0, 0.32, 0.55, 1]) {
        const points: Array<Vector3> = [];

        for (const side of [-1, 1]) {
          points.push(new Vector3(stand.x + side * 0.28, 0, stand.z + 0.26));
          points.push(new Vector3(stand.x + side * 0.28, 0, stand.z - 0.26));

          if (share >= 0.55) points.push(new Vector3(stand.x + side * 0.24, 1.36, stand.z));
        }

        expect(cropped(floodFrame(lamp, share), aspect, points)).toEqual([]);
      }
    }
  });

  it('keeps the fascia, worktop and independently pickable tools together', () => {
    for (const {
      kind,
      station: { block },
    } of stations) {
      if (kind === 'hub') continue;
      const g = new Group();
      g.position.set(block.x, 0.025, block.z);
      g.rotation.y = block.turn;
      const points = [-1, 1].flatMap((side) => [
        new Vector3(side * block.halfWidth, 0.05, block.halfDepth),
        new Vector3(side * block.halfWidth, block.top, -block.halfDepth),
      ]);
      const top = {
        welding: new Vector3(-0.68, 1.26, -0.36),
        electronics: new Vector3(-0.46, 0.74, -0.1),
        printing: new Vector3(-0.45, 1.13, -0.1),
        assembly: new Vector3(0.43, 1.16, -0.12),
      };
      points.push(top[kind]);
      expect(
        cropped(
          benchFrame(kind, g),
          aspect,
          points.map((point) => g.localToWorld(point)),
        ),
      ).toEqual([]);
    }
  });

  it('lets the hauler drive out of view to hand off the box before following it back', () => {
    const camera = { aspect, fov: 26 };
    const off = { ...tug, x: -bench.halfWidth - 2, lift: 1 };
    const away = haulerFrame({ ...off, phase: 'away' }, { ...load, x: off.x - held.ahead });
    const back = haulerFrame({ ...off, phase: 'back' }, { ...load, state: 'none' });
    const home = haulerFrame(
      { ...tug, ...hauler.park, phase: 'parked' },
      { ...load, state: 'none' },
    );

    expect(equipmentEye(away, camera, 0.5, rest).target.distanceTo(rest.target)).toBeLessThan(
      0.001,
    );
    expect(equipmentEye(back, camera, 0, rest).position.distanceTo(rest.position)).toBeLessThan(
      0.001,
    );
    expect(equipmentEye(home, camera, 0, rest).target.x).toBe(hauler.park.x);
  });

  it('keeps the driver, crane and box together from approach to departure', () => {
    for (const heading of [0, 0.8, 1.6, 2.1, -1.5]) {
      const along = (z: number, y: number) =>
        new Vector3(tug.x + z * Math.sin(heading), y, tug.z + z * Math.cos(heading));
      const spot = along(1.2, 0);
      const picked = { ...load, x: spot.x, z: spot.z };
      const waiting: Cargo = { ...picked, state: 'waiting' };
      const start = haulerFrame({ ...tug, heading, phase: 'fetching' }, waiting);
      expect(start).toEqual(haulerFrame({ ...tug, heading }, picked));

      for (const lift of [0, 0.5, 1]) {
        const box = along(lift === 1 ? held.ahead : 1.2, lift === 0 ? 0 : held.high);
        const cargo = { ...picked, x: box.x, y: box.y, z: box.z };
        const cab = { ...tug, heading, lift };
        const frame = haulerFrame(cab, cargo);
        expect(cargoFrame(cab, cargo)).toEqual(frame);
        expect(
          cropped(frame, aspect, [
            along(-hauler.ride, 1.45),
            along(-hauler.halfLength, 0.05),
            along(0.16, box.y + heavy.half * 2 + 0.42),
            box,
            box.clone().add(new Vector3(0, heavy.half * 2, 0)),
          ]),
        ).toEqual([]);
      }
    }
  });
});
