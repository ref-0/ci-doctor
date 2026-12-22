import { type BufferGeometry, CanvasTexture, Mesh, MeshStandardMaterial } from 'three';

import { canvasOf, textureOf } from '../kit/drawings';
import type { Surface } from '../kit/surfaces';
import type { Spot } from '../kit/physics';
import type { Mode, Motion } from './motion';

/** What a stain on the floor is: soot where something burned or blew up, oil the oil can dripped, or a scuff where something landed hard. */
export type StainKind = 'scorch' | 'oil' | 'scuff';

/**
 * A stain as the floor shows it: what it is, where, how big and turned, the seed its shape is
 * drawn from, and how strongly it shows, 0 to 1.
 */
export interface Marking {
  readonly kind: StainKind;
  readonly x: number;
  readonly z: number;
  readonly size: number;
  readonly turn: number;
  readonly seed: number;
  readonly strength: number;
}

/** A robot as it wears the floor: whether it's about, how it moves, and where its body is. */
export interface Walker {
  readonly mode: Mode;
  readonly motion: Motion;
  readonly body: { readonly position: Spot };
}

/** How many pixels of the stains' drawing go to each unit of floor. */
const pixels = 56;

/**
 * How the robots wear paths into the floor: the cell size, in units; how much a second of a robot
 * walking over a cell wears it, the most it wears, and how dark it shows worn through; and how
 * often, in seconds, the worn paths are drawn again.
 */
const wear = { cell: 0.25, rate: 0.012, most: 1, dark: 0.16, every: 4 } as const;

/** How often, in seconds, the stains are drawn again while one changes, as one being swept up does. */
const redrawEvery = 0.2;

/** The stains on the floor and the paths worn into it, as the scene shows them. */
export interface Stains {
  readonly mesh: Mesh;
  /** Shows the stains as they are now, and wears the floor a little under each robot walking. */
  readonly show: (
    stains: ReadonlyArray<Marking>,
    robots: ReadonlyArray<Walker>,
    seconds: number,
  ) => void;
}

/** A random source that gives the same numbers from the same seed, so a stain keeps its shape each time it's drawn. */
const seededOf = (seed: number) => {
  let state = (seed % 2147483646) + 1;

  return () => {
    state = (state * 16807) % 2147483647;

    return state / 2147483647;
  };
};

/** Draws soot where something burned or blew up: a dark middle fading out, streaks thrown out round it, and specks of ash. */
const drawScorch = (context: CanvasRenderingContext2D, stain: Marking, radius: number) => {
  const random = seededOf(stain.seed);
  const strength = stain.strength;
  const middle = context.createRadialGradient(0, 0, 0, 0, 0, radius);
  middle.addColorStop(0, `rgba(10,8,6,${0.85 * strength})`);
  middle.addColorStop(0.5, `rgba(18,14,10,${0.55 * strength})`);
  middle.addColorStop(1, 'rgba(24,18,12,0)');
  context.fillStyle = middle;
  context.fillRect(-radius, -radius, radius * 2, radius * 2);

  for (let streak = 0; streak < 16; streak++) {
    const turn = random() * Math.PI * 2;
    const reach = radius * (0.7 + random() * 0.55);
    const line = context.createLinearGradient(0, 0, Math.cos(turn) * reach, Math.sin(turn) * reach);
    line.addColorStop(0.3, `rgba(12,10,8,${0.5 * strength})`);
    line.addColorStop(1, 'rgba(12,10,8,0)');
    context.strokeStyle = line;
    context.lineWidth = 2 + random() * 5;
    context.beginPath();
    context.moveTo(Math.cos(turn) * radius * 0.25, Math.sin(turn) * radius * 0.25);
    context.lineTo(Math.cos(turn) * reach, Math.sin(turn) * reach);
    context.stroke();
  }

  for (let speck = 0; speck < 24; speck++) {
    const [turn, out] = [random() * Math.PI * 2, radius * (0.3 + random() * 0.9)];
    context.fillStyle = `rgba(40,36,32,${0.6 * strength})`;
    context.fillRect(
      Math.cos(turn) * out,
      Math.sin(turn) * out,
      1.5 + random() * 2,
      1.5 + random() * 2,
    );
  }
};

