import type { Spot, Vec } from './physics';

/**
 * What the coated robot does once the visitor lets go of it: it never falls. Let go of gently, it
 * rights itself, hangs a beat and sinks slowly to the floor. Thrown, it rides the throw a moment,
 * brakes, kills its spin and hovers, then tips forward, fist out, and flies off past the frame's
 * right edge, crossing the view again from the left a few times, each pass faster, until on the
 * last it pulls up over a free point of the floor and sinks onto it. Its legs, in order, are one
 * lifecycle, fixed when it's let go: `flightOf` plans them and `aloftAt` says where it is and how
 * it holds itself at any moment of them.
 */
export const floating = {
  /** How fast, in units a second, the visitor lets it go at to throw it: slower is a drop. */
  throwsFrom: 4,
  /** The least time, in seconds, it takes to right itself after a drop; it takes longer to cover more ground. */
  rights: 0.55,
  /** How fast it moves itself at most, in units a second, righting itself over to where it sinks. */
  sidles: 3.5,
  /** How high its middle hangs at least, over the floor, before it sinks, more than a robot stands. */
  hangsOver: 0.55,
  /** How long it hangs before it sinks, in seconds. */
  hangs: 0.5,
  /** How long it sinks for, in seconds: the least, and more by the root of the height it sinks. */
  sinks: { least: 1.45, more: 0.5 },
  /** How long its feet take to settle as they touch the floor, its knees giving, in seconds. */
  touches: 0.45,
} as const;

/**
 * The flight after a throw: how long the throw carries it, braking, in seconds; how long it hovers
 * and how long it takes to tip into flight; how fast it flies off and how long it takes to reach
 * that speed; how far past the frame's edge it turns round, in units; how long it's gone between
 * passes, in seconds; and each pass, in order, as fast as it crosses, in units a second, as high as
 * its middle flies and as far back, the last one's depth where it lands. A pass dips by `swoop`
 * at its middle. On the last pass it brakes over `brakes` units to a stop, pulling up to
 * `pullsTo` high, and leans back by `flares`, in radians, as it does.
 */
export const flying = {
  carries: 0.65,
  /** How fast it moves itself at most, in units a second, back into the room after a throw carried it far out of it. */
  returns: 6,
  holds: 0.8,
  tips: 0.55,
  leaves: 9,
  launches: 0.55,
  past: 3,
  gone: 0.45,
  passes: [
    { speed: 13, high: 2.6, deep: -2.6 },
    { speed: 18, high: 2.3, deep: -1.6 },
    { speed: 25, high: 2.4, deep: null },
  ],
  swoop: 0.4,
  brakes: 5,
  pullsTo: 2.05,
  flares: 0.35,
  /** How far it tips forward to fly, in radians: a little short of level, its head up. */
  level: 1.42,
  /** How far into the view a pass has come when the coated robot shouts, in units: it shouts as it flies, on every pass, while it's in view. */
  shoutsIn: 1.5,
} as const;

/**
 * The floor the coated robot flies over and lands on: half the bench's width and depth, how high
 * the ground stands at a point across, and how wide a robot is.
 */
export interface Grounds {
  readonly halfWidth: number;
  readonly halfDepth: number;
  readonly groundAt: (x: number) => number;
  readonly radius: number;
}

/** Where in the room the throw may carry it to hover: how far either way of the middle, how high its middle hangs, more than a robot stands, and how far back and forward. */
const hoverRoom = { across: 5, above: 1.2, high: 3, back: -2.4, front: 2.6 } as const;

/** A part of the floor it may land on: how far either way of the middle, and how far back and forward. */
interface Room {
  readonly across: number;
  readonly back: number;
  readonly front: number;
}

/** Where on the floor it lands after a flight: in front of the middle, clear of the money pile, where the last pass can reach. */
const flightRoom: Room = { across: 4.5, back: 1.3, front: 2.4 };

/** Where on the floor it lands after a drop: anywhere in the room, a little in from the bench's edges. */
const roomOf = (grounds: Grounds): Room => ({
  across: grounds.halfWidth - 1,
  back: -grounds.halfDepth + 1.6,
  front: grounds.halfDepth - 1,
});

