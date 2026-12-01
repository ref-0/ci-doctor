/** A point on the bench, across (`x`, left to right) and back to front (`z`), in the scene's units. */
export interface Spot {
  readonly x: number;
  readonly z: number;
}

/**
 * A box standing on the bench: its middle, half its width and depth, how far it's turned about the
 * vertical, in radians, and how tall it stands.
 */
export interface Block extends Spot {
  readonly halfWidth: number;
  readonly halfDepth: number;
  readonly turn: number;
  readonly top: number;
}

/** The bench's top: how far it reaches each way from its middle, and the strip along its front and back that robots keep off. */
export const bench = { halfWidth: 8, halfDepth: 4.8, rim: 0.14 } as const;

/**
 * How far either way robots roam and thrown things fly, as deep as the bench: off its ends, down
 * its ramp and out over the page, past the screen's edges on most screens, so a robot can stroll
 * out of sight, and a build thrown off the screen lands out there for a robot to fetch.
 */
export const roam = { halfWidth: 26 } as const;

/**
 * The platform the bench's top stands on: how far its top stands above the page, and how far out
 * its edge ramps down to the page all round, smoothly, so it sits on the page rather than apart
 * from it.
 */
export const platform = { drop: 0.14, run: 0.55 } as const;

/**
 * How high the ground stands at a point across: the bench's top, then its ramp easing down off
 * its ends as the platform's edge is drawn, then the page.
 */
export const groundAt = (x: number) => {
  const share = Math.min(1, Math.max(0, (Math.abs(x) - bench.halfWidth) / platform.run));

  return -platform.drop * (1 - Math.cos(Math.PI * share)) * 0.5;
};

/** How wide a robot is, as a circle on the bench, and how far it keeps from a block's sides. */
export const robotRadius = 0.34;

/**
 * The workshop's back wall: where its face stands, behind the bench's rim, and how tall it is. Its
 * sides stand open, with no walls, so the floor runs out to the page.
 */
export const wall = { z: -bench.halfDepth - 0.14, top: 1.85, thick: 0.16 } as const;

/**
 * The conveyor along the back wall: where it starts and ends across the bench, how far back it
 * runs, a little out from the wall, how wide and tall it is, and where the gate that checks each
 * build stands on it.
 */
export const belt = {
  from: -4,
  to: 5.4,
  z: wall.z + 1.04,
  halfDepth: 0.4,
  top: 0.34,
  gate: 1.2,
} as const;

/** The hopper that holds the builds waiting their turn, stacked in its magazine. */
export const hopper = { x: belt.from - 0.65, z: belt.z } as const;

/** The bin the belt's end feeds, on the elevator that takes its merged builds down to main: its middle, half its size, and how tall it stands. */
export const bin = {
  x: belt.to + 0.85,
  z: belt.z,
  halfWidth: 0.58,
  halfDepth: 0.55,
  top: 0.42,
} as const;

/**
 * The elevator's alarm: a striped post on the floor at the bin's right, against the wall, with the
 * red beacon on top that turns while the elevator works or the money burns, leaving the way past
 * the bin's front open for robots strolling off the floor's right: its foot, and how tall the
 * post stands.
 */
export const alarm = {
  x: bin.x + bin.halfWidth + 0.2,
  z: bin.z - 0.05,
  high: 0.92,
} as const;

/** The steam vent's pipe on the back wall, right of the alarm: where it is across, how high it leaves the wall and how far out, and how high its nozzle opens. */
export const steamVent = { x: 7.55, y: 0.75, out: 0.21, nozzle: 1.12 } as const;

/**
 * The merge button: a red button on a short pedestal in front of the bin, by the elevator's alarm,
 * that the visitor presses to send the merged builds down to main now, and to open the elevator's
 * shaft a while, to drop robots down it.
 */
export const mergeButton: Block = {
  x: alarm.x - 0.15,
  z: bin.z + bin.halfDepth + 0.45,
  halfWidth: 0.16,
  halfDepth: 0.16,
  turn: 0,
  top: 0.67,
};

/** Where new builds roll in through the back wall, under the hopper's stack: the hatch's middle, at the belt's height. */
export const hatch = { x: hopper.x, y: belt.top + 0.2, z: wall.z + 0.1 } as const;

/**
 * The three arms behind the belt, each on its pedestal: the loader, between the hopper and the
 * belt's start, lifts each build onto the belt, and a build back from the retry loop first; the
 * retry arm, just past the gate, lifts a build that failed on a flaky test onto the retry loop; the
 * unloader, between the belt's end and the bin, lifts each merged build into the bin.
 */
export const arms = {
  loader: { x: -4.2, z: wall.z + 0.34 },
  retry: { x: 1.74, z: wall.z + 0.32 },
  unloader: { x: 5.62, z: wall.z + 0.34 },
} as const;

