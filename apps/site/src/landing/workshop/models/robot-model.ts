import {
  AdditiveBlending,
  type CanvasTexture,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  type Group,
  type Material,
  type Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  type ShaderMaterial,
  SphereGeometry,
  SpotLight,
  Sprite,
  SpriteMaterial,
  type Texture,
  Vector3,
} from 'three';

import {
  type Badge,
  type BadgeMount,
  badgeOf,
  type StickerMarks,
  wear,
  type WornHarness,
} from './badge-model';
import { canvasOf, drawFace, textureOf, type Face } from '../kit/drawings';
import {
  bake,
  ball,
  beamLightOf,
  beamOf,
  cylinder,
  groupOf,
  lampOf,
  type Materials,
  part,
  ring,
  rounded,
} from '../kit/parts';

/**
 * What a robot wears and how it builds: a welder welds its upgrades behind a mask, with no tool; a
 * mechanic in a hard hat, a porter on tracks and a foreman in a vest work with the station's tool;
 * ci-doctor wears its head mirror and stethoscope.
 */
export type Trade = 'welder' | 'mechanic' | 'porter' | 'foreman' | 'doctor';

/**
 * A lump of the foam a robot wears: its mesh, its size when full, and how covered the robot must
 * be, 0 clean to 1 covered, before it starts to show.
 */
export interface Lump {
  readonly mesh: Mesh;
  readonly size: Vector3;
  readonly from: number;
}

/**
 * A robot's model and the joints the scene moves: the root at its body's middle, the bob that
 * hops and squashes, the head that glances, the socket on its back the charger plugs into, each
 * arm and leg, the antenna that wobbles, its tip and chest lamps, the hand and the arms' front
 * that carry things, the visor's canvas, the mark over its head and the stars that circle it when
 * dazed. A worker wears a harness's sticker, `badge`, on its head or its kit's headgear, and
 * `wear` swaps it for another harness's, or takes it off for null, without allocating; ci-doctor
 * wears none, so its `badge` is null and `wear` does nothing. `enamel` is its shell's paint, for a
 * costume to dye. Its trade's kit adds more: a welder's
 * mask, which flips down to weld, and its torch; a porter's tracks, whose wheels turn as it
 * rolls, in place of legs, the beacon that turns on its head, and the lamp it wears or carries
 * at night. `gear` holds what its kit puts on its head, a hard hat or a head band, so it can
 * come off, and `plate` its visor and the frame round it, so its face can. `foam` is the coat of foam the visitor's extinguisher leaves on it, lump by lump.
 */
export interface RobotModel {
  readonly foam: ReadonlyArray<Lump>;
  readonly root: Group;
  readonly bob: Group;
  readonly head: Group;
  readonly gear: Group;
  readonly plate: Group;
  readonly port: Group;
  readonly arms: readonly [Group, Group];
  readonly legs: readonly [Group, Group];
  readonly mask: Group | null;
  readonly torch: Torch | null;
  readonly wheels: ReadonlyArray<Group>;
  readonly beacon: Group | null;
  readonly headlamp: Headlamp | null;
  readonly antenna: Group;
  readonly tip: MeshStandardMaterial;
  readonly chest: MeshStandardMaterial;
  readonly hand: Group;
  readonly front: Group;
  readonly face: {
    readonly context: CanvasRenderingContext2D;
    readonly texture: CanvasTexture;
    drawn: string;
  };
  readonly say: Sprite;
  readonly stars: Group;
  readonly badge: Badge | null;
  readonly wear: (harness: WornHarness | null) => void;
  readonly enamel: MeshPhysicalMaterial;
}

/**
 * A welder's torch, in its right hand: shown only while it welds, with its flame, the tip sparks
 * fly from, and its light, which hangs beside it rather than in it, so hiding the torch never
 * changes how many lights the scene has.
 */
export interface Torch {
  readonly group: Group;
  readonly flame: Sprite;
  readonly glow: PointLight;
  readonly tip: Object3D;
}

/**
 * The lamp a robot wears or carries to see by at night: the group it hangs on; its housing, which
 * a carried lamp hides by day; its lens; where its light comes from and where it points, ahead and
 * a little down, and its colour, for one of the lights the lamps share to take; the beam that
 * shows in the dark; and whether it's carried in a hand, or worn on the head.
 */
export interface Headlamp {
  readonly group: Group;
  readonly housing: Group;
  readonly lens: MeshStandardMaterial;
  readonly from: Object3D;
  readonly toward: Object3D;
  readonly color: Color;
  readonly beam: Mesh;
  readonly beams: ShaderMaterial;
  readonly carried: boolean;
  readonly onHead: boolean;
}