/** How the coated robot was let go: dropped, to float down, or thrown, to fly. */
type Lift = 'dropped' | 'thrown';

/**
 * Each leg of its flight: righting itself after a drop, or braking after a throw; poised in a
 * hover; tipping into flight; leaving past the frame's edge; away round to the other side; passing
 * across the view; pulling up from the last pass; hanging a beat; sinking to the floor; touching
 * down; and landed, which ends it.
 */
export type Phase =
  | 'righting'
  | 'braking'
  | 'poised'
  | 'tipping'
  | 'leaving'
  | 'away'
  | 'passing'
  | 'pulling'
  | 'hanging'
  | 'sinking'
  | 'touching'
  | 'landed';

/** How the coated robot holds its arms and legs aloft: hovering, flying fist first, drifting down, or settling on its feet. */
type Bearing = 'hover' | 'soar' | 'drift' | 'alight';

/**
 * One leg: its phase and how long it lasts, where it starts and ends, the speed it starts at,
 * for one carried by the visitor's throw, the speed it crosses at, for a pass, which pass it
 * is, from 1, or 0 before the first, which way it faces and how far it's tipped forward from its
 * start to its end, and how it holds itself.
 */
interface Leg {
  readonly phase: Phase;
  readonly seconds: number;
  readonly from: Vec;
  readonly to: Vec;
  readonly velocity: Vec;
  readonly speed: number;
  readonly pass: number;
  readonly heading: readonly [number, number];
  readonly pitch: readonly [number, number];
  readonly bearing: Bearing;
}

/**
 * A coated robot's flight, planned as it's let go: how, its legs in order, the free point of the
 * floor it lands on and where its middle stands there, and when its shout starts, in seconds into
 * the flight, as its first pass comes into view, or null for a drop.
 */
export interface CoatFlight {
  readonly lift: Lift;
  readonly legs: ReadonlyArray<Leg>;
  readonly landing: Spot;
  readonly foot: Vec;
  readonly shout: number | null;
}

/**
 * Where the coated robot is a moment into its flight and how it holds itself: its leg and pass,
 * how far through the leg it is, its middle, which way it faces, how far it's tipped forward and
 * banked, how far it has taken itself in hand from the tumble it was let go in, 0 to 1, how it
 * holds its limbs, how far its coat's hem lifts as it floats and streams behind it as it flies,
 * each 0 to 1, and how long ago its shout began, in seconds, while it's flying past in view, or
 * null while it isn't shouting.
 */
export interface Aloft {
  readonly phase: Phase;
  readonly pass: number;
  readonly share: number;
  readonly position: Vec;
  readonly heading: number;
  readonly pitch: number;
  readonly bank: number;
  readonly upright: number;
  readonly bearing: Bearing;
  readonly flare: number;
  readonly stream: number;
  readonly shout: number | null;
}

const clamp = (value: number, least: number, most: number) =>
  Math.min(most, Math.max(least, value));

/** Eases from 0 to 1 and back with no jolt at either end. */
const smooth = (along: number) => {
  const share = clamp(along, 0, 1);

  return share * share * (3 - 2 * share);
};

/** Slows to a stop: fast at first, easing out. */
const easeOut = (along: number) => 1 - (1 - clamp(along, 0, 1)) ** 3;

const mix = (from: number, to: number, share: number) => from + (to - from) * share;

const vecOf = (x: number, y: number, z: number): Vec => ({ x, y, z });

const still: Vec = vecOf(0, 0, 0);

/** The heading that faces the viewer from a point, as a robot turns to them: toward a point in front of the floor. */
const towardViewer = (at: Spot) => Math.atan2(at.x * 0.8 - at.x, 12 - at.z);

/** The heading that flies it left to right. */
const rightward = Math.PI / 2;

/** The nearer turn from one heading to another, so it never spins the long way round. */
const turnTo = (from: number, to: number) =>
  from + Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** Where it stands on the floor, its feet on it, over a spot. */
