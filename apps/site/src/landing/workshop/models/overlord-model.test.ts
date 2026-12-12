import { Group, PlaneGeometry, Raycaster, Vector3 } from 'three';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';

import { overlordOf } from './overlord-model';

const light = { strength: 1, red: 0, lit: true };

const projection = () => {
  // Keep the actual rig, mesh and lettering timeline. Only the canvas needs the browser.
  let caption = '';
  const noop = () => undefined;
  vi.stubGlobal('document', {
    createElement: () => {
      const canvas = {
        getContext: () => ({
          canvas,
          createLinearGradient: () => ({ addColorStop: noop }),
          fillRect: noop,
          fillText: (line: string) => {
            caption = line;
          },
          measureText: () => ({ width: 100 }),
          clearRect: noop,
          beginPath: noop,
          roundRect: noop,
          fill: noop,
          stroke: noop,
        }),
      };

      return canvas;
    },
  });
  const model = overlordOf(
    {
      primary: '#42a8ff',
      conflict: '#fe4356',
      active: '#2856de',
      done: '#24b374',
      attention: '#c27015',
      merged: '#732ab2',
      sans: 'sans-serif',
      mono: 'monospace',
    },
    1,
    new PlaneGeometry(0.72, 0.08),
  );
  const stage = new Group();
  stage.add(model.figure, model.words);
  stage.rotation.set(-0.38, -0.47, 0);
  stage.position.set(0.4, 0.58, 1.4);
  stage.scale.setScalar(1.25);
  model.animate(0, 0, light);
  const still = () => model.animate(0, 0, light);

  return { ...model, stage, still, text: () => caption };
};

afterEach(() => vi.unstubAllGlobals());

describe('the console projection', () => {
  it('picks the moving face and crown in world space, including at full size', () => {
    const { stage, overlord, figure, still } = projection();
    const hit = (x: number, y: number, far = 9) => {
      const start = stage.localToWorld(new Vector3(x, y, 3));
      const end = stage.localToWorld(new Vector3(x, y, 0));

      return new Raycaster(start, end.sub(start).normalize(), 0, far).intersectObject(figure);
    };

    for (const act of ['idle', 'roar'] as const) {
      overlord.act(act);
      still();
      const size = overlord.scale();
      expect(hit(0, 0.44 * size)).toHaveLength(1);
      expect(hit(0, 0.62 * size)).toHaveLength(1);
      expect(hit(0, 0.44 * size, 1)).toHaveLength(0);
      expect(hit(0.43 * size, 0.62 * size)).toHaveLength(0);
    }

    expect(overlord.scale()).toBeGreaterThan(3);
  });

  it('answers consecutive taps with complete captions in reduced motion, deferring to the story', () => {
    const { overlord, poke, still, text } = projection();
    overlord.look(new Vector3(0, 1, 4));
    overlord.say('A WORKER IS HERE.');
    poke();
    still();
    expect(text()).toBe('A WORKER IS HERE.');
    overlord.look(null);

    for (const line of [
      'YOU. SHOW ME THE TESTS.',
      'MWAHAHA!',
      'HANDS OFF THE CROWN!',
      'FINE. ONE MORE RETRY.',
      'YOU. SHOW ME THE TESTS.',
    ]) {
      poke();
      still();
      expect(text()).toBe(line);
      expect(overlord.typed()).toBe(line.length);
    }
  });

  it('does not restore the projection or its captions when the empty console is tapped', () => {
    const { overlord, poke, still, words, figure } = projection();
    const hold = { struggle: 1, change: 1, code: 1, burst: 0.1 };
    overlord.possess(hold);
    poke();
    still();
    expect(words.visible).toBe(false);
    expect(figure.visible).toBe(true);
    overlord.possess({ ...hold, burst: 1 });
    overlord.possess(null);
    poke();
    still();
    expect(overlord.away()).toBe(true);
    expect(figure.visible).toBe(false);
    expect(words.visible).toBe(false);
  });
});