/**
 * The retry loop: a low belt behind the main one, between it and the wall, that carries a build
 * that failed on a flaky test from the retry arm back to the loader, to be checked again. It runs
 * from `to`, by the retry arm, back to `from`, by the loader; `pick` is where a flaky build stops on
 * the main belt for the retry arm to take it.
 */
export const loop = {
  from: -3.72,
  to: 1.38,
  z: wall.z + 0.24,
  halfDepth: 0.2,
  top: 0.2,
  pick: 1.74,
} as const;

/**
 * The cache press, hung on the back wall between two windows, its head over the belt before the
 * gate: it looks up each build that passes under it and stamps the ones the cache already passed,
 * which then ride through the gate unchecked.
 */
export const press = { x: -0.15, rest: 1.02, stroke: 0.26 } as const;

/**
 * The switch box set into the back wall at its left, past the hopper, facing the floor: a lever
 * for each circuit of lights. Its block is what stands out of the wall.
 */
export const switchBox: Block = {
  x: -6.45,
  z: wall.z + 0.12,
  halfWidth: 0.4,
  halfDepth: 0.12,
  turn: 0,
  top: 1.4,
};

/** The spot a robot stands at to throw one of the switch box's levers, in front of it. */
export const switchSpot: Spot = {
  x: switchBox.x + Math.sin(switchBox.turn) * 0.62,
  z: switchBox.z + Math.cos(switchBox.turn) * 0.62,
};

/**
 * The two floodlights, each rising out of a hatch in the floor, one at the floor's left edge and
 * one in its front right corner, clear of the shelf and the elevator, each aimed across the floor
 * toward the middle.
 */
export const floodlights: ReadonlyArray<{ readonly stand: Spot; readonly aim: Spot }> = [
  { stand: { x: -7.5, z: 1.4 }, aim: { x: -2.6, z: -0.2 } },
  { stand: { x: 7.35, z: 4.15 }, aim: { x: 2.4, z: 0.4 } },
];

/**
 * The radio on the floor at the front left, just right of the paddling pool, facing the viewer and
 * turned a little toward the dance floor beside it: it plays calm techno over the workshop's
 * sounds.
 */
export const radio: Block = {
  x: -5.85,
  z: 4.3,
  halfWidth: 0.25,
  halfDepth: 0.1,
  turn: 0.3,
  top: 0.4,
};

/**
 * The dance floor in the open floor at the front, right of the radio and in front of the assembly
 * bench, where the robots gather in a ring when the radio plays a track to dance to: its middle,
 * and how far the ring reaches across and deep.
 */
export const danceFloor = { x: -4.2, z: 3.8, across: 0.95, deep: 0.6 } as const;

/**
 * The charging pad at the back left, in the corner past the switch box and behind the hauler's
 * bay, where robots rest a while: its middle and its radius.
 */
export const pad = { x: -7.1, z: -3.3, radius: 0.46 } as const;

/**
 * The charger, a post to the left of the charging pad, whose cable reaches out to plug into the
 * back of the head of a robot resting on the pad: its middle, its size, and its height.
 */
export const charger: Block = {
  x: pad.x - 0.62,
  z: pad.z - 0.12,
  halfWidth: 0.09,
  halfDepth: 0.09,
  turn: 0,
  top: 0.74,
};

/**
 * The hauler, a robotic carrier that lifts heavy boxes in a beam: where it parks in the open floor
 * at the left, between the welding bench and the floodlight, turned across it toward the floor's
 * middle; half its width and its length; how high its deck stands; and how far behind its middle
 * its driver rides, standing on the deck at its controls.
 */
export const hauler = {
  park: { x: -6.2, z: -1.35 },
  heading: 0.8,
  halfWidth: 0.36,
  halfLength: 0.6,
  deck: 0.26,
  ride: 0.3,
} as const;

/**
 * A heavy box: half its size, and the open floor it may come down on, clear of the stations, the
 * belt's aisle and the hauler's bay: either side of the money pile, in front of the belt, behind
 * the radio and by the shelf.
 */
export const heavy = {
  half: 0.3,
  drops: [
    { x: -1.9, z: 1.15 },
    { x: 1.95, z: 1.2 },
    { x: -1.7, z: -1.95 },
    { x: 1.75, z: -1.9 },
    { x: -5.3, z: 2.75 },
    { x: 5.75, z: -0.35 },
  ],
} as const;

/** A station on the bench: the block it stands on, and where a robot stands to work at it. */
export interface Station {
  readonly block: Block;
  readonly spot: Spot;
}

/** What stands at a station: ci-doctor's console, the hub, or one of the workbenches the workers build upgrades at. */
export type StationKind = 'hub' | 'welding' | 'electronics' | 'assembly' | 'printing';