const footOf = (grounds: Grounds, spot: Spot): Vec =>
  vecOf(spot.x, grounds.groundAt(spot.x) + grounds.radius, spot.z);

/** A spot kept inside a room on the floor. */
const inRoom = (spot: Spot, room: Room): Spot => ({
  x: clamp(spot.x, -room.across, room.across),
  z: clamp(spot.z, room.back, room.front),
});

/**
 * The free point of the floor nearest `near` inside the room for how it was let go, rings of
 * points round it tried outward; the whole room after a flight finds no free point in front;
 * the point itself if nothing near is free.
 */
const landingFor = (
  grounds: Grounds,
  near: Spot,
  lift: Lift,
  free: (spot: Spot) => boolean,
): Spot => {
  const whole = roomOf(grounds);
  const rooms = lift === 'thrown' ? [flightRoom, whole] : [whole];

  for (const room of rooms) {
    const start = inRoom(near, room);

    for (let ring = 0; ring <= 16; ring++) {
      const reach = ring * 0.35;
      const points = ring === 0 ? 1 : 6 + ring * 2;

      for (let point = 0; point < points; point++) {
        const angle = (point / points) * Math.PI * 2;
        const spot = inRoom(
          { x: start.x + Math.cos(angle) * reach, z: start.z + Math.sin(angle) * reach },
          room,
        );
        if (free(spot)) return spot;
      }
    }
  }

  return inRoom(near, whole);
};

/** How long it sinks for from a height over the floor, in seconds. */
const sinkFor = (height: number) =>
  floating.sinks.least + floating.sinks.more * Math.sqrt(Math.max(0, height));

/** A leg with nothing carried and no pass, facing one way throughout, upright unless given. */
const legOf = (
  phase: Phase,
  seconds: number,
  from: Vec,
  to: Vec,
  heading: readonly [number, number],
  bearing: Bearing,
  more: Partial<Pick<Leg, 'velocity' | 'speed' | 'pass' | 'pitch'>> = {},
): Leg => ({
  phase,
  seconds,
  from,
  to,
  heading,
  bearing,
  velocity: more.velocity ?? still,
  speed: more.speed ?? 0,
  pass: more.pass ?? 0,
  pitch: more.pitch ?? [0, 0],
});

/** The legs every flight ends with: from hanging over its landing, a beat, then down onto it and settled, landed. */
const descent = (over: Vec, foot: Vec, heading: number, pitch: number): ReadonlyArray<Leg> => {
  const facing = [heading, heading] as const;

  return [
    legOf('hanging', floating.hangs, over, over, facing, 'drift', { pitch: [pitch, 0] }),
    legOf('sinking', sinkFor(over.y - foot.y), over, foot, facing, 'drift'),
    legOf('touching', floating.touches, foot, foot, facing, 'alight'),
    legOf('landed', 0, foot, foot, facing, 'alight'),
  ];
};

interface FlightStart {
  readonly grounds: Grounds;
  readonly from: Vec;
  readonly velocity: Vec;
  readonly heading: number;
  readonly edge: number;
  readonly free: (spot: Spot) => boolean;
}

/**
 * Plans the coated robot's flight as the visitor lets it go `from` a point at a speed, facing
 * `heading`: a drop below `floating.throwsFrom`, else a throw. `edge` is how far either way of the
 * middle the view's edge falls where it flies, `free` says whether a point of the floor is free to
 * land on, and `grounds` is the floor it flies over.
 */
export const flightOf = ({
  grounds,
  from,
  velocity,
  heading,
  edge,
  free,
}: FlightStart): CoatFlight => {
  const speed = Math.hypot(velocity.x, velocity.y, velocity.z);

  return speed < floating.throwsFrom
    ? dropOf(grounds, from, velocity, heading, free)
    : throwOf(grounds, from, velocity, heading, edge, free);
};

