import {
  type BufferGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
} from 'three';

import { canvasOf, drawHazardBand, textureOf } from '../kit/drawings';
import {
  bake,
  cylinder,
  groupOf,
  lampOf,
  light,
  type Materials,
  part,
  rounded,
} from '../kit/parts';

/** A hatch's size: how wide its opening is across, how deep, and how wide a slot its shut doors leave between them for a ram. */
export interface HatchSize {
  readonly wide: number;
  readonly deep: number;
  readonly slot: number;
}

/** A hatch in the floor, as the scene works it. */
export interface Hatch {
  readonly group: Group;
  /** Swings the doors, 0 shut flat to 1 standing open, and blinks the warning lamps while they move. */
  readonly open: (share: number, clock: number) => void;
}

/**
 * The hatch's parts' sizes: how far up its doors swing, open, past standing straight; how thick a
 * door and the frame round it are, how wide the frame's rim, and how high the floor's top is.
 */
const hatchParts = { swing: 1.85, door: 0.018, rim: 0.05, frame: 0.012, floor: 0.002 } as const;

/** How far a hatch's shut doors stand above the floor round them: what rests on them stands this much higher. */
export const hatchRaised = hatchParts.door;

/** How far along a share of a whole runs between `from` and `to`, 0 before and 1 after. */
export const between = (share: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (share - from) / (to - from)));

/** A share eased in and out, so a move starts and ends gently. */
export const eased = (share: number) => share * share * (3 - 2 * share);

/** Reaches toward a goal by `step`, landing on it rather than past it. */
export const approach = (from: number, goal: number, step: number) =>
  from < goal ? Math.min(goal, from + step) : Math.max(goal, from - step);

/** The doors' paint: brushed steel, its tread raised in diamonds. */
const treadOf = (anisotropy: number) => {
  const { canvas, context } = canvasOf(128, 128);
  context.fillStyle = '#6e7376';
  context.fillRect(0, 0, 128, 128);

  for (let row = 0; row < 8; row++)
    for (let column = 0; column < 8; column++) {
      const [x, y] = [column * 16 + (row % 2) * 8 + 8, row * 16 + 8];
      const turn = (row + column) % 2 === 0 ? 0.6 : -0.6;
      context.save();
      context.translate(x, y);
      context.rotate(turn);
      context.fillStyle = 'rgba(30,32,34,0.55)';
      context.fillRect(-5, 0.5, 10, 2.5);
      context.fillStyle = 'rgba(210,214,216,0.6)';
      context.fillRect(-5, -2, 10, 2);
      context.restore();
    }

  const texture = textureOf(canvas, anisotropy);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;

  return texture;
};

/** The pit under the doors: near black, its walls catching a little light at its rim. */
const pitOf = (anisotropy: number) => {
  const { canvas, context } = canvasOf(64, 64);
  context.fillStyle = '#030304';
  context.fillRect(0, 0, 64, 64);
  const rim = context.createLinearGradient(0, 0, 0, 64);
  rim.addColorStop(0, 'rgba(70,72,76,0.9)');
  rim.addColorStop(0.18, 'rgba(20,20,22,0.4)');
  rim.addColorStop(0.82, 'rgba(10,10,12,0.2)');
  rim.addColorStop(1, 'rgba(40,42,46,0.7)');
  context.fillStyle = rim;
  context.fillRect(0, 0, 64, 64);

  return textureOf(canvas, anisotropy);
};

/**
 * A copy of a geometry whose drawing repeats `across` times and `up` times over each face, so
 * parts of any size can share one material and keep its drawing's marks the same size.
 */
const tiled = (geometry: BufferGeometry, across: number, up: number) => {
  const copy = geometry.clone();
  const uv = copy.getAttribute('uv');

  for (let index = 0; index < uv.count; index++)
    uv.setXY(index, uv.getX(index) * across, uv.getY(index) * up);

  return copy;
};

/** What every hatch shares, so all of them draw together: its doors' tread plate, its rim's hazard stripes and its pit. */
interface HatchKit {
  readonly plate: MeshStandardMaterial;
  readonly rim: MeshStandardMaterial;
  readonly pit: MeshBasicMaterial;
}

