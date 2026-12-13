import { Group, MeshPhysicalMaterial, PointLight, Sprite, Vector3 } from 'three';
import { describe, expect, it } from 'vite-plus/test';

import { holdBook, holdRails, type Mover, poiseOf, poseRobot, steer } from './motion';
import type { Joints, Trade } from './robot-model';

/** The same joints as a worker in the scene, without the paint, canvas or renderer. */
const worker = (trade: Trade, id = 0) => {
  const grip = () => ({
    socket: new Group(),
    sleeve: new Group(),
    palm: new Group(),
    knuckles: new Group(),
    thumb: new Group(),
  });
  const robot: Mover = {
    id,
    trade,
    heading: 0,
    mode: 'active',
    modeFor: 0,
    motion: 'stand',
    motionFor: 0,
    face: 'calm',
    faceFor: 0,
    carrying: null,
    body: { position: { x: 0, y: 0.34, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, grounded: true },
  };
  const joints: Joints = {
    root: new Group(),
    bob: new Group(),
    head: new Group(),
    antenna: new Group(),
    stars: new Group(),
    legs: [new Group(), new Group()],
    arms: [new Group(), new Group()],
    grips: [grip(), grip()],
    tracks: null,
    beacon: null,
    mask: trade === 'welder' ? new Group() : null,
    goggles: trade === 'foreman' ? new Group() : null,
    torch:
      trade === 'welder'
        ? {
            group: new Group(),
            filter: new MeshPhysicalMaterial(),
            flame: new Sprite(),
            glow: new PointLight(),
            tip: new Group(),
          }
        : null,
  };
  joints.root.add(joints.bob);

  for (const index of [0, 1] as const) {
    const arm = joints.arms[index];
    const { socket, sleeve, palm, knuckles, thumb } = joints.grips[index];
    arm.position.set(index === 0 ? -0.215 : 0.215, 0.07, 0);
    joints.bob.add(arm);
    arm.add(socket);
    socket.add(sleeve, palm);
    palm.add(knuckles, thumb);
  }

  const poise = poiseOf(robot);
  let now = 0;
  const move = (
    change: Partial<Mover>,
    frames: number,
    glanceAt: Vector3 | null = null,
    gesture: Pick<Parameters<typeof poseRobot>[3], 'capture' | 'partner' | 'aside'> = {},
  ) => {
    for (let i = 0; i < frames; i++) {
      now += 1 / 60;
      poseRobot(joints, { ...robot, motionFor: (i + 1) / 60, ...change }, poise, {
        now,
        seconds: 1 / 60,
        still: false,
        glanceAt,
        beats: null,
        ...gesture,
      });
    }
  };

  return { robot, joints, poise, move };
};

describe('workshop gestures', () => {
  it('keeps both palms closed round the rails through a bank, then retracts the sleeves', () => {
    const { joints, move } = worker('mechanic');
    const drone = new Group();
    const handles = [new Group(), new Group()] as const;
    drone.add(...handles);
    handles.forEach((handle, index) => handle.position.set(index ? 0.34 : -0.34, -0.282, 0.062));

    for (const turn of [-1, 0, 1]) {
      move({ motion: 'dangle', mode: 'held' }, 5);
      drone.position.set(0.21 * turn, 1.3, 0.15);
      drone.rotation.set(-0.1, turn * 0.3, -turn * 0.23);
      holdRails(joints, handles, 1);

      for (const index of [0, 1] as const) {
        const hand = joints.grips[index];
        const caught = hand.palm.localToWorld(new Vector3(0, -0.038, 0.029));
        expect(handles[index].worldToLocal(caught).length()).toBeLessThan(1e-5);
        expect(hand.knuckles.rotation.x).toBeLessThan(-1.1);
      }
    }

    move({}, 28);

    for (const grip of joints.grips) expect(grip.sleeve.scale.y).toBe(1);
  });

  it('plants the driver on the moving deck and keeps a closed glove around each lever', () => {
    const { joints, move } = worker('porter');
    const deck = new Group();
    const handles = [new Group(), new Group()] as const;
    deck.add(...handles);

    for (const turn of [-1, 0, 1]) {
      move({ motion: 'reach' }, 5);
      deck.position.set(-3.4, 0.26, 1.5);
      deck.rotation.set(0.05, turn * 1.7, -turn * 0.07, 'YXZ');
      handles.forEach((handle, i) => {
        const side = i === 0 ? -1 : 1;
        handle.rotation.x = 0.13 + side * turn * 0.21;
        handle.position.set(side * 0.184, 0.285, 0.229 + Math.sin(handle.rotation.x) * 0.166);
      });
      steer(joints, deck, handles, 0.34);

      const sole = deck.worldToLocal(joints.root.localToWorld(new Vector3(0, -0.34, 0)));
      expect(sole.distanceTo(new Vector3(0, 0.009, 0))).toBeLessThan(1e-6);

      for (const index of [0, 1] as const) {
        const glove = joints.grips[index];
        const lever = handles[index];
        const held = glove.palm.localToWorld(new Vector3(0, -0.036, 0.044));
        expect(lever.worldToLocal(held).length()).toBeLessThan(1e-5);
        expect(glove.knuckles.rotation.x).toBeLessThan(-1.1);
      }
    }
  });

  it('supports the spine, then follows the opening cover with the other hand', () => {
    const { joints, move } = worker('mechanic');
    move({ motion: 'read', heading: -0.72 }, 36);

    const left = new Vector3(-0.218, 0.012, 0.323);

    for (const right of [new Vector3(0, 0.012, 0.323), new Vector3(0.209, 0.031, 0.277)]) {
      holdBook(
        joints,
        joints.bob.localToWorld(left.clone()),
        joints.bob.localToWorld(right.clone()),
        1,
      );

      for (const index of [0, 1] as const) {
        const glove = joints.grips[index];
        const edge = index === 0 ? left : right;
        const offset = joints.bob
          .worldToLocal(glove.palm.getWorldPosition(new Vector3()))
          .sub(edge);
        expect(offset.x).toBeCloseTo(index === 0 ? -0.036 : 0.036);
        expect(offset.y).toBeCloseTo(-0.012);
        expect(offset.z).toBeCloseTo(-0.042);
        expect(glove.knuckles.rotation.x).toBeLessThan(0);
      }
    }

    move({}, 28);

    for (const grip of joints.grips) expect(grip.sleeve.scale.y).toBe(1);
  });

  it('shows the open palm beside the cheek on a walk without breaking stride', () => {
    for (const side of [-1, 1] as const) {
      const greeting = worker('welder');
      const walking = worker('welder');
      const change = { motion: 'walk', motionFor: 0.44 } as const;
      walking.move(change, 26);
      greeting.move(change, 26, null, { aside: { kind: 'hello', side, time: 0.44 } });

      const { grips, legs } = greeting.joints;
      const hand = grips[side < 0 ? 0 : 1];
      const at = hand.palm.getWorldPosition(new Vector3());
      expect(side * at.x).toBeGreaterThan(0.28);
      expect(at.y).toBeGreaterThan(0.5);
      expect(at.z).toBeGreaterThan(0.14);
      expect(hand.palm.getWorldDirection(new Vector3()).z).toBeGreaterThan(0.82);
      expect(hand.knuckles.rotation.x).toBeCloseTo(0);

      for (const i of [0, 1] as const)
        expect(legs[i].rotation.x).toBeCloseTo(walking.joints.legs[i].rotation.x);
    }
  });

  it('keeps the palms on opposite sides of the same build through the catch and crouch', () => {
    for (const yaw of [0, 0.65, -1.59]) {
      const { joints, move } = worker('porter');
      const at = new Vector3(0.42 * Math.sin(yaw), 0.436, 0.42 * Math.cos(yaw));
      const capture = { at, yaw, weight: 1, spread: 0, back: 0.085, dip: 0, nod: 0 };
      move({ heading: yaw }, 30);

      for (const dip of [0, 0.5, 1, 0.75, 0]) {
        move({ heading: yaw }, 1, null, { capture: { ...capture, dip } });

        for (const index of [0, 1] as const) {
          const { palm, sleeve } = joints.grips[index];
          const contact = palm
            .getWorldPosition(new Vector3())
            .sub(at)
            .applyAxisAngle(new Vector3(0, 1, 0), -yaw);
          expect(contact.x).toBeCloseTo(index === 0 ? -0.239 : 0.239, 5);
          expect(contact.y).toBeCloseTo(-0.03, 5);
          expect(contact.z).toBeCloseTo(-capture.back, 5);
          expect(sleeve.scale.y).toBeGreaterThan(1);
          expect(palm.scale.y).toBe(1);
        }
      }
    }
  });

  it('meets palm to palm from either side of the aisle and separates on the follow-through', () => {
    for (const yaw of [0, Math.PI / 2, -1.1, 2.7]) {
      const a = worker('mechanic');
      const b = worker('welder', 1);
      const toward = new Vector3(Math.sin(yaw), 0, Math.cos(yaw));
      const left = Math.sin(yaw) >= 0;
      Object.assign(b.robot.body.position, { x: toward.x, z: toward.z });
      const first = a.joints.grips[left ? 0 : 1].palm;
      const second = b.joints.grips[left ? 1 : 0].palm;
      const gap = () =>
        first.getWorldPosition(new Vector3()).distanceTo(second.getWorldPosition(new Vector3()));
      const clap = (time: number) => {
        a.move({ motion: 'highFive', motionFor: time, heading: yaw }, 1, null, {
          partner: b.robot.body.position,
        });
        b.move({ motion: 'highFive', motionFor: time, heading: yaw + Math.PI }, 1, null, {
          partner: a.robot.body.position,
        });
      };

      for (let i = 0; i <= 34; i++) clap(i / 60);

      expect(gap()).toBeCloseTo(0.08, 5);
      expect(first.getWorldDirection(new Vector3()).dot(toward)).toBeGreaterThan(0.99);
      expect(second.getWorldDirection(new Vector3()).dot(toward)).toBeLessThan(-0.99);

      for (const hand of [first, second]) {
        const fingers = new Vector3(0, -1, 0).transformDirection(hand.matrixWorld);
        expect(fingers.y).toBeGreaterThan(0.99);
      }

      for (let i = 35; i <= 57; i++) clap(i / 60);
      expect(gap()).toBeGreaterThan(0.5);
    }
  });

  it('opens the waving glove on the correct side and leaves both hands steady under a load', () => {
    for (const [trade, id, left, right] of [
      ['welder', 0, true, false],
      ['welder', 3, false, true],
      ['doctor', 5, true, true],
      ['foreman', 4, false, true],
      ['mechanic', 1, false, true],
      ['porter', 2, false, true],
    ] as const) {
      const { joints, move } = worker(trade, id);
      move({ motion: 'wave' }, 30);

      for (const [index, raised] of [
        [0, left],
        [1, right],
      ] as const) {
        expect(Math.abs(joints.arms[index].rotation.z) > 1.4).toBe(raised);
        expect(joints.grips[index].knuckles.rotation.x > -0.05).toBe(raised);
      }

      move({ motion: 'wave', carrying: { kind: 'crate' } }, 30);

      for (const arm of joints.arms) expect(Math.abs(arm.rotation.z)).toBeLessThan(0.18);

      for (const glove of joints.grips) {
        expect(glove.socket.position.y).toBeLessThan(-0.25);
        expect(Math.abs(glove.palm.rotation.y)).toBeCloseTo(Math.PI / 2);
      }
    }
  });

  it('rests with palms inward and turns them out for a wave and a high five', () => {
    const { joints, move } = worker('doctor');
    const direction = (i: 0 | 1, v: Vector3) =>
      v.applyQuaternion(joints.grips[i].palm.quaternion).applyQuaternion(joints.arms[i].quaternion);
    move({}, 32);
    expect(direction(0, new Vector3(0, 0, 1)).x).toBeGreaterThan(0.9);
    expect(direction(1, new Vector3(0, 0, 1)).x).toBeLessThan(-0.9);

    move({ motion: 'wave' }, 30);

    for (const i of [0, 1] as const) {
      const side = i === 0 ? -1 : 1;
      expect(direction(i, new Vector3(0, 0, 1)).z).toBeGreaterThan(0.9);
      expect(direction(i, new Vector3(0, -1, 0)).y).toBeGreaterThan(0.72);
      expect(direction(i, new Vector3(side, 0, 0)).x * side).toBeLessThan(0);
    }

    move({ motion: 'highFive' }, 30);
    expect(direction(1, new Vector3(0, 0, 1)).z).toBeGreaterThan(0.85);
  });

  it('holds a raised tool outside the helmet and keeps the free hand relaxed', () => {
    for (const motion of ['hammer', 'wrench', 'scan'] as const) {
      const { joints, move } = worker('mechanic');
      move({ motion, carrying: { kind: 'tool' } }, 34);
      const [free, working] = joints.grips;
      const head = new Vector3(0.215, -0.034, 0.031)
        .applyQuaternion(working.palm.quaternion)
        .add(working.socket.position)
        .applyQuaternion(joints.arms[1].quaternion)
        .add(new Vector3(0.215, 0.07, 0));

      expect(head.x).toBeGreaterThan(0.3);
      expect(working.knuckles.rotation.x).toBeLessThan(free.knuckles.rotation.x);
    }
  });

  it('finds a target with the eyes first, then lets the neck catch up', () => {
    const { joints, move, poise } = worker('doctor');
    const high = new Vector3(1.2, 1.8, 2);
    move({}, 1, high);
    expect(poise.look.x).toBeGreaterThan(joints.head.rotation.y);
    expect(poise.look.y).toBeGreaterThan(0);
    const first = poise.look.x;
    move({}, 60, high);
    expect(joints.head.rotation.y).toBeGreaterThan(0.4);
    expect(joints.head.rotation.x).toBeLessThan(0);
    expect(poise.look.x).toBeLessThan(first);

    move({}, 40, new Vector3(0, 0, 1));
    expect(joints.head.rotation.x).toBeGreaterThan(0);
    expect(poise.look.y).toBeLessThan(0);
    move({ face: 'charging' }, 1, high);
    expect(poise.look).toEqual({ x: 0, y: 0 });
  });

  it('keeps the turn through a crossing behind its head and respects the neck stops', () => {
    const { joints, move, poise } = worker('mechanic');
    move({}, 40, new Vector3(0.1, 0, -2));
    move({}, 40, new Vector3(-0.1, 0, -2));
    expect(joints.head.rotation.y).toBeGreaterThan(0.9);
    expect(joints.head.rotation.y).toBeLessThan(1.1);
    expect(poise.look.x).toBeLessThan(1);
  });

  it('lowers the inspection goggles to read, looks along a line and pushes them up again', () => {
    const { joints, move, poise } = worker('foreman');
    move({}, 60);
    expect(joints.goggles?.rotation.x).toBeLessThan(-0.6);
    move({ motion: 'read', motionFor: 0.2 }, 36);
    expect(joints.goggles?.rotation.x).toBeCloseTo(0);
    expect(poise.look.x).toBeLessThan(0);
    expect(poise.look.y).toBeLessThan(0);
    move({ motion: 'read', motionFor: 1.3 }, 18);
    expect(poise.look.x).toBeGreaterThan(0);
    move({}, 30);
    expect(joints.goggles?.rotation.x).toBeLessThan(-0.6);
  });

  it('shuts the shield before the arc starts and extinguishes it as soon as work stops', () => {
    const { joints, move } = worker('welder');
    move({}, 40);
    expect(joints.mask?.rotation.x).toBeLessThan(-1.2);
    move({ motion: 'weld' }, 20);
    expect(joints.mask?.rotation.x).toBeGreaterThan(-0.08);
    expect(joints.torch?.flame.visible).toBe(false);
    move({ motion: 'weld', motionFor: 0.5 }, 10);
    expect(joints.torch?.flame.visible).toBe(true);
    expect(joints.torch?.filter.emissiveIntensity).toBeGreaterThan(0.3);
    move({}, 1);
    expect(joints.torch?.flame.visible).toBe(false);
    expect(joints.torch?.glow.intensity).toBe(0);
  });
});