/** A splash of oil's shape: the points round its lumpy edge, and each drop flicked off it, where and how big. */
interface Splash {
  readonly edge: ReadonlyArray<readonly [number, number]>;
  readonly drops: ReadonlyArray<readonly [number, number, number]>;
}

/** The outline of a splash of oil, a lumpy round, and the drops flicked off round it, in the stain's own shape. */
const splashOf = (stain: Marking, radius: number): Splash => {
  const random = seededOf(stain.seed);
  const edge = Array.from({ length: 10 }, (_, index) => {
    const turn = (index / 10) * Math.PI * 2;
    const out = radius * (0.65 + random() * 0.35);

    return [Math.cos(turn) * out, Math.sin(turn) * out] as const;
  });
  const drops = Array.from({ length: 4 }, () => {
    const turn = random() * Math.PI * 2;
    const out = radius * (1.1 + random() * 0.6);

    return [Math.cos(turn) * out, Math.sin(turn) * out, radius * (0.08 + random() * 0.12)] as const;
  });

  return { edge, drops };
};

/** Draws a splash of oil in a colour: its lumpy round, smoothed, and its drops. */
const drawSplash = (context: CanvasRenderingContext2D, splash: Splash, color: string) => {
  context.fillStyle = color;
  context.beginPath();
  splash.edge.forEach(([x, y], index) => {
    const [nextX, nextY] = splash.edge[(index + 1) % splash.edge.length] ?? [x, y];
    const [midX, midY] = [(x + nextX) / 2, (y + nextY) / 2];
    if (index === 0) context.moveTo(midX, midY);
    else context.quadraticCurveTo(x, y, midX, midY);
  });
  const [firstX, firstY] = splash.edge[0] ?? [0, 0];
  const [secondX, secondY] = splash.edge[1] ?? [0, 0];
  context.quadraticCurveTo(firstX, firstY, (firstX + secondX) / 2, (firstY + secondY) / 2);
  context.fill();
  splash.drops.forEach(([x, y, size]) => {
    context.beginPath();
    context.arc(x, y, size, 0, Math.PI * 2);
    context.fill();
  });
};

/** Draws a scuff where something landed hard: a few dark streaks side by side, along the way it skidded. */
const drawScuff = (context: CanvasRenderingContext2D, stain: Marking, radius: number) => {
  const random = seededOf(stain.seed);
  context.lineCap = 'round';

  for (let streak = 0; streak < 4; streak++) {
    const across = (random() - 0.5) * radius * 0.7;
    const [from, to] = [-radius * (0.5 + random() * 0.5), radius * (0.5 + random() * 0.5)];
    context.strokeStyle = `rgba(22,22,24,${(0.25 + random() * 0.25) * stain.strength})`;
    context.lineWidth = 1.5 + random() * 3;
    context.beginPath();
    context.moveTo(from, across);
    context.quadraticCurveTo(0, across + (random() - 0.5) * radius * 0.3, to, across);
    context.stroke();
  }
};

interface BenchSize {
  readonly halfWidth: number;
  readonly halfDepth: number;
}

/**
 * Makes the stains' layer: one sheet over the floor of the `bench` given, by its halves, just above it, drawn from two canvases,
 * one for the stains' colour and one for how glossy they are, so oil catches the lamps. It also
 * holds the paths the robots wear walking the floor, darkening where they walk most. It's drawn
 * again only when something on it changes.
 */
