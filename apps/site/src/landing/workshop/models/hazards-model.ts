import {
  AdditiveBlending,
  CircleGeometry,
  Color,
  DoubleSide,
  Euler,
  type Group,
  InstancedMesh,
  MeshPhysicalMaterial,
  MeshDepthMaterial,
  MeshStandardMaterial,
  NormalBlending,
  Object3D,
  PlaneGeometry,
  PointLight,
  SphereGeometry,
  SpotLight,
  Sprite,
  SpriteMaterial,
  type Texture,
  Vector3,
} from 'three';

import { canvasOf, printGrain, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import {
  bake,
  ball,
  beamLightOf,
  beamOf,
  box,
  cable,
  cylinder,
  groupOf,
  type Materials,
  part,
  ring,
  rounded,
  shine,
  spring,
  twinOf,
} from '../kit/parts';
import { emit, owedOf, plant, poolOf, puffOf, stepPool } from '../kit/sprites';

/** A flame's tongue: a teardrop, white-hot at its foot and orange to its tip, gone at its edges. */
const tongueOf = (anisotropy: number) => {
  const { canvas, context } = canvasOf(64, 128);
  const heat = context.createLinearGradient(0, 128, 0, 0);
  heat.addColorStop(0, 'rgba(255,250,220,1)');
  heat.addColorStop(0.3, 'rgba(255,196,80,0.95)');
  heat.addColorStop(0.7, 'rgba(255,96,24,0.6)');
  heat.addColorStop(1, 'rgba(255,60,10,0)');
  context.fillStyle = heat;
  context.beginPath();
  context.moveTo(32, 2);
  context.bezierCurveTo(48, 40, 62, 80, 50, 110);
  context.quadraticCurveTo(32, 128, 14, 110);
  context.bezierCurveTo(2, 80, 16, 40, 32, 2);
  context.fill();

  return textureOf(canvas, anisotropy);
};

/** Draws a banknote over a 256 by 128 canvas: green paper, a darker border, the "$" in an oval, its value in the corners, and a paper band round its middle. */
const drawBill = (context: CanvasRenderingContext2D) => {
  context.fillStyle = '#6fae5c';
  context.fillRect(0, 0, 256, 128);
  context.strokeStyle = '#2d5e2a';
  context.lineWidth = 8;
  context.strokeRect(8, 8, 240, 112);
  context.fillStyle = '#9fd08c';
  context.beginPath();
  context.ellipse(128, 64, 40, 34, 0, 0, Math.PI * 2);
  context.fill();
  context.fillStyle = '#2f5a2c';
  context.font = '700 52px sans-serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText('$', 128, 66);
  context.font = '700 22px sans-serif';
  context.fillText('100', 40, 34);
  context.fillText('100', 216, 96);
  context.fillStyle = '#e9d9a0';
  context.fillRect(112, 0, 32, 128);
};

/** A banknote, drawn once for every bundle. */
const billOf = (materials: Materials, anisotropy: number) => {
  const { canvas, context } = canvasOf(256, 128);
  drawBill(context);
  printGrain(context, materials.surfaces.paper.map);

  return textureOf(canvas, anisotropy);
};

/** Where a half-burnt banknote's burnt edge runs, down its canvas: ragged, as fire eats paper. */
const burntEdge: ReadonlyArray<readonly [number, number]> = [
  [188, 0],
  [176, 14],
  [196, 30],
  [170, 46],
  [184, 62],
  [162, 78],
  [182, 94],
  [168, 110],
  [190, 128],
];

/**
 * A half-burnt banknote: the bill, scorched brown and then black toward one end, which the fire
 * has eaten away along a ragged edge.
 */
const burntBillOf = (anisotropy: number) => {
  const { canvas, context } = canvasOf(256, 128);
  drawBill(context);
  const scorch = context.createLinearGradient(70, 0, 200, 0);
  scorch.addColorStop(0, 'rgba(70,44,20,0)');
  scorch.addColorStop(0.45, 'rgba(58,36,18,0.85)');
  scorch.addColorStop(0.75, 'rgba(22,18,15,1)');
  scorch.addColorStop(1, 'rgba(12,11,10,1)');
  context.fillStyle = scorch;
  context.fillRect(0, 0, 256, 128);
  context.globalCompositeOperation = 'destination-out';
  context.beginPath();
  burntEdge.forEach(([x, y]) => {
    context.lineTo(x, y);
  });
  context.lineTo(256, 128);
  context.lineTo(256, 0);
  context.closePath();
  context.fill();

  return textureOf(canvas, anisotropy);
};

/** How big the ash's drawings are, in pixels a side. */
const ashSize = 256;

/** Ash: pale grey, clouded with charcoal and paler patches, and flecked. */
const ashOf = (anisotropy: number) => {
  const { canvas, context } = canvasOf(ashSize, ashSize);
  context.fillStyle = '#8f8b85';
  context.fillRect(0, 0, ashSize, ashSize);

  for (let patch = 0; patch < 90; patch++) {
    const [x, y, size] = [
      Math.random() * ashSize,
      Math.random() * ashSize,
      10 + Math.random() * 26,
    ];
    const cloud = context.createRadialGradient(x, y, 0, x, y, size);
    const tone = patch % 3 === 0 ? '46,43,40' : '196,192,185';
    cloud.addColorStop(0, `rgba(${tone},0.5)`);
    cloud.addColorStop(1, `rgba(${tone},0)`);
    context.fillStyle = cloud;
    context.fillRect(x - size, y - size, size * 2, size * 2);
  }

  for (let fleck = 0; fleck < 700; fleck++) {
    const tone = 60 + Math.floor(Math.random() * 150);
    context.fillStyle = `rgba(${tone},${tone - 2},${tone - 6},${0.2 + Math.random() * 0.35})`;
    context.fillRect(Math.random() * ashSize, Math.random() * ashSize, 1.5, 1.5);
  }

  return textureOf(canvas, anisotropy);
};

/** The embers left in ash: a scatter of tiny hot specks on black, for the ash to glow by. */
const embersOf = (anisotropy: number) => {
  const { canvas, context } = canvasOf(ashSize, ashSize);
  context.fillStyle = '#000000';
  context.fillRect(0, 0, ashSize, ashSize);

  for (let ember = 0; ember < 70; ember++) {
    const [x, y, size] = [
      Math.random() * ashSize,
      Math.random() * ashSize,
      0.8 + Math.random() * 1.4,
    ];
    const heat = context.createRadialGradient(x, y, 0, x, y, size * 1.6);
    heat.addColorStop(0, 'rgba(255,190,90,1)');
    heat.addColorStop(0.5, 'rgba(255,96,24,0.7)');
    heat.addColorStop(1, 'rgba(255,60,10,0)');
    context.fillStyle = heat;
    context.fillRect(x - size * 2, y - size * 2, size * 4, size * 4);
  }

  return textureOf(canvas, anisotropy);
};

/**
 * A lump of ash, as its own geometry: a ball of the given radius, lumpy, each lump by its `seed`,
 * and squashed to `flat` of its height, its underside cut off flat to sit on what's under it.
 */
const ashLump = (radius: number, flat: number, seed: number) => {
  const geometry = new SphereGeometry(radius, 20, 14);
  const at = geometry.getAttribute('position');

  for (let index = 0; index < at.count; index++) {
    const [x, y, z] = [at.getX(index), at.getY(index), at.getZ(index)];
    const lumps =
      1 +
      0.2 * Math.sin((x / radius) * 5.1 + seed) * Math.sin((z / radius) * 4.3 + seed * 2.1) +
      0.1 * Math.sin((y / radius) * 7.7 + seed * 3.3 + (x / radius) * 3);
    at.setXYZ(index, x * lumps, Math.max(y, -radius * 0.25) * lumps * flat, z * lumps * 0.9);
  }

  geometry.computeVertexNormals();

  return geometry;
};

/**
 * What the fire leaves on the pile: a heap of ash over its top with drifts down its sides, embers
 * glowing in it, bundles burnt black tumbled in it, half-burnt bills standing in it, and flakes
 * of ash and a burnt bill or two on the floor round its foot. `heap` holds what's on the pile and
 * `fallen` what's on the floor.
 */
const ashesOf = (materials: Materials, bills: Texture, anisotropy: number) => {
  const ash = new MeshStandardMaterial({
    ...materials.surfaces.concrete,
    map: ashOf(anisotropy),
    roughness: 1,
    emissive: new Color(1, 0.42, 0.12),
    emissiveMap: embersOf(anisotropy),
    emissiveIntensity: 0,
  });
  const burnt = new MeshStandardMaterial({
    ...materials.surfaces.paper,
    map: burntBillOf(anisotropy),
    roughness: 0.95,
    alphaTest: 0.5,
    side: DoubleSide,
  });
  const charred = new MeshStandardMaterial({
    ...materials.surfaces.paper,
    map: bills,
    color: '#2b2622',
    roughness: 1,
  });
  const bill = new PlaneGeometry(0.19, 0.085);
  const bundle = rounded(0.2, 0.06, 0.09, 0.008);
  const lumps: ReadonlyArray<readonly [number, number, readonly [number, number, number]]> = [
    [0.2, 0.62, [0, 0.03, 0]],
    [0.13, 0.6, [-0.17, -0.03, 0.08]],
    [0.12, 0.6, [0.18, -0.04, -0.04]],
    [0.1, 0.6, [0.04, -0.05, 0.19]],
    [0.1, 0.6, [-0.05, -0.05, -0.18]],
    [0.09, 0.5, [0.3, -0.2, 0.12]],
    [0.085, 0.5, [-0.32, -0.22, -0.04]],
    [0.075, 0.5, [0.08, -0.2, -0.28]],
    [0.075, 0.5, [-0.12, -0.21, 0.28]],
  ];
  const heap = groupOf([
    ...lumps.map(([radius, flat, at], index) => {
      const lump = part(ashLump(radius, flat, index * 1.7), ash, at);
      lump.castShadow = false;

      return lump;
    }),
    part(bundle, charred, [0.1, 0.1, 0.1], [0.5, 0.7, 0.35]),
    part(bundle, charred, [-0.13, 0.07, 0.02], [-0.3, 2.3, 0.5]),
    part(bundle, charred, [0.02, 0.05, -0.15], [0.2, -0.9, -0.4]),
    part(bundle, charred, [0.24, -0.09, -0.02], [0.7, 0.2, 0.9]),
    part(bundle, charred, [-0.22, -0.1, 0.17], [-0.6, 1.2, -0.7]),
    part(bill, burnt, [0.0, 0.19, 0.04], [-0.35, 0.3, 0.25]),
    part(bill, burnt, [-0.13, 0.14, 0.1], [-0.55, 0.9, -0.5]),
    part(bill, burnt, [0.15, 0.13, 0.12], [-0.6, -0.5, 0.6]),
    part(bill, burnt, [0.06, 0.1, 0.21], [-0.9, 0.1, 1.9]),
    part(bill, burnt, [-0.22, 0.03, 0.2], [-0.8, 0.7, -0.3]),
    part(bill, burnt, [0.28, 0.0, 0.16], [-0.7, -0.6, 0.4]),
    part(bill, burnt, [-0.06, 0.12, -0.14], [-1.4, 2.6, -0.15]),
  ]);
  heap.position.set(0, mound.high - 0.12, 0);
  const fallen = groupOf([
    ...Array.from({ length: 14 }, (_, index) => {
      const angle = index * 2.4 + 0.7;
      const out = 0.62 + (index % 4) * 0.09;
      const flake = part(cylinder(0.02 + (index % 3) * 0.012, 0.03, 0.004, 9), ash, [
        Math.cos(angle) * out,
        0.011,
        Math.sin(angle) * out * 0.85,
      ]);
      flake.castShadow = false;

      return flake;
    }),
    part(bill, burnt, [0.66, 0.014, 0.34], [-Math.PI / 2, 0, 0.6]),
    part(bill, burnt, [-0.7, 0.014, 0.22], [-Math.PI / 2, 0, 2.4]),
    part(bill, burnt, [0.2, 0.014, 0.74], [-Math.PI / 2, 0, -1.1]),
  ]);

  return { ash, heap, fallen };
};

/**
 * The burning pile of money and what the scene changes on it: `burn` sets the fire, from 1,
 * roaring, to 0, out, and moves its flames, sparks and smoke on a frame, and the embers in its
 * ash, which glow on a while after the fire is out; `char` burns the money, from 0, fresh, to 1,
 * burnt through: from its top down, an ash heap and half-burnt bills growing over it.
 */
export interface FireModel {
  readonly group: Group;
  readonly burn: (level: number, time: number, seconds: number) => void;
  readonly char: (amount: number) => void;
}

/** Where the fire's tongues stand on the pile, and how tall each is at full roar. */
const tongues: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 0.62, 0, 1.05],
  [-0.22, 0.52, 0.1, 0.78],
  [0.24, 0.5, -0.06, 0.84],
  [0.08, 0.56, 0.2, 0.66],
  [-0.1, 0.54, -0.2, 0.72],
  [0.38, 0.3, 0.16, 0.52],
  [-0.4, 0.28, -0.08, 0.56],
  [0.18, 0.36, -0.3, 0.48],
  [-0.28, 0.34, 0.28, 0.5],
  [0.44, 0.18, -0.22, 0.4],
  [-0.48, 0.16, 0.18, 0.4],
];

