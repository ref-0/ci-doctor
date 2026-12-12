import { inside } from './kit/physics';
import { hauler, heavy, robotRadius } from './layout';
import { between, eased } from './models/hatch-model';
import type { Bay } from './models/lift-bay';
import type { Thing, World } from './world';

export type LiftLoad = 'docked' | 'empty' | 'blocked';

/** Test the lift in place. A bench that's been moved stays where the visitor left it.
 * Leave the doors locked if something straddles the sill or rests on a leaf. */
export const loadAt = (world: World, index: number, bay: Bay): LiftLoad => {
  const opening = { ...bay, halfWidth: bay.wide / 2, halfDepth: bay.deep / 2 + 0.09, top: 0.46 };
  let load: LiftLoad = 'empty';

  for (const {
    station: { block },
    index: other,
    lifted,
  } of world.stations) {
    if (
      other === index &&
      !lifted &&
      Math.hypot(block.x - bay.x, block.z - bay.z) < 0.032 &&
      Math.abs(block.turn - bay.turn) < 0.032
    ) {
      load = 'docked';
    } else if (inside(opening, block, Math.hypot(block.halfWidth, block.halfDepth)))
      return 'blocked';
  }

  const across = ({ body: { position } }: Thing) =>
    position.y <= opening.top && inside(opening, position, 0.2);
  if (
    world.robots.some(
      ({ body: { position } }) =>
        position.y >= -robotRadius && position.y < 0.8 && inside(opening, position, robotRadius),
    ) ||
    world.tools.some((tool) => !tool.stowed && across(tool)) ||
    world.crates.some((crate) => crate.place === 'loose' && across(crate)) ||
    world.upgrades.some((upgrade) => upgrade.state === 'loose' && across(upgrade)) ||
    inside(opening, world.hauler, Math.hypot(hauler.halfWidth, hauler.halfLength)) ||
    (world.heavy.state !== 'none' &&
      world.heavy.y < opening.top &&
      inside(opening, world.heavy, heavy.half * Math.SQRT2))
  )
    return 'blocked';

  return load;
};

export const testLength = 3.2;

/** One reversible service cycle. With a load, raise it clear before the doors open.
 * Without one, stroke the bare ram only while the doors are fully open. */
export const liftTest = (load: LiftLoad, elapsed: number, still: boolean) => {
  const blocked = load === 'blocked';
  const parked = blocked || still;
  const docked = load === 'docked';
  const length = parked ? 1.15 : testLength;
  const phase = Math.max(0, Math.min(elapsed, length - elapsed));
  const travel = (start: number, end: number) => eased(between(phase, start, end));
  const opening = parked ? 0 : docked ? travel(0.78, 1.38) : travel(0.12, 0.82);
  const lift = !parked && docked ? travel(0.07, 0.76) * 0.55 : null;
  const ram = parked ? null : (lift ?? -0.48 + travel(0.84, 1.47) * 0.69);

  return { complete: elapsed >= length, opening, lift, ram, blocked };
};
