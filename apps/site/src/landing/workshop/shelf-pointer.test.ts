// @vitest-environment happy-dom
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, Vector3 } from 'three';
import { expect, it, onTestFinished, vi } from 'vite-plus/test';

import { flightAt } from './models/drones';
import { shelfPointer } from './shelf-pointer';

// A single pickable drone is enough to exercise the real ray, drag and event listeners.
const drag = () => {
  const noop = () => undefined;
  const host = document.createElement('div');
  document.body.appendChild(host);
  host.getBoundingClientRect = () => new DOMRect(0, 0, 800, 400);
  host.setPointerCapture = noop;
  host.hasPointerCapture = () => false;
  const hint = document.createElement('div');
  const camera = new PerspectiveCamera(26, 2, 0.1, 20);
  camera.position.z = 5;
  camera.updateMatrixWorld();
  const group = new Group();
  const paint = new MeshStandardMaterial();
  group.add(new Mesh(new BoxGeometry(), paint));
  const release = vi.fn<(velocity: Vector3, aim?: Vector3) => void>();
  const pointer = shelfPointer(
    {
      host,
      labels: [],
      skills: [],
      still: false,
      hint: {
        host: hint,
        words: hint,
        arms: hint,
        ring: document.createElementNS('http://www.w3.org/2000/svg', 'svg'),
      },
      tip: { host, title: host, detail: host },
      bubble: { host, spoken: host, unspoken: host },
      onFocus: noop,
      onSound: noop,
      onRadio: noop,
      onProgress: noop,
    },
    camera,
    { group: new Group(), books: [], sign: paint, bulbs: paint, poke: noop },
    { keepers: [], cast: [], models: [], pose: noop },
    {
      group,
      flight: flightAt(new Vector3()),
      release,
      snap: noop,
      pose: noop,
      grasp: noop,
      toggleArms: noop,
      armAction: 'Extend arms',
    },
    () => null,
    noop,
    () => false,
    noop,
  );

  const send = (target: HTMLElement, type: string, time: number, x: number) => {
    const event = new PointerEvent(type, {
      bubbles: type !== 'pointercancel',
      pointerId: 1,
      isPrimary: true,
      clientX: x,
      clientY: 200,
    });
    Object.defineProperty(event, 'timeStamp', { value: time });
    target.dispatchEvent(event);
  };

  onTestFinished(() => {
    pointer.dispose();
    host.remove();
  });

  send(host, 'pointerdown', 0, 400);
  send(host, 'pointermove', 30, 412);
  send(document.body, 'pointermove', 70, 540);

  return {
    release,
    loseCapture: () => send(host, 'lostpointercapture', 80, 0),
    up: () => send(document.body, 'pointerup', 80, 540),
    cancel: () => send(host, 'pointercancel', 80, 0),
  };
};

it('keeps the last movement through capture loss, ignoring its coordinates and a later pointerup', () => {
  const { release, loseCapture, up } = drag();
  loseCapture();
  expect(release.mock.calls[0]?.[0].x).toBeGreaterThan(9);
  up();
  expect(release).toHaveBeenCalledOnce();
});

it('follows the drag when the final move and release land outside the shelf', () => {
  const { release, up } = drag();
  up();
  expect(release.mock.calls[0]?.[0].x).toBeGreaterThan(9);
});

it.each(['pointercancel', 'blur'])('drops gently on %s even when capture loss follows', (type) => {
  const { release, cancel, loseCapture } = drag();
  if (type === 'blur') window.dispatchEvent(new Event('blur'));
  else cancel();
  loseCapture();
  expect(release).toHaveBeenCalledExactlyOnceWith(new Vector3(), undefined);
});
