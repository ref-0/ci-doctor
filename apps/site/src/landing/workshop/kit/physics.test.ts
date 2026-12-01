import { describe, expect, it } from 'vite-plus/test';

import { type Block, type Body, resting, stepBodiesOn } from './physics';

/** A flat floor 52 across and 9.6 deep, its rim 0.14 wide. */
const stepBodies = stepBodiesOn({ halfWidth: 26, halfDepth: 4.8, rim: 0.14, groundAt: () => 0 });

const ballAt = (x: number, y: number, z: number): Body => ({
  position: { x, y, z },
  velocity: { x: 0, y: 0, z: 0 },
  radius: 0.2,
  mass: 1,
  bounce: 0.4,
  free: true,
  grounded: false,
  perched: 0,
});

const run = (bodies: ReadonlyArray<Body>, blocks: ReadonlyArray<Block>, seconds: number) => {
  const hits = [];

  for (let step = 0; step < seconds * 120; step++)
    hits.push(...stepBodies(bodies, blocks, 1 / 120));

  return hits;
};

describe('things falling and knocking', () => {
  it('drops a ball onto the bench, where it comes to rest at its radius', () => {
    const ball = ballAt(0, 2, 0);
    const hits = run([ball], [], 3);

    expect(hits.length).toBeGreaterThan(0);
    expect(ball.position.y).toBeCloseTo(0.2, 2);
    expect(resting(ball)).toBe(true);
  });

  it('lands a ball dropped on a block on its top', () => {
    const block: Block = { x: 0, z: 0, halfWidth: 0.5, halfDepth: 0.5, turn: 0.3, top: 0.4 };
    const ball = ballAt(0, 2, 0);
    run([ball], [block], 3);

    expect(ball.position.y).toBeCloseTo(0.6, 1);
  });

  it('bounces a ball thrown at a block back off its side', () => {
    const block: Block = { x: 1, z: 0, halfWidth: 0.3, halfDepth: 1, turn: 0, top: 1 };
    const ball = ballAt(0, 0.2, 0);
    ball.velocity.x = 4;
    run([ball], [block], 1);

    expect(ball.position.x).toBeLessThan(0.7);
  });

  it('pushes a resting ball out of the way of one that isn’t free', () => {
    const pusher = { ...ballAt(0, 0.2, 0), free: false };
    const ball = ballAt(0.3, 0.2, 0);
    run([pusher, ball], [], 0.5);

    expect(pusher.position.x).toBe(0);
    expect(ball.position.x).toBeGreaterThan(0.39);
  });
});
