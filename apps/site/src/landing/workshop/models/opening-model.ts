import {
  CanvasTexture,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  type Scene,
  Vector3,
} from 'three';

import { canvasOf, drawSlabs, drawStar, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import { light, type Materials, shine } from '../kit/parts';
import { sealSlabs } from '../kit/slabs';
import { tiled } from '../kit/surfaces';
import { dealHarnesses, type StickerMarks } from './badge-model';
import { dress, moveCostume } from './costumes';
import { blinkOf, type Mover, poiseOf, poseRobot, tipOf } from './motion';
import { headlampLightOf, robotModel, showFace } from './robot-model';

/** A narrow strip of the same poured concrete. No cut-outs, floor markings or moving machinery. */
export const apronOf = (materials: Materials, anisotropy: number) => {
  const colour = canvasOf(1536, 512);
  const relief = canvasOf(1536, 512);
  const concrete = tiled(materials.surfaces.concrete, 4.5, 1.5);
  const { grid } = drawSlabs(colour.context, relief.context, 192, concrete);
  sealSlabs(grid);

  const map = textureOf(colour.canvas, anisotropy);
  const bumpMap = new CanvasTexture(relief.canvas);
  bumpMap.anisotropy = anisotropy;

  for (const texture of [map, bumpMap]) {
    texture.wrapS = RepeatWrapping;
    texture.repeat.x = 3;
  }

  const depth = 8 / 3;
  const back = -0.52;
  const apron = new Mesh(
    new PlaneGeometry(24, depth),
    new MeshStandardMaterial({ map, bumpMap, bumpScale: 0.17, roughnessMap: bumpMap }),
  );
  apron.rotation.x = -Math.PI / 2;
  apron.position.z = depth / 2 + back;
  apron.renderOrder = -1;
  apron.receiveShadow = true;

  return {
    mesh: apron,
    // Trim the slab at the lip, preserving the scale and seams of the concrete.
    endAt: (front: number) => {
      const span = front - back;
      apron.scale.y = span / depth;
      apron.position.z = back + span / 2;

      for (const texture of [map, bumpMap]) {
        texture.repeat.y = span / depth;
        texture.offset.y = 1 - texture.repeat.y;
      }
    },
  };
};

interface KeeperSetup<Keeper extends Mover> {
  readonly keepers: ReadonlyArray<Keeper>;
  readonly marks: StickerMarks;
  readonly feet: number;
  readonly still: boolean;
}

/** Only the two workers beside the books need models, costumes and headlamps on the home page. */
export const keepersOf = <Keeper extends Mover>(
  scene: Scene,
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  { keepers, marks, feet, still }: KeeperSetup<Keeper>,
) => {
  const star = canvasOf(64, 64);
  drawStar(star.context, inks.attention);
  const stars = textureOf(star.canvas, anisotropy);
  const cast = keepers.map((keeper) => {
    const model = robotModel(materials, anisotropy, () => stars, {
      serial: `0${keeper.id + 1}`,
      mono: inks.mono,
      trade: keeper.trade,
      doctor: inks.primary,
      safety: inks.attention,
      feet,
      marks,
    });
    dress(model, materials, keeper);
    scene.add(model.root);
    const spot = model.headlamp === null ? null : headlampLightOf();
    if (spot !== null) scene.add(spot, spot.target);

    return { model, keeper, spot, poise: poiseOf(keeper) };
  });
  const models = cast.map(({ model }) => model);
  dealHarnesses(models);
  const viewer = new Vector3(0, 1.85, 5);
  const pose = (
    seconds: number,
    clock: number,
    day: number,
    toward: Vector3 | null,
    pointed: Keeper | null,
  ) => {
    for (const { model, keeper, spot, poise } of cast) {
      const reacting = keeper.face === 'surprised' || keeper.face === 'dizzy';
      const smiling = keeper === pointed && keeper.mode === 'active' && !reacting;
      const greeting = keeper.motion === 'wave' || smiling;
      const looking =
        keeper.motion === 'read' || keeper.mode !== 'active' || reacting ? null : toward;
      poseRobot(model, keeper, poise, {
        now: clock,
        seconds,
        still,
        glanceAt: greeting ? viewer : looking,
        beats: null,
      });

      if (!still) moveCostume(model, keeper.motion, clock, seconds);
      const face = smiling ? 'happy' : keeper.face;
      showFace(model, face, blinkOf(poise, seconds, still), poise.look, 0);
      light(model.tip, inks.primary, tipOf(keeper, clock));
      light(model.chest, greeting ? inks.done : inks.primary, greeting ? 0.85 : 0.48);
      const lamp = model.headlamp;

      if (spot !== null && lamp !== null) {
        const level = 1 - day;
        lamp.housing.visible = !lamp.carried || level > 0.4;
        lamp.lens.emissiveIntensity = 0.12 + level * 0.4;
        shine(lamp.beams, level * 0.047);
        lamp.from.getWorldPosition(spot.position);
        lamp.toward.getWorldPosition(spot.target.position);
        spot.intensity = 0.43 * level;
        spot.color.copy(lamp.color);
      }
    }
  };

  return { keepers, cast, models, pose };
};