/** A drop: it rights itself over the free point nearest where the visitor's let-go carries it, hangs, and sinks onto it. */
const dropOf = (
  grounds: Grounds,
  from: Vec,
  velocity: Vec,
  heading: number,
  free: (spot: Spot) => boolean,
): CoatFlight => {
  const carried = vecOf(
    from.x + (velocity.x * floating.rights) / 3,
    from.y + (velocity.y * floating.rights) / 3,
    from.z + (velocity.z * floating.rights) / 3,
  );
  const landing = landingFor(grounds, carried, 'dropped', free);
  const foot = footOf(grounds, landing);
  const over = vecOf(
    landing.x,
    Math.max(carried.y, grounds.groundAt(landing.x) + (grounds.radius + floating.hangsOver)),
    landing.z,
  );
  const way = Math.hypot(over.x - from.x, over.y - from.y, over.z - from.z);
  const facing = towardViewer(landing);

  return {
    lift: 'dropped',
    landing,
    foot,
    shout: null,
    legs: [
      legOf(
        'righting',
        Math.max(floating.rights, way / floating.sidles),
        from,
        over,
        [heading, turnTo(heading, facing)],
        'drift',
        { velocity },
      ),
      ...descent(over, foot, facing, 0),
    ],
  };
};

/** A throw: carried and braking to a hover in the room, then off and round past the view's edges, pass after pass, to pull up and sink onto the floor. */
const throwOf = (
  grounds: Grounds,
  from: Vec,
  velocity: Vec,
  heading: number,
  edge: number,
  free: (spot: Spot) => boolean,
): CoatFlight => {
  const hover = vecOf(
    clamp(from.x + (velocity.x * flying.carries) / 3, -hoverRoom.across, hoverRoom.across),
    clamp(
      from.y + (velocity.y * flying.carries) / 3,
      grounds.radius + hoverRoom.above,
      hoverRoom.high,
    ),
    clamp(from.z + (velocity.z * flying.carries) / 3, hoverRoom.back, hoverRoom.front),
  );
  const landing = landingFor(grounds, hover, 'thrown', free);
  const foot = footOf(grounds, landing);
  const facing = towardViewer(hover);
  const settled = turnTo(heading, facing);
  const flies = turnTo(settled, rightward);
  const lifted = vecOf(hover.x - 0.18, hover.y + 0.14, hover.z);
  const way = Math.hypot(hover.x - from.x, hover.y - from.y, hover.z - from.z);
  const out = edge + flying.past;
  const [first] = flying.passes;
  const exit = vecOf(out, first.high, first.deep);
  const ramp = (flying.leaves * flying.launches) / 2;
  const leaves = flying.launches + Math.max(0, out - lifted.x - ramp) / flying.leaves;
  const flight = [flies, flies] as const;
  const level = [flying.level, flying.level] as const;

  const legs: Array<Leg> = [
    legOf(
      'braking',
      Math.max(flying.carries, way / flying.returns),
      from,
      hover,
      [heading, settled],
      'hover',
      { velocity },
    ),
    legOf('poised', flying.holds, hover, hover, [settled, settled], 'hover'),
    legOf('tipping', flying.tips, hover, lifted, [settled, flies], 'soar', {
      pitch: [0, flying.level],
    }),
    legOf('leaving', leaves, lifted, exit, flight, 'soar', { speed: flying.leaves, pitch: level }),
  ];

  flying.passes.forEach(({ speed, high, deep }, index) => {
    const last = index === flying.passes.length - 1;
    const lane = deep ?? landing.z;
    const enter = vecOf(-out, high, lane);
    const pass = index + 1;
    legs.push(legOf('away', flying.gone, enter, enter, flight, 'soar', { pass, pitch: level }));

    if (!last) {
      const across = vecOf(out, high, lane);
      legs.push(
        legOf('passing', (2 * out) / speed, enter, across, flight, 'soar', {
          speed,
          pass,
          pitch: level,
        }),
      );

      return;
    }

    const braking = vecOf(landing.x - flying.brakes, high, lane);
    const over = vecOf(landing.x, flying.pullsTo, lane);
    const facesViewer = turnTo(flies, towardViewer(landing));
    legs.push(
      legOf('passing', (braking.x - enter.x) / speed, enter, braking, flight, 'soar', {
        speed,
        pass,
        pitch: level,
      }),
      legOf('pulling', (3 * flying.brakes) / speed, braking, over, [flies, facesViewer], 'hover', {
        speed,
        pass,
        pitch: [flying.level, -flying.flares],
      }),
      ...descent(over, foot, facesViewer, -flying.flares),
    );
  });

  return { lift: 'thrown', landing, foot, legs, shout: shoutFrom(legs) };
};