/**
 * How the money burns: how burnt, from 0 to 1, it is when its top is black and the ash heap full
 * grown, and how long the embers in the ash glow on once the fire is out, in seconds.
 */
const burning = { ashAt: 0.18, embers: 16 } as const;

/** The pile's size: how far its foot reaches across and deep from its middle, how tall its mound stands, and how many layers of bundles build it. */
const mound = { across: 0.48, deep: 0.38, high: 0.72, layers: 12 } as const;

/**
 * Where each bundle of bills lies in the mound, as its middle and its turn: ring after ring, each
 * layer narrower than the one under it, the bundles thinned toward the top and laid at odd angles,
 * as cash heaped in a hurry lies.
 */
const bundlesOf = () =>
  Array.from({ length: mound.layers }, (_, layer) => {
    const left = 1 - layer / mound.layers;
    const count = Math.max(1, Math.round(20 * left ** 1.5));
    const y = 0.03 + (layer * (mound.high - 0.06)) / mound.layers;

    return Array.from({ length: count }, (_, index) => {
      const angle = (index / count) * Math.PI * 2 + layer * 0.9;
      const out = count === 1 ? 0 : left ** 0.8 * (0.62 + 0.38 * (((index * 7 + layer) % 5) / 4));

      return {
        at: new Vector3(
          Math.cos(angle) * out * mound.across,
          y,
          Math.sin(angle) * out * mound.deep,
        ),
        turn: new Euler(((index % 3) - 1) * 0.1, angle * 1.7, ((index % 2) - 0.5) * 0.14),
      };
    });
  }).flat();

