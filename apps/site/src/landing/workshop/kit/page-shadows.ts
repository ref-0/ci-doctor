import { CanvasTexture, Mesh, MeshBasicMaterial, PlaneGeometry, type Scene } from 'three';

import { canvasOf } from './drawings';

/**
 * A shadow on the page: how far it spreads, in body widths; how dark it is under something
 * resting; and how high something rises before its shadow has all but faded.
 */
const shade = { spread: 1.3, dark: 0.42, fades: 1.6 } as const;

/**
 * The bench the shadows fall off the ends of: half its width, how far out its edge ramps down to
 * the page, and how high the ground stands at a point across.
 */
export interface BenchEnds {
  readonly halfWidth: number;
  readonly run: number;
  readonly groundAt: (x: number) => number;
}

/**
 * How far something is off the bench, from 0 on its top or the upper half of its ramp to 1 on the
 * page, where no lamp's shadow falls.
 */
const offBench = (bench: BenchEnds, x: number) => {
  const share = (Math.abs(x) - bench.halfWidth - bench.run * 0.3) / (bench.run * 0.7);

  return Math.min(1, Math.max(0, share));
};

interface CastPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

/**
 * Soft round shadows on the page off the bench's ends, where no lamp's shadow reaches, so a robot,
 * a drone or a thing out there stands on the page rather than floating over it. Each frame,
 * `begin`, then `cast` one under each body, wide as its `radius`, which fades and spreads as it
 * rises, and shows only off the bench; `end` hides the ones not cast. One is made, hidden, from the
 * start, so its shader compiles with the rest before the workshop opens.
 */
export const pageShadowsOf = (scene: Scene, bench: BenchEnds) => {
  const { canvas, context } = canvasOf(64, 64);
  const soft = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  soft.addColorStop(0, 'rgba(0,0,0,1)');
  soft.addColorStop(0.5, 'rgba(0,0,0,0.55)');
  soft.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = soft;
  context.fillRect(0, 0, 64, 64);
  const texture = new CanvasTexture(canvas);
  const patch = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const pool: Array<Mesh<PlaneGeometry, MeshBasicMaterial>> = [];
  let used = 0;

  const next = () => {
    const ready = pool[used];
    used += 1;

    if (ready !== undefined) return ready;

    const mesh = new Mesh(
      patch,
      new MeshBasicMaterial({
        color: '#000000',
        map: texture,
        transparent: true,
        depthWrite: false,
      }),
    );
    mesh.renderOrder = 1;
    pool.push(mesh);
    scene.add(mesh);

    return mesh;
  };

  next().visible = false;
  used = 0;

  return {
    begin: () => {
      used = 0;
    },
    cast: (at: CastPoint, radius: number) => {
      const off = offBench(bench, at.x);
      if (off === 0) return;

      const ground = bench.groundAt(at.x);
      const above = Math.max(0, at.y - ground - radius);
      const mesh = next();
      mesh.visible = true;
      mesh.position.set(at.x, ground + 0.004, at.z);
      mesh.scale.setScalar(radius * 2 * shade.spread * (1 + above * 0.25));
      mesh.material.opacity = shade.dark * off * Math.max(0.15, 1 - above / shade.fades);
    },
    end: () => {
      pool.slice(used).forEach((mesh) => {
        mesh.visible = false;
      });
    },
  };
};
