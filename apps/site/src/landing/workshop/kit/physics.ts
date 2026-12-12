/** A point on the floor, across (`x`, left to right) and back to front (`z`), in the scene's units. */
export interface Spot {
  readonly x: number;
  readonly z: number;
}

/**
 * A box standing on the floor: its middle, half its width and depth, how far it's turned about the
 * vertical, in radians, and how tall it stands.
 */
export interface Block extends Spot {
  readonly halfWidth: number;
  readonly halfDepth: number;
  readonly turn: number;
  readonly top: number;
}

/** Whether a point lies inside a block grown by `margin` on every side. */
export const inside = (block: Block, point: Spot, margin = 0) => {
  const [dx, dz] = [point.x - block.x, point.z - block.z];
  const [cos, sin] = [Math.cos(block.turn), Math.sin(block.turn)];
  const across = dx * cos - dz * sin;
  const deep = dx * sin + dz * cos;

  return Math.abs(across) <= block.halfWidth + margin && Math.abs(deep) <= block.halfDepth + margin;
};

/**
 * The floor things stand, walk and land on: how far either way of its middle they may go, across
 * and back to front, the strip along its edges they keep off, and how high the ground stands at a
 * point across.
 */
export interface Floor {
  readonly halfWidth: number;
  readonly halfDepth: number;
  readonly rim: number;
  readonly groundAt: (x: number) => number;
}

/** A point or a velocity in the scene: across, up and back to front. */
export interface Vec {
  x: number;
  y: number;
  z: number;
}

/**
 * Something that can fly, fall and knock into things, as a ball: where it is, how fast it moves,
 * its size, its weight and how much it bounces. A `free` body falls and bounces; a body that isn't
 * is moved by its owner, a walking robot or a held one, and pushes free bodies as if it were
 * immovable. `grounded` says whether it rests on something, after each step, and `perched` how
 * long it has rested on a ledge on the page, in seconds, 0 while it rests on none, and below 0
 * for a moment after it tips off one, falling past every ledge back to the stage.
 */
export interface Body {
  readonly position: Vec;
  readonly velocity: Vec;
  readonly radius: number;
  readonly mass: number;
  readonly bounce: number;
  free: boolean;
  grounded: boolean;
  perched: number;
}

/**
 * A ledge a body comes down on: how high its top stands under the body, and which way across is
 * the shorter way off its end, -1 left or 1 right.
 */
export interface Perch {
  readonly height: number;
  readonly off: -1 | 1;
}

/**
 * The ledges on the page round the workshop, as the camera sees them: the one a body at (`x`, `z`)
 * comes down on as its foot goes from height `from` down to `to`, or null.
 */
export type Ledges = (x: number, z: number, from: number, to: number) => Perch | null;

/**
 * How things rest on a ledge: how long, in seconds, before they tip off its nearer end, how
 * fast, in units a second, they slide off it, and how long, in seconds, once off, they fall past
 * every ledge, so they land back on the stage, not on the next ledge along.
 */
export const ledge = { rest: 3.2, tip: 1.7, fall: 1.2 } as const;

/** Two bodies meeting, or one body meeting the bench, a block or the rim, and how hard. */
export interface Hit {
  readonly body: Body;
  readonly other: Body | null;
  readonly speed: number;
}

/** The world's pull, in units a second squared, strong for a miniature: things fall fast and land crisply. */
export const gravity = 22;

/** How quickly a body sliding on something slows, a share of its speed each second. */
const friction = 3.2;

/** How fast a body may still be moving, toward or along what it rests on, to come to rest. */
const settle = { bounce: 1.1, slide: 0.06 } as const;

/** Bounces a velocity off a surface with the given outward normal, keeping `bounce` of the speed into it, and reports that speed. */
const bounceOff = (body: Body, nx: number, ny: number, nz: number) => {
  const { velocity } = body;
  const into = velocity.x * nx + velocity.y * ny + velocity.z * nz;
  if (into >= 0) return 0;

  const kept = -into < settle.bounce && ny > 0.5 ? 0 : body.bounce;
  velocity.x -= (1 + kept) * into * nx;
  velocity.y -= (1 + kept) * into * ny;
  velocity.z -= (1 + kept) * into * nz;

  return -into;
};

/**
 * Pushes a body out of a block it overlaps, standing on the ground under it, the bench's top or
 * the page off its ends, up to the block's top, and bounces it off the face it met.
 */