/**
 * A big messy mound of cash on fire, about 1 across and 0.75 tall, its middle on the floor at the
 * origin, on a wide scorch mark: banded bundles of green bills heaped in rings, loose bills fanned
 * against it, gold coins spilled round its foot; on it, tall tongues of flame licking up, sparks
 * rising, thick dark smoke rolling off, and an orange light that flickers with the fire. When the
 * fire dies, the smoke keeps on a few seconds, paler, and fades, and what burned stays burnt: the
 * top of the mound black under a heap of ash, half-burnt bills in it, embers dying in the ash.
 */
export const moneyFireModel = (materials: Materials, anisotropy: number): FireModel => {
  const bills = billOf(materials, anisotropy);
  const paper = new MeshStandardMaterial({
    ...materials.surfaces.paper,
    map: bills,
    roughness: 0.94,
    emissive: new Color(1, 0.3, 0.08),
    emissiveIntensity: 0,
  });
  const gold = new MeshStandardMaterial({
    ...materials.surfaces.brushed,
    color: '#d8a93a',
    metalness: 0.94,
    roughness: 0.4,
  });
  const [fresh, burnt, goldFresh, goldBurnt] = [
    new Color('#ffffff'),
    new Color('#3b3833'),
    new Color('#d8a93a'),
    new Color('#5c4a2a'),
  ];
  const laid = bundlesOf();
  const bundles = new InstancedMesh(rounded(0.2, 0.06, 0.09, 0.008), twinOf(paper), laid.length);
  bundles.customDepthMaterial = new MeshDepthMaterial();
  const place = new Object3D();
  laid.forEach(({ at, turn }, index) => {
    place.position.copy(at);
    place.rotation.copy(turn);
    place.updateMatrix();
    bundles.setMatrixAt(index, place.matrix);
    bundles.setColorAt(index, fresh);
  });
  bundles.castShadow = true;
  bundles.receiveShadow = true;
  const loose = Array.from({ length: 12 }, (_, index) => {
    const angle = (index / 12) * Math.PI * 2 + 0.4;

    return part(
      rounded(0.19, 0.004, 0.085, 0.002),
      paper,
      [Math.cos(angle) * 0.55, 0.08 + (index % 3) * 0.06, Math.sin(angle) * 0.45],
      [0.5 + (index % 2) * 0.3, -angle, 0.7 - (index % 3) * 0.25],
    );
  });
  const coins = Array.from({ length: 16 }, (_, index) => {
    const angle = index * 2.4;
    const out = 0.56 + (index % 3) * 0.07;

    return part(
      cylinder(0.035, 0.035, 0.01, 18),
      gold,
      [Math.cos(angle) * out, 0.006 + (index % 2) * 0.01, Math.sin(angle) * out * 0.85],
      [(index % 3) * 0.2, 0, (index % 2) * 0.25],
    );
  });

  const tongueMap = tongueOf(anisotropy);
  const flames = poolOf(tongues.length, tongueMap, AdditiveBlending, new Color(2.4, 1.5, 0.8), {
    foot: [0.5, 0.06],
    order: 7,
  });
  const rooted = new Vector3();
  tongues.forEach(([x, y, z], index) => {
    plant(flames, index, rooted.set(x, y, z));
  });
  const puff = puffOf(anisotropy);
  const licks = poolOf(22, tongueMap, AdditiveBlending, new Color(2.2, 1.2, 0.5));
  const sparks = poolOf(34, puff, AdditiveBlending, new Color(3, 1.4, 0.4));
  const smoke = poolOf(22, puff, NormalBlending, new Color('#2b2724'));
  const glow = new PointLight('#ff8a3a', 0, 5, 1.6);
  glow.position.set(0, 0.95, 0);

  const ashes = ashesOf(materials, bills, anisotropy);
  ashes.heap.visible = false;
  ashes.fallen.visible = false;

  const group = groupOf([
    part(cylinder(0.78, 0.8, 0.008, 40), materials.rubber, [0, 0.004, 0]),
    bundles,
    ...loose,
    ...coins,
    ashes.heap,
    ashes.fallen,
    flames.anchor,
    licks.anchor,
    sparks.anchor,
    smoke.anchor,
    glow,
  ]);
  bake(group, [ashes.heap, ashes.fallen]);
  bake(ashes.heap);
  bake(ashes.fallen);
  const [from, velocity, tint] = [new Vector3(), new Vector3(), new Color()];
  let [smoulder, embers, charred, ashen] = [0, 0, -1, 0];

  return {
    group,
    burn: (level, time, seconds) => {
      const flicker = 0.75 + 0.15 * Math.sin(time * 17) + 0.1 * Math.sin(time * 41 + 1.3);
      glow.intensity = level * 4.2 * flicker;
      paper.emissiveIntensity = level * (0.18 + 0.08 * Math.sin(time * 9));
      flames.puffs.forEach((flame, index) => {
        const [, , , tall] = tongues[index] ?? [0, 0, 0, 0];
        const sway = Math.sin(time * 9 + index * 1.9) * 0.12 + Math.sin(time * 23 + index) * 0.06;
        flame.shown = level > 0.02;
        flame.scale.set(tall * 0.42 * level * (1 - sway * 0.5), tall * level * (1 + sway));
        flame.opacity = Math.min(1, level * 1.4);
        flame.turn = sway * 0.4;
      });

      for (let count = owedOf(licks, level * 34, seconds); count > 0; count--) {
        const angle = Math.random() * Math.PI * 2;
        from.set(Math.cos(angle) * 0.3, 0.4 + Math.random() * 0.2, Math.sin(angle) * 0.24);
        velocity.set((Math.random() - 0.5) * 0.25, 1.1 + Math.random() * 0.6, 0);
        emit(licks, from, velocity, 0.4 + Math.random() * 0.25);
      }

      for (let count = owedOf(sparks, level * 26, seconds); count > 0; count--) {
        from.set((Math.random() - 0.5) * 0.6, 0.55, (Math.random() - 0.5) * 0.45);
        velocity.set(
          (Math.random() - 0.5) * 0.7,
          1 + Math.random() * 1.2,
          (Math.random() - 0.5) * 0.5,
        );
        emit(sparks, from, velocity, 1 + Math.random() * 1.1);
      }

      smoulder = Math.max(level, smoulder - seconds / 4);
      embers = level > 0 ? 1 : Math.max(0, embers - seconds / burning.embers);
      ashes.ash.emissiveIntensity = ashen * embers * (1.5 + 0.5 * Math.sin(time * 2.6));

      for (let count = owedOf(smoke, smoulder * 9, seconds); count > 0; count--) {
        from.set(
          (Math.random() - 0.5) * 0.45,
          1.05 + Math.random() * 0.2,
          (Math.random() - 0.5) * 0.3,
        );
        velocity.set(
          0.1 + Math.random() * 0.12,
          0.45 + Math.random() * 0.25,
          (Math.random() - 0.5) * 0.12,
        );
        const puffed = emit(smoke, from, velocity, 2.4 + Math.random() * 1.3);
        const pale = 1 - level;
        puffed?.color.setRGB(0.17 + pale * 0.55, 0.15 + pale * 0.55, 0.14 + pale * 0.54);
      }

      stepPool(licks, seconds, 1.5, 0.6, (lick, gone) => {
        lick.scale.set(0.17 * (1 - gone), 0.34 * (1 - gone * 0.5));
        lick.opacity = (1 - gone) * 0.8;
      });
      stepPool(sparks, seconds, 0.8, 0.3, (spark, gone) => {
        spark.scale.setScalar(0.04 * (1 - gone * 0.6));
        spark.opacity = (1 - gone) * (0.6 + 0.4 * Math.sin(gone * 40));
      });
      stepPool(smoke, seconds, 0.4, 0.05, (wisp, gone) => {
        wisp.scale.setScalar(0.34 + gone * 1.1);
        wisp.opacity = 0.5 * Math.min(1, gone * 6) * (1 - gone);
      });
    },
    char: (amount) => {
      if (amount === charred) return;

      charred = amount;
      ashen = Math.min(1, amount / burning.ashAt);
      const deep = Math.max(0, amount - burning.ashAt) / (1 - burning.ashAt);
      laid.forEach(({ at }, index) => {
        const under = 1 - at.y / mound.high;
        const share = Math.max(0, Math.min(1, (ashen * 1.6 + deep * 0.9 - under * 1.5) * 2));
        bundles.setColorAt(index, tint.lerpColors(fresh, burnt, share));
      });

      if (bundles.instanceColor !== null) bundles.instanceColor.needsUpdate = true;

      paper.color.lerpColors(fresh, burnt, deep * 0.8);
      gold.color.lerpColors(goldFresh, goldBurnt, amount * 0.7);
      ashes.heap.visible = ashen > 0;
      ashes.fallen.visible = ashen > 0;
      ashes.heap.scale.setScalar(0.35 + 0.65 * ashen);
      ashes.fallen.scale.set(0.6 + 0.4 * ashen, 1, 0.6 + 0.4 * ashen);
    },
  };
};