export const stainsModel = (concrete: Surface, slab: BufferGeometry, bench: BenchSize): Stains => {
  const [wide, deep] = [bench.halfWidth * 2, bench.halfDepth * 2];
  const look = canvasOf(Math.round(wide * pixels), Math.round(deep * pixels));
  const gloss = canvasOf(Math.round((wide * pixels) / 2), Math.round((deep * pixels) / 2));
  const [cellsX, cellsZ] = [Math.ceil(wide / wear.cell), Math.ceil(deep / wear.cell)];
  const worn = canvasOf(cellsX, cellsZ);
  const wornBy = new Float32Array(cellsX * cellsZ);
  const wornPixels = worn.context.createImageData(cellsX, cellsZ);
  const map = textureOf(look.canvas, concrete.map.anisotropy);
  const roughnessMap = new CanvasTexture(gloss.canvas);
  const material = new MeshStandardMaterial({
    map,
    // Follow the relief of the same slab under the overlay, even in the shiny oil.
    bumpMap: concrete.bumpMap,
    bumpScale: concrete.bumpScale,
    roughnessMap,
    roughness: 1,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new Mesh(slab, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.004;
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;

  let [drawnAs, since, wornSince, wornChanged] = ['', redrawEvery, 0, false];

  const draw = (stains: ReadonlyArray<Marking>) => {
    const { context, canvas } = look;
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingEnabled = true;
    context.drawImage(worn.canvas, 0, 0, canvas.width, canvas.height);
    gloss.context.fillStyle = 'rgb(225,225,225)';
    gloss.context.fillRect(0, 0, gloss.canvas.width, gloss.canvas.height);

    stains.forEach((stain) => {
      const radius = (stain.size / 2) * pixels;
      const [x, y] = [(stain.x + bench.halfWidth) * pixels, (stain.z + bench.halfDepth) * pixels];
      context.save();
      context.translate(x, y);
      context.rotate(stain.turn);

      if (stain.kind === 'scorch') drawScorch(context, stain, radius);
      else if (stain.kind === 'scuff') drawScuff(context, stain, radius);
      else {
        const splash = splashOf(stain, radius);
        drawSplash(context, splash, `rgba(24,17,10,${0.85 * stain.strength})`);
        gloss.context.save();
        gloss.context.translate(x / 2, y / 2);
        gloss.context.rotate(stain.turn);
        gloss.context.scale(0.5, 0.5);
        const shine = Math.round(225 - 170 * stain.strength);
        drawSplash(gloss.context, splash, `rgb(${shine},${shine},${shine})`);
        gloss.context.restore();
      }

      context.restore();
    });

    map.needsUpdate = true;
    roughnessMap.needsUpdate = true;
  };

  const wearDown = (robots: ReadonlyArray<Walker>, seconds: number) => {
    robots.forEach((robot) => {
      if (robot.mode !== 'active' || (robot.motion !== 'walk' && robot.motion !== 'run')) return;

      const { x, z } = robot.body.position;
      const [cellX, cellZ] = [
        Math.floor((x + bench.halfWidth) / wear.cell),
        Math.floor((z + bench.halfDepth) / wear.cell),
      ];
      if (cellX < 0 || cellZ < 0 || cellX >= cellsX || cellZ >= cellsZ) return;

      const index = cellZ * cellsX + cellX;
      wornBy[index] = Math.min(wear.most, (wornBy[index] ?? 0) + seconds * wear.rate);
      wornChanged = true;
    });
  };

  const drawWorn = () => {
    wornBy.forEach((amount, index) => {
      const at = index * 4;
      wornPixels.data[at] = 14;
      wornPixels.data[at + 1] = 13;
      wornPixels.data[at + 2] = 12;
      wornPixels.data[at + 3] = Math.round(Math.min(1, amount) * wear.dark * 255);
    });
    worn.context.putImageData(wornPixels, 0, 0);
    wornChanged = false;
  };

  return {
    mesh,
    show: (stains, robots, seconds) => {
      wearDown(robots, seconds);
      since += seconds;
      wornSince += seconds;
      const wornDue = wornChanged && wornSince >= wear.every;

      if (wornDue) {
        drawWorn();
        wornSince = 0;
      }

      const as = stains
        .map((stain) => `${stain.seed}:${stain.strength.toFixed(2)}:${stain.size.toFixed(2)}`)
        .join();
      if (!wornDue && (as === drawnAs || since < redrawEvery)) return;

      draw(stains);
      [drawnAs, since] = [as, 0];
    },
  };
};
