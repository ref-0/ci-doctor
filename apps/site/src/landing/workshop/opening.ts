import { harnesses, harnessGlyphs } from '@ref0/ui/icons';
import { MathUtils, PerspectiveCamera, Scene, Vector3 } from 'three';

import { markOf } from './kit/drawings';
import { inksOf, nightOf } from './kit/inks';
import { materialsOf } from './kit/parts';
import { composerOf, disposeModels, lightsOf, rendererOf } from './kit/render';
import { sparksOf } from './kit/sparks';
import { loadGrain, surfacesOf } from './kit/surfaces';
import { robotRadius, shelfRow } from './layout';
import { blastModel } from './models/hazards-model';
import { apronOf, keepersOf } from './models/opening-model';
import { readingOfShelf } from './models/reading';
import { coverColours, shelfModel } from './models/shelf-model';
import { ticklesOf } from './models/tickles';
import { irisOf } from './opening-drone';
import { type Keeper, keeperOf, popKeeper, stepKeepers } from './shelf-keepers';
import { shelfPointer } from './shelf-pointer';
import { throwRoom, type ThrowRoom } from './shelf-throw';
import { framePage, frameShelf, readerOf } from './shelf-view';
import type { Shelf, Stage } from './stage';

/** The home page stops here. Only the case, two keepers, Iris and the concrete under them are built. */
export const openShelf = async (stage: Stage): Promise<Shelf> => {
  const { host, labels, skills, bubble, still, onProgress } = stage;
  const inks = inksOf(host);
  onProgress(0.4, 'Printing the covers');
  const [grain, books] = await Promise.all([
    loadGrain(),
    Promise.all(
      skills.map(async ({ name, icon }) => ({ name, mark: await markOf(icon, '#8fb6ff') })),
    ),
    document.fonts.load(`500 40px ${inks.sans}`).catch(() => undefined),
    document.fonts.load(`500 40px ${inks.mono}`).catch(() => undefined),
  ]);
  const renderer = rendererOf();
  const canvas = renderer.domElement;
  const scene = new Scene();
  const camera = new PerspectiveCamera(26, 1, 0.1, 20);
  const view = camera.clone();
  const lights = lightsOf(renderer, scene, { x: 0, z: 0 });
  const composer = composerOf(renderer, scene, view, lights.ease, inks.primary);
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const materials = materialsOf(inks, surfacesOf(grain, anisotropy));
  const shelf = shelfModel(materials, inks, anisotropy, books);
  const apron = apronOf(materials, anisotropy);
  scene.add(apron.mesh, shelf.group);
  const present = readerOf(scene, camera, shelf.books, still);

  onProgress(0.66, 'Waking the robots');
  const workers = keepersOf(scene, materials, inks, anisotropy, {
    keepers: [keeperOf(-1, 'welder'), keeperOf(1, 'mechanic')],
    marks: { colors: harnesses, glyphs: harnessGlyphs },
    feet: robotRadius,
    still,
  });
  const iris = irisOf(scene, materials, inks.primary, workers, still);
  const tickles = ticklesOf(workers.models.map(({ enamel }) => enamel.color));
  const blast = blastModel(anisotropy);
  const sparks = sparksOf('#ffab43', 0.034, 64);
  scene.add(blast.group, sparks.points);
  const origin = new Vector3();
  const eyes = new Vector3();
  const anchor = new Vector3();
  let width = 0;
  let height = 0;
  let bounds = host.getBoundingClientRect();
  let reaching = false;
  let room: ThrowRoom;
  let selected: number | null = null;
  let pointed: number | null = null;
  let frame = 0;
  let clock = 0;
  let last = 0;
  let day = nightOf() ? 0 : 1;
  let goal = day;
  let resting = false;
  let visible = true;
  let disposed = false;
  let greeted = false;
  const awake = () => !disposed && !resting && (visible || reaching) && !document.hidden;

  const redraw = () => {
    if (frame === 0 && awake()) frame = requestAnimationFrame(draw);
  };

  const focus = (index: number | null) => {
    if (index === selected || (index !== null && !shelf.books[index])) return;
    selected = index;
    pointed = null;
    greeted = true;
    labels.forEach((label) => {
      label.style.visibility = index === null ? '' : 'hidden';
    });
    stage.onFocus(index);
    redraw();
  };

  const tickle = (keeper: Keeper) => {
    if (still || (keeper.mode !== 'active' && keeper.mode !== 'held')) return false;

    keeper.tickled = keeper.mode === 'held' ? 0.75 : 1.2;
    const heat = tickles.press(keeper.id, clock);
    if (heat < 1) return false;

    const { x, y, z } = keeper.body.position;
    origin.set(x, y + 0.25, z + 0.14);
    blast.blow(origin);
    sparks.emit(origin, 42, 4.3, 2.4);
    popKeeper(keeper);
    workers.cast[keeper.id]?.poise.spin.set(8, 4, keeper.side * 11);

    for (const other of workers.keepers) if (other !== keeper) other.surprised = 0.65;

    return true;
  };

  const pointer = shelfPointer(
    stage,
    camera,
    shelf,
    workers,
    iris,
    () => selected,
    focus,
    tickle,
    redraw,
  );
  const highlighted = () => {
    const over = pointer.hovered();

    return selected ?? pointed ?? (over?.kind === 'book' ? over.index : null);
  };

  const readers = new Map([
    [shelfRow.count, workers.keepers[0]],
    [2 * shelfRow.count - 1, workers.keepers[1]],
  ]);
  const showBooks = readingOfShelf(
    shelf,
    workers.models,
    (index) => {
      const keeper = readers.get(index);

      // Keep the hands on the returning book until it reaches the ledge.
      return keeper?.mode === 'active' ? { id: keeper.id, amount: keeper.reading } : null;
    },
    (index) => (highlighted() === index ? 1 : 0),
    still,
  );

  // Enlarge the transparent picture only while someone is away from the shelf.
  // Pointer capture stays on the original element, leaving the page interactive.
  const placeView = () => {
    if (reaching) framePage(view, camera, bounds, window.innerWidth, window.innerHeight);
    else view.copy(camera, false);
    room = throwRoom(view);
    canvas.style.left = reaching ? `${-bounds.left}px` : '0';
    canvas.style.top = reaching ? `${-bounds.top}px` : '0';
  };

  const sizeView = () => {
    const across = reaching ? window.innerWidth : width;
    const down = reaching ? window.innerHeight : height;
    renderer.setSize(across, down);
    composer.setSize(across, down);
    host.toggleAttribute('data-reaching', reaching);
    placeView();
  };

  const fit = () => {
    bounds = host.getBoundingClientRect();

    if (!bounds.width || !bounds.height || disposed) return;
    width = bounds.width;
    height = bounds.height;
    frameShelf(camera, width, height);
    const lip = Number.parseFloat(getComputedStyle(host).getPropertyValue('--workshop-lip')) || 0;
    const ray = anchor
      .set(0, (2 * lip) / height - 1, 0)
      .unproject(camera)
      .sub(camera.position);
    apron.endAt(camera.position.z - (ray.z * camera.position.y) / ray.y);
    sizeView();
    pointer.reframe(bounds);
    labels.forEach((label, index) => {
      const book = shelf.books[index];
      if (book === undefined) return;
      book.group.getWorldPosition(anchor);
      anchor.z += 0.13;
      anchor.project(camera);
      const x = ((1 + anchor.x) * width) / 2;
      const y = ((1 - anchor.y) * height) / 2;
      label.style.transform = `translate(${x}px, ${y}px) translate(-50%, 4px)`;
    });
    redraw();
  };

  const reach = (on: boolean) => {
    if (!on && !reaching) return;
    const next = host.getBoundingClientRect();
    const moved = bounds.top !== next.top || bounds.left !== next.left;
    bounds = next;

    if (on !== reaching) {
      reaching = on;
      sizeView();
    } else if (moved) placeView();

    if (moved) pointer.reframe(bounds);
  };

  const hello = 'Pick a book to open it.';
  const greet = (greeting: boolean) => {
    const head = workers.models[0]?.head;

    if (head === undefined || !greeting || clock < 1.9) {
      bubble.host.hidden = true;

      return;
    }

    const typed = Math.min(hello.length, Math.floor((clock - 1.9) * 30));

    if (typed !== bubble.spoken.textContent?.length) {
      bubble.spoken.textContent = hello.slice(0, typed);
      bubble.unspoken.textContent = hello.slice(typed);
      bubble.host.toggleAttribute('data-done', typed === hello.length);
    }

    bubble.host.hidden = false;
    head.getWorldPosition(anchor);
    anchor.y += 0.6;
    anchor.project(camera);
    const x = ((1 + anchor.x) * width) / 2;
    const y = ((1 - anchor.y) * height) / 2;
    const left = Math.max(bubble.host.offsetWidth / 2 + 12, x);
    bubble.host.style.setProperty('--tail', `${x - left}px`);
    bubble.host.style.transform = `translate(${left}px, ${y}px) translate(-50%, -100%)`;
  };

  function draw(now: number) {
    frame = 0;

    if (!awake() || width === 0) return;
    const spent = last === 0 ? 0 : now - last;
    const seconds = still ? 0 : MathUtils.clamp(spent / 1000, 0, 1 / 24);
    last = now;
    clock += seconds;
    const over = pointer.hovered();
    const held = pointer.held();
    const returning =
      iris.flight.mode === 'thrown' ||
      workers.keepers.some((keeper) => keeper.mode === 'flying') ||
      (reaching && Math.abs(anchor.copy(iris.flight.position).project(camera).y) > 0.75);
    reach(held !== null || (visible && returning));
    const reading = highlighted();
    const browsing = reading !== null || held !== null;
    if (browsing) greeted = true;
    const greeting =
      !greeted &&
      !browsing &&
      !still &&
      clock >= 1.1 &&
      clock < 6.7 &&
      workers.keepers[0]?.mode === 'active';
    day = still ? goal : MathUtils.damp(day, goal, 2.4, seconds);

    if (held?.kind === 'robot' && seconds > 0) {
      const { position, velocity } = held.keeper.body;

      for (const axis of ['x', 'y'] as const) {
        const next = MathUtils.damp(position[axis], pointer.point[axis], 24, seconds);
        velocity[axis] = (next - position[axis]) / seconds;
        position[axis] = next;
      }
    }

    // Move the drone before the keepers, so both the flash and a lift take
    // effect in the same frame. Fit the gloves last, after posing the joints.
    iris.pose(
      clock,
      seconds,
      held?.kind === 'drone' ? pointer.point : null,
      camera.position,
      over?.kind === 'drone',
      room,
    );

    if (!still) {
      const hits = stepKeepers(workers.keepers, seconds, clock, greeting, browsing, room);

      for (const hit of hits) {
        const worker = workers.cast.find(({ keeper }) => keeper.body === hit.body);
        if (worker !== undefined) worker.poise.squash = Math.min(1, hit.speed / 7);
      }

      for (const keeper of workers.keepers) {
        const paint = tickles.step(keeper.id, clock, seconds);
        if (paint === undefined || paint.heat === 0) continue;
        const { x, y, z } = keeper.body.position;
        if (Math.random() < seconds * 24 * paint.heat)
          sparks.emit(origin.set(x, y + 0.5, z + 0.2), 1, 1.4, 1.4);
      }

      sparks.step(seconds);
      blast.step(seconds);
    }

    const chosen = reading === null ? undefined : shelf.books[reading];
    const look =
      held?.kind === 'drone'
        ? eyes.lerpVectors(iris.flight.position, camera.position, 0.32)
        : (chosen?.group.getWorldPosition(eyes) ?? (over === null ? null : pointer.point));
    workers.pose(
      still ? 0.5 : seconds,
      clock,
      day,
      look,
      over?.kind === 'robot' ? over.keeper : null,
    );
    showBooks(seconds, day, clock);
    iris.grasp();
    // A toy passing over the lip draws in front of the slab even below ground.
    apron.mesh.material.depthWrite =
      iris.flight.position.y >= 0.24 &&
      workers.keepers.every(({ body }) => body.position.y >= robotRadius);
    pointer.placeHint(bounds);
    present(selected, seconds);
    greet(greeting);
    lights.light({
      day,
      ceiling: 1,
      detail: selected === null ? 0 : 1,
      toward: 0,
      wall: 0,
      overcast: 0.17,
      below: 0,
    });
    composer.glow(0.29 + (1 - day) * 0.24);
    composer.render(spent);

    if (!still) redraw();
  }

  const wake = () => {
    last = 0;

    if (!awake()) {
      cancelAnimationFrame(frame);
      frame = 0;
    }

    pointer.rest(!awake());
    redraw();
  };

  const theme = () => {
    goal = nightOf() ? 0 : 1;
    redraw();
  };

  const resized = new ResizeObserver(fit);
  const watched = new IntersectionObserver(([entry]) => {
    visible = entry?.isIntersecting === true;
    wake();
  });
  const themed = new MutationObserver(theme);
  const scheme = matchMedia('(prefers-color-scheme: dark)');
  Object.assign(canvas.style, { position: 'absolute', inset: '0', pointerEvents: 'none' });
  canvas.setAttribute('aria-hidden', 'true');
  composer.sharpen(1);
  composer.batch();
  onProgress(0.82, 'Lighting the shelf');
  await composer.warm().catch(() => undefined);
  host.appendChild(canvas);
  fit();
  resized.observe(host);
  window.addEventListener('resize', fit);
  watched.observe(host);
  themed.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  scheme.addEventListener('change', theme);
  document.addEventListener('visibilitychange', wake);
  onProgress(1, 'Ready');

  return {
    coverColours,
    focus,
    browse: () => {
      focus(null);
      labels[0]?.focus({ preventScroll: true });
    },
    point: (index) => {
      pointed = index;
      redraw();
    },
    rest: (on) => {
      resting = on;
      wake();
    },
    dispose: () => {
      disposed = true;
      cancelAnimationFrame(frame);
      pointer.dispose();
      watched.disconnect();
      resized.disconnect();
      window.removeEventListener('resize', fit);
      host.removeAttribute('data-reaching');
      themed.disconnect();
      scheme.removeEventListener('change', theme);
      document.removeEventListener('visibilitychange', wake);
      bubble.host.hidden = true;
      labels.forEach((label) => {
        label.style.visibility = '';
      });
      composer.dispose();
      disposeModels(scene, []);
      scene.environment?.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    },
  };
};