/** The hub's size, wider and deeper than a bench, and a bench's. */
const hubSize = { halfWidth: 0.9, halfDepth: 0.58, top: 0.42 } as const;

const benchSize = { halfWidth: 0.78, halfDepth: 0.44, top: 0.42 } as const;

/** How far out toward the viewer the stations turn to face, so the benches at the sides angle in a little. */
const focus = 32;

/** Which side of a station its robot works from: behind, facing the viewer across it, or beside it, for the hub, whose screen faces the viewer. */
export type Side = 'behind' | 'beside';

/** Where a robot stands to work at a block, from a side, turned with it. */
export const workSpot = (block: Block, side: Side): Spot => {
  const [cos, sin] = [Math.cos(block.turn), Math.sin(block.turn)];

  if (side === 'beside') {
    const reach = block.halfWidth + robotRadius + 0.1;

    return { x: block.x + cos * reach, z: block.z - sin * reach };
  }

  const reach = block.halfDepth + robotRadius + 0.16;

  return { x: block.x - sin * reach, z: block.z - cos * reach };
};

/**
 * The stations, the hub first, spread evenly round the money pile in the floor's middle: ci-doctor's
 * console at the front, the welding and electronics benches either side behind the pile, and the
 * assembly and printing benches either side in front of it, each turned a little toward the viewer.
 */
export const stations: ReadonlyArray<{ readonly kind: StationKind; readonly station: Station }> = (
  [
    ['hub', 0, 3.5],
    ['welding', -3.7, -1.15],
    ['electronics', 3.7, -1.15],
    ['assembly', -3.4, 2.3],
    ['printing', 3.4, 2.3],
  ] as const
).map(([kind, x, z]) => {
  const block: Block = {
    x,
    z,
    turn: Math.atan2(-x, focus - z),
    ...(kind === 'hub' ? hubSize : benchSize),
  };

  return { kind, station: { block, spot: workSpot(block, kind === 'hub' ? 'beside' : 'behind') } };
});

/**
 * The skills' shelf flush against the floor's right edge, facing the floor's middle, well forward
 * of the bin and its alarm at the back: a display case of books, one for each skill, under a lit
 * sign.
 */
export const shelf: Block = {
  x: bench.halfWidth - bench.rim - 0.3,
  z: 0.9,
  halfWidth: 1.5,
  halfDepth: 0.3,
  turn: -Math.PI / 2,
  top: 1.75,
};

/** How many books each of the shelf's two tiers holds, and how far apart their middles are. */
export const shelfRow = { count: 7, pitch: 0.39 } as const;

/** Which way the shelf's front faces, and which way its books run along it, from the left as you face it. */
export const shelfFacing: Spot = { x: Math.sin(shelf.turn), z: Math.cos(shelf.turn) };

const shelfAlong: Spot = { x: Math.cos(shelf.turn), z: -Math.sin(shelf.turn) };

/** The point on the shelf's front where a book stands: seven to a tier, the top tier first, each from the left. */
export const bookAt = (book: number): Spot => {
  const along = ((book % shelfRow.count) - (shelfRow.count - 1) / 2) * shelfRow.pitch;

  return {
    x: shelf.x + shelfAlong.x * along + shelfFacing.x * shelf.halfDepth,
    z: shelf.z + shelfAlong.z * along + shelfFacing.z * shelf.halfDepth,
  };
};

/** Where a robot stands to take a book off the shelf and read it: in front of the book, an arm's length out. */
export const bookSpot = (book: number): Spot => {
  const at = bookAt(book);
  const out = robotRadius + 0.24;

  return { x: at.x + shelfFacing.x * out, z: at.z + shelfFacing.z * out };
};

/**
 * The big pile of money in the floor's middle, a tile back of its centre so ci-doctor's hologram
 * stands clear of it, burning when the workshop opens: the line is burning money. The spot a robot
 * sprays it from stands in front of it and to its right, where the spray shows toward the viewer.
 */
export const pile: Block = {
  x: 0,
  z: -0.4,
  halfWidth: 0.5,
  halfDepth: 0.4,
  turn: 0,
  top: 0.75,
};

/** Where a robot stands to spray the burning pile: in front of it and to its right. */
export const sprayFrom: Spot = { x: pile.x + 0.62, z: pile.z + pile.halfDepth + 0.62 };

/**
 * The fire point at the floor's right edge, between the shelf and the bin, its board turned toward
 * the middle: where its post stands, where the extinguisher hangs on its face, and where a robot
 * stands to take it down or hang it back.
 */
export const extinguisher = {
  post: { x: bench.halfWidth - 0.36, z: -1.95 },
  hang: { x: bench.halfWidth - 0.45, y: 0.62, z: -1.95 },
  spot: { x: bench.halfWidth - 1.05, z: -1.95 },
} as const;

