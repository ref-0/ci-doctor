import { Color, type Group, MathUtils, MeshBasicMaterial } from 'three';

import { canvasOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import {
  ball,
  box,
  cable,
  cylinder,
  groupOf,
  type Materials,
  part,
  ring,
  rounded,
} from '../kit/parts';
import type { Below, StopPlan } from './limbo-model';
import { card, drawnOf, fit, poolOf, type RailFinishes } from './rail-kit';
import { gloveOf } from './robot-model';

const quarter = Math.PI / 2;

const sides = [-1, 1] as const;

const forward = [quarter, 0, 0] as const;

const smooth = MathUtils.smoothstep;

/** The driver's cap badge matches the line disc on the nose of the car. */
const peakOf = (m: Materials, t: RailFinishes, inks: Inks, anisotropy: number) => {
  const { canvas, context: c } = canvasOf(96, 96);
  c.fillStyle = '#ffd679';
  c.beginPath();
  c.arc(48, 48, 47, 0, Math.PI * 2);
  c.fill();
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = '#17242e';
  c.font = '900 65px ' + inks.sans;
  c.fillText('M', 48, 51);
  const badge = drawnOf(canvas, anisotropy, 1);
  badge.alphaTest = 0.5;
  const peak = part(cylinder(0.189, 0.181, 0.019, 32), m.glass, [0, 0.114, 0.116], [0.094, 0, 0]);
  peak.scale.z = 0.73;

  return groupOf([
    peak,
    part(cylinder(0.195, 0.185, 0.048, 32), m.rubber, [0, 0.139, 0]),
    part(cylinder(0.223, 0.19, 0.065, 32), t.serge, [0, 0.19, 0], [-0.117, 0, 0]),
    part(cylinder(0.193, 0.223, 0.023, 32), t.serge, [0, 0.234, -0.005], [-0.117, 0, 0]),
    part(cylinder(0.022, 0.024, 0.012, 16), t.brass, [0, 0.247, -0.009]),
    part(ring(0.218, 0.007), t.brass, [0, 0.226, -0.004], [quarter - 0.117, 0, 0]),
    part(ring(0.19, 0.006), t.brass, [0, 0.13, 0], forward),
    part(cylinder(0.049, 0.048, 0.024, 22), t.brass, [0, 0.186, 0.202], forward),
    part(ring(0.043, 0.006), t.iron, [0, 0.186, 0.215]),
    card(0.077, 0.077, badge, [0, 0.186, 0.218]),
    ...sides.flatMap((side) => [
      part(
        cylinder(0.017, 0.017, 0.009, 12),
        t.brass,
        [side * 0.179, 0.14, 0.057],
        [0, 0, quarter],
      ),
      ...[0, 1, 2].map((i) =>
        part(
          box(0.061 - 0.012 * i, 0.006, 0.01),
          t.brass,
          [side * (0.066 - 0.006 * i), 0.197 - i * 0.011, 0.199],
          [0, side * 0.359, side * 0.126],
        ),
      ),
    ]),
    part(
      cable(
        [
          [-0.15, 0.134, 0.127],
          [-0.099, 0.133, 0.173],
          [0, 0.124, 0.198],
          [0.099, 0.133, 0.173],
          [0.15, 0.134, 0.127],
        ],
        0.005,
      ),
      t.brass,
    ),
  ]);
};

/** Amber pupils move independently of the heavy brows. The moustache is a pair of curled wires. */
const headOf = (m: Materials, t: RailFinishes, inks: Inks, anisotropy: number) => {
  const phosphor = new MeshBasicMaterial({ color: new Color('#ffb544').multiplyScalar(2.24) });
  const eyes = sides.map((side) => {
    const lens = part(ball(0.02), phosphor, [0, 0, 0.182]);
    lens.scale.z = 0.51;
    const brow = part(rounded(0.071, 0.012, 0.012, 0.006), t.brass, [side * 0.061, 0.057, 0.185]);

    return { lens, brow, side };
  });
  const casework = fit(
    groupOf([
      part(rounded(0.373, 0.29, 0.32, 0.099), m.shell),
      part(rounded(0.333, 0.204, 0.111, 0.053), m.steel, [0, 0.006, 0.114]),
      part(rounded(0.321, 0.191, 0.09, 0.044), m.glass, [0, 0.004, 0.133]),
      part(rounded(0.171, 0.021, 0.069, 0.009), m.graphite, [0, -0.123, 0.093]),
      part(cylinder(0.015, 0.022, 0.02, 14), t.brass, [0, -0.029, 0.185], forward),
      ...sides.flatMap((side) => [
        part(cylinder(0.072, 0.072, 0.037, 20), t.iron, [side * 0.187, 0, -0.003], [0, 0, quarter]),
        part(
          cylinder(0.057, 0.057, 0.017, 20),
          t.brass,
          [side * 0.211, 0, -0.003],
          [0, 0, quarter],
        ),
        part(
          cylinder(0.039, 0.039, 0.021, 18),
          m.rubber,
          [side * 0.213, 0, -0.003],
          [0, 0, quarter],
        ),
        part(cylinder(0.017, 0.017, 0.009, 8), m.steel, [side * 0.224, 0, -0.003], [0, 0, quarter]),
        part(
          cable(
            [
              [0, -0.038, 0.192],
              [side * 0.041, -0.043, 0.201],
              [side * 0.086, -0.066, 0.201],
              [side * 0.113, -0.057, 0.195],
              [side * 0.119, -0.042, 0.192],
            ],
            0.011,
          ),
          m.copper,
        ),
        part(
          cable(
            [
              [side * 0.009, -0.038, 0.185],
              [side * 0.04, -0.061, 0.196],
              [side * 0.079, -0.071, 0.196],
            ],
            0.009,
          ),
          t.brass,
        ),
      ]),
      peakOf(m, t, inks, anisotropy),
    ]),
  );
  const head = groupOf(
    [casework, ...eyes.flatMap(({ lens, brow }) => [lens, brow])],
    [0, 0.67, 0.012],
  );

  return {
    head,
    look: (time: number, turn: number, stern: number, blink: number, speaks: boolean) => {
      head.rotation.y = turn;
      head.rotation.x =
        0.034 + (speaks ? 0.048 * Math.sin(time * 6) : 0.019 * Math.sin(time * 1.85));
      head.rotation.z = turn * -0.048;

      for (const { lens, brow, side } of eyes) {
        lens.position.x = 0.06 * side + turn * 0.01;
        lens.position.y = 0.013 - stern * 0.004;
        lens.scale.y = (1.29 - 0.44 * stern) * (1 - 0.91 * blink);
        brow.position.y = 0.057 - 0.013 * stern + (side === 1 && speaks ? 0.013 : 0);
        brow.rotation.z = side * (0.095 + stern * 0.287);
      }
    },
  };
};

/** Double-breasted wool, turned buttons, epaulettes and a short watch chain. */
const uniformOf = (m: Materials, t: RailFinishes) =>
  fit(
    groupOf([
      part(rounded(0.357, 0.326, 0.28, 0.079), t.serge, [0, 0.353, 0]),
      part(rounded(0.36, 0.091, 0.284, 0.045), t.serge, [0, 0.217, 0]),
      part(rounded(0.369, 0.05, 0.297, 0.024), m.rubber, [0, 0.265, 0]),
      part(rounded(0.089, 0.056, 0.022, 0.009), t.brass, [0, 0.265, 0.15]),
      part(box(0.053, 0.028, 0.01), m.leather, [0, 0.265, 0.162]),
      part(cylinder(0.076, 0.078, 0.073, 18), m.graphite, [0, 0.536, 0]),
      part(cylinder(0.073, 0.09, 0.019, 24), t.brass, [0, 0.525, 0]),
      part(rounded(0.068, 0.103, 0.028, 0.009), t.ivory, [0, 0.461, 0.126]),
      part(rounded(0.028, 0.078, 0.018, 0.005), t.vermilion, [0, 0.467, 0.146]),
      ...sides.flatMap((side) => [
        part(
          rounded(0.049, 0.144, 0.035, 0.009),
          t.serge,
          [side * 0.045, 0.447, 0.143],
          [0, 0, -side * 0.543],
        ),
        part(box(0.009, 0.121, 0.008), t.brass, [side * 0.052, 0.446, 0.162], [0, 0, -side * 0.55]),
        part(
          rounded(0.115, 0.034, 0.155, 0.016),
          t.brass,
          [side * 0.154, 0.487, 0],
          [0, 0, -side * 0.21],
        ),
        ...[0.319, 0.367, 0.415].map((y) =>
          part(cylinder(0.013, 0.013, 0.012, 12), t.brass, [side * 0.088, y, 0.143], forward),
        ),
      ]),
      part(
        cable(
          [
            [0.015, 0.266, 0.165],
            [0.049, 0.212, 0.161],
            [0.123, 0.209, 0.12],
            [0.177, 0.277, 0.076],
          ],
          0.004,
        ),
        t.brass,
      ),
      part(ring(0.025, 0.005), t.brass, [0.11, 0.342, 0.142]),
      part(cylinder(0.019, 0.019, 0.01, 16), t.ivory, [0.11, 0.342, 0.146], forward),
    ]),
  );

const bootOf = (m: Materials, t: RailFinishes, side: number) => {
  const boot = fit(
    groupOf([
      part(cylinder(0.05, 0.053, 0.116, 14), m.graphite, [0, -0.055, 0]),
      part(cylinder(0.061, 0.061, 0.038, 14), t.serge, [0, -0.082, 0]),
      part(cylinder(0.061, 0.061, 0.011, 14), t.brass, [0, -0.104, 0]),
      part(rounded(0.135, 0.092, 0.19, 0.036), m.glass, [0, -0.151, 0.025]),
      part(rounded(0.14, 0.029, 0.2, 0.014), m.rubber, [0, -0.194, 0.025]),
    ]),
  );
  boot.position.set(side * 0.091, 0.213, 0);

  return boot;
};

/** The bail is in the glove. The globe swings about that point as the driver lifts it. */
const lanternOf = (t: RailFinishes) => {
  const light = new MeshBasicMaterial({ color: new Color('#ffab38').multiplyScalar(4) });

  return fit(
    groupOf([
      part(ring(0.041, 0.006), t.brass, [0, -0.045, 0]),
      part(cylinder(0.034, 0.062, 0.032, 16), t.iron, [0, -0.094, 0]),
      part(cylinder(0.059, 0.059, 0.009, 16), t.brass, [0, -0.11, 0]),
      part(cylinder(0.041, 0.039, 0.086, 20), light, [0, -0.157, 0]),
      ...sides.map((side) =>
        part(cylinder(0.006, 0.006, 0.098, 8), t.brass, [side * 0.048, -0.156, 0]),
      ),
      part(cylinder(0.062, 0.057, 0.031, 16), t.iron, [0, -0.207, 0]),
      part(cylinder(0.049, 0.051, 0.009, 16), t.brass, [0, -0.225, 0]),
    ]),
  );
};

/** The die reads backwards. Its impression on the rider's visor reads forwards. */
const stampOf = (m: Materials, t: RailFinishes, inks: Inks, anisotropy: number) => {
  const { canvas, context: c } = canvasOf(320, 176);
  c.translate(320, 0);
  c.scale(-1, 1);
  c.fillStyle = '#200f10';
  c.fillRect(0, 0, 320, 176);
  c.strokeStyle = '#ed4c35';
  c.lineWidth = 9;
  c.strokeRect(9, 19, 302, 138);
  c.fillStyle = '#ed4c35';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = '900 65px ' + inks.sans;
  c.fillText('REVERTED', 160, 89, 275);

  return fit(
    groupOf([
      part(cylinder(0.026, 0.019, 0.131, 14), t.oak, [0, -0.007, 0]),
      part(ball(0.031), t.oak, [0, 0.061, 0]),
      part(cylinder(0.021, 0.042, 0.036, 16), t.brass, [0, -0.074, 0]),
      part(rounded(0.145, 0.039, 0.101, 0.014), t.oak, [0, -0.105, 0]),
      part(rounded(0.136, 0.018, 0.093, 0.007), t.vermilion, [0, -0.131, 0]),
      part(box(0.113, 0.005, 0.071), m.rubber, [0, -0.141, 0]),
      card(
        0.118,
        0.068,
        drawnOf(canvas, anisotropy, 1, m.surfaces.rubber),
        [0, -0.144, 0],
        forward,
      ),
    ]),
  );
};

/** The same fingers and thumbs as the workers upstairs, closed around a wood handle or brass bail. */
const sleeveOf = (m: Materials, t: RailFinishes, side: number, tool: Group) => {
  const { palm, thumb, knuckles } = gloveOf(m, t.ivory, side);
  knuckles.rotation.x = -1.22;
  thumb.rotation.x = -0.7;
  const hand = fit(groupOf([palm]));
  const wrist = groupOf([hand, tool]);
  const mount = groupOf(
    [wrist, part(cylinder(0.045, 0.045, 0.023, 14), m.steel, [0, 0.043, 0])],
    [0, -0.222, 0],
  );
  tool.position.set(-side * 0.042, -0.021, 0);
  const cuff = fit(
    groupOf([
      part(ball(0.061), t.serge),
      part(cylinder(0.059, 0.054, 0.171, 16), t.serge, [0, -0.084, 0]),
      part(cylinder(0.056, 0.056, 0.043, 16), m.rubber, [0, -0.173, 0]),
      ...[-0.158, -0.183].map((y) => part(cylinder(0.058, 0.058, 0.008, 16), t.brass, [0, y, 0])),
    ]),
  );
  const slider = part(cylinder(0.034, 0.034, 0.169, 12), m.steel, [0, -0.169, 0]);
  const arm = groupOf([cuff, slider, mount], [side * 0.214, 0.463, 0.003]);

  return {
    arm,
    reach: (angle: number, extra: number, swing: number, driving: number) => {
      arm.rotation.x = -angle;
      arm.rotation.z = side * (0.082 - 0.07 * driving - 1.95 * Math.max(0, extra - 0.05));
      mount.position.y = -0.222 - extra;
      slider.position.y = -0.124 - extra / 2;
      slider.scale.y = 1 + extra / 0.169;
      // A lantern hangs plumb, the stamp follows the forearm. Stow both below the dash.
      wrist.rotation.x = side === 1 ? angle + swing : driving * angle;
      tool.visible = driving < 0.995;
      tool.scale.setScalar(1 - driving);
    },
  };
};

/** He lifts the stamp, strikes the visor at 0.55 s and lowers it after the impression. */
const stampArm = (played: number) => {
  if (played < 0.4) return smooth(played, 0, 0.4) * 2.42;

  if (played < 0.55) return 2.42 - smooth(played, 0.4, 0.55) * 0.568;

  return 1.852 * (1 - smooth(played, 0.75, 1.31));
};

export const keeperOf = (
  m: Materials,
  t: RailFinishes,
  inks: Inks,
  anisotropy: number,
  { rail, stop, shove }: Pick<StopPlan<Below>, 'rail' | 'stop' | 'shove'>,
) => {
  const { head, look } = headOf(m, t, inks, anisotropy);
  const stamp = sleeveOf(m, t, -1, stampOf(m, t, inks, anisotropy));
  const lantern = sleeveOf(m, t, 1, lanternOf(t));
  const boots = sides.map((side) => bootOf(m, t, side));
  const torso = groupOf([uniformOf(m, t), head, stamp.arm, lantern.arm]);
  const shadow = card(0.741, 0.536, poolOf('#080e11', 0.84), [0, 0.005, 0], [-quarter, 0, 0]);
  const pool = poolOf('#ffac49', 0.23);
  const spill = card(0.735, 0.693, pool, [0.267, 0.008, 0.205], [-quarter, 0, 0]);
  const group = groupOf([torso, ...boots, shadow, spill]);
  const controls = stop.rails + rail.cab.z;
  let facing = quarter;
  let last = 0;

  return {
    group,
    show: ({ rider, keeper, train }: Below, clock: number) => {
      const { act, position, heading, for: played } = keeper;
      group.visible = act !== 'aboard' || train.phase !== 'away';

      if (!group.visible) return;
      const atDesk = Math.hypot(position.x - train.x - rail.cab.x, position.z - controls);
      const drive = 1 - smooth(atDesk, 0, 0.412);
      const walking =
        act === 'alighting' ||
        act === 'coming' ||
        act === 'boarding' ||
        (act === 'aboard' && atDesk > 0.02);
      const inside = 1 - smooth(position.z, stop.rails + 0.56, stop.edge + 0.13);
      const talking = act === 'telling' || (act === 'warning' && played >= shove.speaks);
      const stamping = act === 'stamping';
      const thrust =
        act === 'warning'
          ? smooth(played, 0, 0.074) * (1 - smooth(played, shove.arms, shove.arms + 0.35))
          : 0;
      const strike = stamping ? smooth(played, 0.4, 0.55) * (1 - smooth(played, 0.59, 0.91)) : 0;
      const delay = clock - last;
      last = clock;
      const change = Math.atan2(Math.sin(heading - facing), Math.cos(heading - facing));
      facing += change * (delay > 0.29 || delay < 0 ? 1 : 1 - Math.exp(-delay * 15));
      group.rotation.y = facing;
      group.position.set(position.x, 0.034 * inside + 0.06 * drive, position.z);
      const watching =
        rider === null
          ? facing
          : Math.atan2(rider.position.x - position.x, rider.position.z - position.z);
      const turn = Math.atan2(Math.sin(watching - facing), Math.cos(watching - facing));
      const gaze = train.phase === 'arriving' || train.phase === 'leaving' ? 0.16 : 1;
      const blink = Math.max(0, 1 - Math.abs((clock % 3.428) - 0.072) / 0.072);
      look(
        clock,
        MathUtils.clamp(turn, -0.9, 0.9) * gaze * (walking ? 0.24 : 1),
        act === 'bracing' || act === 'warning' ? 1 : 0.25,
        blink,
        talking,
      );
      const step = walking ? Math.sin(clock * 15) : 0;
      const lift = walking ? Math.abs(step) * 0.015 : Math.sin(clock * 2.92) * 0.004;
      torso.position.y = lift;
      torso.rotation.x = thrust * 0.068 + strike * 0.121;
      torso.rotation.z = step * 0.043;
      boots.forEach((boot, index) => {
        const stride = step * (index === 0 ? -1 : 1);
        boot.rotation.x = stride * 0.598;
        boot.position.y = 0.213 + Math.max(0, stride) * 0.022;
      });
      const gesture = talking ? 0.146 + 0.104 * Math.sin(played * 5) : 0.023;
      const hold = 1.74 * drive;
      const play = stamping
        ? stampArm(played)
        : Math.max(hold, 1.534 * thrust, 0.139 + gesture - step * 0.234);
      stamp.reach(play, 0.194 * strike + 0.048 * thrust, 0, drive);
      lantern.reach(
        Math.max(hold, thrust * 1.477, 0.302 + step * 0.173 + (talking ? 0.917 + gesture : 0)),
        0.048 * thrust,
        step * 0.23,
        drive,
      );
      shadow.visible = inside < 0.99;
      spill.visible = inside < 0.99;
      pool.opacity = 0.25 * (1 - inside);
      spill.position.z = 0.093 + 0.148 * Math.sin(-lantern.arm.rotation.x);
    },
  };
};
