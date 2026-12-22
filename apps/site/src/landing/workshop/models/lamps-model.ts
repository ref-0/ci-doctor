import {
  BackSide,
  CylinderGeometry,
  Euler,
  type Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  SpotLight,
  Vector3,
} from 'three';

import { stagedLayer } from '../kit/batches';
import { canvasOf, printGrain, textureOf } from '../kit/drawings';
import { axle, floodHead, floodFinishes, floodMount } from './flood-model';
import { between, eased, hatchOf } from './hatch-model';
import type { Bay } from './lift-bay';
import type { Inks } from '../kit/inks';
import type { Spot } from '../kit/physics';
import {
  aimDown,
  apart,
  bake,
  ball,
  beamLightOf,
  beamOf,
  box,
  cylinder,
  groupOf,
  lampOf,
  type Materials,
  part,
  ring,
  rounded,
  shine,
} from '../kit/parts';

/**
 * The workshop's lights, each on its own switch in the switch box: the lamps hung over the line,
 * the floodlights on their stands, and the lamps on the walls.
 */
export type Circuit = 'ceiling' | 'floor' | 'wall';

/** A floodlight: where it stands on the floor, and the spot across the floor it aims at. */
export interface Floodlight {
  readonly stand: Spot;
  readonly aim: Spot;
}

/**
 * Where the lamps hang and stand: the back wall's face, the belt the lamps over the line shine
 * on, the switch box across the wall, and the floodlights.
 */
export interface LampPlaces {
  readonly wall: { readonly z: number };
  readonly belt: { readonly z: number };
  readonly switchBox: { readonly x: number };
  readonly floodlights: ReadonlyArray<Floodlight>;
}

/**
 * The lamps hung over the line from a beam along the back wall's top: where each hangs across, how
 * high the beam runs, how far out from the wall, and how high each shade's rim sits.
 */
export const overhead = { at: [-5.2, -2.6, 0, 2.6, 5.2], beam: 2.2, out: 0.66, rim: 1.94 } as const;

/**
 * Which of the lamps over the line throw real light, straight down onto the belt in narrow pools:
 * two, clear of the arms and the gate's drone, whose cones miss the stations' aluminium tops so no
 * light glares off one. The key light from high above stands in for the rest of their light.
 */
const overheadLights = [-2.6, 2.6] as const;

/** How high each floodlight's head sits on its stand. */
const floodHeight = 1.16;

/** Where each lever sits across the switch box's face, in the circuits' order, and how high its pivot is. */
const leverAt = { across: [-0.15, 0, 0.15], y: 0.8 } as const;

/** How much bigger than its drawing the switch box stands, so it reads across the floor. */
const boxScale = 1.25;

/** How deep the switch box sinks into the back wall, in its drawing's units, its face standing a little out of it. */
const sunk = 0.04;

/** How far a lever is thrown: up for on, down for off. */
export const throwOf = (on: boolean) => (on ? -0.6 : 0.6);

/**
 * A circuit's lamps as the scene lights them: their bulbs or lenses and how brightly they glow at
 * full, their beams and how thick they show at night, the lights they throw, and how strong each
 * light is at full.
 */
export interface Circuitry {
  readonly bulbs: MeshStandardMaterial;
  readonly glow: number;
  readonly beams: ReturnType<typeof beamLightOf>;
  readonly haze: number;
  readonly lights: ReadonlyArray<SpotLight>;
  readonly strength: number;
}

/** A lever on the switch box: the group it turns on, its lamp, and the box round it the visitor clicks. */
export interface Lever {
  readonly pivot: Group;
  readonly lamp: MeshStandardMaterial;
  readonly hit: Mesh;
}

/**
 * The workshop's lamps and their switches: the lamps over the line, the floodlights that rise
 * out of the floor, and the switch box, with a lever for each circuit, the wall lamps' included.
 */
export interface Lamps {
  readonly group: Group;
  readonly box: Group;
  readonly levers: ReadonlyMap<Circuit, Lever>;
  readonly circuits: ReadonlyMap<Circuit, Circuitry>;
  /** The floodlights, each risen, sunk and lit on its own. */
  readonly floods: ReadonlyArray<Flood>;
}

/** A bulb's own material, warm white, so each circuit's bulbs glow together. */
const bulbOf = () =>
  new MeshStandardMaterial({
    color: '#6f6a62',
    emissive: '#ffe7c2',
    emissiveIntensity: 0,
    roughness: 0.3,
  });

