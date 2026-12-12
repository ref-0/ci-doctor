import type { Block } from '../kit/physics';
import {
  BufferAttribute,
  BufferGeometry,
  type Group,
  type Mesh,
  MeshStandardMaterial,
  type Object3D,
  PlaneGeometry,
  SphereGeometry,
} from 'three';

import { type BenchKind, benchOf } from './benches-model';
import { consoleOf, type Readout } from './console-model';
import { canvasOf, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import type { Overlord } from './overlord-model';
import { mugOf, type Prop } from './props-model';
import {
  bake,
  box,
  crisp,
  cylinder,
  glowOf,
  groupOf,
  lampOf,
  type Materials,
  part,
  pistonOf,
  rounded,
  screwOf,
  ventOf,
} from '../kit/parts';

export { type BenchKind, benchKinds } from './benches-model';

/** What a station does each frame: the clock, how much a robot is working at it, 0 to 1, and the step's length, in seconds. */
type Animate = (time: number, working: number, seconds: number) => void;

/** A wedge across a station's front, `width` wide, `height` tall and `depth` deep at its foot, its slope facing forward and up. */
const wedgeOf = (width: number, height: number, depth: number) => {
  const [l, r] = [-width / 2, width / 2];
  const corners = [
    [l, 0, 0],
    [l, 0, depth],
    [l, height, 0],
    [r, 0, 0],
    [r, 0, depth],
    [r, height, 0],
  ] as const;
  const faces = [
    [0, 1, 2],
    [3, 5, 4],
    [1, 4, 5],
    [1, 5, 2],
    [0, 3, 4],
    [0, 4, 1],
    [0, 2, 5],
    [0, 5, 3],
  ];
  const geometry = new BufferGeometry();
  geometry.setAttribute(
    'position',
    new BufferAttribute(
      new Float32Array(faces.flatMap((face) => face.flatMap((corner) => corners[corner] ?? []))),
      3,
    ),
  );
  geometry.computeVertexNormals();

  return geometry;
};

/**
 * A station and what the scene changes on it: its group, at the block's middle and turned with it;
 * its status lamp; how what's on it moves; for ci-doctor's hub, its hologram, with `show` to
 * project a readout, the glass deck for a crack laid over it, the hologram itself for the camera
 * to frame, `knock` to glitch it, and the overlord standing in it, for the scene to direct; any toy on
 * it the visitor can poke; and `poke`, a short show for when the visitor clicks the station itself.
 */
export interface StationModel {
  readonly group: Group;
  readonly lamp: MeshStandardMaterial;
  readonly animate: Animate;
  readonly display: {
    readonly show: (readout: Readout) => void;
    readonly glass: Mesh;
    readonly hologram: Object3D;
    readonly knock: () => void;
    readonly overlord: Overlord;
  } | null;
  readonly toy: Prop['toy'];
  readonly poke: () => void;
}

/** How far the hub's sloped front leans back from its foot to its top. */
const lean = 0.2;

/**
 * The hub's nameplate: dark glass with ci-doctor's name lit large across it, in the site's mono
 * type.
 */
const plateOf = (name: string, mono: string, [width, height]: readonly [number, number]) => {
  const scale = 640;
  const { canvas, context } = canvasOf(Math.round(width * scale), Math.round(height * scale));
  context.fillStyle = '#0a0c0d';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.strokeStyle = 'rgba(255,255,255,0.1)';
  context.lineWidth = 4;
  context.strokeRect(3, 3, canvas.width - 6, canvas.height - 6);
  const glare = context.createLinearGradient(0, 0, canvas.width * 0.14, canvas.height);
  glare.addColorStop(0, '#8bb1e333');
  glare.addColorStop(0.48, '#5f92da0b');
  glare.addColorStop(0.49, '#070b1300');
  glare.addColorStop(1, '#3464a010');
  context.fillStyle = glare;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.font = `500 82px ${mono}`;
  context.fillStyle = '#f1f3f4';
  context.textBaseline = 'middle';
  context.textAlign = 'center';
  context.fillText(name, canvas.width / 2, canvas.height / 2);

  // Paired banks of phosphor marks echo the readout on the horizontal deck.
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = canvas.width / 2 + sign * (342 + i * 20);
      const h = [8, 14, 24, 53, 91, 38, 13, 8][i] ?? 8;
      context.fillStyle = i === 4 ? '#bff8ff' : '#7294ca';
      context.fillRect(x - 4, (canvas.height - h) / 2, 8, h);
    }
  }

  return canvas;
};

/** How high the hub's body rides over the floor on its hydraulic feet. */
const lift = 0.13;

/**
 * Builds ci-doctor's hub as a machined module riding on four hydraulic feet over a pool of blue
 * light: an anodised body vented at its sides, a brushed aluminium top plate screwed down at its
 * corners, a beacon at its back corner, and the holographic console on top, with a mug of coffee
 * beside the deck. Its front slopes back like a console's, and on the slope ci-doctor's name is
 * lit on dark glass; a status strip runs along the slope's foot.
 */
