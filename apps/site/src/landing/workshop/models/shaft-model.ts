import { CylinderGeometry, Color, type Group, MeshBasicMaterial, PlaneGeometry } from 'three';

import { canvasOf, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import type { Vec } from '../kit/physics';
import type { RiderAct } from './limbo-model';
import { bake, groupOf, type Materials, part, ring, rounded } from '../kit/parts';

/**
 * The stop as the chute shows it: the robot down there, if any, where it is and what it's doing;
 * how far it has fallen down the chute; and how much of that the chute went by while it was held.
 */
export interface Fall {
  readonly rider: { readonly position: Vec; readonly act: RiderAct } | null;
  readonly fallen: number;
  readonly slipped: number;
}

/**
 * The chute from the bin's shaft down to the stop below, and what the scene moves on it: `show`
 * slides its rings by as a rider held in it falls, and keeps the pad beside the rider, which
 * counts the floors gone by and says how much of the stop has loaded, from 0 to 1.
 */
export interface ShaftModel {
  readonly group: Group;
  readonly show: (limbo: Fall, loaded: number) => void;
}

/** The chute's sizes: how wide it is, how far apart its rings are, how many it has, and how far a floor is. */
const chute = { radius: 0.44, apart: 1.1, rings: 9, floor: 2.2 } as const;

/** Draws the pad: where the shaft goes, the floor gone by, and a bar for how much of the stop has loaded, with a word under it. */
const drawPad = (context: CanvasRenderingContext2D, inks: Inks, floor: number, loaded: number) => {
  const { width, height } = context.canvas;
  context.fillStyle = '#050706';
  context.fillRect(0, 0, width, height);
  context.textBaseline = 'middle';
  context.textAlign = 'start';
  context.fillStyle = inks.attention;
  context.font = `600 34px ${inks.mono}`;
  context.fillText('↓ main', 22, 34);
  context.fillStyle = '#e8e6dc';
  context.font = `700 84px ${inks.mono}`;
  context.fillText(`B${String(floor).padStart(2, '0')}`, 22, 108);
  context.fillStyle = 'rgba(255,255,255,0.18)';
  context.fillRect(22, 162, width - 44, 10);
  context.fillStyle = loaded >= 1 ? inks.done : inks.attention;
  context.fillRect(22, 162, (width - 44) * loaded, 10);
  context.font = `500 24px ${inks.mono}`;
  context.fillText(loaded >= 1 ? 'ARRIVING' : 'LOADING', 22, 196);
};

/**
 * Builds the chute, its foot on the ceiling of the `stop` given, by where the stop is, how tall
 * its room is and where the chute's mouth is in it, under the bin: a glass tube ringed in steel
 * down from the workshop's floor, and a pad on a bracket that rides down beside whoever falls.
 */
export const shaftModel = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  stop: {
    readonly at: Vec;
    readonly ceiling: number;
    readonly chute: { readonly x: number; readonly z: number };
  },
): ShaftModel => {
  const long = -stop.at.y - stop.ceiling - 1.5;
  const sheet = canvasOf(320, 220);
  const screen = new MeshBasicMaterial({
    map: textureOf(sheet.canvas, anisotropy),
    color: new Color(1.3, 1.3, 1.3),
  });
  const rings = Array.from({ length: chute.rings }, () =>
    part(ring(chute.radius + 0.012, 0.022), materials.steel, [0, 0, 0], [Math.PI / 2, 0, 0]),
  );
  const face = part(new PlaneGeometry(0.84, 0.58), screen, [0, 0, 0.032]);
  face.castShadow = false;
  const pad = groupOf([
    bake(
      groupOf([
        part(rounded(0.92, 0.66, 0.05, 0.03), materials.graphite),
        part(rounded(0.5, 0.05, 0.05, 0.02), materials.steel, [-0.66, 0, 0]),
      ]),
    ),
    face,
  ]);
  const tube = part(
    new CylinderGeometry(chute.radius, chute.radius, long, 28, 1, true),
    materials.clear,
    [0, long / 2, 0],
  );
  tube.castShadow = false;
  const group = groupOf(
    [tube, ...rings, pad],
    [stop.at.x + stop.chute.x, stop.at.y + stop.ceiling, stop.at.z + stop.chute.z],
  );
  let drawn = '';

  return {
    group,
    show: (limbo, loaded) => {
      const { rider } = limbo;
      const falling = rider !== null && rider.act === 'falling';
      rings.forEach((each, index) => {
        each.position.y = 0.2 + index * chute.apart + (limbo.slipped % chute.apart);
        each.visible = each.position.y < long;
      });
      pad.visible = falling && rider.position.y > stop.ceiling + 0.4;

      if (!falling) return;

      pad.position.set(1.12, rider.position.y - stop.ceiling + 0.12, 0.1);
      const floor = 1 + Math.floor(limbo.fallen / chute.floor);
      const told = `${floor}:${Math.round(loaded * 20)}`;
      if (told === drawn) return;

      drawn = told;
      drawPad(sheet.context, inks, floor, loaded);

      if (screen.map !== null) screen.map.needsUpdate = true;
    },
  };
};