const meetBlock = (floor: Floor, body: Body, block: Block, hits: Array<Hit>) => {
  const { position, radius } = body;
  const dx = position.x - block.x;
  const dz = position.z - block.z;
  const far = Math.max(block.halfWidth, block.halfDepth) * 1.5 + radius;
  if (Math.abs(dx) >= far || Math.abs(dz) >= far) return;

  const base = floor.groundAt(block.x);
  const cos = Math.cos(block.turn);
  const sin = Math.sin(block.turn);
  const across = dx * cos - dz * sin;
  const deep = dx * sin + dz * cos;
  const la = across - Math.max(-block.halfWidth, Math.min(block.halfWidth, across));
  const ly = position.y - Math.max(base, Math.min(base + block.top, position.y));
  const ld = deep - Math.max(-block.halfDepth, Math.min(block.halfDepth, deep));
  if (Math.abs(la) >= radius || Math.abs(ly) >= radius || Math.abs(ld) >= radius) return;

  const distance = Math.hypot(la, ly, ld);
  if (distance >= radius) return;

  const near = distance > 1e-6;
  const na = near ? la / distance : 0;
  const ny = near ? ly / distance : 1;
  const nd = near ? ld / distance : 0;
  const push = radius - distance;
  const nx = na * cos + nd * sin;
  const nz = -na * sin + nd * cos;
  position.x += nx * push;
  position.y += ny * push;
  position.z += nz * push;

  const speed = bounceOff(body, nx, ny, nz);
  if (ny > 0.5) body.grounded = true;

  if (speed > 0.5) hits.push({ body, other: null, speed });
};

/**
 * Brings a body down onto a ledge on the page that its foot passed down through this step, from
 * `was`, its middle's height before it, and bounces it off the ledge's top. Counts how long it has
 * rested there, and once that's long enough, slides it off the ledge's nearer end, to fall back to
 * the stage, past every ledge for a moment. Off any ledge, the count starts again.
 */
const meetLedge = (body: Body, ledges: Ledges, was: number, seconds: number, hits: Array<Hit>) => {
  if (body.perched < 0) {
    body.perched = Math.min(0, body.perched + seconds);

    return;
  }

  const { position, radius } = body;
  const perch = ledges(position.x, position.z, was - radius, position.y - radius);

  if (perch === null) {
    body.perched = body.perched > ledge.rest ? -ledge.fall : 0;

    return;
  }

  position.y = perch.height + radius;
  const speed = bounceOff(body, 0, 1, 0);
  body.grounded = true;
  body.perched += seconds;

  if (speed > 0.5) hits.push({ body, other: null, speed });

  if (body.perched > ledge.rest) body.velocity.x = perch.off * ledge.tip;
};

/** Each body's height before this step, kept so a step makes nothing. */
const before: Array<number> = [];

/** Keeps a body above the ground, the bench's top or the page off its ends, and inside the rim, bouncing it off each. */
const meetBench = (floor: Floor, body: Body, hits: Array<Hit>) => {
  const { position } = body;
  const reachX = floor.halfWidth - floor.rim - body.radius;
  const reachZ = floor.halfDepth - floor.rim - body.radius;
  const ground = floor.groundAt(position.x) + body.radius;

  if (position.y < ground) {
    position.y = ground;
    body.grounded = true;
    rebound(body, 0, 1, 0, hits);
  }

  if (position.x < -reachX) {
    position.x = -reachX;
    rebound(body, 1, 0, 0, hits);
  }

  if (position.x > reachX) {
    position.x = reachX;
    rebound(body, -1, 0, 0, hits);
  }

  if (position.z < -reachZ) {
    position.z = -reachZ;
    rebound(body, 0, 0, 1, hits);
  }

  if (position.z > reachZ) {
    position.z = reachZ;
    rebound(body, 0, 0, -1, hits);
  }
};

/** Bounces a body off the bench or its rim, facing the given way, and says the meeting when it's harder than a nudge. */
const rebound = (body: Body, nx: number, ny: number, nz: number, hits: Array<Hit>) => {
  const speed = bounceOff(body, nx, ny, nz);
  if (speed > 0.5) hits.push({ body, other: null, speed });
};

