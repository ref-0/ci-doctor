import { harnesses, harnessGlyphs } from '@ref0/ui/icons';
import {
  Color,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  RepeatWrapping,
  Scene,
  Vector3,
} from 'three';

import { dealHarnesses } from './models/badge-model';
import { dress } from './models/costumes';
import { canvasOf, drawCacheStamp, textureOf, type Face } from './kit/drawings';
import { type Inks, inksOf, nightOf } from './kit/inks';
import { robotRadius, switchBox } from './layout';
import {
  blinkOf,
  beatOf,
  type Poise,
  poiseOf,
  poseRobot,
  tipOf,
  type Motion,
} from './models/motion';
import {
  bake,
  cylinder,
  groupOf,
  lampOf,
  light,
  type Materials,
  materialsOf,
  part,
  rounded,
  shine,
} from './kit/parts';
import { composerOf, lightsOf, rendererOf } from './kit/render';
import { type RobotModel, robotModel, showFace, showFoam } from './models/robot-model';
import { type CrateModel, crateYardOf, crateSize } from './models/things-model';
import { type Robot, worldOf } from './world';

/** One side of the change the stage shows: a score out of 100, the PR checks' wait in minutes, the score's colour, and its sticker's picture. */
export interface StageSide {
  readonly score: number;
  readonly minutes: number;
  readonly colour: string;
  readonly sticker: string;
}

/** The score stage on the page, which `dispose` takes down. */
export interface ScoreStage {
  /** Rests the stage, which stops drawing, while something is open over the page, or wakes it. */
  readonly rest: (on: boolean) => void;
  readonly dispose: () => void;
}

/**
 * The floor the stage stands on, from its top's middle: how far it reaches to each side, to the
 * back and to the front, and how thick it is.
 */
const floor = { halfWidth: 4.55, back: -1.65, front: 2.15, thick: 0.2 } as const;

/**
 * The belt across the stage: where it runs, how high its top is, how deep it is, where a build
 * comes onto it and leaves it, under a hood at each end, and how far from the middle the machine
 * over it reaches.
 */
const belt = {
  z: 0.55,
  top: 0.33,
  deep: 0.62,
  enters: -4.08,
  leaves: 4.08,
  machine: 0.66,
} as const;

/**
 * How builds ride the belt: how close one follows another; before the machine, how fast the belt
 * runs when it runs and how long it runs and then stalls, in seconds; and how fast it runs after.
 */
const pace = { gap: crateSize + 0.07, slow: 0.62, runs: 0.75, stalls: 1.65, fast: 2.7 } as const;

/** A scoreboard's sizes: how far from the middle it stands and how far back, how high its foot is, how wide and tall it is, and how far it leans back, in radians. */
const board = { x: 2.38, z: -0.9, foot: 0.86, width: 2.3, height: 1.34, lean: 0.1 } as const;

/** The camera on the stage: its field, how steeply it looks down, what it looks at, and how much of the view the stage may fill. */
const view = {
  fov: 26,
  pitch: (19 * Math.PI) / 180,
  target: new Vector3(0, 0.82, 0.25),
  fills: 0.95,
} as const;

/**
 * How many builds the stage keeps: those queued before the machine, and those flying out of it,
 * which are more than went in, since the machine's dark mouths hide the join.
 */
const builds = { queued: 9, flying: 6 } as const;

/** How far apart the builds flying out of the machine are, so one leaving the belt comes round to the machine's middle. */
const apart = belt.leaves / builds.flying;

/** A build queued before the machine: its crate, how far along it is, and whether it's a flaky one. */
interface Ride {
  readonly crate: CrateModel;
  x: number;
  flaky: boolean;
}

/** A robot on the stage: its state, its model, and its poise between frames. */
interface Actor {
  readonly robot: Robot;
  readonly model: RobotModel;
  readonly poise: Poise;
}

/** A build's short hash, made up. */
const hashOf = () =>
  Array.from({ length: 7 }, () => Math.floor(Math.random() * 16).toString(16)).join('');

/** A flat card facing +z that shows a drawing, lit by itself, brighter by `gain`. */
const cardOf = (
  width: number,
  height: number,
  canvas: HTMLCanvasElement,
  anisotropy: number,
  gain: number,
) => {
  const material = new MeshBasicMaterial({
    map: textureOf(canvas, anisotropy),
    color: new Color(gain, gain, gain),
  });
  const mesh = new Mesh(new PlaneGeometry(width, height), material);

  return { mesh, material };
};