/** A light for the robots' lamps to share, thrown as each lamp throws it: shaped, here, and coloured and placed by whichever lamp takes it. */
export const headlampLightOf = () => new SpotLight('#ffffff', 0, 3.2, 0.5, 0.6, 1.5);

/** Where a kit's lamp goes: worn on the head, carried in the left hand, or fixed to the body; where, and its housing. */
interface LampMount {
  readonly on: 'head' | 'hand' | 'body';
  readonly at: readonly [number, number, number];
  readonly parts: ReadonlyArray<Object3D>;
  readonly color: string;
}

/** Which way a lamp points in its group: ahead, a little down. */
const ahead = new Vector3(0, -0.42, 1).normalize();

/** Hangs a lamp's beam on its housing, and marks where its light comes from and points: ahead and a little down. */
const headlampOf = (mount: LampMount, lens: MeshStandardMaterial): Headlamp => {
  const from = new Object3D();
  from.position.copy(ahead).multiplyScalar(0.14);
  const toward = new Object3D();
  toward.position.copy(ahead).multiplyScalar(2);
  const beams = beamLightOf(mount.color);
  const beam = beamOf(0.85, 0.028, 0.32, beams);
  beam.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), ahead);
  const housing = groupOf([...mount.parts, beam]);
  const group = groupOf([housing, from, toward], mount.at);

  return {
    group,
    housing,
    lens,
    from,
    toward,
    color: new Color(mount.color),
    beam,
    beams,
    carried: mount.on === 'hand',
    onHead: mount.on === 'head',
  };
};

/** The enamel a robot's shell is painted in, glossy under a clear coat, like a toy: the workers' off-white, or ci-doctor's colour. */
const enamelOf = (color: string) =>
  new MeshPhysicalMaterial({
    color,
    metalness: 0,
    roughness: 0.34,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
  });

/** The workers' enamel. */
const workerEnamel = '#f2efe8';

/** One leg, hung from its hip: a short dark strut and a big rounded boot, toes forward. */
const legOf = (materials: Materials, enamel: Material, side: number, feet: number) =>
  groupOf(
    [
      part(cylinder(0.042, 0.042, 0.1, 14), materials.graphite, [0, -0.05, 0]),
      part(rounded(0.15, 0.09, 0.21, 0.045), enamel, [0, -0.13, 0.025]),
      part(rounded(0.152, 0.025, 0.212, 0.012), materials.rubber, [0, -0.17, 0.025]),
    ],
    [side * 0.095, -feet + 0.175, 0],
  );

/** One arm, hung from its shoulder: a short dark strut and a round mitten of a hand. */
const armOf = (materials: Materials, enamel: Material, side: number) => {
  const hand = groupOf([part(ball(0.068), enamel)], [0, -0.16, 0]);

  return {
    arm: groupOf(
      [
        part(ball(0.05), materials.graphite),
        part(new CapsuleGeometry(0.034, 0.08, 6, 12), materials.graphite, [0, -0.07, 0]),
        hand,
      ],
      [side * 0.215, 0.07, 0],
    ),
    hand,
  };
};

