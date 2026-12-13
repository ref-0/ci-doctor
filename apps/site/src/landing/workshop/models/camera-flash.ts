import { type Object3D, PointLight, type Scene, Sprite, SpriteMaterial } from 'three';

import { canvasOf, textureOf } from '../kit/drawings';
import type { Spot } from '../kit/physics';

/** The same flash reaches both sets of workers. Those directly under it see stars. */
export const photoReaction = (from: Spot, at: Spot) => {
  const distance = Math.hypot(at.x - from.x, at.z - from.z);

  return distance < 1.4 ? 'knock' : distance < 5 ? 'pose' : null;
};

/** The camera opens its lower bay before the light peaks. Keep the flare and
 * the light it casts on the subject together, even as the drone banks. */
export const cameraFlash = (scene: Scene) => {
  const { canvas, context } = canvasOf(128, 128);
  context.translate(64, 64);
  const glow = context.createRadialGradient(0, 0, 0, 0, 0, 64);
  glow.addColorStop(0, '#ffffff');
  glow.addColorStop(0.1, '#f6fdff');
  glow.addColorStop(0.2, '#98d6ffda');
  glow.addColorStop(0.34, '#539ae889');
  glow.addColorStop(0.6, '#28539330');
  glow.addColorStop(0.84, '#153a660c');
  glow.addColorStop(1, '#0a214200');
  context.fillStyle = glow;
  context.fillRect(-64, -64, 128, 128);
  const glint = context.createRadialGradient(0, 0, 0, 0, 0, 56);
  glint.addColorStop(0, '#fff');
  glint.addColorStop(0.56, '#def7ff');
  glint.addColorStop(1, '#8dccff00');
  context.fillStyle = glint;
  context.rotate(0.15);

  for (let i = 0; i < 8; i++) {
    context.beginPath();
    context.moveTo(-4, 0);
    context.lineTo(0, i % 2 ? 26 : 56);
    context.lineTo(4, 0);
    context.fill();
    context.rotate(Math.PI / 4);
  }

  const flare = new Sprite(
    new SpriteMaterial({ map: textureOf(canvas, 1), depthWrite: false, toneMapped: false }),
  );
  flare.material.color.setScalar(2);
  flare.visible = false;
  flare.renderOrder = 5;
  flare.raycast = () => undefined;
  const light = new PointLight('#dcf5ff', 0, 2.4, 1.6);
  scene.add(flare, light);

  return (lens: Object3D, remaining: number) => {
    const amount = Math.min(1, (1 - remaining) * 5) * Math.min(1, remaining * 1.3) ** 2;
    flare.visible = amount > 0;
    light.intensity = amount * 1.65;

    if (!flare.visible) return;

    lens.getWorldPosition(flare.position);
    flare.position.y -= 0.026;
    light.position.copy(flare.position);
    flare.scale.setScalar(0.48 + (1 - remaining) * 0.52);
    flare.material.opacity = amount;
  };
};