/** Where an extinguisher's spray comes out, in its own space: from its horn, pointing along +z. */
export const nozzleTip = new Vector3(0, 0.17, 0.17);

/**
 * A red fire extinguisher, about 0.34 tall, its origin in the middle of its body, which runs from
 * y -0.135 to 0.135, built as a robot's pressure cell: a glossy red canister with graphite end
 * caps and machined aluminium bands, a charge window glowing green down its front, a domed top, a
 * steel valve block with a carbon carry handle and squeeze lever, a lit gauge on the front, and a
 * cable-wrapped hose looping forward to a graphite horn with an edge-lit tip pointing along +z.
 */
export const extinguisherModel = (materials: Materials) => {
  const red = new MeshPhysicalMaterial({
    ...materials.surfaces.enamel,
    color: '#d72821',
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.12,
  });

  return groupOf([
    part(cylinder(0.055, 0.055, 0.25, 32), red, [0, -0.01, 0]),
    part(ball(0.055), red, [0, 0.115, 0]),
    part(cylinder(0.058, 0.058, 0.026, 32), materials.graphite, [0, -0.124, 0]),
    part(cylinder(0.056, 0.056, 0.008, 32), materials.rubber, [0, -0.139, 0]),
    ...[-0.068, 0.04].map((y) =>
      part(cylinder(0.0575, 0.0575, 0.01, 32), materials.aluminium, [0, y, 0]),
    ),
    part(rounded(0.016, 0.09, 0.012, 0.005), materials.graphite, [0, -0.014, 0.052]),
    part(box(0.008, 0.078, 0.006), materials.ready, [0, -0.014, 0.058]),
    ...[-2, -1, 0, 1, 2].map((tick) =>
      part(
        box(tick === 0 ? 0.012 : 0.007, 0.002, 0.002),
        materials.shell,
        [0.015, tick * 0.016 - 0.014, 0.053],
        [0, 0.29, 0],
      ),
    ),
    part(cylinder(0.022, 0.024, 0.026, 16), materials.steel, [0, 0.168, 0]),
    part(rounded(0.05, 0.03, 0.044, 0.008), materials.graphite, [0, 0.19, 0]),
    part(rounded(0.13, 0.014, 0.03, 0.006), materials.carbon, [-0.03, 0.212, 0], [0, 0, 0.08]),
    part(rounded(0.12, 0.012, 0.026, 0.005), materials.steel, [-0.035, 0.198, 0], [0, 0, -0.12]),
    part(cylinder(0.016, 0.016, 0.01, 18), materials.glass, [0, 0.19, 0.024], [Math.PI / 2, 0, 0]),
    part(ring(0.016, 0.003), materials.trim, [0, 0.19, 0.03]),
    part(ball(0.004), materials.ready, [0.012, 0.2, 0.03]),
    part(
      cable(
        [
          [0, 0.2, 0.02],
          [0, 0.22, 0.06],
          [0, 0.17, 0.09],
          [0, 0.17, 0.1],
        ],
        0.009,
      ),
      materials.rubber,
    ),
    part(spring(0.012, 0.003, 0.04, 7), materials.steel, [0, 0.215, 0.05], [Math.PI / 2, 0, 0]),
    part(
      cylinder(0.024, 0.012, 0.07, 18),
      materials.graphite,
      [0, 0.17, 0.135],
      [Math.PI / 2, 0, 0],
    ),
    part(ring(0.024, 0.003), materials.trim, [0, 0.17, 0.168]),
  ]);
};

