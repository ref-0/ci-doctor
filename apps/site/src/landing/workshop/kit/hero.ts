import { Matrix4, type PerspectiveCamera, type Vector3 } from 'three';

import { type Box, type Frame, ledgeUnder } from './ledges';
import type { Ledges } from './physics';

/**
 * How fast, in pixels a second, the page must scroll for the robots to glance up at the visitor,
 * and how long, in seconds, they keep looking after it slows.
 */
export const rush = { speed: 1400, look: 0.9 } as const;

/**
 * How far the camera tilts with scroll, at most, in radians: higher over the stage as it scrolls
 * up the screen, lower as it scrolls down; and how quickly it eases there, a share each second.
 */
export const tilting = { most: 0.07, ease: 4 } as const;

/**
 * Where on the card below the stage a robot sits, a share of the way across it from its left, and
 * how far, in pixels, the card's top must be inside the screen for a robot to go.
 */
const sitting = { across: 0.9, inside: 70 } as const;

/**
 * The page round the workshop, as the scene reads it: the hero's headline, subtitle and buttons,
 * that things thrown up over the page land on; the buttons, that drones land on; the headline,
 * that the scanner reads; the card on the page below, that a robot hops down to sit on; and how
 * the page scrolls.
 */
export interface Page {
  /** The ledges on the page, as the camera last framed them, for bodies to land on. */
  readonly ledges: Ledges;
  /** The card on the page below, to watch for whether it's in view, or null if there's none. */
  readonly card: HTMLElement | null;
  /** Reads the camera as it framed the picture just drawn, measuring the page again first if it changed. */
  readonly frame: (camera: PerspectiveCamera, frame: Frame, seconds: number) => void;
  /** The camera's projection times its inverse world matrix, as last framed. */
  readonly view: Matrix4;
  /** How the canvas framed the camera's picture, as last framed. */
  readonly framing: () => Frame;
  /** The headline's box, the buttons', left to right, and the card's, from the stage's top left corner, in pixels. */
  readonly boxes: () => Measured;
  /** Where on the card a robot sits, in pixels from the stage's top left corner, or null with no card. */
  readonly seat: () => { readonly x: number; readonly y: number } | null;
  /** Whether the stage is on the screen, and whether the card's top is well inside it. */
  readonly inView: () => { readonly stage: boolean; readonly card: boolean };
  /** How fast the page scrolls, in pixels a second, down positive. */
  readonly speed: () => number;
  /** How far the stage's middle sits from the screen's, a share of the screen's height, below positive. */
  readonly offset: () => number;
  /** Lights the headline's letters under `x`, in pixels from the stage's left, or none, with null. */
  readonly scan: (x: number | null) => void;
  /** Lets go of the page. */
  readonly dispose: () => void;
}

/** The page's boxes as last measured: every ledge, the headline, the buttons, left to right, and the card below. */
interface Measured {
  readonly ledges: ReadonlyArray<Box>;
  readonly headline: Box | null;
  readonly buttons: ReadonlyArray<Box>;
  readonly card: Box | null;
}

/** An element's box from `from`'s top left corner, its top brought down by `inset` pixels. */
const boxOf = (element: Element, from: DOMRect, inset = 0): Box => {
  const { left, right, top, bottom } = element.getBoundingClientRect();

  return {
    left: left - from.left,
    right: right - from.left,
    top: top - from.top + inset,
    bottom: bottom - from.top,
  };
};

/**
 * How far below a line of text's box its letters' tops stand: half the room the line's height
 * leaves round the font, and a little more down to the capitals' tops.
 */
const capsOf = (element: Element) => {
  const style = getComputedStyle(element);
  const size = Number.parseFloat(style.fontSize) || 16;
  const line = Number.parseFloat(style.lineHeight) || size * 1.2;

  return (line - size) / 2 + size * 0.12;
};

/**
 * Reads the page round the workshop in `host`: the elements under the page's `.landing` marked
 * `data-ledge` (text), and the children of `data-ledges` (buttons), as ledges; those buttons as
 * places for drones to land; the one marked `data-scan` as the headline; and the one marked
 * `data-sill` as the card below. It measures them only when they or the stage change size, and
 * keeps the page's scroll and the screen's height from their events, so a frame never makes the page lay out. `ink` is the
 * colour the headline's letters light in.
 */