interface SpotBeam {
  readonly angle: number;
  readonly distance: number;
}

/** A spotlight that casts no shadow, at a point, aimed at another. */
const spotOf = (from: Vector3, to: Vector3, { angle, distance }: SpotBeam) => {
  const spot = new SpotLight('#ffe9c9', 0, distance, angle, 0.75, 1.3);
  spot.position.copy(from);
  spot.target.position.copy(to);

  return spot;
};

interface PendantParts {
  readonly bulbs: MeshStandardMaterial;
  readonly beam: Mesh;
  readonly enamel: MeshStandardMaterial;
  readonly wall: LampPlaces['wall'];
}

/**
 * A lamp hung over the line: a rod down from the beam, a cap, a deep dark shade, white enamel
 * inside, an aluminium rim, its bulb, and its beam falling onto the belt.
 */
const pendantOf = (
  materials: Materials,
  x: number,
  { bulbs, beam, enamel, wall }: PendantParts,
) => {
  const z = wall.z + overhead.out;
  const shade = new CylinderGeometry(0.05, 0.19, 0.16, 28, 1, true);

  return groupOf(
    [
      part(cylinder(0.012, 0.012, overhead.beam - overhead.rim - 0.2, 8), materials.steel, [
        0,
        (overhead.beam - overhead.rim) / 2 + 0.08,
        0,
      ]),
      part(cylinder(0.04, 0.05, 0.05, 18), materials.graphite, [0, 0.185, 0]),
      part(shade, materials.graphite, [0, 0.08, 0]),
      part(shade.clone(), enamel, [0, 0.079, 0]),
      part(
        new CylinderGeometry(0.192, 0.192, 0.012, 28, 1, true),
        materials.aluminium,
        [0, 0.004, 0],
      ),
      part(ball(0.05), bulbs, [0, 0.05, 0]),
      beam,
    ],
    [x, overhead.rim, z],
  );
};

/**
 * How a floodlight rises out of its hatch, as shares of the whole move, start and end: the doors
 * swing open, the column climbs, its sleeve then its mast, the doors shut round it, and the head
 * unfolds from facing straight up to aim across the floor. Sinking runs it all backwards.
 */
const floodRise = {
  open: [0, 0.18],
  climb: [0.15, 0.68],
  shut: [0.66, 0.8],
  unfold: [0.735, 0.944],
  shutters: [0.87, 1],
} as const;

/** Whether a floodlight's hatch is shut at `share` of its rise: before it opens, and once it has shut round the column. */
export const floodShut = (share: number) => share <= 0 || share >= floodRise.shut[1];

/**
 * The floodlight's hatch and column: the hatch's size; how low the head's pivot sinks, stowed;
 * the sleeve's and the mast's radii and lengths; how high the sleeve's top climbs; and how far
 * past it the mast stands, stowed.
 */
const floodColumn = {
  hatch: { wide: 0.56, deep: 0.52, slot: 0.1 },
  low: -0.42,
  sleeve: { radius: 0.042, long: 0.95 },
  mast: { radius: 0.026, long: 0.85 },
  climbs: 0.36,
  // Even retracted, the ballast and its lower band sit above the sleeve collar.
  over: 0.416,
} as const;

/** The doors face the same way as the light they shelter. */
export const floodBay = ({ stand, aim }: Floodlight): Bay => ({
  ...stand,
  ...floodColumn.hatch,
  turn: Math.atan2(aim.x - stand.x, aim.z - stand.z),
});

/**
 * A floodlight lit: how brightly its lens glows at full, how thick its beam shows at night, and
 * how strong the light it throws.
 */
const floodGlow = { glow: 2.53, haze: 0.137, strength: 6.5 } as const;

/** A floodlight as the scene works it: its group, and the part of it the visitor clicks, its hatch, column and head without the beam or the light it throws. */
export interface Flood {
  readonly group: Group;
  readonly body: Group;
  /** Raises it out of the floor, 0 stowed under its hatch to 1 standing, aimed. */
  readonly raise: (share: number, clock: number) => void;
  /** Lights it, 0 off to 1 full on, its beam plainer at night, `day` 1 by day to 0 at night. */
  readonly light: (level: number, day: number) => void;
}

/**
 * A floodlight that rises out of the floor: a hatch whose doors open, a column that climbs out of
 * it, a ballasted mast, a fork and a pair of Fresnel lenses. The shutters open only
 * after the head is clear of the hatch and nearly facing the floor.
 */