/** The red sign over the extinguisher's bracket: "FIRE" in bold white over "EXTINGUISHER", in a white border. */
const fireSignOf = (sans: string, anisotropy: number) => {
  const { canvas, context } = canvasOf(256, 160);
  context.fillStyle = '#c8231b';
  context.fillRect(0, 0, 256, 160);
  context.strokeStyle = '#ffffff';
  context.lineWidth = 6;
  context.strokeRect(10, 10, 236, 140);
  context.fillStyle = '#ffffff';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = `800 70px ${sans}`;
  context.fillText('FIRE', 128, 68);
  context.font = `700 22px ${sans}`;
  context.fillText('EXTINGUISHER', 128, 122);

  return new MeshStandardMaterial({ map: textureOf(canvas, anisotropy), roughness: 0.6 });
};

/** Where an extinguisher's origin sits when it hangs in its bracket, in the bracket's space. */
export const hangAt = new Vector3(0, 0.16, 0.072);

/**
 * The fire point the extinguisher hangs on, standing on the floor facing +z with its board's face
 * on z = 0: a red steel board braced on a dark foot plate, the "FIRE" sign at its top, and on its
 * face, `cradle` above the floor, the bracket: a steel strap, a cradle the extinguisher stands in
 * and a clasp round its neck. It holds nothing itself; the scene hangs the extinguisher at
 * `hangAt`, `cradle` up.
 */
export const firePointModel = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  cradle: number,
) => {
  const red = new MeshStandardMaterial({
    ...materials.surfaces.enamel,
    color: '#b8241c',
    metalness: 0.3,
    roughness: 0.5,
  });
  const tall = cradle + 0.64;

  return bake(
    groupOf([
      part(rounded(0.4, 0.04, 0.32, 0.012), materials.graphite, [0, 0.02, -0.1]),
      part(rounded(0.32, tall, 0.035, 0.012), red, [0, tall / 2, -0.018]),
      part(rounded(0.34, 0.03, 0.05, 0.01), materials.graphite, [0, tall, -0.018]),
      ...[-1, 1].map((side) =>
        part(rounded(0.025, 0.24, 0.2, 0.008), materials.graphite, [side * 0.13, 0.14, -0.13]),
      ),
      groupOf(
        [
          part(rounded(0.07, 0.38, 0.012, 0.004), materials.steel, [0, 0.19, 0.006]),
          part(cylinder(0.064, 0.06, 0.02, 24), materials.graphite, [0, 0.01, hangAt.z]),
          part(rounded(0.03, 0.02, 0.06, 0.005), materials.steel, [0, 0.01, 0.035]),
          part(
            ring(0.06, 0.006, Math.PI),
            materials.steel,
            [0, 0.27, hangAt.z],
            [Math.PI / 2, 0, 0],
          ),
          part(rounded(0.03, 0.02, 0.05, 0.005), materials.steel, [0, 0.27, 0.03]),
          part(new PlaneGeometry(0.26, 0.16), fireSignOf(inks.sans, anisotropy), [0, 0.5, 0.004]),
        ],
        [0, cradle, 0],
      ),
    ]),
  );
};