/** Parts two overlapping bodies, each moved by its share of the other's weight, and trades their speed along the line between them. */
const meetBody = (a: Body, b: Body, hits: Array<Hit>) => {
  if (!a.free && !b.free) return;

  const dx = b.position.x - a.position.x;
  const dy = b.position.y - a.position.y;
  const dz = b.position.z - a.position.z;
  const reach = a.radius + b.radius;
  if (Math.abs(dx) >= reach || Math.abs(dy) >= reach || Math.abs(dz) >= reach) return;

  const distance = Math.hypot(dx, dy, dz);
  if (distance >= reach) return;

  const near = distance > 1e-6;
  const nx = near ? dx / distance : 1;
  const ny = near ? dy / distance : 0;
  const nz = near ? dz / distance : 0;
  const wa = a.free ? 1 / a.mass : 0;
  const wb = b.free ? 1 / b.mass : 0;
  const share = (reach - distance) / (wa + wb);
  a.position.x -= nx * share * wa;
  a.position.y -= ny * share * wa;
  a.position.z -= nz * share * wa;
  b.position.x += nx * share * wb;
  b.position.y += ny * share * wb;
  b.position.z += nz * share * wb;

  const closing =
    (a.velocity.x - b.velocity.x) * nx +
    (a.velocity.y - b.velocity.y) * ny +
    (a.velocity.z - b.velocity.z) * nz;
  if (closing <= 0) return;

  const impulse = ((1 + Math.min(a.bounce, b.bounce)) * closing) / (wa + wb);
  a.velocity.x -= nx * impulse * wa;
  a.velocity.y -= ny * impulse * wa;
  a.velocity.z -= nz * impulse * wa;
  b.velocity.x += nx * impulse * wb;
  b.velocity.y += ny * impulse * wb;
  b.velocity.z += nz * impulse * wb;

  if (closing > 0.6) hits.push({ body: a, other: b, speed: closing });
};

/**
 * Moves every free body on by `seconds`, on `floor`, taken once: it falls, flies, slides to a stop
 * where it rests, and bounces off the floor, its rim, the blocks standing on it and the other
 * bodies, and comes down on any of `ledges` on the page round the workshop, to rest there a while.
 * Bodies that aren't free stay where their owners put them, and push the free ones aside. Says
 * each meeting harder than a nudge, for whoever wants to react.
 */
export const stepBodiesOn =
  (floor: Floor) =>
  (
    bodies: ReadonlyArray<Body>,
    blocks: ReadonlyArray<Block>,
    seconds: number,
    ledges: Ledges | null = null,
  ): ReadonlyArray<Hit> => {
    const hits: Array<Hit> = [];

    for (let index = 0; index < bodies.length; index++) {
      const body = bodies[index];
      if (body === undefined) continue;

      before[index] = body.position.y;

      if (!body.free) continue;

      const { position, velocity } = body;
      velocity.y -= gravity * seconds;
      position.x += velocity.x * seconds;
      position.y += velocity.y * seconds;
      position.z += velocity.z * seconds;
      body.grounded = false;
    }

    for (let a = 0; a < bodies.length; a++) {
      const first = bodies[a];
      if (first === undefined) continue;

      for (let b = a + 1; b < bodies.length; b++) {
        const second = bodies[b];
        if (second !== undefined && (first.free || second.free)) meetBody(first, second, hits);
      }
    }

    for (let index = 0; index < bodies.length; index++) {
      const body = bodies[index];
      if (body === undefined) continue;

      if (!body.free) {
        body.perched = 0;
        continue;
      }

      for (const block of blocks) meetBlock(floor, body, block, hits);
      meetBench(floor, body, hits);

      const tipping = body.perched > ledge.rest;
      if (ledges === null) body.perched = 0;
      else meetLedge(body, ledges, before[index] ?? body.position.y, seconds, hits);

      if (!body.grounded) continue;

      const { velocity } = body;
      const kept = tipping && body.perched > 0 ? 1 : Math.max(0, 1 - friction * seconds);
      velocity.x *= kept;
      velocity.z *= kept;

      if (Math.hypot(velocity.x, velocity.z) < settle.slide) {
        velocity.x = 0;
        velocity.z = 0;
      }
    }

    return hits;
  };

/** Whether a body has come to rest: on something, and all but still. */
export const resting = (body: Body) =>
  body.grounded && Math.hypot(body.velocity.x, body.velocity.y, body.velocity.z) < 0.08;