const floodOf = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  finishes: ReturnType<typeof floodFinishes>,
  index: number,
  { stand, aim }: Floodlight,
): Flood => {
  const { face, lens, reflection, open: uncover } = floodHead(materials, finishes);
  const beams = beamLightOf('#ffd9a8');
  const { low, sleeve, mast, climbs, over } = floodColumn;
  const bay = floodBay({ stand, aim });
  const yaw = bay.turn;
  const hatch = hatchOf(materials, inks, anisotropy, bay, { kind: 'lamp', index });

  const head = new Vector3(stand.x, floodHeight, stand.z);
  const target = new Vector3(aim.x, 0, aim.z);
  face.position.copy(head);
  face.lookAt(target);
  const aimed = face.quaternion.clone();
  const folded = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, yaw, 0, 'YXZ'));
  face.position.set(0, axle, 0);

  const lensAt = new Vector3(0, 0, 0.132).applyQuaternion(aimed).add(head);
  const beam = beamOf(3.15, 0.167, 1.08, beams);
  beam.position.copy(lensAt);
  aimDown(beam, lensAt, target);
  const spot = spotOf(lensAt, target, { angle: 0.62, distance: 12 });
  spot.color.set('#ffd7a6');

  const top = groupOf(
    [
      groupOf([floodMount(materials, inks, anisotropy, index, finishes)], [0, 0, 0], [0, yaw, 0]),
      part(cylinder(mast.radius, mast.radius, mast.long, 12), materials.aluminium, [
        0,
        -mast.long / 2,
        0,
      ]),
      face,
    ],
    [stand.x, 0, stand.z],
  );
  const column = groupOf(
    [
      part(cylinder(sleeve.radius, sleeve.radius, sleeve.long, 14), materials.graphite, [
        0,
        -sleeve.long / 2,
        0,
      ]),
      part(
        cylinder(sleeve.radius + 0.021, sleeve.radius + 0.021, 0.042, 18),
        finishes.amber,
        [0, -0.017, 0],
      ),
      part(cylinder(0.052, 0.059, 0.028, 16), materials.steel, [0, 0.014, 0]),
      part(cylinder(0.05, 0.05, 0.203, 16), finishes.petrol, [0, -0.16, 0]),
      ...[-0.063, -0.257].map((y) =>
        part(cylinder(0.054, 0.054, 0.022, 16), materials.graphite, [0, y, 0]),
      ),
      part(cylinder(0.067, 0.084, 0.045, 18), materials.graphite, [0, -0.306, 0]),
    ],
    [stand.x, 0, stand.z],
  );

  bake(top, [face]);
  bake(column);
  const body = groupOf([hatch.group, column, top]);
  const group = groupOf([body, beam, spot, spot.target]);
  const reach = floodHeight - axle;

  return {
    group,
    body,
    raise: (share, clock) => {
      column.visible = share > 0;
      top.visible = share > 0;
      const [open, shut] = [between(share, ...floodRise.open), between(share, ...floodRise.shut)];
      hatch.open(open - shut, clock);
      const climb = between(share, ...floodRise.climb);
      const sleeveTop = low - over + (climbs - low + over) * eased(Math.min(1, climb * 1.6));
      const mastTop =
        sleeveTop + over + (reach - climbs - over) * eased(Math.max(0, climb * 1.6 - 0.6));
      column.position.y = sleeveTop;
      top.position.y = mastTop;
      face.quaternion.slerpQuaternions(folded, aimed, eased(between(share, ...floodRise.unfold)));
      uncover(eased(between(share, ...floodRise.shutters)));
      beam.visible = share >= 1;
    },
    light: (level, day) => {
      lens.emissiveIntensity = level * floodGlow.glow;
      reflection.emissiveIntensity = level * 0.217;
      lens.color.setRGB(0.21 + 0.6 * level, 0.256 + 0.48 * level, 0.295 + 0.3 * level);
      shine(beams, level * floodGlow.haze * (0.3 + (1 - day) * 0.7));
      spot.intensity = level * floodGlow.strength;
    },
  };
};

/**
 * The switch box's face: a dark plate with a slot for each lever, ON at its top and OFF at its
 * foot, and the three circuit names next to their pilot lamps.
 */