/**
 * The extinguisher's spray: `spray` sends powder from one point toward another while `on`, in the
 * space the group sits in, and moves what's in the air on a frame, whether on or not.
 */
export interface SprayModel {
  readonly group: Group;
  readonly spray: (from: Vector3, toward: Vector3, on: boolean, seconds: number) => void;
}

/**
 * A cloud of white powder with a little blue in it, shot from the horn in a widening cone: each
 * puff flies out fast, slows, swells, drifts up a little and fades. Add the group at the scene's
 * origin, so `from` and `toward` are world points.
 */
export const sprayModel = (anisotropy: number): SprayModel => {
  const powder = poolOf(46, puffOf(anisotropy), NormalBlending, new Color('#eef4ff'));
  const group = groupOf([powder.anchor]);
  const [along, across, up, velocity] = [
    new Vector3(),
    new Vector3(),
    new Vector3(),
    new Vector3(),
  ];
  const sky = new Vector3(0, 1, 0);

  return {
    group,
    spray: (from, toward, on, seconds) => {
      along.subVectors(toward, from).normalize();
      across.crossVectors(along, sky);

      if (across.lengthSq() < 1e-4) across.set(1, 0, 0);
      across.normalize();
      up.crossVectors(across, along);

      for (let count = on ? owedOf(powder, 70, seconds) : 0; count > 0; count--) {
        velocity
          .copy(along)
          .multiplyScalar(2.6 + Math.random() * 0.8)
          .addScaledVector(across, (Math.random() - 0.5) * 1.1)
          .addScaledVector(up, (Math.random() - 0.5) * 1.1);
        emit(powder, from, velocity, 0.7 + Math.random() * 0.4);
      }

      stepPool(powder, seconds, 2.8, 0.25, (cloud, gone) => {
        cloud.scale.setScalar(0.06 + gone * 0.42);
        cloud.opacity = 0.8 * (1 - gone) ** 1.5 * Math.min(1, gone * 8);
      });
    },
  };
};

/**
 * The powder the spray leaves on the pile, its middle at the pile's foot: soft white blobs over the
 * mound and a dusting on the floor round it. `set` covers it from 0, none, to 1, all.
 */
export const foamModel = (anisotropy: number) => {
  const white = new MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.95, transparent: true });
  const { canvas, context } = canvasOf(128, 128);
  const dust = context.createRadialGradient(64, 64, 10, 64, 64, 64);
  dust.addColorStop(0, 'rgba(244,246,248,0.95)');
  dust.addColorStop(0.7, 'rgba(244,246,248,0.6)');
  dust.addColorStop(1, 'rgba(244,246,248,0)');
  context.fillStyle = dust;
  context.fillRect(0, 0, 128, 128);
  const floor = new MeshStandardMaterial({
    map: textureOf(canvas, anisotropy),
    transparent: true,
    depthWrite: false,
    roughness: 1,
  });
  const blobs = Array.from({ length: 14 }, (_, index) => {
    const angle = index * 2.2;
    const out = index === 0 ? 0 : 0.16 + (index % 3) * 0.13;
    const blob = part(ball(0.16 - (index % 3) * 0.03), white, [
      Math.cos(angle) * out,
      0.68 - out * 1.1,
      Math.sin(angle) * out * 0.8,
    ]);
    blob.castShadow = false;

    return blob;
  });
  const sizes = blobs.map((_, index) => [1.3 - (index % 2) * 0.3, 0.55, 1.1] as const);
  const ground = part(new CircleGeometry(0.95, 40), floor, [0, 0.006, 0], [-Math.PI / 2, 0, 0]);
  ground.castShadow = false;
  const group = groupOf([...blobs, ground]);

  return {
    group,
    set: (amount: number) => {
      group.visible = amount > 0.01;
      white.opacity = Math.min(1, amount * 1.3);
      floor.opacity = amount;
      blobs.forEach((blob, index) => {
        const [x, y, z] = sizes[index] ?? [1, 1, 1];
        const grown = 0.35 + 0.65 * amount;
        blob.scale.set(x * grown, y * grown, z * grown);
      });
    },
  };
};

/** A patch of foam on the floor, where its middle is and how deep it has piled, 0 none to 1 full. */
export interface FoamPatch {
  readonly x: number;
  readonly z: number;
  readonly depth: number;
}

/** The foam the visitor's extinguisher leaves on the floor, and `set`, which piles it where the patches say. */
export interface FoamPatchesModel {
  readonly group: Group;
  readonly set: (patches: ReadonlyArray<FoamPatch>) => void;
}

/** How each patch is built: its lumps, as where each sits out from the middle and how big it is, as shares of the patch's spread. */
const lumps: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0, 1],
  [0.55, 0.2, 0.62],
  [-0.4, 0.45, 0.55],
  [-0.2, -0.55, 0.5],
];

/** A soft lump of foam: a low dome, its surface rippled a little so it doesn't read as a ball. */
const lumpOf = () => {
  const geometry = new SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const position = geometry.getAttribute('position');

  for (let index = 0; index < position.count; index++) {
    const [x, y, z] = [position.getX(index), position.getY(index), position.getZ(index)];
    const ripple = 1 + 0.08 * Math.sin(x * 9 + z * 5) * Math.cos(z * 7 - y * 4);
    position.setXYZ(index, x * ripple, y * ripple, z * ripple);
  }

  geometry.computeVertexNormals();

  return geometry;
};

/**
 * Builds up to `count` patches of foam, as the pile's foam looks: soft white lumps and a dusting
 * on the floor round them, each an instanced mesh, so every patch costs no more draw calls. Each
 * patch's lumps grow taller and spread wider with its depth; a patch of depth 0 isn't drawn.
 */
