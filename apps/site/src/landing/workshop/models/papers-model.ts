import { type Block, inside, type Spot, type Vec } from '../kit/physics';
import {
  type CanvasTexture,
  DoubleSide,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Vector3,
} from 'three';

import type { Flight } from './drones';
import { textureOf } from '../kit/drawings';
import { approach, eased } from './hatch-model';
import type { Inks } from '../kit/inks';
import type { Surface } from '../kit/surfaces';
import { noteCanvasOf, noteCount } from '../kit/notes';

/** A printed sheet's size, flat on the floor: its width across and its length. */
const sheet = { wide: 0.16, long: 0.22 } as const;

/**
 * Where the loose sheets lie when the page opens, and which way each is turned: two dropped on the
 * walkway in front of the gate, two by the printer, one by the hub and one by the assembly bench.
 */
const dropped: ReadonlyArray<readonly [number, number, number]> = [
  [2.15, -2.95, 0.4],
  [-0.85, -3.05, -0.9],
  [4.55, 2.95, 1.2],
  [4.25, 3.3, 2.6],
  [-1.2, 4.1, -0.3],
  [-2.3, 2.95, 0.8],
];

/**
 * A drone's downdraft: how high above a sheet it still reaches, how wide it spreads at the
 * rotors and how much wider for each unit it falls, how hard it shoves a sheet out from under the
 * drone and lifts it, how high off the floor its lift gives out, and how strong it must be to stir
 * a sheet lying flat.
 */
const draft = {
  high: 2.5,
  spread: 0.45,
  widens: 0.42,
  push: 5,
  lift: 10,
  rises: 0.55,
  stir: 0.08,
} as const;

/**
 * How a sheet falls and slides: how fast it sinks, how fast at most, how quickly the air slows it
 * aloft and the floor slows it lying flat, how hard it flutters aloft, and how high above the
 * floor it lies, a little apart from the next so none flickers into another.
 */
const fall = {
  gravity: 2.2,
  sinks: 0.5,
  air: 1.6,
  floor: 7,
  flutter: 0.55,
  lies: 0.011,
  apart: 0.0012,
} as const;

/**
 * How a sheet is held up to read: how high its middle comes off the floor; how far back from
 * standing straight it leans, to face a camera looking down on it at that pitch; how long it takes
 * to come up, and to let go once put down; and how tall a view the camera frames it in.
 */
export const reading = { high: 0.34, pitch: 0.5, rise: 0.55, letGo: 0.8, frame: 0.255 } as const;

/** How many times finer than on the floor a sheet's note is drawn while it's read, so every word is sharp up close. */
const fine = 6;

/** How a robot going past kicks a sheet: how near it must come past its own radius, how much of its speed it gives, and how high the sheet hops. */
const kick = { near: 0.06, share: 0.7, hop: 0.35, rests: 0.5 } as const;

/**
 * Where the sheets lie and who kicks them: the bench, by its halves and its rim, and how wide a
 * robot is, about its middle.
 */
export interface PaperGround {
  readonly bench: { readonly halfWidth: number; readonly halfDepth: number; readonly rim: number };
  readonly robotRadius: number;
}

/** A robot as it kicks a sheet: where its body is and how it moves. */
export interface Kicker {
  readonly body: { readonly position: Vec; readonly velocity: Vec };
}

/** How far in from the bench's edge a sheet stays, so none slides off over the rim. */
const keptOn = (bench: PaperGround['bench']) => ({
  x: bench.halfWidth - bench.rim - 0.12,
  z: bench.halfDepth - bench.rim - 0.12,
});

/**
 * A sheet on the floor: its mesh and its note's print, drawn small for the floor and, while it's
 * read, large; where it is and how fast it goes, which way it turns and how fast, how long until a
 * robot can kick it again, and how far it's held up to read, 0 lying loose to 1 held.
 */
interface Sheet {
  readonly mesh: Mesh<PlaneGeometry, MeshStandardMaterial>;
  readonly small: CanvasTexture;
  large: CanvasTexture | null;
  readonly rest: number;
  readonly phase: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  heading: number;
  spin: number;
  kicked: number;
  held: number;
}

/** What blows and kicks the sheets a frame: the drones in the air, the robots and the blocks on the bench. */
export interface Stirs {
  readonly flights: ReadonlyArray<Flight>;
  readonly robots: ReadonlyArray<Kicker>;
  readonly blocks: ReadonlyArray<Block>;
}

