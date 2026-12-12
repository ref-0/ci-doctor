# CI Doctor film

Bring the Three.js models into the 99.1-second edit directly from the [workshop](../../apps/site/src/landing/workshop/). [The drone rig](drones.ts) handles the three characters and their timing. The film supplies its camera, world-space flight path, lighting, costume changes, captions and audio. The renderer can request any frame independently.

## Connect the native scene

1. Install the workspace from the repo root with `pnpm install --frozen-lockfile`. Use the same Three.js instance for the film and the workshop. The version is pinned in [the workspace catalog](../../pnpm-workspace.yaml).
2. In the film's browser stage, load the site tokens and fonts, wait for `document.fonts.ready`, and get the palette with [`inksOf(host)`](../../apps/site/src/landing/workshop/kit/inks.ts). Keep the [AVIF sheet](../../apps/site/src/landing/workshop/kit/grain.avif) in the asset graph. Its nine finishes include the bump and roughness for brushed metal, enamel and linen.
3. In the existing scene setup, build one shared set of materials and attach one rig to the old drone's flight path. Replace the old mesh, rotors, skids and gripper. Let the camera and foreground pillars provide the original occlusion.

```ts
// With imports relative to tools/film.
import { materialsOf } from '../../apps/site/src/landing/workshop/kit/parts';
import { loadGrain, surfacesOf } from '../../apps/site/src/landing/workshop/kit/surfaces';
import { filmDrones } from './drones';

const sheet = await loadGrain();
if (!sheet) throw new Error('The film needs the workshop texture sheet');
const finishes = surfacesOf(sheet, renderer.capabilities.getMaxAnisotropy());
const materials = materialsOf(inks, finishes);
const fleet = filmDrones(materials, inks.primary);
flightPath.add(fleet.group);
```

Call `fleet.at(frame)` with an absolute, zero-based frame at 30 fps. Inside a Remotion sequence, include the sequence offset. The result is `null` outside the flight. While active it contains the character's `kind`, the live `model`, and two weights in the range 0–1. Apply the weights relative to the authored position each frame.

```ts
const actor = fleet.at(frame);
fleet.group.position.set(0, 0, 0);
if (actor) {
  fleet.group.position.y = actor.rise * clearance - actor.dip * inspectionDepth;
}
```

Set `clearance` and `inspectionDepth` in the parent’s units. At 1080p, start with about 180 pixels of lift above the whiteboard and 60 pixels of dip toward the terminal. The hull diameter is 0.36 units. The full fan span is about 0.74 units. The rig already drives the [clamshells, fan hinges, lids and optic](../../apps/site/src/landing/workshop/models/drone-model.ts). Anchor anything being carried to `actor.model.bay.tool` after posing. Check the tool's world transform when a character banks.

## Shot cues

| Global frames | Character and action                                                                                            | Check in motion                                                                                         |
| ------------- | --------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1067–1582     | Zip, the gold courier, enters beside the golf bag and follows the doctor into the library.                      | The graduation cap change at 1118, the envelope flag under the top edge and the pullback around 1450.   |
| 1583–1859     | Pip, the teal scanner, emerges behind a column, dips to inspect the terminal, then rises as the score improves. | The green visor at 1615, the command and 58 / 100, and a clear view of 58 → 94.                         |
| 1860–2300     | Iris, the orange camera, appears behind the next column, photographs the runners and banks out toward the pool. | The helmet at 1897, shutter closures at 2012, 2061 and 2174, the foreground pillar and the lei at 2244. |

The two handoffs happen under the column wipes. The first and last frames include off-camera travel. Check the surrounding frames with the original depth order and smoke enabled.

## Other assets to update

- **Doctor and cast.** Use the [jointed gloves and palm socket](../../apps/site/src/landing/workshop/models/robot-model.ts) with [the grip poses](../../apps/site/src/landing/workshop/models/motion.ts). Get the extinguisher and broom transforms from the posed handle. Check the cleaning cloth, steering wheel and raised hands in close-up. Preserve the cast's original costumes and expressions. Use the [visor](../../apps/site/src/landing/workshop/models/visor.ts) and [workwear](../../apps/site/src/landing/workshop/models/workwear.ts) details on the matching characters.
- **Fire and vehicle.** Bring over the [fire, extinguisher and foam](../../apps/site/src/landing/workshop/models/hazards-model.ts). Keep the golf cart silhouette and animate its wheels using distance traveled. Match the [hauler's](../../apps/site/src/landing/workshop/models/hauler-model.ts) enamel, metal rails, rubber, dash and trim. Use [linked track pads](../../apps/site/src/landing/workshop/models/tracks.ts) on the tracked actor.
- **Library.** Feed the current [14 skill names and icons](../../apps/site/src/landing/skills.ts) to [the bookcase](../../apps/site/src/landing/workshop/models/shelf-model.ts). Decode the icon images before constructing the covers so each foil ring has its mark. Check the LED ticker and both rows of books.
- **Sets.** Use the [room finishes](../../apps/site/src/landing/workshop/models/room-model.ts), [light fixtures](../../apps/site/src/landing/workshop/models/lamps-model.ts) and [pool details](../../apps/site/src/landing/workshop/models/pool-model.ts) where the set matches. Keep the film's camera moves, warm firelight and pool sunset.

## Verification

Run from the root.

```sh
pnpm exec vp check tools/film
pnpm exec vp test run --root tools/film
pnpm exec vp test run apps/site/src/landing/workshop/models/drone-model.test.ts
```

Render a new master alongside the original. Verify 2,973 frames at 1920 × 1080 and 30 fps, 99.100 seconds and the existing 48 kHz stereo mix. Compare the caption timings and ending against the polished master. Decode the entire result and scrub the doorway wipes, grips, score reveal and pool entrance at full size.