/** Draws a scoreboard's face, as the page's score card: the wait at its top right, and the score, in its colour, over 100 at its bottom left. */
const drawBoard = (context: CanvasRenderingContext2D, inks: Inks, side: StageSide) => {
  const { width, height } = context.canvas;
  context.fillStyle = '#07090a';
  context.fillRect(0, 0, width, height);
  context.textBaseline = 'alphabetic';
  context.textAlign = 'right';
  context.fillStyle = '#8f9491';
  context.font = `500 ${height * 0.13}px ${inks.sans}`;
  context.fillText('min', width * 0.93, height * 0.24);
  const unit = context.measureText(' min').width;
  context.fillStyle = '#f2f1ec';
  context.font = `700 ${height * 0.13}px ${inks.sans}`;
  context.fillText(side.minutes.toFixed(1), width * 0.93 - unit, height * 0.24);
  context.textAlign = 'left';
  context.fillStyle = side.colour;
  context.font = `700 ${height * 0.56}px ${inks.sans}`;
  const number = `${side.score}`;
  context.fillText(number, width * 0.07, height * 0.88);
  const across = context.measureText(number).width;
  context.fillStyle = '#8f9491';
  context.font = `500 ${height * 0.14}px ${inks.sans}`;
  context.fillText('/100', width * 0.07 + across + width * 0.02, height * 0.88);
};

/**
 * Draws the machine's sign: `word` in plain bold letters, as large as the screen takes, bright on
 * black with a soft glow of `ink` behind them, so it reads from across the page.
 */
const drawSign = (context: CanvasRenderingContext2D, inks: Inks, word: string, ink: string) => {
  const { width, height } = context.canvas;
  context.fillStyle = '#05070a';
  context.fillRect(0, 0, width, height);
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `700 ${height}px ${inks.mono}`;
  const size = Math.min(height * 0.66, (height * width * 0.88) / context.measureText(word).width);
  context.font = `700 ${size}px ${inks.mono}`;
  context.shadowColor = ink;
  context.shadowBlur = height * 0.16;
  context.fillStyle = ink;
  context.fillText(word, width / 2, height * 0.53);
  context.shadowBlur = 0;
  context.fillStyle = '#f4f7fb';
  context.fillText(word, width / 2, height * 0.53);
};

/** Draws the stage's floor: dark concrete in slabs, a yellow line along the belt's front, and BEFORE and AFTER stencilled before each scoreboard. */
const drawFloor = (context: CanvasRenderingContext2D, inks: Inks) => {
  const { width, height } = context.canvas;
  const each = width / (floor.halfWidth * 2);
  const depth = (z: number) => (z - floor.back) * each;
  context.fillStyle = '#2b2e30';
  context.fillRect(0, 0, width, height);

  for (let speck = 0; speck < 2600; speck++) {
    context.fillStyle = `rgba(${speck % 2 === 0 ? '255,255,255' : '0,0,0'},${0.02 + Math.random() * 0.04})`;
    context.fillRect(Math.random() * width, Math.random() * height, 2, 2);
  }

  context.strokeStyle = 'rgba(0,0,0,0.35)';
  context.lineWidth = 2;

  for (let seam = 1.5; seam < floor.halfWidth * 2; seam += 1.5) {
    context.beginPath();
    context.moveTo(seam * each, 0);
    context.lineTo(seam * each, height);
    context.stroke();
  }

  context.fillStyle = inks.attention;
  context.globalAlpha = 0.85;
  context.fillRect(0, depth(belt.z + belt.deep / 2 + 0.16), width, each * 0.05);
  context.globalAlpha = 0.5;
  context.fillStyle = '#f2f1ec';
  context.font = `700 ${each * 0.3}px ${inks.mono}`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  [
    ['BEFORE', -board.x],
    ['AFTER', board.x],
  ].forEach(([word, x]) => {
    context.fillText(`${word}`, (Number(x) + floor.halfWidth) * each, depth(1.72));
  });
  context.globalAlpha = 1;
};

