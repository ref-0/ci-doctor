import { takingOver } from './robots';
import type { Robot } from './world';

/**
 * Slow time, what the coated robot does while the visitor holds it and F: the workshop's time
 * eases down to a fifth of its pace and back up when F is let go. How far it has gone is a share
 * of the way, from 0, time at its own pace, to 1, slowest, moving at an even speed in the
 * visitor's own time, so the key's ring can show it as it fills. The workshop's rate, the robot's
 * arm and its fingers each ease from that share.
 */
export const slowing = {
  /** The rate the workshop's time runs at, slowest: a fifth of its own pace. */
  slowest: 0.2,
  /** The visitor's seconds time takes to slow all the way, F held. */
  into: 0.6,
  /** The visitor's seconds it takes to come back, F let go: quicker than it went. */
  back: 0.4,
  /** The share by which the robot's arm is all the way out: it leads, and time follows. */
  armOut: 0.55,
} as const;

/**
 * Whether the visitor holding `robot` slows time with F, rather than tickling it: only a robot in
 * its coat, back from the stop below, and not while it takes the overlord over; never under
 * reduced motion, where nothing in the workshop moves on its own to slow.
 */
export const slowsTime = (robot: Robot, still: boolean) =>
  robot.coat && !still && !takingOver(robot);

/** Moves the share on by `seconds` of the visitor's own time: toward slowest while `holding`, else back. */
export const slowOn = (share: number, holding: boolean, seconds: number) =>
  holding
    ? Math.min(1, share + seconds / slowing.into)
    : Math.max(0, share - seconds / slowing.back);

/** Eases from 0 to 1 and back with no jolt at either end. */
const smooth = (along: number) => {
  const clamped = Math.min(1, Math.max(0, along));

  return clamped * clamped * (3 - 2 * clamped);
};

/** The rate the workshop's time runs at a share of the way to slowest: 1 at 0, `slowest` at 1, eased both ends. */
export const rateAt = (share: number) => 1 - (1 - slowing.slowest) * smooth(share);

/** How far out the robot's arm is, from 0, hanging, to 1, straight out and its fingers spread: out first, then held. */
export const armAt = (share: number) => smooth(share / slowing.armOut);
