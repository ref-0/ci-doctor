import { gravity, resting, stepBodiesOn, type Body, type Spot } from './kit/physics';
import { robotRadius } from './layout';
import { photoReaction } from './models/camera-flash';
import type { Mover } from './models/motion';
import type { Trade } from './models/robot-model';
import { dives, dragDepth, shelfRoom } from './shelf-throw';

/** Two keepers in shelf coordinates. They have the same joints and physics as the other workers. */
export interface Keeper extends Mover {
  readonly side: -1 | 1;
  readonly body: Body;
  heading: number;
  mode: Mover['mode'];
  modeFor: number;
  returnIn: number;
  motion: Mover['motion'];
  motionFor: number;
  face: Mover['face'];
  faceFor: number;
  surprised: number;
  photo: { readonly dazzled: boolean; time: number } | null;
  tickled: number;
  reading: number;
  readAfter: number;
}

const slab = { halfWidth: Infinity, halfDepth: 1.22, rim: 0, groundAt: () => 0 };

const floor = stepBodiesOn(slab);

const below = stepBodiesOn({ ...slab, groundAt: () => -Infinity });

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
  returnIn: 0,
  motion: 'stand',
  motionFor: 0,
  carrying: null,
  face: 'curious',
  faceFor: 0,
  surprised: 0,
  photo: null,
  tickled: 0,
  reading: 0,
  readAfter: 0,
});

const modeOf = (keeper: Keeper, mode: Keeper['mode']) => {
  keeper.mode = mode;
  keeper.modeFor = 0;
  keeper.returnIn = 0;
  keeper.photo = null;
  keeper.body.free = mode === 'flying';
};

/** Take the distance at the shutter, before the visitor can move the camera away. */
export const photograph = (keeper: Keeper, from: Spot) => {
  if (keeper.mode !== 'active' && keeper.mode !== 'held') return;
  const reaction = photoReaction(from, keeper.body.position);
  if (reaction !== null) keeper.photo = { dazzled: reaction === 'knock', time: 0 };
};

export const liftKeeper = (keeper: Keeper, by: 'visitor' | 'drone' = 'visitor') => {
  modeOf(keeper, 'held');
  keeper.reading = 0;
  keeper.body.grounded = by === 'drone';

  if (by === 'visitor') keeper.body.position.z = dragDepth;
  keeper.heading = 0;
};

/** A missed grab or a gentle landing leaves the keeper on its feet. */
export const setDownKeeper = (keeper: Keeper) => {
  modeOf(keeper, 'active');
  keeper.body.grounded = true;
  keeper.body.position.y = robotRadius;
  Object.assign(keeper.body.velocity, { x: 0, y: 0, z: 0 });
};

// Cover a half step of gravity even at 24 fps so a return from below always clears the slab.
const spring = (height: number) =>
  Math.sqrt(2 * gravity * (robotRadius - height + 0.35)) + gravity / 48;

export const throwKeeper = (keeper: Keeper, across: number, up: number) => {
  modeOf(keeper, 'flying');
  keeper.body.grounded = false;

  if (dives(across, up)) keeper.returnIn = 0.36;
  const { position, velocity } = keeper.body;
  velocity.x = Math.max(-14, Math.min(14, across));
  velocity.y =
    position.y < robotRadius && keeper.returnIn === 0
      ? Math.max(spring(position.y), up)
      : Math.max(-14, Math.min(14, up));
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

  if (keeper.photo !== null) {
    keeper.photo.time += seconds;

    if (keeper.photo.time >= 1.32) keeper.photo = null;
  }

  // Small gaps between covers aren't invitations to take the book out again.
  if (browsing) keeper.readAfter = clock + 1.2;
  const { body, side } = keeper;
  const { position, velocity } = body;

  if (keeper.mode === 'held') {
    if (keeper.photo !== null) return act(keeper, 'shake', 'dizzy');

    if (body.grounded) return act(keeper, 'handsUp', 'happy');

    return keeper.tickled > 0 ? act(keeper, 'flail', 'happy') : act(keeper, 'dangle', 'surprised');
  }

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
    keeper.photo === null &&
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

  if (keeper.photo !== null) {
    const { dazzled, time } = keeper.photo;
    if (dazzled)
      return time < 0.46 ? act(keeper, 'hop', 'surprised') : act(keeper, 'shake', 'dizzy');

    return time < 0.21 ? act(keeper, 'handsUp', 'surprised') : act(keeper, 'wave', 'happy');
  }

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
  room = shelfRoom,
) => {
  // Let the whole keeper clear the picture before slowing its outward
  // slide. Even a hard fling should leave it close enough to walk back.
  const above: Array<Body> = [];
  const returning: Array<Body> = [];

  for (const keeper of keepers) {
    const { body } = keeper;
    const { position, velocity } = body;
    if (body.free && Math.abs(position.x) >= room.side && position.x * velocity.x > 0)
      velocity.x *= Math.exp(-24 * seconds);

    if (keeper.returnIn > 0 && position.y <= room.bottom) {
      // A beat out of sight before the keeper springs back over the lip.
      keeper.returnIn = Math.max(0, keeper.returnIn - seconds);

      if (keeper.returnIn > 0) continue;
      velocity.y = spring(position.y);
    }

    if (keeper.returnIn > 0 || (body.free && position.y < robotRadius)) returning.push(body);
    else above.push(body);
  }

  if (returning.length) below(returning, [], seconds);
  const hits = floor(above, [], seconds);
  keepers.forEach((keeper) => stepKeeper(keeper, seconds, clock, greeting, browsing));

  return hits;
};