/** Draws a tile of the belt's surface: dark rubber with a faint chevron pointing the way it runs. */
const drawBelt = (context: CanvasRenderingContext2D) => {
  const { width, height } = context.canvas;
  context.fillStyle = '#17191a';
  context.fillRect(0, 0, width, height);
  context.strokeStyle = 'rgba(255,255,255,0.11)';
  context.lineWidth = width * 0.08;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.beginPath();
  context.moveTo(width * 0.34, height * 0.24);
  context.lineTo(width * 0.62, height * 0.5);
  context.lineTo(width * 0.34, height * 0.76);
  context.stroke();
};

/** A sticker's picture as a texture: the picture at `url`, drawn onto a canvas once it has loaded. */
const stickerOf = (url: string, anisotropy: number) => {
  const { canvas, context } = canvasOf(160, 160);
  const texture = textureOf(canvas, anisotropy);
  const picture = new Image();
  picture.addEventListener('load', () => {
    context.drawImage(picture, 0, 0, 160, 160);
    texture.needsUpdate = true;
  });
  picture.src = url;

  return texture;
};

/**
 * Builds a scoreboard on its two posts, to the left for before and to the right for after: a dark
 * screen showing its side's score card, a rim that glows in the score's colour, and the side's
 * sticker stuck over its outer top corner. `power` sets how bright it is, 0 off to 1 full on.
 */
const boardOf = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  side: StageSide,
  at: -1 | 1,
) => {
  const sheet = canvasOf(1150, 670);
  drawBoard(sheet.context, inks, side);
  const face = cardOf(board.width - 0.12, board.height - 0.1, sheet.canvas, anisotropy, 1);
  face.mesh.position.set(0, board.foot + board.height / 2, 0.053);
  const rim = lampOf();
  const sticker = new Mesh(
    new PlaneGeometry(0.46, 0.46),
    new MeshBasicMaterial({
      map: stickerOf(side.sticker, anisotropy),
      transparent: true,
      depthWrite: false,
    }),
  );
  sticker.position.set(at * (board.width / 2 - 0.02), board.foot + board.height - 0.02, 0.09);
  sticker.rotation.z = -at * 0.21;
  sticker.renderOrder = 3;
  const frame = bake(
    groupOf([
      part(rounded(board.width, board.height, 0.1, 0.04), materials.graphite, [
        0,
        board.foot + board.height / 2,
        0,
      ]),
      ...[-0.78, 0.78].map((x) =>
        part(cylinder(0.045, 0.045, board.foot + 0.1, 16), materials.steel, [
          x,
          (board.foot + 0.1) / 2,
          -0.02,
        ]),
      ),
      ...[-0.78, 0.78].map((x) =>
        part(rounded(0.3, 0.04, 0.3, 0.015), materials.steel, [x, 0.02, -0.02]),
      ),
    ]),
  );
  const edge = part(rounded(board.width + 0.07, board.height + 0.07, 0.05, 0.05), rim, [
    0,
    board.foot + board.height / 2,
    -0.012,
  ]);
  edge.castShadow = false;
  const group = groupOf(
    [frame, edge, face.mesh, sticker],
    [at * board.x, 0, board.z],
    [-board.lean, -at * 0.12, 0],
  );

  return {
    group,
    power: (share: number) => {
      face.material.color.setScalar(0.2 + share * 1.1);
      light(rim, side.colour, share * share * 0.55);
    },
  };
};

/**
 * Builds the belt and what stands on it: its bed on short legs, its two runs of rubber, each
 * scrolled on its own, a hood over each end, and the machine over its middle, a housing with
 * `command` in lights on its front, a dark mouth at each side and a lamp strip `pulse` lights.
 */