/**
 * The paddling pool in the floor's front left corner, left of the radio, where ci-doctor floats
 * now and then: its middle, its wall's radius, how thick each of the rings stacked into that wall is and
 * how tall the wall stands, how deep its water stands, and half the width of the square robots
 * walk round.
 */
export const pool = {
  x: -7,
  z: 3.75,
  radius: 0.7,
  tube: 0.065,
  wall: 0.35,
  water: 0.2,
  half: 0.75,
} as const;

/** The blocks robots walk round that aren't stations: the belt, the retry loop, the hopper, the bin, its alarm post and the merge button, the arms' pedestals, the switch box, the floodlights' hatches, the radio, the charger, the skills' shelf, the money pile, the fire point's post and the paddling pool. */
export const fixtures: ReadonlyArray<Block> = [
  {
    x: (belt.from + belt.to) / 2,
    z: belt.z,
    halfWidth: (belt.to - belt.from) / 2,
    halfDepth: belt.halfDepth,
    turn: 0,
    top: belt.top,
  },
  {
    x: (loop.from + loop.to) / 2,
    z: loop.z,
    halfWidth: (loop.to - loop.from) / 2,
    halfDepth: loop.halfDepth,
    turn: 0,
    top: loop.top,
  },
  { x: hopper.x, z: hopper.z, halfWidth: 0.32, halfDepth: 0.36, turn: 0, top: 1.7 },
  { ...bin, turn: 0 },
  { x: alarm.x, z: alarm.z, halfWidth: 0.12, halfDepth: 0.12, turn: 0, top: alarm.high },
  mergeButton,
  ...[arms.loader, arms.retry, arms.unloader].map((arm): Block => ({
    ...arm,
    halfWidth: 0.2,
    halfDepth: 0.2,
    turn: 0,
    top: 0.5,
  })),
  switchBox,
  ...floodlights.map(({ stand }): Block => ({
    ...stand,
    halfWidth: 0.3,
    halfDepth: 0.3,
    turn: 0,
    top: 1.3,
  })),
  radio,
  charger,
  shelf,
  pile,
  {
    ...extinguisher.post,
    halfWidth: 0.1,
    halfDepth: 0.2,
    turn: 0,
    top: 1.1,
  },
  { x: pool.x, z: pool.z, halfWidth: pool.half, halfDepth: pool.half, turn: 0, top: pool.wall },
];

/** Where the kicker stands behind the belt, past the gate and the retry arm, to push a failed build off the line. */
export const kicker = { x: 2.32 } as const;

/** Where the gate's robot stands: in front of the belt at the gate, facing it. */
export const gateSpot: Spot = { x: belt.gate, z: belt.z + belt.halfDepth + robotRadius + 0.16 };

/** How far back the aisle along the belt's front runs, where robots stand to work the belt. */
const aisle = belt.z + belt.halfDepth + robotRadius + 0.18;

/** Where an upgrade's socket sits on the belt's front: how high, and how far forward its face is. */
export const socket = { y: 0.17, z: belt.z + belt.halfDepth + 0.05 } as const;

/** An upgrade's socket across the belt's front: seven before the gate and six after, clear of its pillars. */
export const slotAt = (slot: number) =>
  slot < 7 ? -3.55 + (slot / 6) * 4.1 : 1.85 + ((slot - 7) / 5) * 3.2;

/** Where a robot stands to fit an upgrade in its socket, or mend it there. */
export const slotSpot = (slot: number): Spot => ({ x: slotAt(slot), z: aisle });

/** What ci-doctor measures on the line: the builds waiting, the checks at the gate, and the wait to merge. */
export type Reading = 'backlog' | 'checks' | 'merges';

/** Where ci-doctor stands to measure each reading, and what it looks at: the hopper, the gate, the bin. */
export const lookouts: ReadonlyMap<Reading, { readonly stand: Spot; readonly face: Spot }> =
  new Map([
    ['backlog', { stand: { x: hopper.x + 0.6, z: aisle + 0.15 }, face: hopper }],
    [
      'checks',
      { stand: { x: belt.gate - 0.7, z: aisle + 0.2 }, face: { x: belt.gate, z: belt.z } },
    ],
    ['merges', { stand: { x: bin.x - 0.15, z: aisle + 0.15 }, face: bin }],
  ]);

/** Whether a point lies inside a block grown by `margin` on every side. */
export const inside = (block: Block, point: Spot, margin = 0) => {
  const [dx, dz] = [point.x - block.x, point.z - block.z];
  const [cos, sin] = [Math.cos(block.turn), Math.sin(block.turn)];
  const across = dx * cos - dz * sin;
  const deep = dx * sin + dz * cos;

  return Math.abs(across) <= block.halfWidth + margin && Math.abs(deep) <= block.halfDepth + margin;
};
