import { Vector3 } from 'three';

import type { Vec } from './physics';

/** How the visitor steers the rider: ahead or back, aside to the right or left, and turning left or right, each from -1 to 1. */
export interface Steer {
  ahead: number;
  aside: number;
  turn: number;
}

/** The robot the visitor sees through, as the view reads it: where it is in the stop and how fast it moves, which way it faces, whether it's getting up and for how long, and how far it lies flat, 0 to 1. */
export interface Seer {
  readonly position: Vec;
  readonly velocity: Vec;
  heading: number;
  readonly act: string;
  readonly for: number;
  readonly prone: number;
}

/** The stop as the keys steer it: which way they push, and the robot the visitor sees through, if any. */
export interface Steered {
  readonly steer: Steer;
  readonly rider: Seer | null;
}

/**
 * How the visitor sees and steers the robot down in the stop, through its own eyes: `key` takes a
 * key going down or coming up and says whether it was one of the stop's; `steer` tells the stop
 * which way the keys held push; `look` turns the view by a drag; `eye` is where the camera stands
 * and looks; `veil` draws over the stage how dark the tunnel is, how white the way out, the
 * keeper's stamp and the keys' hint; `still` lets go of every key; and `dispose` takes the veil
 * away.
 */
export interface LimboView {
  readonly key: (event: KeyboardEvent, down: boolean) => boolean;
  readonly steer: (limbo: Steered) => void;
  readonly look: (across: number, up: number, limbo: Steered) => void;
  readonly eye: (rider: Seer, clock: number) => { position: Vector3; target: Vector3 };
  readonly veil: (shown: Veil) => void;
  readonly still: () => void;
  readonly dispose: () => void;
}

/** What the veil shows over the stage: how dark, how white, each 0 to 1, whether the keeper's stamp is on the visor, and whether the keys' hint shows. */
export interface Veil {
  readonly dark: number;
  readonly white: number;
  readonly stamped: boolean;
  readonly hint: boolean;
}

/** How high over its middle a robot's eyes are, how far a drag of a pixel turns the view, in radians, how far up or down it may look, and, for a robot flat on its back, how far its eyes drop and how far up they tilt. */
const sight = { high: 0.2, drag: 0.005, pitch: 0.7, drops: 0.3, floored: 0.22 } as const;

/** The keys that move the robot: which way each pushes, ahead, aside to the right, or turning left. */
const pushes: ReadonlyMap<string, readonly [keyof Steer, number]> = new Map([
  ['w', ['ahead', 1]],
  ['arrowup', ['ahead', 1]],
  ['s', ['ahead', -1]],
  ['arrowdown', ['ahead', -1]],
  ['d', ['aside', 1]],
  ['a', ['aside', -1]],
  ['arrowleft', ['turn', 1]],
  ['q', ['turn', 1]],
  ['arrowright', ['turn', -1]],
  ['e', ['turn', -1]],
]);

/** A layer over the whole stage that takes no clicks, styled as given. */
const layerIn = (host: HTMLElement, style: Partial<CSSStyleDeclaration>) => {
  const layer = document.createElement('div');
  Object.assign(layer.style, { position: 'absolute', inset: '0', pointerEvents: 'none' }, style);
  host.appendChild(layer);

  return layer;
};