const lineOf = (materials: Materials, inks: Inks, anisotropy: number, command: string) => {
  const tile = canvasOf(128, 128);
  drawBelt(tile.context);
  const run = belt.leaves - belt.machine;
  const runs = [-1, 1].map((at) => {
    const texture = textureOf(tile.canvas, anisotropy);
    texture.wrapS = RepeatWrapping;
    texture.repeat.set(run / 0.5, 1);
    const mesh = part(
      new PlaneGeometry(run, belt.deep - 0.1),
      new MeshStandardMaterial({ map: texture, roughness: 0.9 }),
      [at * (belt.machine + run / 2), belt.top + 0.002, belt.z],
      [-Math.PI / 2, 0, 0],
    );
    mesh.castShadow = false;

    return { mesh, texture };
  });
  const sign = canvasOf(1240, 400);
  drawSign(sign.context, inks, command, inks.primary);
  const lit = cardOf(1.24, 0.4, sign.canvas, anisotropy, 1);
  const housing = { width: belt.machine * 2 + 0.06, height: 0.92, deep: belt.deep + 0.26 };
  lit.mesh.position.set(0, belt.top + 0.6, belt.z + housing.deep / 2 + 0.012);
  const lamp = lampOf();
  const strip = part(rounded(1.02, 0.045, 0.03, 0.012), lamp, [
    0,
    belt.top + 0.3,
    belt.z + housing.deep / 2 + 0.006,
  ]);
  strip.castShadow = false;
  const mouth = new MeshBasicMaterial({ color: '#040505' });
  const still = bake(
    groupOf([
      part(rounded(belt.leaves * 2, 0.24, belt.deep, 0.04), materials.graphite, [
        0,
        belt.top - 0.12,
        belt.z,
      ]),
      ...[-3.2, -1.6, 1.6, 3.2].map((x) =>
        part(rounded(0.16, belt.top - 0.2, belt.deep - 0.1, 0.03), materials.steel, [
          x,
          (belt.top - 0.2) / 2,
          belt.z,
        ]),
      ),
      ...[-1, 1].map((at) =>
        part(rounded(0.74, 0.66, belt.deep + 0.2, 0.06), materials.aluminium, [
          at * (belt.leaves + 0.05),
          belt.top + 0.2,
          belt.z,
        ]),
      ),
      part(rounded(housing.width, housing.height, housing.deep, 0.07), materials.shell, [
        0,
        belt.top + housing.height / 2 - 0.02,
        belt.z,
      ]),
      part(rounded(housing.width + 0.04, 0.07, housing.deep + 0.04, 0.03), materials.blue, [
        0,
        belt.top + housing.height - 0.02,
        belt.z,
      ]),
      part(rounded(1.3, 0.46, 0.03, 0.03), materials.graphite, [
        0,
        belt.top + 0.6,
        belt.z + housing.deep / 2 - 0.008,
      ]),
      ...[-1, 1].map((at) =>
        part(
          new PlaneGeometry(belt.deep - 0.06, crateSize + 0.1),
          mouth,
          [at * (housing.width / 2 + 0.002), belt.top + (crateSize + 0.1) / 2, belt.z],
          [0, (at * Math.PI) / 2, 0],
        ),
      ),
    ]),
  );

  return {
    group: groupOf([still, ...runs.map((each) => each.mesh), lit.mesh, strip]),
    top: belt.top + housing.height - 0.02 + 0.035,
    scroll: (before: number, after: number) => {
      const [first, second] = runs;
      if (first !== undefined) first.texture.offset.x -= before / 0.5;

      if (second !== undefined) second.texture.offset.x -= after / 0.5;
    },
    pulse: (share: number) => {
      light(lamp, share > 0.05 ? inks.done : inks.primary, 0.25 + share * 0.75);
    },
  };
};

/** How fast the belt runs before the machine at `clock`: in bursts, with a stall between. */
const slowAt = (clock: number) => (clock % (pace.runs + pace.stalls) < pace.runs ? pace.slow : 0);

/** How fast a queued build `x` along the belt rides at `clock`: in bursts up to the machine, and steadily once it's inside. */
const speedAt = (x: number, clock: number) => (x < -belt.machine ? slowAt(clock) : pace.slow);

/** What a robot on the stage does at `clock`: its motion and its face. */
type Part = (clock: number, busy: boolean) => readonly [Motion, Face];

/** The worker by the before board: it waits, fed up, then flat. */
const waiting: Part = (clock) => {
  const turn = clock % 11;
  if (turn > 7.5) return ['stand', 'lowBattery'];

  return turn > 6.6 ? ['poke', 'annoyed'] : ['stand', 'annoyed'];
};

/** The worker by the after board: it hops, stands proud, and waves. */
const cheering: Part = (clock) => {
  const turn = clock % 6.4;
  if (turn < 1.5) return ['hop', 'happy'];

  return turn < 4.4 ? ['stand', 'proud'] : ['wave', 'happy'];
};

/** ci-doctor, on its machine: it scans the builds going through. */
const doctoring: Part = (_clock, busy) => (busy ? ['scan', 'focus'] : ['stand', 'calm']);