/** A serial stamped on a robot's back, in the site's mono type, in an ink that reads on its shell. */
const serialOf = (serial: string, ink: string, mono: string, anisotropy: number) => {
  const { canvas, context } = canvasOf(128, 64);
  context.fillStyle = ink;
  context.font = `600 40px ${mono}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(serial, 64, 34);

  return new MeshStandardMaterial({
    map: textureOf(canvas, anisotropy),
    transparent: true,
    roughness: 0.5,
  });
};

/**
 * ci-doctor's kit, worn over a robot's shell: a head mirror on a band round its head, tilted up,
 * its middle a lamp it lights at night, and a stethoscope hung round its neck, its chest piece
 * resting on its front.
 */
const doctorKit = (materials: Materials, lens: Material) => {
  const band = part(ring(0.255, 0.014), materials.graphite, [0, 0.33, 0], [Math.PI / 2, 0, 0]);
  band.scale.set(1, 0.86, 1);
  const mirror = groupOf(
    [
      part(cylinder(0.085, 0.085, 0.014, 28), materials.steel, [0, 0, 0], [Math.PI / 2, 0, 0]),
      part(ring(0.085, 0.009), materials.graphite, [0, 0, 0.002]),
      part(cylinder(0.016, 0.016, 0.018, 12), lens, [0, 0, 0.002], [Math.PI / 2, 0, 0]),
    ],
    [0.1, 0.37, 0.19],
    [-0.5, 0.25, 0],
  );
  const tube = part(
    ring(0.15, 0.011, Math.PI * 1.25),
    materials.rubber,
    [0, 0.1, 0.03],
    [Math.PI / 2 + 0.35, 0, Math.PI * 0.125],
  );
  const chestPiece = groupOf(
    [
      part(cylinder(0.034, 0.034, 0.016, 20), materials.steel, [0, 0, 0], [Math.PI / 2, 0, 0]),
      part(
        cylinder(0.026, 0.026, 0.018, 20),
        materials.graphite,
        [0, 0, 0.002],
        [Math.PI / 2, 0, 0],
      ),
    ],
    [-0.07, -0.03, 0.155],
  );
  const lead = part(
    cylinder(0.008, 0.008, 0.11, 8),
    materials.rubber,
    [-0.085, 0.03, 0.15],
    [0, 0, 0.3],
  );

  return {
    head: [band, mirror],
    body: [tube, chestPiece, lead],
    lamp: {
      on: 'head',
      at: [0.1, 0.37, 0.2],
      parts: [],
      color: '#eef5ff',
    } satisfies LampMount,
    badge: null,
  };
};

/** What a trade's kit adds to a robot: parts on its head and body, its mask, its torch, its wheels, its beacon and its lamp, where its sticker goes, and whether it rolls on tracks and keeps its antenna. */
interface Kit {
  readonly head: ReadonlyArray<Object3D>;
  readonly body: ReadonlyArray<Object3D>;
  readonly hand: ReadonlyArray<Object3D>;
  readonly mask: Group | null;
  readonly torch: Torch | null;
  readonly tracks: readonly [Group, Group] | null;
  readonly wheels: ReadonlyArray<Group>;
  readonly beacon: Group | null;
  readonly lamp: LampMount | null;
  readonly badge: BadgeMount | null;
  readonly antenna: boolean;
}

/** A kit that adds nothing: its sticker goes on the head's top corner, over the visor, facing up and out, so it shows from the front and from above. */
const bare: Kit = {
  head: [],
  body: [],
  hand: [],
  mask: null,
  torch: null,
  tracks: null,
  wheels: [],
  beacon: null,
  lamp: null,
  badge: {
    on: 'head',
    at: [-0.145, 0.366, 0.1275],
    facing: [-0.3, 0.84, 0.45],
    size: 0.11,
    tilt: 0.21,
  },
  antenna: true,
};

/** Glossy safety plastic, for a hard hat, a vest or a beacon's dome, in the given colour. */
const plasticOf = (color: string) =>
  new MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 0.8, clearcoatRoughness: 0.25 });

/** Worn leather, for an apron and a tool belt's pouches. */
const leather = new MeshStandardMaterial({ color: '#4a3527', roughness: 0.78, metalness: 0 });

/** A soft round glow, white at its heart, fading out through the given colour: a torch's flame. */
const glowOf = (color: string, anisotropy: number) => {
  const { canvas, context } = canvasOf(64, 64);
  const glow = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  glow.addColorStop(0, 'rgba(255,255,255,1)');
  glow.addColorStop(0.25, color);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, 64, 64);

  return textureOf(canvas, anisotropy);
};

/**
 * A welder's kit: a welding mask hinged at its ears, its dark filter glass over the visor, flipped
 * up onto its head until it welds, its sticker on the mask's shell below the glass; a gas bottle on
 * its back; a leather apron; a torch in its right hand, its flame lighting what it welds; and at
 * night a flashlight in its left.
 */
const welderKit = (materials: Materials, anisotropy: number, lens: Material): Kit => {
  const filter = new MeshPhysicalMaterial({
    color: '#0c2219',
    metalness: 0.2,
    roughness: 0.08,
    clearcoat: 1,
    emissive: '#3c7cff',
    emissiveIntensity: 0,
  });
  const shell = part(rounded(0.52, 0.37, 0.05, 0.08), materials.graphite, [0, -0.01, 0.25]);
  const mask = groupOf(
    [
      shell,
      part(rounded(0.24, 0.09, 0.02, 0.02), filter, [0, 0.035, 0.276]),
      part(rounded(0.26, 0.11, 0.012, 0.02), materials.aluminium, [0, 0.035, 0.27]),
      ...[-1, 1].flatMap((side) => [
        part(rounded(0.035, 0.32, 0.2, 0.03), materials.graphite, [side * 0.258, -0.01, 0.15]),
        part(
          cylinder(0.05, 0.05, 0.03, 20),
          materials.aluminium,
          [side * 0.28, 0, 0],
          [0, 0, Math.PI / 2],
        ),
      ]),
    ],
    [0, 0.2, -0.01],
    [-1.3, 0, 0],
  );

  const flame = new Sprite(
    new SpriteMaterial({
      map: glowOf('rgba(120,170,255,0.9)', anisotropy),
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  flame.scale.setScalar(0.16);
  const tip = new Object3D();
  const glow = new PointLight('#bcd4ff', 0, 2.4, 2);
  const nozzle = groupOf([flame, tip], [0, -0.17, 0.02]);
  const torch = groupOf([
    part(cylinder(0.022, 0.022, 0.12, 12), materials.graphite, [0, -0.06, 0.02]),
    part(new ConeGeometry(0.016, 0.05, 12), materials.steel, [0, -0.14, 0.02], [Math.PI, 0, 0]),
    part(ring(0.026, 0.008), materials.aluminium, [0, -0.02, 0.02], [Math.PI / 2, 0, 0]),
    nozzle,
  ]);
  torch.visible = false;
  const lit = groupOf([glow], [0, -0.17, 0.02]);

  return {
    ...bare,
    body: [
      part(cylinder(0.07, 0.07, 0.3, 20), materials.steel, [0.06, 0.03, -0.2]),
      part(ball(0.07), materials.steel, [0.06, 0.18, -0.2]),
      part(cylinder(0.03, 0.03, 0.05, 14), materials.blue, [0.06, 0.25, -0.2]),
      part(rounded(0.26, 0.22, 0.02, 0.03), leather, [0, -0.05, 0.146]),
      part(rounded(0.3, 0.02, 0.29, 0.01), leather, [0, 0.06, 0]),
    ],
    hand: [torch, lit],
    mask,
    torch: { group: torch, flame, glow, tip },
    lamp: {
      on: 'hand',
      at: [0, -0.02, 0.05],
      parts: [
        part(cylinder(0.02, 0.02, 0.12, 12), materials.graphite, [0, 0.03, -0.06], [1.15, 0, 0]),
        part(cylinder(0.03, 0.022, 0.04, 14), materials.aluminium, [0, 0, 0], [1.15, 0, 0]),
        part(cylinder(0.026, 0.026, 0.006, 14), lens, [0, -0.008, 0.019], [1.15, 0, 0]),
      ],
      color: '#fff1da',
    },
    badge: { on: shell, at: [-0.11, -0.095, 0.275], facing: [0, 0, 1], size: 0.12, tilt: -0.24 },
    antenna: false,
  };
};

/** A mechanic's kit: a hard hat with a lamp on its front, which it lights at night, and its sticker on the hat's dome beside the lamp; and a tool belt with pouches and a wrench. */
const mechanicKit = (materials: Materials, safety: string, lens: Material): Kit => {
  const hat = plasticOf(safety);
  const dome = part(
    new SphereGeometry(0.27, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    hat,
    [0, 0.32, 0],
  );
  dome.scale.set(1, 0.72, 0.95);
  const brim = part(cylinder(0.3, 0.3, 0.022, 32), hat, [0, 0.325, 0.035]);
  brim.scale.set(1, 1, 1.08);

  return {
    ...bare,
    head: [dome, brim, part(rounded(0.06, 0.04, 0.44, 0.02), hat, [0, 0.505, 0])],
    badge: {
      on: dome,
      at: [-0.134, 0.413, 0.186],
      facing: [-0.44, 0.59, 0.68],
      size: 0.12,
      tilt: -0.18,
    },
    lamp: {
      on: 'head',
      at: [0, 0.432, 0.262],
      parts: [
        part(
          cylinder(0.034, 0.034, 0.03, 16),
          materials.graphite,
          [0, -0.002, -0.012],
          [1.4, 0, 0],
        ),
        part(cylinder(0.026, 0.026, 0.01, 16), lens, [0, 0, 0.004], [1.4, 0, 0]),
      ],
      color: '#fff1da',
    },
    body: [
      part(rounded(0.37, 0.05, 0.31, 0.02), materials.rubber, [0, -0.085, 0]),
      part(rounded(0.04, 0.04, 0.012, 0.008), materials.steel, [0, -0.085, 0.158]),
      part(rounded(0.08, 0.1, 0.07, 0.02), leather, [0.17, -0.11, 0.06]),
      part(rounded(0.07, 0.08, 0.06, 0.02), leather, [-0.17, -0.11, 0.07]),
      part(cylinder(0.01, 0.01, 0.13, 8), materials.steel, [0.17, -0.04, 0.06]),
    ],
    antenna: false,
  };
};

/**
 * A porter's kit: two rubber tracks in place of legs, each on three wheels that turn as it rolls,
 * a cargo frame on its back, a safety beacon on its head that turns while it moves, and two
 * headlights on its chassis.
 */
const porterKit = (
  materials: Materials,
  enamel: Material,
  safety: string,
  lens: Material,
  feet: number,
): Kit => {
  const wheels: Array<Group> = [];
  const track = (side: number) => {
    const spokes = [-0.12, 0, 0.12].map((z) => {
      const wheel = groupOf(
        [
          part(cylinder(0.052, 0.052, 0.02, 20), materials.steel, [0, 0, 0], [0, 0, Math.PI / 2]),
          part(rounded(0.024, 0.08, 0.016, 0.006), materials.graphite),
        ],
        [side * 0.085, 0, z],
      );
      wheels.push(wheel);

      return wheel;
    });

    return groupOf(
      [
        part(rounded(0.15, 0.15, 0.4, 0.07), materials.rubber),
        part(rounded(0.16, 0.035, 0.3, 0.015), enamel, [0, 0.085, 0]),
        ...spokes,
      ],
      [side * 0.13, -feet + 0.075, 0],
    );
  };

  const tracks = [track(-1), track(1)] as const;

  const dome = plasticOf(safety);
  dome.transparent = true;
  dome.opacity = 0.8;
  dome.emissive.set(safety);
  dome.emissiveIntensity = 0.6;
  const beacon = groupOf([
    part(rounded(0.08, 0.02, 0.012, 0.004), materials.aluminium, [0, 0.03, 0.02]),
    part(ball(0.014), lampOf(), [0, 0.03, 0.03]),
  ]);
  const housing = groupOf(
    [
      part(cylinder(0.055, 0.06, 0.03, 20), materials.graphite, [0, 0.015, 0]),
      part(new SphereGeometry(0.05, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), dome, [0, 0.03, 0]),
      beacon,
    ],
    [0, 0.39, -0.02],
  );

  return {
    ...bare,
    head: [housing],
    body: [
      part(rounded(0.3, 0.05, 0.3, 0.02), materials.graphite, [0, -0.15, 0]),
      ...[-1, 1].map((side) =>
        part(rounded(0.025, 0.34, 0.025, 0.008), materials.aluminium, [side * 0.12, 0.05, -0.17]),
      ),
      part(rounded(0.27, 0.025, 0.025, 0.008), materials.aluminium, [0, 0.21, -0.17]),
      part(rounded(0.27, 0.025, 0.025, 0.008), materials.aluminium, [0, -0.04, -0.17]),
    ],
    tracks,
    wheels,
    beacon,
    lamp: {
      on: 'body',
      at: [0, -0.15, 0.16],
      parts: [-1, 1].flatMap((side) => [
        part(rounded(0.07, 0.045, 0.03, 0.012), materials.graphite, [side * 0.09, 0, -0.008]),
        part(cylinder(0.017, 0.017, 0.008, 14), lens, [side * 0.09, 0, 0.008], [Math.PI / 2, 0, 0]),
      ]),
      color: '#fff6e8',
    },
  };
};

/** A foreman's kit: a hi-vis vest with reflective bands round its body, goggles pushed up on its head, and a lamp on the goggles' band. */
const foremanKit = (materials: Materials, safety: string, lens: Material): Kit => {
  const vest = plasticOf(safety);
  vest.clearcoat = 0;
  vest.roughness = 0.7;
  const band = part(ring(0.255, 0.012), materials.rubber, [0, 0.3, 0], [Math.PI / 2, 0, 0]);
  band.scale.set(1, 0.86, 1);

  return {
    ...bare,
    head: [
      band,
      ...[-1, 1].flatMap((side) => [
        part(
          cylinder(0.05, 0.05, 0.03, 20),
          materials.graphite,
          [side * 0.075, 0.32, 0.2],
          [1.25, 0, 0],
        ),
        part(
          cylinder(0.04, 0.04, 0.034, 20),
          materials.clear,
          [side * 0.075, 0.322, 0.204],
          [1.25, 0, 0],
        ),
      ]),
    ],
    body: [
      part(rounded(0.355, 0.2, 0.295, 0.1), vest, [0, -0.01, 0]),
      ...[0.03, -0.055].map((y) =>
        part(rounded(0.36, 0.022, 0.3, 0.012), materials.aluminium, [0, y, 0]),
      ),
    ],
    lamp: {
      on: 'head',
      at: [0, 0.385, 0.2],
      parts: [
        part(rounded(0.07, 0.05, 0.04, 0.014), materials.graphite, [0, 0, -0.012]),
        part(cylinder(0.018, 0.018, 0.008, 14), lens, [0, 0, 0.01], [Math.PI / 2, 0, 0]),
      ],
      color: '#fff1da',
    },
  };
};

/** A trade's kit, in the given colours. */
const kitOf = (
  trade: Trade,
  materials: Materials,
  {
    anisotropy,
    safety,
    enamel,
    lens,
    feet,
  }: {
    readonly anisotropy: number;
    readonly safety: string;
    readonly enamel: Material;
    readonly lens: Material;
    readonly feet: number;
  },
): Kit => {
  switch (trade) {
    case 'welder':
      return welderKit(materials, anisotropy, lens);
    case 'mechanic':
      return mechanicKit(materials, safety, lens);
    case 'porter':
      return porterKit(materials, enamel, safety, lens, feet);
    case 'foreman':
      return foremanKit(materials, safety, lens);
    case 'doctor':
      return { ...bare, ...doctorKit(materials, lens) };
  }
};

/**
 * Builds a robot: a glossy enamel body on two big boots, an oversized head with a dark glass visor
 * that shows its face, ear caps in the site's blue, a charging socket on its back, an antenna with
 * a lamp at its tip, a chest lamp,
 * round mitten hands and its serial stamped on its back, its sticker, bare until it wears a
 * harness, and its trade's kit. ci-doctor's shell is in the site's blue, with white hands and
 * boots, and it wears its head mirror and stethoscope, and no sticker. Each part that moves as
 * one is baked by itself: its body, its head, each arm, hand and leg, and each piece of its kit
 * that turns, flips or hides.
 */
export const robotModel = (
  materials: Materials,
  anisotropy: number,
  spriteOf: (glyph: 'star') => Texture | null,
  {
    serial,
    mono,
    trade,
    doctor,
    safety,
    feet,
    marks,
  }: {
    readonly serial: string;
    readonly mono: string;
    readonly trade: Trade;
    readonly doctor: string;
    readonly safety: string;
    /** How high a standing robot's feet sit below its body's middle, which rests at its radius off the floor. */
    readonly feet: number;
    /** The marks its sticker may show, by harness. */
    readonly marks: StickerMarks;
  },
): RobotModel => {
  const { canvas, context } = canvasOf(256, 160);
  const texture = textureOf(canvas, anisotropy);
  const visor = new MeshPhysicalMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: '#ffffff',
    emissiveIntensity: 1.4,
    metalness: 0,
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  const tip = lampOf();
  const chest = lampOf();
  const isDoctor = trade === 'doctor';
  const enamel = enamelOf(isDoctor ? doctor : workerEnamel);
  const trim = isDoctor ? enamelOf(workerEnamel) : enamel;
  const lens = new MeshStandardMaterial({
    color: '#2a2d30',
    emissive: '#fff4e0',
    emissiveIntensity: 0,
    metalness: 0.3,
    roughness: 0.15,
  });
  const kit = kitOf(trade, materials, { anisotropy, safety, enamel: trim, lens, feet });
  const headlamp = kit.lamp === null ? null : headlampOf(kit.lamp, lens);

  const [left, right] = [armOf(materials, trim, -1), armOf(materials, trim, 1)];
  if (kit.hand.length > 0) right.hand.add(...kit.hand);

  if (headlamp !== null && kit.lamp?.on === 'hand') left.hand.add(headlamp.group);
  const legs =
    kit.tracks ?? ([legOf(materials, trim, -1, feet), legOf(materials, trim, 1, feet)] as const);
  const antenna = groupOf(
    [
      part(cylinder(0.022, 0.03, 0.03, 12), materials.graphite, [0, 0.015, 0]),
      part(cylinder(0.008, 0.008, 0.13, 8), materials.steel, [0, 0.09, 0]),
      part(ball(0.034), tip, [0, 0.17, 0]),
    ],
    [0.08, 0.385, -0.03],
  );
  antenna.visible = kit.antenna;
  const ear = (side: number) =>
    groupOf(
      [
        part(cylinder(0.075, 0.075, 0.05, 24), materials.graphite, [0, 0, 0], [0, 0, Math.PI / 2]),
        part(ring(0.052, 0.011), materials.blue, [side * 0.026, 0, 0], [0, Math.PI / 2, 0]),
      ],
      [side * 0.265, 0.2, -0.01],
    );
  const port = groupOf([], [0, 0.19, -0.222]);
  const shell = part(rounded(0.5, 0.38, 0.42, 0.15), enamel, [0, 0.2, 0]);
  const gear = groupOf([...kit.head]);
  const plate = groupOf([
    part(rounded(0.42, 0.25, 0.06, 0.09), visor, [0, 0.19, 0.192]),
    part(rounded(0.44, 0.27, 0.04, 0.1), materials.graphite, [0, 0.19, 0.178]),
  ]);
  const head = groupOf(
    [
      shell,
      part(
        cylinder(0.046, 0.05, 0.016, 20),
        materials.graphite,
        [0, 0.19, -0.212],
        [Math.PI / 2, 0, 0],
      ),
      part(ring(0.034, 0.006), materials.blue, [0, 0.19, -0.221]),
      port,
      plate,
      ear(-1),
      ear(1),
      antenna,
      gear,
      ...(kit.mask === null ? [] : [kit.mask]),
      ...(headlamp !== null && kit.lamp?.on === 'head' ? [headlamp.group] : []),
    ],
    [0, 0.16, 0],
  );
  const front = groupOf([], [0, 0.04, 0.3]);
  const stars = groupOf([], [0, 0.78, 0]);
  const body = groupOf([
    part(rounded(0.34, 0.27, 0.28, 0.11), enamel, [0, 0.01, 0]),
    part(rounded(0.2, 0.12, 0.03, 0.03), materials.graphite, [0, 0.0, 0.13]),
    part(ball(0.022), chest, [0.05, 0.02, 0.15]),
    part(
      new PlaneGeometry(0.12, 0.06),
      serialOf(serial, isDoctor ? '#f2efe8' : '#2a2d2f', mono, anisotropy),
      [0, 0.03, -0.142],
      [0, Math.PI, 0],
    ),
    part(cylinder(0.06, 0.07, 0.05, 18), materials.graphite, [0, 0.155, 0]),
    ...kit.body,
    ...(headlamp !== null && kit.lamp?.on === 'body' ? [headlamp.group] : []),
  ]);
  const bob = groupOf([body, head, left.arm, right.arm, ...legs, front, stars]);

  const say = new Sprite(new SpriteMaterial({ transparent: true, depthTest: false }));
  say.scale.set(0.34, 0.34, 1);
  say.position.set(0, 0.98, 0);
  say.visible = false;
  say.renderOrder = 10;
  bob.add(say);

  const star = spriteOf('star');

  for (let index = 0; index < 3; index++) {
    const sprite = new Sprite(
      new SpriteMaterial({ map: star, transparent: true, depthTest: false }),
    );
    sprite.scale.set(0.13, 0.13, 1);
    sprite.renderOrder = 10;
    stars.add(sprite);
  }

  stars.visible = false;

  const root = groupOf([bob]);
  const badge =
    kit.badge === null
      ? null
      : badgeOf(
          materials,
          anisotropy,
          kit.badge.on === 'head' ? shell : kit.badge.on,
          kit.badge,
          marks,
        );
  drawFace(context, 'calm', 0, { x: 0, y: 0 });
  texture.needsUpdate = true;

  const movers = [
    antenna,
    gear,
    plate,
    port,
    front,
    stars,
    left.hand,
    right.hand,
    kit.mask,
    kit.torch?.group,
    kit.beacon,
    headlamp?.group,
    headlamp?.housing,
    ...kit.wheels,
  ].flatMap((each) => each ?? []);
  [body, head, left.arm, right.arm, ...legs, ...movers].forEach((each) => bake(each, movers));

  return {
    foam: foamOf({ head, body, feet: root }),
    root,
    bob,
    head,
    gear,
    plate,
    port,
    arms: [left.arm, right.arm],
    legs,
    mask: kit.mask,
    torch: kit.torch,
    wheels: kit.wheels,
    beacon: kit.beacon,
    headlamp,
    antenna,
    tip,
    chest,
    hand: right.hand,
    front,
    face: { context, texture, drawn: '' },
    say,
    stars,
    badge,
    wear: (harness) => {
      if (badge !== null) wear(badge, harness);
    },
    enamel,
  };
};

/** The foam's white, as the foam on the floor is. */
const foamWhite = new MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.95 });

/** A lump of foam a metre across before it's sized: a ball, its surface rippled a little so it doesn't read as one. */
const blobOf = () => {
  const geometry = new SphereGeometry(1, 18, 12);
  const position = geometry.getAttribute('position');

  for (let index = 0; index < position.count; index++) {
    const [x, y, z] = [position.getX(index), position.getY(index), position.getZ(index)];
    const ripple = 1 + 0.09 * Math.sin(x * 8 + z * 5) * Math.cos(z * 7 - y * 6);
    position.setXYZ(index, x * ripple, y * ripple, z * ripple);
  }

  geometry.computeVertexNormals();

  return geometry;
};

/** The one lump every robot's foam is made of. */
const blob = blobOf();

/** Where a lump of a robot's foam sits: on its head, which it turns with, on its body, or round its feet on the floor. */
type Seat = 'head' | 'body' | 'feet';

/**
 * The lumps of a robot's foam, in the order they pile up: each one's seat, its middle from that
 * seat's own middle, and its half-width, half-height and half-depth, in metres.
 */
const coat: ReadonlyArray<
  readonly [Seat, readonly [number, number, number], readonly [number, number, number]]
> = [
  ['head', [0, 0.39, 0], [0.17, 0.07, 0.15]],
  ['feet', [0.02, -0.325, 0.06], [0.3, 0.06, 0.27]],
  ['body', [-0.19, 0.11, 0.03], [0.09, 0.075, 0.1]],
  ['head', [-0.15, 0.37, 0.08], [0.1, 0.07, 0.09]],
  ['feet', [-0.22, -0.31, -0.08], [0.15, 0.08, 0.14]],
  ['body', [0.02, 0, 0.15], [0.11, 0.09, 0.06]],
  ['head', [0.15, 0.36, -0.08], [0.11, 0.08, 0.1]],
  ['body', [0.2, 0.1, 0.02], [0.08, 0.07, 0.09]],
  ['feet', [0.24, -0.31, 0.12], [0.13, 0.085, 0.12]],
  ['head', [0.03, 0.44, -0.02], [0.1, 0.07, 0.09]],
  ['head', [-0.25, 0.25, 0.04], [0.06, 0.1, 0.09]],
  ['body', [0.04, -0.02, -0.15], [0.12, 0.1, 0.06]],
  ['feet', [0.04, -0.3, -0.24], [0.14, 0.09, 0.12]],
  ['head', [0.11, 0.35, 0.2], [0.09, 0.05, 0.05]],
  ['head', [0.25, 0.22, -0.07], [0.06, 0.09, 0.1]],
  ['feet', [-0.12, -0.3, 0.24], [0.11, 0.08, 0.1]],
  ['body', [-0.13, -0.08, 0.11], [0.08, 0.07, 0.07]],
  ['head', [-0.1, 0.33, -0.2], [0.1, 0.08, 0.05]],
];

/** How much more covered a robot must get for a lump of its foam to grow from nothing to full. */
const lumpGrows = 0.3;

/**
 * Builds a robot's coat of foam, hidden until it's foamed: each lump joins its seat, so the ones
 * on its head turn with its head and the ones round its feet stay on the floor when it hops.
 */
const foamOf = (seats: Readonly<Record<Seat, Group>>): ReadonlyArray<Lump> =>
  coat.map(([seat, at, [wide, high, deep]], index) => {
    const mesh = part(blob, foamWhite, at, [0, index * 2.4, 0]);
    mesh.castShadow = false;
    mesh.visible = false;
    seats[seat].add(mesh);

    return { mesh, size: new Vector3(wide, high, deep), from: (index / coat.length) * 0.62 };
  });

/**
 * Shows how much foam covers a robot, 0 clean to 1 covered: its lumps swell one after another as
 * it's sprayed, quiver a little while they sit, and shrink away as the foam goes.
 */
export const showFoam = (model: RobotModel, amount: number, now: number) => {
  model.foam.forEach(({ mesh, size, from }, index) => {
    const grown = Math.min(1, Math.max(0, (amount - from) / lumpGrows));
    mesh.visible = grown > 0;

    if (!mesh.visible) return;

    const quiver = 1 + Math.sin(now * 3.1 + index * 1.7) * 0.03;
    mesh.scale.copy(size).multiplyScalar((0.2 + 0.8 * grown * (2 - grown)) * quiver);
  });
};

/** Redraws a robot's visor when its face, blink, glance or battery's beat changed enough to show. */
export const showFace = (
  model: RobotModel,
  face: Face,
  blink: number,
  look: { readonly x: number; readonly y: number },
  beat: number,
) => {
  const key = `${face}:${blink.toFixed(1)}:${look.x.toFixed(1)}:${look.y.toFixed(1)}:${beat.toFixed(2)}`;
  if (model.face.drawn === key) return;

  model.face.drawn = key;
  drawFace(model.face.context, face, blink, look, beat);
  model.face.texture.needsUpdate = true;
};
