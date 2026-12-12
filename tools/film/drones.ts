import { groupOf, light, type Materials } from '../../apps/site/src/landing/workshop/kit/parts';
import { droneModel } from '../../apps/site/src/landing/workshop/models/drone-model';
import { type DroneKind, liveries } from '../../apps/site/src/landing/workshop/models/drone-paint';
import { flightAt } from '../../apps/site/src/landing/workshop/models/drones';

const rate = 30;

const starts = { courier: 1067, scanner: 1583, camera: 1860 } as const;

const first = starts.courier;

const last = 2300;

const kindAt = (n: number): DroneKind =>
  n < starts.scanner ? 'courier' : n < starts.camera ? 'scanner' : 'camera';

const ramp = (n: number, a: number, b: number) => {
  const t = Math.max(0, Math.min(1, (n - a) / (b - a)));

  return t * t * (3 - 2 * t);
};

const windowed = (n: number, a: number, b: number, c: number, d: number) =>
  ramp(n, a, b) * (1 - ramp(n, c, d));

const pulse = (n: number, at: number, width: number) => Math.exp(-Math.pow((n - at) / width, 2));

/** The shafts between the sets hide the swaps. All cues are original 30 fps frame numbers. */
function flightDirection(n: number, kind: DroneKind) {
  const t = n / rate;
  const catchHat = windowed(n, 1080, 1102, 1126, 1146);
  const leanIn = windowed(n, 1203, 1226, 1254, 1278);
  const answer = windowed(n, 1290, 1309, 1326, 1343);
  const wave = windowed(n, 1398, 1424, 1463, 1502);
  const scan = windowed(n, 1641, 1659, 1720, 1737);
  const win = windowed(n, 1723, 1737, 1760, 1778);
  const film = windowed(n, 1976, 1995, 2057, 2078);
  const trophy = windowed(n, 2141, 2166, 2200, 2228);
  const bye = ramp(n, 2263, 2291);
  const change = pulse(n, 1118, 12) + pulse(n, 1615, 17) + pulse(n, 1897, 14) + pulse(n, 2246, 13);
  const nod = (at: number) => 0.15 * pulse(n, at, 3.8) - 0.094 * pulse(n, at + 6, 5);

  return {
    // Let the film place these gestures in world space, at its camera's scale.
    dip: windowed(n, 1660, 1682, 1712, 1732),
    rise: windowed(n, 1713, 1735, 1820, 1845),
    working:
      (n >= 1080 && n < 1135) ||
      (n >= 1198 && n < 1243) ||
      (n >= 1412 && n < 1450) ||
      (n >= 1597 && n < 1628) ||
      (n >= 1652 && n < 1736) ||
      (n >= 1880 && n < 1912) ||
      (n >= 1985 && n < 2061) ||
      (n >= 2220 && n < 2262),
    noticed: catchHat + answer + win + wave + film + trophy + change > 0.22,
    shutter: Math.max(
      pulse(n, 1134, 1.6),
      pulse(n, 1314, 1.9),
      pulse(n, 1739, 1.65),
      pulse(n, 2012, 1.5),
      pulse(n, 2061, 1.45),
      pulse(n, 2174, 1.4),
      pulse(n, 2260, 1.6),
    ),
    pitch:
      0.065 +
      0.044 * Math.sin(t * 4.4) +
      0.23 * change +
      0.14 * leanIn -
      0.115 * wave +
      0.17 * scan -
      0.074 * win +
      0.135 * film -
      0.105 * trophy +
      nod(1156) +
      nod(1246) +
      nod(1332) +
      nod(1745) +
      nod(2114) -
      0.32 * bye,
    yaw:
      -0.32 +
      0.098 * Math.sin(t * 2.1) -
      0.17 * catchHat -
      0.23 * leanIn +
      0.34 * answer -
      0.155 * wave +
      0.26 * scan +
      0.31 * win -
      0.25 * film -
      0.13 * trophy +
      1.28 * bye,
    bank:
      -0.062 +
      0.051 * Math.sin(t * 3.35) +
      0.046 * Math.cos(t * 1.8) -
      0.11 * catchHat +
      0.155 * answer -
      0.11 * wave +
      0.088 * scan +
      0.24 * win -
      0.085 * film +
      0.13 * trophy -
      0.26 * bye +
      0.09 * Math.sin(t * 8) * change,
    flap:
      0.085 +
      0.044 * Math.sin(t * 4.2) +
      0.15 * answer +
      0.22 * win +
      0.11 * trophy +
      0.1 * change +
      0.19 * bye,
    focus: 0.055 * Math.sin(t * 3.2) - 0.15 * leanIn + 0.15 * answer - 0.13 * film + 0.08 * win,
    led: kind === 'camera' ? '#ff4420' : n >= 1724 && n < 1815 ? '#51ffa6' : liveries[kind].glow,
    speed: 43 + 7 * change + 16 * bye + 4 * win,
  };
}