/** The hatches' shared kit, by the materials it was made beside. */
const hatchKits = new WeakMap<Materials, HatchKit>();

/** Builds what every hatch shares, once for each set of materials. */
const hatchKitOf = (materials: Materials, anisotropy: number): HatchKit => {
  const found = hatchKits.get(materials);
  if (found !== undefined) return found;

  const band = canvasOf(256, 32);
  drawHazardBand(band.context, '#f2c14e');
  const stripes = textureOf(band.canvas, anisotropy);
  stripes.wrapS = RepeatWrapping;
  const kit = {
    plate: new MeshStandardMaterial({ map: treadOf(anisotropy), metalness: 0.65, roughness: 0.42 }),
    rim: new MeshStandardMaterial({ map: stripes, metalness: 0.3, roughness: 0.55 }),
    pit: new MeshBasicMaterial({ map: pitOf(anisotropy) }),
  };
  hatchKits.set(materials, kit);

  return kit;
};

/**
 * Builds a hatch in the floor, at the origin, its length along x: a steel frame round it with its
 * rim in hazard stripes, an amber lamp at two corners, a black pit under it, and two tread-plate
 * doors hinged at its long edges that swing up and out to let something rise through. Shut, they
 * leave a slot down the middle for the ram that lifts it. Every hatch draws in the same three
 * materials, whatever its size, so all of them cost three draws.
 */
export const hatchOf = (materials: Materials, anisotropy: number, size: HatchSize): Hatch => {
  const { wide, deep, slot } = size;
  const { door, rim, frame, floor, swing } = hatchParts;
  const kit = hatchKitOf(materials, anisotropy);
  const reach = (deep - slot) / 2;
  const pit = new Mesh(new PlaneGeometry(wide, deep), kit.pit);
  pit.rotation.x = -Math.PI / 2;
  pit.position.y = floor + 0.003;

  const [long, short] = [
    tiled(rounded(wide + rim * 2, frame, rim, 0.004), (wide + rim * 2) / (rim * 8), 1),
    tiled(rounded(rim, frame, deep, 0.004), deep / (rim * 8), 1),
  ];
  const edges = [
    ...[-1, 1].map((side) =>
      part(long, kit.rim, [0, floor + frame / 2, side * (deep / 2 + rim / 2)]),
    ),
    ...[-1, 1].map((side) =>
      part(short, kit.rim, [side * (wide / 2 + rim / 2), floor + frame / 2, 0]),
    ),
  ];
  const lamps = [-1, 1].map(() => lampOf());
  const corners = lamps.map((lamp, index) => {
    const side = index === 0 ? -1 : 1;

    return part(cylinder(0.014, 0.018, 0.012, 12), lamp, [
      side * (wide / 2 + rim / 2),
      floor + frame + 0.006,
      side * (deep / 2 + rim / 2),
    ]);
  });

  const tread = tiled(rounded(wide - 0.01, door, reach - 0.006, 0.004), wide / 0.32, reach / 0.32);
  const doors = [-1, 1].map((side) => {
    const leaf = part(tread, kit.plate, [0, door / 2, -side * (reach / 2)]);
    const hinge = part(
      cylinder(0.012, 0.012, wide - 0.02, 10),
      materials.graphite,
      [0, 0.006, 0],
      [0, 0, Math.PI / 2],
    );

    return groupOf([leaf, hinge], [0, floor, side * (deep / 2)]);
  });

  const group = bake(groupOf([pit, ...edges, ...corners, ...doors]), doors);
  doors.forEach((each) => bake(each));
  [long, short].forEach((geometry) => geometry.dispose());
  let was = 0;

  return {
    group,
    open: (share, clock) => {
      doors.forEach((each, index) => {
        each.rotation.x = (index === 0 ? -1 : 1) * eased(share) * swing;
      });
      const moving = share !== was && share > 0 && share < 1;
      const blink = moving && Math.sin(clock * 14) > 0 ? 1.4 : 0.08;
      lamps.forEach((lamp) => light(lamp, '#ffb340', blink));
      was = share;
    },
  };
};