/** The loose sheets on the floor, as the scene shows them. */
export interface Papers {
  readonly group: Group;
  /** Each sheet's mesh, which the visitor clicks to read its note, in the order `read` takes. */
  readonly sheets: ReadonlyArray<Mesh>;
  /** Moves the sheets on by `seconds`: a drone's downdraft shoves and lifts them, a robot walking past kicks them, and they flutter down. */
  readonly step: (seconds: number, clock: number, stirs: Stirs) => void;
  /**
   * Holds sheet `index` up off the floor to read, turned to face a camera `turn` round from the
   * front and lit from within by `glow` so it reads at night; or, with null, lets go of it to
   * flutter back down.
   */
  readonly read: (index: number | null, turn: number, glow: number) => void;
  /** Where sheet `index`'s middle is held up to read. */
  readonly readAt: (index: number) => Vector3;
}

/** Lays a sheet down where it starts: flat on the floor, still, its note's print small. */
const sheetOf = (
  [x, z, heading]: readonly [number, number, number],
  index: number,
  inks: Inks,
  grain: Surface,
): Sheet => {
  const small = textureOf(noteCanvasOf(index % noteCount, 1, inks, grain), grain.map.anisotropy);
  const material = new MeshStandardMaterial({
    ...grain,
    map: small,
    emissive: '#ffffff',
    emissiveMap: small,
    emissiveIntensity: 0,
    roughness: 0.85,
    side: DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const mesh = new Mesh(new PlaneGeometry(sheet.wide, sheet.long), material);
  mesh.rotation.order = 'YXZ';
  mesh.receiveShadow = true;
  const rest = fall.lies + index * fall.apart;

  return {
    mesh,
    small,
    large: null,
    rest,
    phase: index * 1.7,
    x,
    y: rest,
    z,
    vx: 0,
    vy: 0,
    vz: 0,
    heading,
    spin: 0,
    kicked: 0,
    held: 0,
  };
};

/** Shoves a sheet by each drone's downdraft over it this frame: out from under the drone, and up when it's strong. */
const blow = (paper: Sheet, flights: ReadonlyArray<Flight>, seconds: number) => {
  flights.forEach((flight) => {
    if (flight.mode !== 'flying' && flight.mode !== 'held') return;

    const { x, y, z } = flight.position;
    const high = y - paper.y;
    if (high <= 0 || high > draft.high) return;

    const [dx, dz] = [paper.x - x, paper.z - z];
    const away = Math.hypot(dx, dz);
    const reach = draft.spread + high * draft.widens;
    if (away > reach) return;

    const strength = (1 - away / reach) * (1 - high / draft.high) * flight.rotors;
    const lying = paper.y <= paper.rest + 0.001;
    if (lying && strength < draft.stir) return;

    const [outX, outZ] =
      away > 0.02 ? [dx / away, dz / away] : [Math.cos(paper.phase), Math.sin(paper.phase)];
    paper.vx += outX * draft.push * strength * seconds;
    paper.vz += outZ * draft.push * strength * seconds;
    const room = Math.max(0, 1 - paper.y / draft.rises);
    paper.vy += draft.lift * Math.max(0, strength - draft.stir) * room * seconds;
    paper.spin += (paper.phase % 2 > 1 ? 1 : -1) * strength * 9 * seconds;
  });
};

/** Kicks a sheet a robot walks or tumbles over, along the robot's way and up a little, once a while. */
const kickBy = (paper: Sheet, robots: ReadonlyArray<Kicker>, robotRadius: number) => {
  if (paper.kicked > 0 || paper.y > 0.2) return;

  robots.forEach((robot) => {
    const { position, velocity } = robot.body;
    const speed = Math.hypot(velocity.x, velocity.z);
    const [dx, dz] = [paper.x - position.x, paper.z - position.z];
    const near = Math.hypot(dx, dz) < robotRadius + kick.near;
    if (!near || speed < 0.25 || position.y > robotRadius + 0.3 || paper.kicked > 0) return;

    paper.vx += velocity.x * kick.share + dx * 0.6;
    paper.vz += velocity.z * kick.share + dz * 0.6;
    paper.vy += kick.hop * Math.min(1, speed);
    paper.spin += (Math.random() - 0.5) * 8;
    paper.kicked = kick.rests;
  });
};

/** Moves a sheet across the floor by `seconds`, turning back off the bench's edge and off any block it would slide into. */
const slide = (
  paper: Sheet,
  blocks: ReadonlyArray<Block>,
  seconds: number,
  kept: Readonly<Spot>,
) => {
  const next = { x: paper.x + paper.vx * seconds, z: paper.z + paper.vz * seconds };
  const into = blocks.some((block) => paper.y < block.top + 0.02 && inside(block, next, 0.03));

  if (into) {
    paper.vx *= -0.3;
    paper.vz *= -0.3;

    return;
  }

  paper.x = Math.max(-kept.x, Math.min(kept.x, next.x));
  paper.z = Math.max(-kept.z, Math.min(kept.z, next.z));

  if (paper.x !== next.x) paper.vx *= -0.3;

  if (paper.z !== next.z) paper.vz *= -0.3;
};

/** Lets a sheet sink, slows it in the air or on the floor, and turns it on by `seconds`. */
const settle = (paper: Sheet, seconds: number) => {
  const aloft = paper.y > paper.rest + 0.001;
  paper.vy = Math.max(-fall.sinks, paper.vy - (aloft ? fall.gravity * seconds : 0));
  paper.y += paper.vy * seconds;

  if (paper.y <= paper.rest) {
    paper.y = paper.rest;
    paper.vy = Math.max(0, paper.vy);
  }

  const slow = Math.exp(-(aloft ? fall.air : fall.floor) * seconds);
  paper.vx *= slow;
  paper.vz *= slow;
  paper.spin *= Math.exp(-(aloft ? 1.2 : 6) * seconds);
  paper.heading += paper.spin * seconds;
  paper.kicked = Math.max(0, paper.kicked - seconds);
};

/** The shortest turn from one heading to another, either way round. */
const turnBetween = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * Brings a sheet held to read up off the floor, by `seconds`, or at once where motion is reduced:
 * rising to its height and turning round to face the camera, still in the air.
 */
const hold = (paper: Sheet, turn: number, seconds: number) => {
  const pull = seconds <= 0 ? 1 : 1 - Math.exp(-seconds * 7);
  paper.y += (reading.high - paper.y) * pull;
  paper.heading += turnBetween(paper.heading, turn) * pull;
  [paper.vx, paper.vy, paper.vz, paper.spin] = [0, 0, 0, 0];
};

/**
 * Swaps a sheet's print to its large drawing as it's picked up to read, and back to its small one
 * once it lies loose again, so only a sheet being read holds a large one.
 */
const sharpen = (paper: Sheet, index: number, inks: Inks, grain: Surface) => {
  const { material } = paper.mesh;

  if (paper.held > 0 && paper.large === null) {
    paper.large = textureOf(
      noteCanvasOf(index % noteCount, fine, inks, grain),
      grain.map.anisotropy,
    );
    material.map = paper.large;
    material.emissiveMap = paper.large;
  }

  if (paper.held > 0 || paper.large === null) return;

  material.map = paper.small;
  material.emissiveMap = paper.small;
  paper.large.dispose();
  paper.large = null;
};

/**
 * Places a sheet's mesh where it is: flat on the floor, tipping and swaying as it flutters aloft,
 * or, held up to read, leaning back to face the camera, still, its note lit from within by `glow`.
 */
const place = (paper: Sheet, clock: number, glow: number) => {
  const up = eased(paper.held);
  const aloft = Math.min(1, (paper.y - paper.rest) / 0.08);
  const sway = fall.flutter * aloft * (1 - up);
  const flat = -Math.PI / 2 + Math.sin(clock * 6.5 + paper.phase) * sway;
  paper.mesh.position.set(paper.x, paper.y, paper.z);
  paper.mesh.rotation.set(
    flat + (-reading.pitch - flat) * up,
    paper.heading,
    Math.cos(clock * 5.1 + paper.phase) * sway * 0.7,
  );
  paper.mesh.castShadow = aloft > 0.2;
  paper.mesh.material.emissiveIntensity = up * glow;
};

/**
 * Lays a loose printed sheet on the floor for each note: dropped by the gate, the printer, the hub
 * and the assembly bench. A drone flying low over one shoves it out from under it and lifts it to
 * flutter down; a robot walking over one kicks it along. One the visitor reads comes up off the
 * floor to face them, and flutters back down when they put it down.
 */
export const papersOf = (
  inks: Inks,
  grain: Surface,
  { bench, robotRadius }: PaperGround,
): Papers => {
  const kept = keptOn(bench);
  const sheets = dropped.map((at, index) => sheetOf(at, index, inks, grain));
  const group = new Group();
  group.add(...sheets.map((paper) => paper.mesh));
  sheets.forEach((paper) => place(paper, 0, 0));

  let [reader, facing, glow]: [number | null, number, number] = [null, 0, 0];

  return {
    group,
    sheets: sheets.map((paper) => paper.mesh),
    step: (seconds, clock, { flights, robots, blocks }) => {
      sheets.forEach((paper, index) => {
        const read = index === reader;
        const rate = seconds <= 0 ? 1 : seconds / (read ? reading.rise : reading.letGo);
        paper.held = approach(paper.held, read ? 1 : 0, rate);

        if (read) hold(paper, facing, seconds);
        else if (seconds > 0) {
          blow(paper, flights, seconds);
          kickBy(paper, robots, robotRadius);
          slide(paper, blocks, seconds, kept);
          settle(paper, seconds);
        } else paper.y = paper.rest;

        sharpen(paper, index, inks, grain);
        place(paper, clock, glow);
      });
    },
    read: (index, turn, light) => {
      [reader, facing, glow] = [index, turn, light];
    },
    readAt: (index) => {
      const paper = sheets[index];

      return new Vector3(paper?.x ?? 0, reading.high, paper?.z ?? 0);
    },
  };
};