export const pageOf = (host: HTMLElement, ink: string): Page => {
  const root = host.closest('.landing') ?? document.body;
  const texts = Array.from(root.querySelectorAll('[data-ledge]'));
  const buttons = Array.from(root.querySelectorAll('[data-ledges] > *'));
  const headline = root.querySelector<HTMLElement>('[data-scan]');
  const card = root.querySelector<HTMLElement>('[data-sill]');
  const view = new Matrix4();
  let framed: Frame = { width: 1, height: 1, above: 0, below: 0 };
  let measured: Measured = { ledges: [], headline: null, buttons: [], card: null };
  let [hostTop, hostHeight, dirty] = [0, 0, true];
  let [lastY, lastAt, speed] = [window.scrollY, performance.now(), 0];
  let tall = window.innerHeight;
  let lit: string | null = null;

  headline?.style.setProperty('--workshop-ink', ink);

  const measure = () => {
    const from = host.getBoundingClientRect();
    hostTop = from.top + window.scrollY;
    hostHeight = from.height;
    const shown = buttons
      .map((button) => boxOf(button, from))
      .filter((box) => box.right - box.left > 1)
      .sort((a, b) => a.left - b.left);
    measured = {
      ledges: [...texts.map((text) => boxOf(text, from, capsOf(text))), ...shown],
      headline: headline === null ? null : boxOf(headline, from, capsOf(headline)),
      buttons: shown,
      card: card === null ? null : boxOf(card, from),
    };
    dirty = false;
  };

  const resized = new ResizeObserver(() => {
    dirty = true;
  });
  [host, ...texts, ...buttons, card].forEach((element) => {
    if (element !== null) resized.observe(element);
  });

  const scrolled = () => {
    const now = performance.now();
    const seconds = Math.max(0.008, (now - lastAt) / 1000);
    speed = speed * 0.4 + ((window.scrollY - lastY) / seconds) * 0.6;
    [lastY, lastAt] = [window.scrollY, now];
  };

  const sized = () => {
    tall = window.innerHeight;
  };

  window.addEventListener('scroll', scrolled, { passive: true });
  window.addEventListener('resize', sized, { passive: true });

  const seat = () => {
    const box = measured.card;
    if (box === null) return null;

    return { x: box.left + (box.right - box.left) * sitting.across, y: box.top };
  };

  return {
    ledges: (x, z, from, to) => ledgeUnder(view, framed, measured.ledges, x, z, from, to),
    card,
    frame: (camera, frame, seconds) => {
      if (dirty) measure();

      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      framed = frame;

      if (performance.now() - lastAt > 100) speed *= Math.exp(-10 * seconds);
    },
    view,
    framing: () => framed,
    boxes: () => measured,
    seat,
    inView: () => {
      const top = lastY;
      const bottom = top + tall;
      const sill = seat();
      const sillAt = sill === null ? Infinity : hostTop + sill.y;

      return {
        stage: hostTop < bottom && hostTop + hostHeight > top,
        card: sillAt > top + sitting.inside && sillAt < bottom - sitting.inside,
      };
    },
    speed: () => speed,
    offset: () => (hostTop + hostHeight / 2 - lastY - tall / 2) / tall,
    scan: (x) => {
      const box = measured.headline;
      const now = x === null || box === null ? null : `${Math.round(x - box.left)}px`;
      if (headline === null || now === lit) return;

      if (now === null) delete headline.dataset['scanning'];
      else {
        headline.style.setProperty('--workshop-scan', now);

        if (lit === null) headline.dataset['scanning'] = '';
      }

      lit = now;
    },
    dispose: () => {
      resized.disconnect();
      window.removeEventListener('scroll', scrolled);
      window.removeEventListener('resize', sized);

      if (headline === null) return;

      delete headline.dataset['scanning'];
      headline.style.removeProperty('--workshop-scan');
      headline.style.removeProperty('--workshop-ink');
    },
  };
};

/** The eye's offset from what it looks at, kept so tilting makes nothing. */
const offset = { x: 0, y: 0, z: 0 };

/**
 * Tilts the camera at `position`, looking at `target`, up over it by `angle`, in radians, about
 * the target, keeping its distance and the way it faces across: a positive angle looks down more
 * steeply.
 */
export const tiltEye = (position: Vector3, target: Vector3, angle: number) => {
  Object.assign(offset, {
    x: position.x - target.x,
    y: position.y - target.y,
    z: position.z - target.z,
  });
  const flat = Math.hypot(offset.x, offset.z);
  const length = Math.hypot(flat, offset.y);
  if (flat < 1e-6 || angle === 0) return;

  const raised = Math.max(-1.4, Math.min(1.4, Math.atan2(offset.y, flat) + angle));
  const across = (length * Math.cos(raised)) / flat;
  position.set(
    target.x + offset.x * across,
    target.y + length * Math.sin(raised),
    target.z + offset.z * across,
  );
};