const drawPlate = (context: CanvasRenderingContext2D, inks: Inks) => {
  const { width, height } = context.canvas;
  const scale = width / 0.46;
  context.fillStyle = '#253342';
  context.fillRect(0, 0, width, height);
  context.strokeStyle = 'rgba(255,255,255,0.1)';
  context.lineWidth = 4;
  context.strokeRect(6, 6, width - 12, height - 12);

  leverAt.across.forEach((across, index) => {
    const x = width / 2 + across * scale;
    const top = height / 2 - 0.07 * scale - (leverAt.y - 0.78) * scale;
    context.fillStyle = '#111d28';
    context.beginPath();
    context.roundRect(x - 77, 12, 154, height - 24, 11);
    context.fill();
    context.strokeStyle = '#697886';
    context.lineWidth = 3;
    context.stroke();

    context.fillStyle = '#e0e5db';
    context.textAlign = 'center';
    context.font = `800 27px ${inks.mono}`;
    context.fillText(['LINE', 'FLOOR', 'WALL'][index] ?? '', x + 22, 55);
    context.fillStyle = '#263944';
    context.fillRect(x - 66, 72, 132, 4);
    context.fillStyle = '#05070b';
    context.beginPath();
    context.roundRect(x - 21, top - 8, 42, 0.14 * scale + 16, 20);
    context.fill();
    context.strokeStyle = '#808e92';
    context.stroke();
    context.font = `bold 22px ${inks.mono}`;
    context.fillStyle = '#b7ffe2';
    context.fillText('I', x + 47, top + 19);
    context.fillStyle = '#ff977d';
    context.fillText('O', x + 47, top + 0.14 * scale + 4);

    for (const side of [-1, 1]) {
      context.fillStyle = inks.attention;
      context.fillRect(x - 53, top + 0.07 * scale + side * 72, 16, 6);
    }

    context.strokeStyle = '#e8e6e0';
    context.fillStyle = '#e8e6e0';
    context.lineWidth = 6;
    context.lineCap = 'round';
    const y = height - 59;
    context.beginPath();

    switch (index) {
      case 0:
        context.moveTo(x, y - 34);
        context.lineTo(x, y - 18);
        context.stroke();
        context.beginPath();
        context.arc(x, y + 4, 24, Math.PI, Math.PI * 2);
        context.fill();
        break;
      case 1:
        context.moveTo(x, y);
        context.lineTo(x - 22, y + 34);
        context.moveTo(x, y);
        context.lineTo(x + 22, y + 34);
        context.moveTo(x, y);
        context.lineTo(x, y + 34);
        context.stroke();
        context.fillRect(x - 20, y - 30, 40, 24);
        break;
      default:
        context.moveTo(x - 26, y - 30);
        context.lineTo(x - 26, y + 34);
        context.moveTo(x - 26, y - 14);
        context.lineTo(x - 2, y - 14);
        context.stroke();
        context.beginPath();
        context.arc(x + 4, y + 6, 18, Math.PI, Math.PI * 2);
        context.fill();
    }

    [-1, 0, 1].forEach((ray) => {
      context.beginPath();
      context.moveTo(x + ray * 12, y + 16);
      context.lineTo(x + ray * 20, y + 30);
      context.strokeStyle = 'rgba(255,214,150,0.8)';
      context.lineWidth = 4;
      context.stroke();
    });
  });
};

/**
 * Builds the switch box set into the back wall: a box in safety paint sunk into the wall in a
 * graphite bezel, a steel hood over it with an edge-lit line under it, a conduit up the wall to
 * the lamps' beam, its face with the levers' slots and pictures, a lever with a red knob for each
 * circuit, a lamp over each that shows it's on, and a box round each lever's column that the
 * visitor clicks.
 */