export const foamPatchesModel = (anisotropy: number, count: number): FoamPatchesModel => {
  const white = new MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.95 });
  const { canvas, context } = canvasOf(128, 128);
  const dust = context.createRadialGradient(64, 64, 10, 64, 64, 64);
  dust.addColorStop(0, 'rgba(244,246,248,0.95)');
  dust.addColorStop(0.7, 'rgba(244,246,248,0.6)');
  dust.addColorStop(1, 'rgba(244,246,248,0)');
  context.fillStyle = dust;
  context.fillRect(0, 0, 128, 128);
  const floor = new MeshStandardMaterial({
    map: textureOf(canvas, anisotropy),
    transparent: true,
    depthWrite: false,
    roughness: 1,
  });
  const mounds = new InstancedMesh(lumpOf(), white, count * lumps.length);
  mounds.receiveShadow = true;
  const dusting = new InstancedMesh(new CircleGeometry(1, 32), floor, count);
  dusting.renderOrder = 1;
  [mounds, dusting].forEach((mesh) => {
    mesh.count = 0;
    mesh.frustumCulled = false;
  });
  const place = new Object3D();

  return {
    group: groupOf([dusting, mounds]),
    set: (patches) => {
      let [lumped, dusted] = [0, 0];

      for (const [index, { x, z, depth }] of patches.entries()) {
        if (index >= count || depth <= 0.01) continue;

        const spread = 0.12 + 0.32 * depth;
        const turn = index * 2.4;
        place.position.set(x, 0.007, z);
        place.rotation.set(-Math.PI / 2, 0, turn);
        place.scale.setScalar(spread * 1.5);
        place.updateMatrix();
        dusting.setMatrixAt(dusted++, place.matrix);

        for (const [out, side, size] of lumps) {
          const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
          place.position.set(
            x + (out * cos - side * sin) * spread,
            0,
            z + (out * sin + side * cos) * spread,
          );
          place.rotation.set(0, turn, 0);
          place.scale.set(spread * size, (0.03 + 0.16 * depth) * size, spread * size * 0.85);
          place.updateMatrix();
          mounds.setMatrixAt(lumped++, place.matrix);
        }
      }

      mounds.count = lumped;
      dusting.count = dusted;
      mounds.instanceMatrix.needsUpdate = true;
      dusting.instanceMatrix.needsUpdate = true;
    },
  };
};

/** The beacon and what the scene changes on it: `spin` turns it on, 0 dark to 1 full, at a time. */
export interface BeaconModel {
  readonly group: Group;
  readonly spin: (on: number, time: number) => void;
}

/**
 * A red warning beacon, about 0.13 tall, its foot on the origin: a machined dark base with an
 * aluminium collar, a very translucent red lens in a steel cage, and inside it a small bulb and a
 * twin mirror. At rest the bulb only glows softly, steady, behind the lens. Turned on, the mirror
 * spins and throws two red beams that sweep round and swirl up and down, with a red spotlight
 * riding the first, and the lens flares as a beam faces +z, toward the viewer.
 */
export const beaconModel = (materials: Materials): BeaconModel => {
  const dome = new MeshPhysicalMaterial({
    color: '#d0201a',
    emissive: new Color('#ff2a1a'),
    emissiveIntensity: 0.15,
    roughness: 0.12,
    transparent: true,
    opacity: 0.32,
    clearcoat: 1,
    depthWrite: false,
  });
  const bulb = new MeshStandardMaterial({
    color: '#ffd8d0',
    emissive: new Color('#ff3a2a'),
    emissiveIntensity: 1.2,
  });
  const halo = new Sprite(
    new SpriteMaterial({
      map: puffOf(1),
      color: new Color(3, 0.4, 0.3),
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      opacity: 0.18,
    }),
  );
  halo.position.set(0, 0.085, 0);
  halo.scale.setScalar(0.16);
  const rays = beamLightOf('#ff2a1a');
  const beams = [1, -1].map((side) => {
    const beam = beamOf(1.5, 0.02, 0.32, rays);
    beam.rotation.z = side * (Math.PI / 2 - 0.24);

    return groupOf([beam]);
  });
  const light = new SpotLight('#ff2a1a', 0, 7, 0.45, 0.7, 1.4);
  light.position.set(0, 0.085, 0);
  const aim = new Object3D();
  aim.position.set(1, -0.05, 0);
  light.target = aim;
  const mirror = groupOf(
    [
      part(rounded(0.004, 0.034, 0.034, 0.002), materials.chrome, [-0.012, 0, 0]),
      part(rounded(0.004, 0.034, 0.034, 0.002), materials.chrome, [0.012, 0, 0]),
      ...beams,
      aim,
    ],
    [0, 0.085, 0],
  );
  mirror.children.forEach((child) => {
    child.castShadow = false;
  });
  const bars = [0, 1, 2, 3].map((bar) => {
    const angle = bar * (Math.PI / 2) + Math.PI / 4;

    return part(cylinder(0.004, 0.004, 0.07, 6), materials.steel, [
      Math.cos(angle) * 0.044,
      0.068,
      Math.sin(angle) * 0.044,
    ]);
  });

  const group = groupOf([
    part(cylinder(0.05, 0.056, 0.03, 28), materials.graphite, [0, 0.015, 0]),
    part(cylinder(0.052, 0.052, 0.006, 28), materials.aluminium, [0, 0.033, 0]),
    part(cylinder(0.049, 0.049, 0.004, 28), materials.fault, [0, 0.0375, 0]),
    part(ball(0.009), bulb, [0, 0.085, 0]),
    mirror,
    ...bars,
    part(ring(0.044, 0.004), materials.steel, [0, 0.104, 0], [Math.PI / 2, 0, 0]),
    part(cylinder(0.038, 0.04, 0.05, 28), dome, [0, 0.064, 0]),
    part(ball(0.038), dome, [0, 0.089, 0]),
    part(cylinder(0.012, 0.012, 0.008, 12), materials.graphite, [0, 0.13, 0]),
    halo,
    light,
  ]);

  return {
    group,
    spin: (on, time) => {
      const turn = time * 6;
      mirror.rotation.y = turn;
      mirror.rotation.z = on * Math.sin(time * 1.7) * 0.18;
      const flash = Math.abs(Math.sin(turn)) ** 8;
      dome.emissiveIntensity = 0.15 + on * (0.5 + 1.6 * flash);
      dome.opacity = 0.32 + on * 0.2;
      bulb.emissiveIntensity = 1.2 + on * 2.4;
      halo.material.opacity = 0.18 + on * (0.25 + flash * 0.5);
      halo.scale.setScalar(0.16 + on * 0.22);
      beams.forEach((beam) => {
        beam.visible = on > 0.01;
      });
      shine(rays, on * 0.9);
      light.intensity = on * 7;
    },
  };
};

