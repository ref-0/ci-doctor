import {
  CanvasTexture,
  Euler,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';

/**
 * The cracks the hammer leaves: `add` lays one over the meshes where it struck, facing out along
 * `normal`, `size` across and `depth` deep, on every part of them it reaches, drawn for paint or
 * for a screen's `glass`, and says whether any part took it; `step` fades each out over its last seconds and drops it once gone; `dispose`
 * frees them.
 */
export interface Cracks {
  readonly add: (
    meshes: ReadonlyArray<Mesh>,
    at: Vector3,
    normal: Vector3,
    size: number,
    depth: number,
    glass: boolean,
  ) => boolean;
  readonly step: (seconds: number) => void;
  readonly dispose: () => void;
}

/** How long a crack stays, in seconds, the last of them fading, and how many show at once at most, the oldest going first. */
const lasting = { seconds: 40, fades: 6, most: 16 } as const;

/** A jagged line from a point, outward along an angle, wandering a little at each step, and its points. */
const jagged = (from: readonly [number, number], angle: number, length: number, steps: number) => {
  const points: Array<readonly [number, number]> = [from];
  let [x, y] = from;
  let heading = angle;

  for (let step = 0; step < steps; step++) {
    heading += (Math.random() - 0.5) * 0.7;
    x += Math.cos(heading) * (length / steps);
    y += Math.sin(heading) * (length / steps);
    points.push([x, y]);
  }

  return points;
};

/**
 * Draws a crack on a square canvas: rays splitting out from its middle, some branching, and a
 * broken ring round it. On paint each line is dark with a pale edge beside it; on `glass` each is
 * bright, haloed and starred white at its middle, so it shows on a dark screen.
 */
const drawCrack = (size: number, glass: boolean) => {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  if (context === null) return canvas;

  const middle: readonly [number, number] = [size / 2, size / 2];
  const lines: Array<ReadonlyArray<readonly [number, number]>> = [];
  const rays = 7 + Math.floor(Math.random() * 3);

  for (let ray = 0; ray < rays; ray++) {
    const angle = (ray / rays) * Math.PI * 2 + Math.random() * 0.5;
    const line = jagged(middle, angle, size * (0.3 + Math.random() * 0.17), 6);
    lines.push(line);
    const fork = line[3];
    if (fork !== undefined && Math.random() < 0.6)
      lines.push(jagged(fork, angle + (Math.random() < 0.5 ? -0.7 : 0.7), size * 0.16, 3));
  }

  const ring = size * 0.14;

  for (let arc = 0; arc < 5; arc++) {
    const start = (arc / 5) * Math.PI * 2 + Math.random() * 0.4;
    const points: Array<readonly [number, number]> = [];

    for (let step = 0; step <= 4; step++) {
      const angle = start + step * 0.22;
      const reach = ring * (0.9 + Math.random() * 0.25);
      points.push([middle[0] + Math.cos(angle) * reach, middle[1] + Math.sin(angle) * reach]);
    }

    lines.push(points);
  }

  const stroke = (color: string, width: number, nudge: number) => {
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineJoin = 'round';
    context.lineCap = 'round';

    for (const line of lines) {
      context.beginPath();
      line.forEach(([x, y], index) => {
        if (index === 0) context.moveTo(x + nudge, y + nudge);
        else context.lineTo(x + nudge, y + nudge);
      });
      context.stroke();
    }
  };

  if (glass) {
    stroke('rgba(200, 225, 255, 0.3)', size / 40, 0);
    stroke('rgba(255, 255, 255, 0.95)', size / 110, 0);
  } else {
    stroke('rgba(255, 255, 255, 0.75)', size / 110, size / 160);
    stroke('rgba(10, 12, 16, 0.92)', size / 80, 0);
  }

  context.fillStyle = glass ? 'rgba(255, 255, 255, 0.9)' : 'rgba(10, 12, 16, 0.85)';
  context.beginPath();
  context.arc(middle[0], middle[1], size / 40, 0, Math.PI * 2);
  context.fill();

  return canvas;
};

/** The crack drawings, on paint or on glass, a few of each so cracks side by side differ, made once and shared. */
const drawingsOf = (anisotropy: number, glass: boolean) =>
  [0, 1, 2].map(() => {
    const texture = new CanvasTexture(drawCrack(256, glass));
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = anisotropy;

    return texture;
  });

/** Opens the hammer's cracks, drawn with up to `anisotropy` filtering. */
export const cracksOf = (anisotropy: number): Cracks => {
  const drawings = { paint: drawingsOf(anisotropy, false), glass: drawingsOf(anisotropy, true) };
  const shown: Array<{ parts: ReadonlyArray<Mesh>; material: MeshBasicMaterial; age: number }> = [];
  const forward = new Vector3(0, 0, 1);
  const turn = new Quaternion();
  const spin = new Quaternion();
  const unworld = new Matrix4();

  const drop = (index: number) => {
    const [crack] = shown.splice(index, 1);
    if (crack === undefined) return;

    crack.parts.forEach((part) => {
      part.removeFromParent();
      part.geometry.dispose();
    });
    crack.material.dispose();
  };

  return {
    add: (meshes, at, normal, size, depth, glass) => {
      turn.setFromUnitVectors(forward, normal.clone().normalize());
      spin.setFromAxisAngle(forward, Math.random() * Math.PI * 2);
      const orientation = new Euler().setFromQuaternion(turn.multiply(spin));
      const box = new Vector3(size, size, depth);
      const material = new MeshBasicMaterial({
        map: (glass ? drawings.glass : drawings.paint)[Math.floor(Math.random() * 3)] ?? null,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      });
      const parts: Array<Mesh> = [];

      for (const mesh of meshes) {
        mesh.updateMatrixWorld(true);
        const geometry = new DecalGeometry(mesh, at, orientation, box);

        if ((geometry.getAttribute('position')?.count ?? 0) === 0) {
          geometry.dispose();
          continue;
        }

        geometry.applyMatrix4(unworld.copy(mesh.matrixWorld).invert());
        const part = new Mesh(geometry, material);
        part.renderOrder = 2;
        mesh.add(part);
        parts.push(part);
      }

      if (parts.length === 0) {
        material.dispose();

        return false;
      }

      shown.push({ parts, material, age: 0 });

      if (shown.length > lasting.most) drop(0);

      return true;
    },
    step: (seconds) => {
      for (let index = shown.length - 1; index >= 0; index--) {
        const crack = shown[index];
        if (crack === undefined) continue;

        crack.age += seconds;
        const left = lasting.seconds - crack.age;
        crack.material.opacity = Math.min(1, Math.max(0, left / lasting.fades));

        if (left <= 0) drop(index);
      }
    },
    dispose: () => {
      while (shown.length > 0) drop(0);
      [...drawings.paint, ...drawings.glass].forEach((texture) => {
        texture.dispose();
      });
    },
  };
};