/**
 * Opens the score stage in `host`: the page's score cards as a strip of workshop floor, saying
 * what they say. Builds queue along a belt that runs in bursts, under a scoreboard showing
 * `before`, dim, with a worker waiting beside it; they go into a machine marked `command`, with
 * ci-doctor on top of it, and fly out of it stamped, one close behind another, under a scoreboard
 * showing `after`, lit, with a worker cheering. The page's theme is the time of day, as in the workshop. It draws only
 * while it's on screen, and `still` draws it once, with nothing moving. It throws where WebGL
 * can't draw. `onLost` hears when the browser takes its graphics context away, blanking it, and
 * `onRestored` when it gives it back: open a new stage then, as what this one drew into its own
 * buffers, its lighting among them, is gone.
 */
export const openScoreStage = async ({
  host,
  before,
  after,
  command,
  still,
  onLost,
  onRestored,
}: {
  readonly host: HTMLElement;
  readonly before: StageSide;
  readonly after: StageSide;
  readonly command: string;
  readonly still: boolean;
  readonly onLost: () => void;
  readonly onRestored: () => void;
}): Promise<ScoreStage> => {
  const inks = inksOf(host);
  const renderer = rendererOf();
  const scene = new Scene();
  const camera = new PerspectiveCamera(view.fov, 1, 0.1, 60);
  const lights = lightsOf(renderer, scene, switchBox);
  const composer = composerOf(renderer, scene, camera, () => lights.ease(), inks.primary);
  await document.fonts.load(`700 40px ${inks.sans}`).catch(() => undefined);
  await document.fonts.load(`700 40px ${inks.mono}`).catch(() => undefined);
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const materials = materialsOf(inks);

  const ground = canvasOf(1820, 760);
  drawFloor(ground.context, inks);
  const top = part(
    new PlaneGeometry(floor.halfWidth * 2 - 0.06, floor.front - floor.back - 0.06),
    new MeshStandardMaterial({ map: textureOf(ground.canvas, anisotropy), roughness: 0.82 }),
    [0, 0.002, (floor.front + floor.back) / 2],
    [-Math.PI / 2, 0, 0],
  );
  top.castShadow = false;
  const slab = part(
    rounded(floor.halfWidth * 2, floor.thick, floor.front - floor.back, 0.05),
    materials.graphite,
    [0, -floor.thick / 2, (floor.front + floor.back) / 2],
  );
  const line = lineOf(materials, inks, anisotropy, command);
  const boards = [
    boardOf(materials, inks, anisotropy, before, -1),
    boardOf(materials, inks, anisotropy, after, 1),
  ] as const;
  scene.add(slab, top, line.group, boards[0].group, boards[1].group);

  const stampSheet = canvasOf(256, 86);
  drawCacheStamp(stampSheet.context, inks);
  const stampPicture = textureOf(stampSheet.canvas, anisotropy);
  const stampInk = new MeshStandardMaterial({
    map: stampPicture,
    emissiveMap: stampPicture,
    emissive: '#ffffff',
    emissiveIntensity: 0.7,
    transparent: true,
    depthWrite: false,
    roughness: 0.6,
  });
  const yard = crateYardOf(renderer, materials, inks, stampInk, builds.queued + builds.flying);
  const crated = () => {
    const crate = yard.crate();
    crate.redraw(hashOf());
    scene.add(crate.group);

    return crate;
  };

  const rides: Array<Ride> = Array.from({ length: builds.queued }, (_, index) => ({
    crate: crated(),
    x: -belt.machine - 0.3 - index * pace.gap,
    flaky: index % 4 === 2,
  }));
  const flights = Array.from({ length: builds.flying }, (_, index) => ({
    crate: crated(),
    x: index * apart,
  }));
  scene.add(yard.mesh);

  const world = worldOf([command], {
    lively: false,
    random: Math.random,
    opening: 'fixed',
    night: nightOf(),
  });
  const workers = world.robots.filter(
    (robot) => robot.role === 'worker' && robot.trade !== 'porter',
  );
  const cast: ReadonlyArray<
    readonly [Robot | undefined, readonly [number, number, number], number, Part]
  > = [
    [workers[0], [-2.9, 0, 1.38], 0.55, waiting],
    [workers[1], [2.9, 0, 1.38], -0.45, cheering],
    [world.robots.find((robot) => robot.role === 'doctor'), [0, line.top, belt.z], 0, doctoring],
  ];
  const actors: Array<Actor & { readonly plays: Part }> = cast.flatMap(
    ([robot, [x, y, z], heading, plays]) => {
      if (robot === undefined) return [];

      const model = robotModel(materials, anisotropy, () => null, {
        serial: robot.role === 'doctor' ? 'Dr' : `0${robot.id + 1}`,
        mono: inks.mono,
        trade: robot.trade,
        doctor: inks.primary,
        safety: inks.attention,
        feet: robotRadius,
        marks: { colors: harnesses, glyphs: harnessGlyphs },
      });
      dress(model, materials, robot);
      Object.assign(robot.body.position, { x, y: y + robotRadius, z });
      Object.assign(robot, { heading, mode: 'active', job: [] });
      showFoam(model, 0, 0);
      model.say.visible = false;

      if (model.headlamp !== null) {
        model.headlamp.housing.visible = !model.headlamp.carried;
        shine(model.headlamp.beams, 0);
      }

      scene.add(model.root);

      return [{ robot, model, poise: poiseOf(robot), plays }];
    },
  );
  dealHarnesses(actors.map((actor) => actor.model));

  composer.batch();
  await composer.warm().catch(() => undefined);
  composer.sharpen(1);
  host.appendChild(renderer.domElement);
  Object.assign(renderer.domElement.style, { position: 'absolute', inset: '0' });

  const corners = [-1, 1].flatMap((x) => [
    new Vector3(x * floor.halfWidth, -floor.thick, floor.front),
    new Vector3(x * floor.halfWidth, 0, floor.back),
    new Vector3(x * (board.x + board.width / 2 + 0.25), board.foot + board.height + 0.3, board.z),
  ]);
  const toward = new Vector3(0, Math.sin(view.pitch), Math.cos(view.pitch));
  const up = new Vector3();

  /** Fits the picture to the host, backs the camera off until the whole stage is in view, and centres the stage in it, top to bottom. */
  const resize = () => {
    const [width, height] = [host.clientWidth, host.clientHeight];
    if (width === 0 || height === 0) return;

    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    Object.assign(renderer.domElement.style, { width: `${width}px`, height: `${height}px` });
    camera.aspect = width / height;
    camera.updateProjectionMatrix();

    for (let distance = 6; distance < 40; distance += 0.25) {
      camera.position.copy(view.target).addScaledVector(toward, distance);
      camera.lookAt(view.target);
      camera.updateMatrixWorld();
      const fits = corners.every((corner) => {
        const seen = corner.clone().project(camera);

        return Math.max(Math.abs(seen.x), Math.abs(seen.y)) < view.fills;
      });
      if (fits) break;
    }

    const heights = corners.map((corner) => corner.clone().project(camera).y);
    const off = (Math.max(...heights) + Math.min(...heights)) / 2;
    const reach = camera.position.distanceTo(view.target) * Math.tan((view.fov * Math.PI) / 360);
    camera.position.addScaledVector(
      up.copy(camera.up).applyQuaternion(camera.quaternion),
      off * reach,
    );
  };

  /** Lights the stage for the page's theme: day in light, night under the lamps in dark. */
  const themed = () => {
    const night = nightOf();
    lights.light({ day: night ? 0 : 1, ceiling: 1, wall: 0, overcast: 0, below: 0 });
    composer.glow(night ? 0.62 : 0.3);
  };

  let clock = 0;
  let pulse = 0;
  let busy = 0;
  const glance = new Vector3();

  /**
   * Moves the builds along the belt for a frame: the queued ones up to the machine's middle, the
   * first of them going round to the queue's end from there, and the flying ones out of it, each
   * coming round to the middle as it leaves, which lights the machine.
   */
  const ride = (seconds: number) => {
    rides.forEach((each, index) => {
      const ahead = rides[index - 1];
      const wish = each.x + speedAt(each.x, clock) * seconds;
      each.x = ahead === undefined ? wish : Math.min(wish, ahead.x - pace.gap);
    });
    flights.forEach((each) => {
      each.x += pace.fast * seconds;

      if (each.x < belt.leaves) return;

      each.x -= belt.leaves;
      pulse = 1;
      busy = 0.9;
    });
    const first = rides[0];
    const last = rides.at(-1);
    if (first === undefined || last === undefined || first.x < 0) return;

    rides.shift();
    Object.assign(first, {
      x: Math.min(belt.enters, last.x - pace.gap),
      flaky: Math.random() < 0.25,
    });
    first.crate.redraw(hashOf());
    rides.push(first);
  };

  /** Places everything for a frame `seconds` long and draws it. */
  const show = (seconds: number, spent: number) => {
    clock += seconds;
    pulse = Math.max(0, pulse - seconds * 1.6);
    busy = Math.max(0, busy - seconds);
    ride(seconds);
    line.scroll(slowAt(clock) * seconds, pace.fast * seconds);
    line.pulse(pulse);
    rides.forEach(({ crate, x, flaky }) => {
      crate.group.position.set(x, belt.top + crateSize / 2, belt.z);
      crate.group.visible = x > belt.enters;
      crate.stamp.visible = false;
      crate.light(flaky ? inks.conflict : inks.attention, 0.6);
    });
    flights.forEach(({ crate, x }) => {
      crate.group.position.set(x, belt.top + crateSize / 2, belt.z);
      crate.stamp.visible = true;
      crate.light(inks.done, 0.9);
    });
    const dip = Math.sin(clock * 41) > 0.2 && clock % 5.3 < 0.22 ? 0.22 : 0;
    boards[0].power(0.36 - dip);
    boards[1].power(1 + pulse * 0.12);

    actors.forEach(({ robot, model, poise, plays }) => {
      const [motion, face] = plays(clock, busy > 0);
      robot.motionFor = robot.motion === motion ? robot.motionFor + seconds : 0;
      robot.faceFor = robot.face === face ? robot.faceFor + seconds : 0;
      Object.assign(robot, { motion, face });
      const watched = rides.find((each) => each.x > robot.body.position.x - 1.4);
      glance.set(watched?.x ?? 0, belt.top + crateSize, belt.z);
      poseRobot(model, robot, poise, {
        now: clock,
        seconds,
        still,
        glanceAt: plays === waiting && watched !== undefined ? glance : null,
        beats: null,
      });
      const battery = face === 'lowBattery';
      const look = { x: Math.sin(model.head.rotation.y) * -0.6, y: 0 };
      showFace(model, face, battery ? 0 : blinkOf(poise, seconds, still), look, beatOf(robot));
      light(model.tip, inks.primary, tipOf(robot, clock));
      light(model.chest, face === 'annoyed' ? inks.attention : inks.primary, 0.5);
    });

    composer.render(spent);
  };

  let frame = 0;
  let last = 0;
  let running = false;
  let visible = false;
  let resting = false;
  const draw = (now: number) => {
    const spent = now - last;
    last = now;
    show(Math.max(0, Math.min(1 / 30, spent / 1000)), spent);

    if (visible && !document.hidden && !resting) frame = requestAnimationFrame(draw);
    else running = false;
  };

  const start = () => {
    if (running || still || resting) return;

    running = true;
    last = performance.now();
    frame = requestAnimationFrame(draw);
  };

  const watched = new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);

    if (visible && !document.hidden) start();
  });
  const shown = () => {
    if (visible && !document.hidden) start();
  };

  const resized = new ResizeObserver(() => {
    resize();

    if (!running) show(0, 0);
  });
  const retheme = () => {
    themed();

    if (!running) show(0, 0);
  };

  const theme = new MutationObserver(retheme);
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  const canvas = renderer.domElement;
  const lost = () => onLost();
  const restored = () => onRestored();

  themed();
  resize();
  show(0, 0);
  watched.observe(host);
  resized.observe(host);
  theme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  scheme.addEventListener('change', retheme);
  document.addEventListener('visibilitychange', shown);
  canvas.addEventListener('webglcontextlost', lost);
  canvas.addEventListener('webglcontextrestored', restored);

  return {
    rest: (on) => {
      resting = on;

      if (!on && visible && !document.hidden) start();
    },
    dispose: () => {
      cancelAnimationFrame(frame);
      watched.disconnect();
      resized.disconnect();
      theme.disconnect();
      scheme.removeEventListener('change', retheme);
      document.removeEventListener('visibilitychange', shown);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      composer.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
};