/** How long a flight lasts, from the let-go to landed, in seconds. */
export const flightFor = (flight: CoatFlight) =>
  flight.legs.reduce((sum, leg) => sum + leg.seconds, 0);

/**
 * A point along a curve from `from`, leaving at `velocity` over `seconds`, to `to`, where it
 * stops: the visitor's let-go carrying it on, smoothly braking.
 */
const carriedAt = (from: number, velocity: number, to: number, seconds: number, share: number) => {
  const s = clamp(share, 0, 1);
  const s2 = s * s;
  const s3 = s2 * s;

  return (
    (2 * s3 - 3 * s2 + 1) * from + (s3 - 2 * s2 + s) * velocity * seconds + (-2 * s3 + 3 * s2) * to
  );
};

/** How far across it has climbed into its lane as it flies off, at the latest: short of the shelf, which it passes behind. */
const laneBy = 6.6;

/** Whether a leg is a pass all the way across the view, rather than the last, which pulls up partway. */
const crosses = (leg: Leg) => leg.phase === 'passing' && leg.to.x >= -leg.from.x;

/** Where it is along a leg a share of the way through it, `into` seconds in. */
const placeOn = (leg: Leg, share: number, into: number): Vec => {
  const { from, to, velocity, seconds } = leg;

  switch (leg.phase) {
    case 'righting':
    case 'braking':
      return vecOf(
        carriedAt(from.x, velocity.x, to.x, seconds, share),
        carriedAt(from.y, velocity.y, to.y, seconds, share),
        carriedAt(from.z, velocity.z, to.z, seconds, share),
      );

    case 'poised':
      return vecOf(to.x, to.y + Math.sin(share * Math.PI * 2) * 0.035, to.z);

    case 'hanging':
      return vecOf(to.x, to.y - Math.sin(share * Math.PI) * 0.04, to.z);

    case 'tipping': {
      const eased = smooth(share);

      return vecOf(mix(from.x, to.x, eased), mix(from.y, to.y, eased), mix(from.z, to.z, eased));
    }

    case 'leaving': {
      const ramp = Math.min(into, flying.launches);
      const across =
        (leg.speed * ramp * ramp) / (2 * flying.launches) +
        leg.speed * Math.max(0, into - flying.launches);
      const x = Math.min(to.x, from.x + across);
      const lane = smooth(across / clamp(laneBy - from.x, 2, 7));

      return vecOf(x, mix(from.y, to.y, lane), mix(from.z, to.z, lane));
    }

    case 'passing':
      return vecOf(
        mix(from.x, to.x, share),
        mix(from.y, to.y, share) - (crosses(leg) ? Math.sin(share * Math.PI) * flying.swoop : 0),
        mix(from.z, to.z, share),
      );

    case 'pulling':
      return vecOf(
        carriedAt(from.x, leg.speed, to.x, seconds, share),
        mix(from.y, to.y, smooth(share)),
        mix(from.z, to.z, smooth(share)),
      );

    case 'sinking': {
      const across = smooth(share * 2);
      const down = (1 - Math.cos(Math.PI * clamp(share, 0, 1))) / 2;

      return vecOf(mix(from.x, to.x, across), mix(from.y, to.y, down), mix(from.z, to.z, across));
    }

    case 'away':
    case 'touching':
    case 'landed':
      return to;
  }
};

/** The speed of its fastest pass, in units a second, at which its coat streams out all the way. */
const fastest = Math.max(...flying.passes.map((pass) => pass.speed));