const switchBoxOf = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  { switchBox, wall }: LampPlaces,
) => {
  const paint = new MeshStandardMaterial({
    ...materials.surfaces.enamel,
    color: inks.attention,
    metalness: 0.2,
    roughness: 0.45,
  });
  const knob = new MeshStandardMaterial({
    ...materials.surfaces.enamel,
    color: inks.conflict,
    metalness: 0.1,
    roughness: 0.35,
  });
  const plate = canvasOf(512, 416);
  drawPlate(plate.context, inks);
  printGrain(plate.context, materials.surfaces.brushed.map);
  const transfer = textureOf(plate.canvas, anisotropy);
  const face = new MeshStandardMaterial({
    ...materials.surfaces.brushed,
    map: transfer,
    emissiveMap: transfer,
    emissive: '#fffde9',
    emissiveIntensity: 0.41,
    metalness: 0.2,
    roughness: 0.4,
  });

  const levers = new Map<Circuit, Lever>();
  const circuitOrder: ReadonlyArray<Circuit> = ['ceiling', 'floor', 'wall'];
  const columns = circuitOrder.flatMap((circuit, index) => {
    const x = leverAt.across[index] ?? 0;
    const pivot = apart(
      groupOf(
        [
          part(cylinder(0.024, 0.024, 0.05, 14), materials.steel, [0, 0, 0], [0, 0, Math.PI / 2]),
          part(
            cylinder(0.011, 0.011, 0.15, 10),
            materials.steel,
            [0, 0, 0.075],
            [Math.PI / 2, 0, 0],
          ),
          part(cylinder(0.026, 0.026, 0.07, 16), knob, [0, 0, 0.17], [Math.PI / 2, 0, 0]),
          part(ball(0.026), knob, [0, 0, 0.205]),
          part(
            cylinder(0.021, 0.015, 0.041, 12),
            materials.chrome,
            [0, 0, 0.043],
            [Math.PI / 2, 0, 0],
          ),
          part(
            cylinder(0.028, 0.026, 0.014, 16),
            materials.graphite,
            [0, 0, 0.133],
            [Math.PI / 2, 0, 0],
          ),
          part(ring(0.026, 0.0025), materials.aluminium, [0, 0, 0.141]),
          ...[0.16, 0.173, 0.186].map((z) =>
            part(ring(0.026, 0.0018), materials.rubber, [0, 0, z]),
          ),
          part(
            cylinder(0.012, 0.011, 0.004, 12),
            materials.shell,
            [0, 0, 0.23],
            [Math.PI / 2, 0, 0],
          ),
        ],
        [x, leverAt.y, 0.082],
        [throwOf(false), 0, 0],
      ),
    );
    // Keep both the pilot label and the pictogram clear at either stop.
    pivot.scale.z = 0.731;
    const lamp = lampOf();
    // Like an instanced crate's stand-in, the whole switch column belongs to
    // the pointer layer. A hidden mesh would be rejected by the visibility test.
    const hit = apart(new Mesh(new PlaneGeometry(0.148, 0.374), materials.glass));
    hit.position.set(x, leverAt.y - 0.02, 0.096);
    hit.layers.set(stagedLayer);
    levers.set(circuit, { pivot, lamp, hit });

    return [
      bake(pivot),
      part(ring(0.018, 0.004), materials.aluminium, [x - 0.043, 0.935, 0.077]),
      part(ball(0.016), lamp, [x - 0.043, 0.935, 0.078]),
      ...[-1, 1].map((side) =>
        part(rounded(0.009, 0.071, 0.032, 0.004), materials.steel, [
          x + side * 0.027,
          leverAt.y,
          0.08,
        ]),
      ),
      hit,
    ];
  });

  const bezel = [
    part(rounded(0.62, 0.045, 0.03, 0.01), materials.graphite, [0, 1.022, sunk + 0.015]),
    part(rounded(0.62, 0.045, 0.03, 0.01), materials.graphite, [0, 0.538, sunk + 0.015]),
    ...[-1, 1].map((side) =>
      part(rounded(0.045, 0.53, 0.03, 0.01), materials.graphite, [
        side * 0.2875,
        0.78,
        sunk + 0.015,
      ]),
    ),
  ];
  const conduit = [
    part(cylinder(0.016, 0.016, 0.62, 10), materials.steel, [-0.2, 1.36, sunk + 0.02]),
    ...[1.2, 1.5].map((y) =>
      part(rounded(0.05, 0.022, 0.03, 0.006), materials.graphite, [-0.2, y, sunk + 0.02]),
    ),
  ];
  const group = groupOf(
    [
      part(rounded(0.52, 0.44, 0.14, 0.03), paint, [0, 0.78, 0]),
      ...bezel,
      ...[-1, 1].flatMap((side) =>
        [-1, 1].map((end) =>
          part(
            cylinder(0.012, 0.012, 0.009, 6),
            materials.aluminium,
            [side * 0.282, 0.78 + end * 0.23, 0.073],
            [Math.PI / 2, 0, 0],
          ),
        ),
      ),
      part(rounded(0.58, 0.03, 0.2, 0.01), materials.graphite, [0, 1.015, 0.02]),
      part(box(0.5, 0.006, 0.004), materials.trim, [0, 0.993, 0.072]),
      ...conduit,
      part(new PlaneGeometry(0.46, 0.374), face, [0, 0.78, 0.0705]),
      ...columns,
    ],
    [switchBox.x, 0, wall.z - sunk * boxScale],
  );
  group.scale.setScalar(boxScale);

  return { group: bake(group), levers };
};

