import { gravity, resting, stepBodiesOn, type Body } from './kit/physics';
import { robotRadius } from './layout';
import type { Mover } from './models/motion';
import type { Trade } from './models/robot-model';

/** Two keepers in shelf coordinates. They have the same joints and physics as the other workers. */
export interface Keeper extends Mover {
  readonly side: -1 | 1;
  readonly body: Body;
  heading: number;
  mode: Mover['mode'];
  modeFor: number;
  motion: Mover['motion'];
  motionFor: number;
  face: Mover['face'];
  faceFor: number;
  surprised: number;
  tickled: number;
  reading: number;
  readAfter: number;
}

const floor = stepBodiesOn({ halfWidth: 2.57, halfDepth: 1.22, rim: 0, groundAt: () => 0 });

const home = 1.91;

const angle = 0.44;

export const keeperOf = (side: -1 | 1, trade: Trade): Keeper => ({
  id: side === -1 ? 0 : 1,
  side,
  trade,
  body: {
    position: { x: side * home, y: robotRadius, z: side === -1 ? 0.28 : 0.12 },
    velocity: { x: 0, y: 0, z: 0 },
    free: false,
    grounded: true,
    perched: 0,
    mass: 1.4,
    radius: robotRadius,
    bounce: 0.35,
  },
  heading: -side * angle,
  mode: 'active',
  modeFor: 0,
  motion: 'stand',
  motionFor: 0,
  carrying: null,
  face: 'curious',
  faceFor: 0,
  surprised: 0,
  tickled: 0,
  reading: 0,
  readAfter: 0,
});

const modeOf = (keeper: Keeper, mode: Keeper['mode']) => {
  keeper.mode = mode;
  keeper.modeFor = 0;
  keeper.body.free = mode === 'flying';
};

export const liftKeeper = (keeper: Keeper) => {
  modeOf(keeper, 'held');
  keeper.reading = 0;
  keeper.body.grounded = false;
  keeper.body.position.z = 0.79;
  keeper.heading = 0;
};

export const throwKeeper = (keeper: Keeper, across: number, up: number) => {
  modeOf(keeper, 'flying');
  const { velocity } = keeper.body;
  velocity.x = Math.max(-7, Math.min(7, across));
  velocity.y = Math.max(-4, Math.min(4.4, up));
  velocity.z = 0;
};

/** Pop out in front of the ledges, leaving room for the tumble below the top of the picture. */
export const popKeeper = (keeper: Keeper) => {
  keeper.tickled = 0;
  keeper.surprised = 0;
  liftKeeper(keeper);
  const { x, y } = keeper.body.position;
  const up = Math.sqrt(2 * gravity * Math.max(0, 1.54 - y));
  throwKeeper(keeper, -Math.sign(x || keeper.side) * 1.6, up);
};

const act = (keeper: Keeper, motion: Keeper['motion'], face: Keeper['face']) => {
  if (keeper.motion !== motion) keeper.motionFor = 0;

  if (keeper.face !== face) keeper.faceFor = 0;
  keeper.motion = motion;
  keeper.face = face;
};

/** After a throw, walk back in front of the books before stepping into the recess beside them. */
const stepKeeper = (
  keeper: Keeper,
  seconds: number,
  clock: number,
  greeting: boolean,
  browsing: boolean,
) => {
  keeper.motionFor += seconds;
  keeper.modeFor += seconds;
  keeper.faceFor += seconds;
  keeper.tickled = Math.max(0, keeper.tickled - seconds);
  keeper.surprised = Math.max(0, keeper.surprised - seconds);

  // Small gaps between covers aren't invitations to take the book out again.
  if (browsing) keeper.readAfter = clock + 1.2;
  const { body, side } = keeper;
  const { position, velocity } = body;
  if (keeper.mode === 'held')
    return keeper.tickled > 0 ? act(keeper, 'flail', 'happy') : act(keeper, 'dangle', 'surprised');

  if (keeper.mode === 'flying') {
    if (!resting(body)) return act(keeper, 'tumble', 'surprised');

    modeOf(keeper, 'down');
  }

  if (keeper.mode === 'down') {
    if (keeper.modeFor < 0.65) return act(keeper, 'lie', 'dizzy');

    modeOf(keeper, 'rising');
  }

  if (keeper.mode === 'rising') {
    if (keeper.modeFor < 0.55) return act(keeper, 'rise', 'curious');

    modeOf(keeper, 'active');
  }

  // Stand clear of the cabinet as the cover opens, then take turns at the front.
  const turn = (clock + (side === 1 ? 0 : 13)) % 26;
  const watching = clock < keeper.readAfter;
  const reading =
    !watching &&
    turn > 6.5 &&
    // Leave time to lift, open and read it before the next walk.
    turn < (keeper.reading ? 11 : 9.6) &&
    keeper.surprised + keeper.tickled === 0;
  const atEnd = turn > 6 && turn < 11.7;
  const targetX = side * (atEnd ? home + 0.085 : home);
  const crossed = Math.abs(targetX - position.x) > 0.05;
  const targetZ =
    Math.abs(targetX - position.x) > 0.22
      ? 0.77
      : atEnd
        ? 0.39
        : turn > 4 && turn < 13
          ? 0.15
          : 0.34;
  const dx = targetX - position.x;
  const dz = targetZ - position.z;
  const distance = Math.hypot(dx, dz);
  const pace = Math.min(seconds * 1.53, distance) / Math.max(0.0001, distance);
  position.x += dx * pace;
  position.z += dz * pace;
  velocity.x = seconds > 0 ? (dx * pace) / seconds : 0;
  velocity.z = seconds > 0 ? (dz * pace) / seconds : 0;
  const walking = distance > 0.015;
  keeper.reading = reading && !walking ? 1 : 0;

  if (crossed) keeper.heading = Math.atan2(dx, dz);
  else keeper.heading = -side * (keeper.reading ? 0.82 : angle);

  if (keeper.surprised > 0) return act(keeper, 'hop', 'surprised');

  if (keeper.tickled > 0) return act(keeper, 'wave', 'happy');

  if (walking) return act(keeper, 'walk', 'curious');

  if (keeper.reading) return act(keeper, 'read', 'focus');

  if (greeting && side === -1) return act(keeper, 'wave', 'happy');

  return act(keeper, 'stand', watching ? 'curious' : 'calm');
};

/** Step both bodies together so a thrown keeper can bounce off its partner. */
export const stepKeepers = (
  keepers: ReadonlyArray<Keeper>,
  seconds: number,
  clock: number,
  greeting: boolean,
  browsing: boolean,
) => {
  const hits = floor(
    keepers.map(({ body }) => body),
    [],
    seconds,
  );
  keepers.forEach((keeper) => stepKeeper(keeper, seconds, clock, greeting, browsing));

  return hits;
};