/** How far its coat's hem lifts and how far it streams behind, each 0 to 1, along a leg. */
const coatOn = (leg: Leg, share: number): readonly [number, number] => {
  const fast = Math.min(1, leg.speed / fastest);

  switch (leg.phase) {
    case 'righting':
      return [0.35 * (1 - share) + 0.15, 0];
    case 'braking':
      return [0.6 * (1 - easeOut(share)) + 0.2, 0.3 * (1 - share)];
    case 'poised':
      return [0.2 + Math.sin(share * Math.PI * 2) * 0.06, 0];
    case 'tipping':
      return [0.2 * (1 - share), 0.45 * smooth(share)];
    case 'leaving':
    case 'away':
    case 'passing':
      return [0, 0.55 + 0.45 * fast];
    case 'pulling':
      return [0.55 * smooth(share), (0.55 + 0.45 * fast) * (1 - smooth(share))];
    case 'hanging':
      return [mix(leg.pitch[0] < 0 ? 0.55 : 0.15, 0.3, smooth(share)), 0];
    case 'sinking':
      return [0.3 + 0.45 * Math.sin(Math.PI * share) - 0.15 * smooth((share - 0.6) / 0.4), 0];
    case 'touching':
      return [0.15 * (1 - smooth(share)) - 0.08 * Math.sin(Math.PI * share), 0];
    case 'landed':
      return [0, 0];
  }
};

/** The leg a moment into the flight falls in, and how far into it, in seconds; the last, landed, once it's over. */
const legAt = (flight: CoatFlight, seconds: number): readonly [Leg, number] => {
  let left = Math.max(0, seconds);

  for (const leg of flight.legs) {
    if (left < leg.seconds) return [leg, left];

    left -= leg.seconds;
  }

  const last = flight.legs[flight.legs.length - 1];
  if (last === undefined) throw new Error('A flight has no legs.');

  return [last, 0];
};

/** When its shout starts, in seconds into a flight's legs: as its first pass comes into view; null for a drop. */
const shoutFrom = (legs: ReadonlyArray<Leg>): number | null => {
  let start = 0;

  for (const leg of legs) {
    if (leg.phase === 'passing') return start + (flying.past + flying.shoutsIn) / leg.speed;

    start += leg.seconds;
  }

  return null;
};

/** Whether it's flying past in view, where it shouts: on a pass, from a little inside one side of the view to the other side, or to where its last pass ends. */
const shoutsOn = (leg: Leg, into: number) =>
  leg.phase === 'passing' &&
  into >= (flying.past + flying.shoutsIn) / leg.speed &&
  (!crosses(leg) || into <= leg.seconds - flying.past / leg.speed);

/** Where the coated robot is and how it holds itself `seconds` into its flight. */
export const aloftAt = (flight: CoatFlight, seconds: number): Aloft => {
  const [leg, into] = legAt(flight, seconds);
  const share = leg.seconds > 0 ? into / leg.seconds : 1;
  const turning =
    leg.phase === 'tipping' || leg.phase === 'pulling'
      ? smooth(share)
      : leg.phase === 'hanging'
        ? easeOut(share)
        : easeOut(share * 1.4);
  const [flare, stream] = coatOn(leg, share);
  const { shout } = flight;
  const banks = crosses(leg) ? Math.sin(share * Math.PI) : 0;

  return {
    phase: leg.phase,
    pass: leg.pass,
    share,
    position: placeOn(leg, share, into),
    heading: mix(leg.heading[0], leg.heading[1], turning),
    pitch: mix(leg.pitch[0], leg.pitch[1], turning),
    bank: banks * 0.18,
    upright: leg.phase === 'righting' || leg.phase === 'braking' ? easeOut(share * 1.25) : 1,
    bearing: leg.phase === 'tipping' && share < 0.35 ? 'hover' : leg.bearing,
    flare,
    stream,
    shout: shout !== null && shoutsOn(leg, into) ? seconds - shout : null,
  };
};

/** Where the coated robot stands once its flight is over, on its feet on the floor where it lands, and which way it faces there, as its last leg does: toward the viewer. */
export const landedAt = (flight: CoatFlight) => ({
  position: vecOf(flight.foot.x, flight.foot.y, flight.foot.z),
  heading: flight.legs[flight.legs.length - 1]?.heading[1] ?? towardViewer(flight.landing),
});
