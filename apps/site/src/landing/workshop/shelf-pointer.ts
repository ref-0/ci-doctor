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
import { dragDepth, throwTrail } from './shelf-throw';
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
  const client = new Vector2();
  const plane = new Plane(new Vector3(0, 0, 1));
  const grip = new Vector3();
  const point = new Vector3();
  const trail = throwTrail();
  let press: Press | null = null;
  let over: Target | null = null;
  let stopped = false;

  // Keep the grabbed part under the pointer even when picking up a robot by its hat.
  const aim = () => {
    plane.constant = -dragDepth - grip.z;
    ray.ray.intersectPlane(plane, point);
    point.sub(grip);
  };

  // The picking camera always frames the shelf. Coordinates beyond its edges
  // continue the very same plane into the rest of the viewport.
  const project = (bounds: DOMRect) => {
    const x = MathUtils.clamp(client.x, 0, window.innerWidth) - bounds.left;
    const y = MathUtils.clamp(client.y, 0, window.innerHeight) - bounds.top;
    pointer.set((x / bounds.width) * 2 - 1, 1 - (y / bounds.height) * 2);
    ray.setFromCamera(pointer, camera);
    aim();
  };

  const find = (event: PointerEvent) => {
    client.set(event.clientX, event.clientY);
    project(host.getBoundingClientRect());

    if (press?.dragging || current() !== null) return null;

    const book = ray.intersectObjects(books, false)[0];
    const actor = ray.intersectObjects(roots, true).find((hit) => shows(hit.object));
    if (book !== undefined && (actor === undefined || actor.distance > book.distance))
      return targets.get(book.object) ?? null;

    if (actor !== undefined) {
      for (let part: Object3D | null = actor.object; part !== null; part = part.parent) {
        const target = targets.get(part);

        if (target?.kind === 'robot' && event.type === 'pointerdown') {
          grip.subVectors(actor.point, part.position);
          aim();
        }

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
    if (
      stopped ||
      press !== null ||
      !event.isPrimary ||
      event.button !== 0 ||
      event.target !== host
    )
      return;

    const target = find(event);
    press = {
      id: event.pointerId,
      target,
      x: event.clientX,
      y: event.clientY,
      dragging: false,
    };
    trail.reset();
    trail.record(event.timeStamp, point);
    host.setPointerCapture(event.pointerId);
  };

  const lift = (held: Press) => {
    const { target } = held;
    if (still || (target?.kind !== 'robot' && target?.kind !== 'drone')) return false;
    held.dragging = true;
    hover(null);
    host.style.cursor = 'grabbing';

    if (target.kind === 'robot') liftKeeper(target.keeper);
    else iris.flight.mode = 'held';
    hint.words.textContent = target.kind === 'robot' ? 'Tickle' : 'Take a photo';
    hint.host.toggleAttribute('data-drone', target.kind === 'drone');
    hint.host.hidden = false;

    return true;
  };

  const move = (event: PointerEvent) => {
    if (stopped || (press === null && event.target !== host)) return;

    if (press !== null && event.pointerId !== press.id) return;

    const next = find(event);

    if (press === null) {
      if (event.pointerType !== 'touch') hover(next);

      return;
    }

    if (!press.dragging) {
      const { x, y } = press;
      if (Math.hypot(x - event.clientX, y - event.clientY) < 6) return;

      if (!lift(press)) return;
    }

    trail.record(event.timeStamp, point);
  };

  // The camera can rise above the pointer to make room for a passenger. Keep
  // the key beside the subject, clear of the lens and both pairs of hands.
  const hintAt = new Vector3();
  const placeHint = (bounds: DOMRect) => {
    if (!press?.dragging || hint.host.hidden) return;
    const { target } = press;
    const { width, height, top, left } = bounds;

    if (target?.kind === 'robot') {
      const { x, y, z } = target.keeper.body.position;
      hintAt.set(x, y + 0.36, z);
    } else {
      if (hint.arms.textContent !== iris.armAction) hint.arms.textContent = iris.armAction;
      hintAt.copy(iris.flight.position);
    }

    hintAt.project(camera);
    const x = ((1 + hintAt.x) * width) / 2;
    const pad = hint.host.offsetHeight / 2 + 8;
    const y = MathUtils.clamp(
      ((1 - hintAt.y) * height) / 2,
      pad - top,
      window.innerHeight - top - pad,
    );
    const gap = height * 0.25;
    const right = left + x + gap + hint.host.offsetWidth + 10 < window.innerWidth;
    hint.host.toggleAttribute('data-left', !right);
    hint.host.style.transform = `translate(${x + (right ? gap : -gap)}px, ${y}px) translate(${right ? 0 : -100}%, -50%)`;
  };

  // A burst ends the drag immediately. The eventual pointerup mustn't throw it again.
  const release = (id: number) => {
    press = null;
    grip.set(0, 0, 0);
    hint.host.hidden = true;
    host.style.cursor = '';

    if (host.hasPointerCapture(id)) host.releasePointerCapture(id);
  };

  const finish = (event?: PointerEvent) => {
    if (press === null || (event !== undefined && event.pointerId !== press.id)) return;

    // A quick flick can reach the release point between two animation frames.
    // Use that last position while the original grip is still in place.
    if (event?.type === 'pointerup' && (client.x !== event.clientX || client.y !== event.clientY))
      move(event);

    const { target, id, dragging, x, y } = press;
    release(id);

    if (dragging) {
      const width = window.innerWidth;
      const edge = Math.min(48, width * 0.04);
      const side = client.x <= edge ? -1 : client.x >= width - edge ? 1 : 0;
      // Chrome can end a fast drag outside the window with only lostpointercapture.
      // Its coordinates are unreliable. Keep the last move, but drop on cancel or blur.
      const released = event?.type === 'pointerup' || event?.type === 'lostpointercapture';
      const velocity = released ? trail.speed(event.timeStamp, side) : new Vector3();

      if (target?.kind === 'robot') {
        throwKeeper(target.keeper, velocity.x, velocity.y);
        workers.cast[target.keeper.id]?.poise.spin.set(velocity.y, velocity.x, -velocity.x);
      } else iris.release(velocity, released ? point : undefined);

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

  const use = (action: string) => {
    if (action === 'G' && press?.target?.kind === 'drone') {
      // Allow deploying the arms as soon as the visitor holds down the mouse.
      if (!press.dragging && !lift(press)) return false;
      iris.toggleArms();

      return true;
    }

    if (action !== 'F' || !press?.dragging) return false;

    if (press.target?.kind === 'robot') {
      if (tickle(press.target.keeper)) release(press.id);
    } else iris.snap();

    return true;
  };

  const key = (event: KeyboardEvent) => {
    if (stopped || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) return;
    const index = current();

    if (event.key === 'Escape' && index !== null) {
      focus(null);
      labels[index]?.focus({ preventScroll: true });
    }

    if (!event.repeat && use(event.key.toUpperCase())) event.preventDefault();
  };

  const events = new AbortController();
  const options = { signal: events.signal };
  // Reserve touch gestures only over draggable toys. The books and empty
  // parts of the shelf still scroll the page normally.
  host.addEventListener(
    'touchstart',
    (event) => {
      const kind = press?.target?.kind;
      if (!still && event.cancelable && (kind === 'robot' || kind === 'drone'))
        event.preventDefault();
    },
    { ...options, passive: false },
  );
  // A second finger can operate either control while the first holds a toy.
  const tap = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    const action = event.target.closest('button')?.getAttribute('aria-keyshortcuts');
    if (action && use(action)) event.preventDefault();
  };

  hint.host.addEventListener('pointerdown', tap, options);
  hint.host.addEventListener(
    'click',
    (event) => {
      if (event.detail === 0) tap(event);
    },
    options,
  );
  host.addEventListener('pointerdown', down, options);
  host.addEventListener('pointerleave', () => hover(null), options);
  // Follow this pointer across the page, even if the last events are
  // retargeted to another element or never bubble back from it.
  const tracking = { ...options, capture: true };
  window.addEventListener('pointermove', move, tracking);

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    window.addEventListener(type, finish, tracking);
  window.addEventListener('blur', cancel, options);
  window.addEventListener('keydown', key, options);

  return {
    hovered: () => over,
    held: () => (press?.dragging ? press.target : null),
    placeHint,
    reframe: (bounds: DOMRect) => {
      if (!press?.dragging) return;
      const { x, y } = point;
      project(bounds);
      // Moving the page under a stationary pointer is neither a stop nor a swipe.
      trail.translate(point.x - x, point.y - y);
    },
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