/**
 * The post the elevator's beacon stands on, `high` tall, its foot on the origin: a heavy dark base
 * plate bolted to the floor, a hazard-banded collar at its foot, a graphite mast with machined
 * steel joints, a junction box with a red status LED, a cable running up its back, and a cap with
 * an aluminium ring for the beacon to sit on.
 */
export const alarmPostModel = (materials: Materials, high: number) => {
  const yellow = new MeshStandardMaterial({
    ...materials.surfaces.enamel,
    color: '#f2b51b',
    roughness: 0.45,
  });
  const bands = 4;
  const band = 0.16 / bands;
  const mast = high - 0.25;

  return bake(
    groupOf([
      part(cylinder(0.13, 0.14, 0.03, 28), materials.graphite, [0, 0.015, 0]),
      part(cylinder(0.1, 0.1, 0.004, 28), materials.trim, [0, 0.031, 0]),
      ...[0, 1, 2, 3].map((bolt) =>
        part(cylinder(0.012, 0.012, 0.012, 8), materials.steel, [
          Math.cos(bolt * (Math.PI / 2) + Math.PI / 4) * 0.112,
          0.036,
          Math.sin(bolt * (Math.PI / 2) + Math.PI / 4) * 0.112,
        ]),
      ),
      ...Array.from({ length: bands }, (_, index) =>
        part(cylinder(0.042, 0.042, band, 20), index % 2 === 0 ? yellow : materials.graphite, [
          0,
          0.03 + band * (index + 0.5),
          0,
        ]),
      ),
      part(cylinder(0.045, 0.045, 0.014, 20), materials.steel, [0, 0.197, 0]),
      part(cylinder(0.03, 0.032, mast, 18), materials.graphite, [0, 0.2 + mast / 2, 0]),
      ...[0.42, 0.75].map((share) =>
        part(cylinder(0.036, 0.036, 0.02, 18), materials.steel, [0, 0.2 + mast * share, 0]),
      ),
      part(rounded(0.07, 0.09, 0.05, 0.01), materials.graphite, [0, 0.2 + mast * 0.42, 0.036]),
      part(box(0.05, 0.004, 0.004), materials.trim, [0, 0.2 + mast * 0.42 + 0.03, 0.062]),
      part(ball(0.006), materials.fault, [0.022, 0.2 + mast * 0.42 - 0.025, 0.062]),
      part(cylinder(0.008, 0.008, high - 0.24, 8), materials.rubber, [0, 0.12 + high / 2, -0.04]),
      part(cylinder(0.034, 0.03, high - 0.2 - mast, 18), materials.steel, [
        0,
        0.2 + mast + (high - 0.2 - mast) / 2 - 0.015,
        0,
      ]),
      part(cylinder(0.068, 0.056, 0.03, 24), materials.graphite, [0, high - 0.015, 0]),
      part(cylinder(0.069, 0.069, 0.006, 24), materials.aluminium, [0, high - 0.004, 0]),
    ]),
  );
};

/** A drone blowing up and what the scene changes on it: `blow` sets one off at a point, and `step` moves its fireball, smoke and flash on a frame. */
export interface BlastModel {
  readonly group: Group;
  readonly blow: (at: Vector3) => void;
  readonly step: (seconds: number) => void;
}

/** A direction picked at random, all ways round evenly, scaled to `length`. */
const anyWay = (length: number) => {
  const up = Math.random() * 2 - 1;
  const turn = Math.random() * Math.PI * 2;
  const flat = Math.sqrt(1 - up * up);

  return new Vector3(Math.cos(turn) * flat, up, Math.sin(turn) * flat).multiplyScalar(length);
};

/**
 * A drone's blast: a flash that lights the floor round it for a moment, a fireball of glowing
 * puffs that bursts out, cools from white-yellow to red and fades, and dark smoke that billows up
 * after it and drifts away.
 */
export const blastModel = (anisotropy: number): BlastModel => {
  const puff = puffOf(anisotropy);
  const fireballs = poolOf(16, puff, AdditiveBlending, new Color('#ffd28a'));
  const smoke = poolOf(20, puff, NormalBlending, new Color('#3b3834'));
  const flash = new PointLight('#ff9a3c', 0, 7, 1.8);
  let lit = 0;

  return {
    group: groupOf([fireballs.anchor, smoke.anchor, flash]),
    blow: (at) => {
      for (let index = 0; index < 16; index++)
        emit(fireballs, at, anyWay(1.6 + Math.random() * 2.6), 0.3 + Math.random() * 0.35);

      for (let index = 0; index < 20; index++)
        emit(
          smoke,
          at,
          anyWay(0.5 + Math.random() * 1.1).add(new Vector3(0, 0.5, 0)),
          1.4 + Math.random() * 1.4,
        );

      flash.position.copy(at);
      lit = 1;
    },
    step: (seconds) => {
      stepPool(fireballs, seconds, 5, 0.6, (burst, gone) => {
        burst.scale.setScalar(0.28 + gone * 0.6);
        burst.opacity = (1 - gone) ** 1.4;
        burst.color.setHSL(0.11 - gone * 0.09, 1, 0.72 - gone * 0.3);
      });
      stepPool(smoke, seconds, 1.8, 0.7, (wisp, gone) => {
        wisp.scale.setScalar(0.3 + gone * 1.1);
        wisp.opacity = 0.6 * (1 - gone) * Math.min(1, gone * 5);
      });
      lit *= Math.exp(-6 * seconds);
      flash.intensity = lit * 14;
    },
  };
};