// Integrate the propeller speed once. A seek and a sequential render have
// exactly the same angular phase, including during the final acceleration.
const schedule = () => {
  let angle = 0;

  return Array.from({ length: last - first + 1 }, (_, i) => {
    const frame = first + i;
    const kind = kindAt(frame);
    const direction = flightDirection(frame, kind);
    angle = (angle + direction.speed / rate) % (2 * Math.PI);

    return { ...direction, kind, angle, clock: frame / rate };
  });
};

const cues = schedule();

/**
 * Create once per scene. The parent owns the flight path, size and occlusion.
 * The three child rigs take turns at the same point under that parent.
 * Pass the global frame of the 30 fps edit, including when rendering a sequence.
 */
export const filmDrones = (materials: Materials, primary: string) => {
  const make = (kind: DroneKind) => {
    const start = starts[kind];
    const model = droneModel(materials, primary, kind);
    const flight = flightAt(model.group.position);
    model.group.name = liveries[kind].name;
    model.group.visible = false;
    let previous = start - 1;

    const seek = (frame: number) => {
      // pose() damps the door hinges, claw spread and visor over time.
      // Settle them to their idle values on a backwards seek, then step
      // just this character's part. No render or wall clock in the loop.
      if (frame < previous) {
        model.pose({ clock: 0, seconds: 10, flight, working: false, noticed: false, shutter: 0 });
        previous = start - 1;
      }

      for (let f = previous + 1; f <= frame; f++) {
        const { clock, working, noticed, shutter } = cues[f - first]!;
        model.pose({ clock, seconds: 1 / rate, flight, working, noticed, shutter });
      }

      previous = frame;
    };

    return { model, seek };
  };

  const cast = {
    courier: make('courier'),
    scanner: make('scanner'),
    camera: make('camera'),
  };
  const actors = Object.values(cast);
  const group = groupOf(actors.map(({ model }) => model.group));
  const at = (frame: number) => {
    if (!Number.isSafeInteger(frame)) throw new RangeError('Use a whole frame number');
    const cue = frame < first || frame > last ? undefined : cues[frame - first];

    for (const actor of actors) {
      actor.model.group.visible = cue !== undefined && actor === cast[cue.kind];
    }

    if (!cue) return null;
    const { kind, clock, angle, dip, rise } = cue;
    const { model, seek } = cast[kind];
    seek(frame);
    model.group.rotation.set(cue.pitch, cue.yaw, cue.bank, 'YXZ');
    model.visor.lens.rotation.set(0.036 * Math.sin(clock * 2.6), cue.focus, 0);
    model.rotors.forEach((motor, index) => {
      const side = index === 0 ? -1 : 1;
      const hinge = motor.parent!;
      hinge.rotation.z = side * (cue.flap + 0.027 * Math.sin(clock * 6 + index * 2));
      hinge.rotation.x = 0.37 + 0.061 * Math.sin(clock * 3.6 + side) - 0.43 * cue.pitch;
      motor.rotation.y = side * angle;
    });
    light(
      model.lamp,
      cue.led,
      kind === 'camera' ? 0.55 + 0.38 * Math.sin(clock * 8) : 0.77 + 0.22 * Math.sin(clock * 5),
    );

    return { kind, model, dip, rise };
  };

  return { group, at };
};