/**
 * Builds the workshop's lamps: the beam along the back wall's top on its brackets, with five lamps
 * hung from it over the line and three lights among them; a floodlight under a hatch by each side,
 * that rises out of the floor to aim across it; and the switch box. Every lamp starts off. What
 * stays still is baked, but the floodlights, which move, and the switch box on its own, as the
 * visitor picks it apart, its levers left to turn.
 */
export const lampsModel = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  places: LampPlaces,
): Lamps => {
  const { wall, belt, floodlights } = places;
  const enamel = new MeshStandardMaterial({
    ...materials.surfaces.enamel,
    color: '#f5f1e7',
    roughness: 0.5,
    side: BackSide,
  });
  const ceiling: Circuitry = {
    bulbs: bulbOf(),
    glow: 3.2,
    beams: beamLightOf('#ffe2b4'),
    haze: 0.32,
    lights: overheadLights.map((x) =>
      spotOf(
        new Vector3(x, overhead.rim - 0.05, wall.z + overhead.out),
        new Vector3(x, 0.34, belt.z + 0.8),
        { angle: 0.75, distance: 5 },
      ),
    ),
    strength: 9,
  };
  const finishes = floodFinishes(materials, anisotropy);
  const floods = floodlights.map((each, i) =>
    floodOf(materials, inks, anisotropy, finishes, i, each),
  );
  const { group: box, levers } = switchBoxOf(materials, inks, anisotropy, places);

  const beamZ = wall.z + overhead.out;
  const span = 13.8;
  const brackets = [-6.4, -3.85, -1.3, 1.3, 3.85, 6.4].flatMap((x) => [
    part(rounded(0.06, 0.26, 0.06, 0.012), materials.graphite, [
      x,
      overhead.beam - 0.11,
      wall.z - 0.04,
    ]),
    part(rounded(0.06, 0.06, overhead.out + 0.06, 0.012), materials.graphite, [
      x,
      overhead.beam,
      wall.z + overhead.out / 2 - 0.02,
    ]),
  ]);

  const group = groupOf([
    part(rounded(span, 0.09, 0.05, 0.012), materials.graphite, [0, overhead.beam, beamZ]),
    part(rounded(span, 0.016, 0.12, 0.006), materials.steel, [0, overhead.beam + 0.05, beamZ]),
    part(rounded(span, 0.016, 0.12, 0.006), materials.steel, [0, overhead.beam - 0.05, beamZ]),
    part(
      cylinder(0.014, 0.014, span, 8),
      materials.rubber,
      [0, overhead.beam + 0.075, beamZ - 0.03],
      [0, 0, Math.PI / 2],
    ),
    ...brackets,
    ...overhead.at.map((x) => {
      const beam = beamOf(1.55, 0.17, 0.78, ceiling.beams);
      const from = new Vector3(x, overhead.rim, beamZ);
      aimDown(beam, from, new Vector3(x, 0.34, beamZ + 0.55));

      beam.position.set(0, 0, 0);

      return pendantOf(materials, x, { bulbs: ceiling.bulbs, beam, enamel, wall });
    }),
    ...ceiling.lights.flatMap((spot) => [spot, spot.target]),
    ...floods.map((flood) => flood.group),
    box,
  ]);

  return {
    group: bake(group, [box, ...floods.map((flood) => flood.group)]),
    box,
    levers,
    circuits: new Map([['ceiling', ceiling]]),
    floods,
  };
};

/**
 * Lights each circuit's lamps to its `level`, 0 off to 1 on: their bulbs glow, their beams show,
 * faint by day and plain at night, and their lights shine.
 */
export const lightLamps = (lamps: Lamps, levelOf: (circuit: Circuit) => number, day: number) => {
  lamps.circuits.forEach((circuitry, circuit) => {
    const level = levelOf(circuit);
    circuitry.bulbs.emissiveIntensity = level * circuitry.glow;
    circuitry.bulbs.color.set(level > 0.3 ? '#fff6e6' : '#6f6a62');
    shine(circuitry.beams, level * circuitry.haze * (0.3 + (1 - day) * 0.7));
    circuitry.lights.forEach((spot) => {
      spot.intensity = level * circuitry.strength;
    });
  });
};
