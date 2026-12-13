import {
  MathUtils,
  type Object3D,
  type PerspectiveCamera,
  Plane,
  Raycaster,
  Vector2,
  Vector3,
} from 'three';

import { stagedLayer } from './kit/batches';
import { shows } from './kit/parts';
import type { keepersOf } from './models/opening-model';
import type { ShelfModel } from './models/shelf-model';
import type { irisOf } from './opening-drone';
import { type Keeper, liftKeeper, throwKeeper } from './shelf-keepers';
import type { Stage } from './stage';

type Target =
  | { kind: 'book'; index: number }
  | { kind: 'robot'; keeper: Keeper }
  | { kind: 'drone' }
  | { kind: 'case' };

interface Press {
  readonly id: number;
  readonly target: Target | null;
  readonly x: number;
  readonly y: number;
  at: number;
  dragging: boolean;
}

/** The shelf has a fixed camera. Drag across a plane in front of the books so nobody passes through them. */
export const shelfPointer = (
  { host, hint, still, labels }: Stage,
  camera: PerspectiveCamera,
  shelf: ShelfModel,
  workers: ReturnType<typeof keepersOf<Keeper>>,
  iris: ReturnType<typeof irisOf>,
  current: () => number | null,
  focus: (index: number | null) => void,
  tickle: (keeper: Keeper) => boolean,
  redraw: () => void,
) => {
  const targets = new Map<Object3D, Target>();
  targets.set(shelf.group, { kind: 'case' });
  // A book remains clickable in its usual slot even while a keeper is reading it.
  const books = shelf.books.flatMap((book, index) => {
    const slot = book.hit.clone();
    book.group.add(slot);
    const target = { kind: 'book', index } as const;
    targets.set(book.hit, target);
    targets.set(slot, target);

    return [book.hit, slot];
  });
  workers.cast.forEach(({ keeper, model }) => targets.set(model.root, { kind: 'robot', keeper }));
  targets.set(iris.group, { kind: 'drone' });
  const roots = [iris.group, ...workers.models.map((model) => model.root)];
  const ray = new Raycaster();
  ray.layers.enable(stagedLayer);
  const pointer = new Vector2();
  const plane = new Plane(new Vector3(0, 0, 1), -0.79);
  const point = new Vector3();
  const velocity = new Vector3();
  const previous = new Vector3();
  let press: Press | null = null;
  let over: Target | null = null;
  let stopped = false;

  const find = (event: PointerEvent) => {
    const bounds = host.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    pointer.set((x / bounds.width) * 2 - 1, 1 - (y / bounds.height) * 2);
    ray.setFromCamera(pointer, camera);
    ray.ray.intersectPlane(plane, point);
    point.x = MathUtils.clamp(point.x, -2.1, 2.1);
    point.y = MathUtils.clamp(point.y, 0.35, press?.target?.kind === 'robot' ? 1.38 : 1.8);

    if (press?.dragging || current() !== null) return null;

    const book = ray.intersectObjects(books, false)[0];
    const actor = ray.intersectObjects(roots, true).find((hit) => shows(hit.object));
    if (book !== undefined && (actor === undefined || actor.distance > book.distance))
      return targets.get(book.object) ?? null;

    if (actor !== undefined) {
      for (let part: Object3D | null = actor.object; part !== null; part = part.parent) {
        const target = targets.get(part);
        if (target !== undefined) return target;
      }
    }

    return ray.intersectObject(shelf.group, true).length > 0
      ? (targets.get(shelf.group) ?? null)
      : null;
  };

  const hover = (next: Target | null) => {
    if (over === next) return;

    if (over?.kind === 'book') labels[over.index]?.removeAttribute('data-pointed');
    over = next;

    if (over?.kind === 'book') labels[over.index]?.setAttribute('data-pointed', '');
    const actor = over?.kind === 'drone' || over?.kind === 'robot';
    host.style.cursor = next === null ? '' : actor && !still ? 'grab' : 'pointer';
    redraw();
  };

  const down = (event: PointerEvent) => {
    if (stopped || !event.isPrimary || event.button !== 0 || event.target !== host) return;

    const target = find(event);
    press = {
      id: event.pointerId,
      target,
      x: event.clientX,
      y: event.clientY,
      at: event.timeStamp,
      dragging: false,
    };
    velocity.set(0, 0, 0);
    previous.copy(point);
    host.setPointerCapture(event.pointerId);
  };

  const move = (event: PointerEvent) => {
    if (stopped || (press === null && event.target !== host)) return;

    if (press !== null && event.pointerId !== press.id) return;

    const next = find(event);

    if (press === null) {
      if (event.pointerType !== 'touch') hover(next);

      return;
    }

    const { target, x, y } = press;
    if (still || (target?.kind !== 'robot' && target?.kind !== 'drone')) return;

    if (!press.dragging) {
      if (Math.hypot(x - event.clientX, y - event.clientY) < 6) return;
      press.dragging = true;
      hover(null);
      host.style.cursor = 'grabbing';

      if (target.kind === 'robot') liftKeeper(target.keeper);
      else iris.flight.mode = 'held';
      hint.words.textContent = target.kind === 'robot' ? 'Tickle' : 'Take a photo';
      hint.host.hidden = event.pointerType === 'touch';
    }

    const elapsed = Math.max(8, event.timeStamp - press.at);
    velocity
      .subVectors(point, previous)
      .multiplyScalar(1000 / elapsed)
      .clampLength(0, 9);
    previous.copy(point);
    press.at = event.timeStamp;
  };

  // The camera can rise above the pointer to make room for a passenger. Keep
  // the key beside the subject, clear of the lens and both pairs of hands.
  const hintAt = new Vector3();
  const placeHint = (width: number, height: number) => {
    if (!press?.dragging || hint.host.hidden) return;
    const drone = press.target?.kind === 'drone';
    hintAt.copy(drone ? iris.flight.position : point).project(camera);
    const x = ((1 + hintAt.x) * width) / 2;
    const y = MathUtils.clamp(((1 - hintAt.y) * height) / 2, 24, height - 24);
    const gap = height * (drone ? 0.24 : 0.19);
    const right = x + gap + 136 < width;
    hint.host.style.transform = `translate(${x + (right ? gap : -gap)}px, ${y}px) translate(${right ? 0 : -100}%, -50%)`;
  };

  // A burst ends the drag immediately. The eventual pointerup mustn't throw it again.
  const release = (id: number) => {
    press = null;
    hint.host.hidden = true;
    host.style.cursor = '';

    if (host.hasPointerCapture(id)) host.releasePointerCapture(id);
  };

  const finish = (event?: PointerEvent) => {
    if (press === null || (event !== undefined && event.pointerId !== press.id)) return;
    const { target, id, dragging, at, x, y } = press;
    release(id);

    if (dragging) {
      if (event?.type !== 'pointerup' || event.timeStamp - at > 90) velocity.set(0, 0, 0);

      if (target?.kind === 'robot') {
        throwKeeper(target.keeper, velocity.x, velocity.y);
        workers.cast[target.keeper.id]?.poise.spin.set(velocity.y, velocity.x, -velocity.x);
      } else {
        iris.release();
        iris.flight.mode = 'thrown';
        iris.flight.modeFor = 0;
        iris.flight.velocity.copy(velocity);
        iris.flight.spin.set(velocity.y, 3, -velocity.x);
      }

      return;
    }

    if (event?.type !== 'pointerup' || Math.hypot(event.clientX - x, event.clientY - y) > 6) return;

    hover(null);

    if (current() !== null) focus(null);
    else if (target?.kind === 'book') focus(target.index);
    else if (target?.kind === 'drone') iris.snap();
    else if (target?.kind === 'robot') tickle(target.keeper);
    else if (target?.kind === 'case' && !still) shelf.poke();
    redraw();
  };

  const cancel = () => {
    finish();
    hover(null);
  };

  const key = (event: KeyboardEvent) => {
    if (stopped || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
    const index = current();

    if (event.key === 'Escape' && index !== null) {
      focus(null);
      labels[index]?.focus({ preventScroll: true });
    }

    if (event.repeat || event.key.toLowerCase() !== 'f' || !press?.dragging) return;
    event.preventDefault();

    if (press.target?.kind === 'robot') {
      if (tickle(press.target.keeper)) release(press.id);
    } else iris.snap();
  };

  const events = new AbortController();
  const options = { signal: events.signal };
  host.addEventListener('pointerdown', down, options);
  host.addEventListener('pointermove', move, options);
  host.addEventListener('pointerleave', () => hover(null), options);

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    host.addEventListener(type, finish, options);
  window.addEventListener('blur', cancel, options);
  window.addEventListener('keydown', key, options);

  return {
    hovered: () => over,
    held: () => (press?.dragging ? press.target : null),
    placeHint,
    point,
    rest: (on: boolean) => {
      stopped = on;

      if (on) cancel();
    },
    dispose: () => {
      events.abort();
      cancel();
    },
  };
};