const hubModel = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  block: Block,
): StationModel => {
  const { halfWidth, halfDepth, top } = block;
  const lamp = lampOf();
  const device = consoleOf({ materials, inks, anisotropy });
  const mug = mugOf({ materials, sans: inks.sans, anisotropy });

  const [w, d] = [halfWidth * 2, (halfDepth - lean / 2) * 2];
  const back = -lean / 2;
  const tall = top - lift;
  const corners = [-1, 1].flatMap((x) =>
    [-1, 1].map((z) => [x * (halfWidth - 0.07), top + 0.024, back + z * (d / 2 - 0.07)] as const),
  );
  const feet = [-1, 1].flatMap((x) =>
    [-1, 1].map((z) => [x * (halfWidth - 0.16), 0, back + z * (d / 2 - 0.14)] as const),
  );
  const face = [w - 0.07, Math.hypot(lean, tall - 0.01) - 0.03] as const;
  const tilt = Math.atan2(lean, tall - 0.01);
  const glass = crisp(
    new MeshStandardMaterial({
      map: textureOf(plateOf('ci-doctor', inks.mono, face), anisotropy),
      emissive: '#ffffff',
      emissiveIntensity: 0.9,
      metalness: 0.2,
      roughness: 0.16,
    }),
  );
  glass.emissiveMap = glass.map;
  const pool = glowOf(w + 0.5, d + 0.5, inks.primary, 0.55, 0.25);
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.012, back);
  const group = groupOf(
    [
      pool,
      ...feet.map((foot) =>
        groupOf(
          [
            part(cylinder(0.05, 0.055, 0.014, 18), materials.rubber, [0, 0.007, 0]),
            pistonOf(materials, lift, 0.022),
          ],
          foot,
        ),
      ),
      part(rounded(w - 0.1, 0.03, d - 0.1, 0.012), materials.steel, [0, lift + 0.005, back]),
      part(rounded(w, tall, d, 0.06), materials.graphite, [0, lift + tall / 2, back]),
      part(box(w - 0.1, 0.008, 0.006), materials.trim, [0, lift + 0.02, halfDepth + 0.003]),
      ...[-1, 1].map((side) =>
        groupOf(
          [ventOf(materials, d * 0.6, tall * 0.5, 6)],
          [side * (halfWidth + 0.004), lift + tall * 0.5, back],
          [0, (side * Math.PI) / 2, 0],
        ),
      ),
      part(rounded(w - 0.04, 0.03, d - 0.04, 0.014), materials.aluminium, [0, top + 0.006, back]),
      part(box(w - 0.06, 0.006, 0.006), materials.trim, [0, top - 0.012, back + d / 2 + 0.001]),
      ...corners.map((corner) => screwOf(materials, corner)),
      ...[-1, 1].flatMap((s) => [
        part(rounded(0.047, 0.034, d - 0.24, 0.014), materials.graphite, [
          s * (halfWidth - 0.044),
          top + 0.011,
          back,
        ]),
        part(box(0.017, 0.006, d - 0.298), materials.aluminium, [
          s * (halfWidth - 0.044),
          top + 0.027,
          back,
        ]),
        ...[0, 1, 2, 3, 4, 5, 6].map((i) =>
          part(box(0.074, 0.006, 0.012), materials.rubber, [
            s * (halfWidth - 0.134),
            top + 0.022,
            back - 0.274 + i * 0.025,
          ]),
        ),
      ]),
      part(wedgeOf(w - 0.02, tall - 0.01, lean), materials.graphite, [0, lift, halfDepth - lean]),
      part(rounded(w - 0.1, 0.014, 0.012, 0.005), lamp, [0, lift + 0.012, halfDepth + 0.002]),
      part(
        new PlaneGeometry(face[0], face[1]),
        glass,
        [
          0,
          lift + (tall - 0.01) * 0.5 + Math.sin(tilt) * 0.007,
          halfDepth - lean * 0.5 + Math.cos(tilt) * 0.007,
        ],
        [-tilt, 0, 0],
      ),
      part(cylinder(0.045, 0.05, 0.03, 18), materials.graphite, [
        halfWidth - 0.11,
        top + 0.032,
        -halfDepth + 0.11,
      ]),
      part(cylinder(0.032, 0.032, 0.05, 18), lamp, [
        halfWidth - 0.11,
        top + 0.07,
        -halfDepth + 0.11,
      ]),
      part(new SphereGeometry(0.032, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), lamp, [
        halfWidth - 0.11,
        top + 0.095,
        -halfDepth + 0.11,
      ]),
      groupOf([...device.parts, ...mug.parts], [0, top + 0.021, back]),
    ],
    [block.x, 0, block.z],
    [0, block.turn, 0],
  );

  return {
    group: bake(group),
    lamp,
    animate: (time, working, seconds) => {
      device.animate(time, working, seconds);
      mug.animate(time, seconds);
    },
    display: {
      show: device.show,
      glass: device.glass,
      hologram: device.hologram,
      knock: device.knock,
      overlord: device.overlord,
    },
    toy: null,
    poke: device.poke,
  };
};

/**
 * Builds a station where its block stands, turned with it: ci-doctor's hub, or a workbench of a
 * kind, its frame and everything on it, with its status lamp on its tallest part and along its
 * front. What stays still is baked in the station's own space, so it can be carried whole; a toy
 * on a bench is baked on its own, as the visitor picks it apart from its station.
 */
export const stationModel = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  kind: 'hub' | BenchKind,
  block: Block,
): StationModel => {
  if (kind === 'hub') return hubModel(materials, inks, anisotropy, block);

  const lamp = lampOf();
  const bench = benchOf(kind, {
    materials,
    inks,
    anisotropy,
    halfWidth: block.halfWidth,
    halfDepth: block.halfDepth,
    top: block.top,
    lamp,
  });

  const { toy } = bench;
  if (toy !== null) bake(toy.object);

  return {
    group: bake(
      groupOf(bench.parts, [block.x, 0, block.z], [0, block.turn, 0]),
      toy === null ? [] : [toy.object],
    ),
    lamp,
    animate: bench.animate,
    display: null,
    toy,
    poke: bench.poke,
  };
};