/** Builds the stop's view over the stage in `host`, the stop's middle standing `at` in the scene. */
export const limboViewOf = (host: HTMLElement, at: Vec): LimboView => {
  const held = new Set<string>();
  let pitch = 0;
  let walked = 0;
  let stepped = 0;
  let veiled = '';
  const dark = layerIn(host, { background: '#000', opacity: '0' });
  const stamp = layerIn(host, {
    display: 'grid',
    placeItems: 'center',
    opacity: '0',
    transition: 'opacity 120ms, transform 160ms cubic-bezier(0.2, 2, 0.4, 1)',
    transform: 'scale(2.4) rotate(-9deg)',
  });
  const mark = document.createElement('div');
  mark.textContent = 'REVERTED';
  Object.assign(mark.style, {
    font: '800 clamp(40px, 9vw, 120px)/1 var(--font-mono, ui-monospace, monospace)',
    letterSpacing: '0.06em',
    color: 'rgba(214, 40, 30, 0.86)',
    border: '0.09em solid rgba(214, 40, 30, 0.86)',
    borderRadius: '0.12em',
    padding: '0.12em 0.3em',
  });
  stamp.appendChild(mark);
  const hint = layerIn(host, {
    inset: 'auto 0 22px 0',
    display: 'grid',
    placeItems: 'center',
    opacity: '0',
    transition: 'opacity 400ms',
  });
  const keys = document.createElement('div');
  keys.textContent = 'W A S D to walk · drag to look · Esc to give up';
  Object.assign(keys.style, {
    font: '500 12px/1 var(--font-mono, ui-monospace, monospace)',
    letterSpacing: '0.08em',
    textTransform: 'uppercase',
    color: '#f2f1ec',
    background: 'rgba(12, 14, 13, 0.82)',
    padding: '9px 14px',
    borderRadius: '6px',
  });
  hint.appendChild(keys);
  const white = layerIn(host, { background: '#fff', opacity: '0' });

  return {
    key: (event, down) => {
      const push = pushes.get(event.key.toLowerCase());
      if (push === undefined || event.ctrlKey || event.metaKey || event.altKey) return false;

      if (down) held.add(event.key.toLowerCase());
      else held.delete(event.key.toLowerCase());

      return true;
    },
    steer: (limbo) => {
      Object.assign(limbo.steer, { ahead: 0, aside: 0, turn: 0 });
      held.forEach((key) => {
        const push = pushes.get(key);
        if (push !== undefined) limbo.steer[push[0]] += push[1];
      });
    },
    look: (across, up, limbo) => {
      pitch = Math.max(-sight.pitch, Math.min(sight.pitch, pitch + up * sight.drag));

      if (limbo.rider !== null) limbo.rider.heading += across * sight.drag;
    },
    eye: (rider, clock) => {
      const pace = Math.hypot(rider.velocity.x, rider.velocity.z);
      walked += pace > 0.3 ? pace * Math.min(0.05, Math.max(0, clock - stepped)) : 0;
      stepped = clock;
      const rising = rider.act === 'rising' ? Math.min(1, rider.for * 1.6) : 0;
      const tilt = pitch + (1.2 - pitch) * rising + rider.prone * sight.floored;
      const position = new Vector3(
        at.x + rider.position.x,
        at.y +
          rider.position.y +
          sight.high -
          rider.prone * sight.drops +
          Math.sin(walked * 7) * 0.012,
        at.z + rider.position.z,
      );
      const target = position
        .clone()
        .add(
          new Vector3(
            Math.sin(rider.heading) * Math.cos(tilt),
            Math.sin(tilt) + Math.sin(clock * 0.9) * 0.004,
            Math.cos(rider.heading) * Math.cos(tilt),
          ),
        );

      return { position, target };
    },
    veil: (shown) => {
      const told = `${shown.dark}:${shown.white}:${shown.stamped}:${shown.hint}`;
      if (told === veiled) return;

      veiled = told;
      dark.style.opacity = `${shown.dark}`;
      white.style.opacity = `${shown.white}`;
      stamp.style.opacity = shown.stamped ? '1' : '0';
      stamp.style.transform = shown.stamped ? 'scale(1) rotate(-9deg)' : 'scale(2.4) rotate(-9deg)';
      hint.style.opacity = shown.hint ? '1' : '0';
    },
    still: () => {
      held.clear();
      pitch = 0;
    },
    dispose: () => {
      [dark, stamp, hint, white].forEach((layer) => layer.remove());
    },
  };
};
