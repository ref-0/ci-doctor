import { harnesses, harnessGlyphs } from '@ref0/ui/icons';
import { MathUtils, PerspectiveCamera, Scene, Vector3 } from 'three';

import { markOf } from './kit/drawings';
import { inksOf, nightOf } from './kit/inks';
import { materialsOf } from './kit/parts';
import { composerOf, disposeModels, lightsOf, rendererOf } from './kit/render';
import { loadGrain, surfacesOf } from './kit/surfaces';
import { robotRadius, shelfRow } from './layout';
import { apronOf, keepersOf } from './models/opening-model';
import { readingOfShelf } from './models/reading';
import { shelfModel } from './models/shelf-model';
import { irisOf } from './opening-drone';
import { keeperOf, stepKeepers } from './shelf-keepers';
import { shelfPointer } from './shelf-pointer';
import { frameShelf, readerOf } from './shelf-view';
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
  const lights = lightsOf(renderer, scene, { x: 0, z: 0 });
  const composer = composerOf(renderer, scene, camera, lights.ease, inks.primary);
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const materials = materialsOf(inks, surfacesOf(grain, anisotropy));
  const shelf = shelfModel(materials, inks, anisotropy, books);
  scene.add(apronOf(materials, anisotropy), shelf.group);
  const present = readerOf(scene, camera, shelf, still);

  onProgress(0.66, 'Waking the robots');
  const workers = keepersOf(scene, materials, inks, anisotropy, {
    keepers: [keeperOf(-1, 'welder'), keeperOf(1, 'mechanic')],
    marks: { colors: harnesses, glyphs: harnessGlyphs },
    feet: robotRadius,
    still,
  });
  const iris = irisOf(scene, materials, inks.primary, workers.keepers);
  const eyes = new Vector3();
  const anchor = new Vector3();
  let width = 0;
  let height = 0;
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
  const awake = () => !disposed && !resting && visible && !document.hidden;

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

  const pointer = shelfPointer(stage, camera, shelf, workers, iris, () => selected, focus, redraw);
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

      return keeper?.reading ? { id: keeper.id, amount: keeper.reading } : null;
    },
    (index) => (highlighted() === index ? 1 : 0),
    still,
  );

  // The camera stays put. Reproject the HTML tags only when the canvas changes size.
  const fit = () => {
    const bounds = host.getBoundingClientRect();
    if (!bounds.width || !bounds.height || disposed) return;
    width = bounds.width;
    height = bounds.height;
    renderer.setSize(width, height);
    composer.setSize(width, height);
    frameShelf(camera, width, height);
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

    if (!still) {
      const hits = stepKeepers(workers.keepers, seconds, clock, greeting, browsing);

      for (const hit of hits) {
        const worker = workers.cast.find(({ keeper }) => keeper.body === hit.body);
        if (worker !== undefined) worker.poise.squash = Math.min(1, hit.speed / 7);
      }
    }

    const chosen = reading === null ? undefined : shelf.books[reading];
    const look = chosen?.group.getWorldPosition(eyes) ?? (over === null ? null : pointer.point);
    workers.pose(
      still ? 0.5 : seconds,
      clock,
      day,
      look,
      over?.kind === 'robot' ? over.keeper : null,
    );
    iris.pose(
      clock,
      seconds,
      held?.kind === 'drone' ? pointer.point : null,
      camera.position,
      over?.kind === 'drone',
    );
    showBooks(seconds, day, clock);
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
  watched.observe(host);
  themed.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  scheme.addEventListener('change', theme);
  document.addEventListener('visibilitychange', wake);
  onProgress(1, 'Ready');

  return {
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
