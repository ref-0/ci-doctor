import {
  BoxGeometry,
  CanvasTexture,
  Color,
  type Group,
  MathUtils,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
} from 'three';

import { canvasOf, printGrain, textureOf } from '../kit/drawings';
import type { Inks } from '../kit/inks';
import {
  bake,
  ball,
  box,
  crisp,
  cylinder,
  groupOf,
  type Materials,
  part,
  rounded,
  screwOf,
} from '../kit/parts';
import { type Surface, tiled } from '../kit/surfaces';
import { ledSignOf } from './sign-model';

/** The bookcase on the bench: half its width and depth, and how tall it stands, not counting its sign. */
export const shelfSize = { halfWidth: 1.5, halfDepth: 0.3, top: 1.16 } as const;

/**
 * A book: its cover's width and height, its thickness, the gap between books on a ledge, how far
 * each ledge leans its books back, in radians, and how far forward a book's foot stands.
 */
const book = {
  width: 0.36,
  height: 0.48,
  thick: 0.06,
  gap: 0.03,
  lean: (14 * Math.PI) / 180,
  foot: 0.12,
} as const;

/** The heights the two tiers' books stand at, top tier first, and how many books each holds. */
const tiers = [0.64, 0.13] as const;

const perTier = 7;

/** Each book's cover colour and the accent its medallion, rule and number take, deep enough to hold by day and at night. */
const palette: ReadonlyArray<readonly [string, string]> = [
  ['#1f3a8a', '#f2c14e'],
  ['#8c2f39', '#f4ede1'],
  ['#0f6e5f', '#f2c14e'],
  ['#b4581f', '#f4ede1'],
  ['#4a2d7a', '#9ad1d4'],
  ['#2f5d34', '#f2c14e'],
  ['#a1305f', '#f4ede1'],
  ['#1b4f6b', '#ff9b71'],
  ['#7b5a14', '#f4ede1'],
  ['#363a8c', '#ff9b71'],
  ['#963a1f', '#9ad1d4'],
  ['#1f6670', '#f2c14e'],
  ['#5b2b4f', '#9ad1d4'],
  ['#2e3c48', '#ff9b71'],
];

/** The cloth and foil of a cover, shared with its button in the reader. */
export const coverColours = (index: number): readonly [string, string] =>
  palette[index % palette.length] ?? ['#2e3c48', '#f2c14e'];

/** The patterns a cover is printed with, one per book in turn. */
const patterns = ['stripes', 'rings', 'grid', 'chevrons', 'dots', 'waves'] as const;

type Pattern = (typeof patterns)[number];

/** The cream a cover's icon and name are printed in. */
const cream = '#f6efe2';

/** Prints a pattern faintly across a cover, `width` by `height`. */
const drawPattern = (
  context: CanvasRenderingContext2D,
  pattern: Pattern,
  width: number,
  height: number,
) => {
  context.strokeStyle = 'rgba(255,255,255,0.13)';
  context.fillStyle = 'rgba(255,255,255,0.13)';
  context.beginPath();

  switch (pattern) {
    case 'stripes':
      context.lineWidth = 18;

      for (let x = -height; x < width + height; x += 46) {
        context.moveTo(x, 0);
        context.lineTo(x + height * 0.6, height);
      }

      break;
    case 'rings':
      context.lineWidth = 10;

      for (let radius = 34; radius < height; radius += 36) {
        context.moveTo(width / 2 + radius, height * 0.43);
        context.arc(width / 2, height * 0.43, radius, 0, Math.PI * 2);
      }

      break;
    case 'grid':
      context.lineWidth = 4;

      for (let at = 24; at < height; at += 48) {
        context.moveTo(0, at);
        context.lineTo(width, at);
        context.moveTo(at, 0);
        context.lineTo(at, height);
      }

      break;
    case 'chevrons':
      context.lineWidth = 12;

      for (let y = 30; y < height + 30; y += 54) {
        context.moveTo(0, y);

        for (let x = 0; x < width; x += 48) {
          context.lineTo(x + 24, y - 24);
          context.lineTo(x + 48, y);
        }
      }

      break;
    case 'dots':
      for (let y = 16; y < height; y += 32)
        for (let x = 16 + ((y / 32) % 2) * 16; x < width; x += 32) {
          const radius = 3 + 9 * (1 - y / height);
          context.moveTo(x + radius, y);
          context.arc(x, y, radius, 0, Math.PI * 2);
        }

      context.fill();

      return;
    case 'waves':
      context.lineWidth = 8;

      for (let y = 20; y < height; y += 40) {
        context.moveTo(0, y);

        for (let x = 0; x <= width; x += 8) context.lineTo(x, y + Math.sin(x / 22) * 12);
      }

      break;
  }

  context.stroke();
};

/** A skill's icon as a canvas of its own, `size` square, its shape filled in `ink` whatever colour it was drawn in. */
const tinted = (mark: HTMLImageElement, size: number, ink: string) => {
  const { canvas, context } = canvasOf(size, size);
  context.drawImage(mark, 0, 0, size, size);
  context.globalCompositeOperation = 'source-in';
  context.fillStyle = ink;
  context.fillRect(0, 0, size, size);

  return canvas;
};

interface CoverArt {
  readonly name: string;
  readonly mark: HTMLImageElement | null;
  readonly index: number;
}

/**
 * A book's cover: its colour, printed with its pattern, its number and the series' name across the
 * top, the skill's icon large in a dark medallion ringed in the accent, and the skill's name in
 * mono on a darker band at the foot, under an accent rule.
 */
const drawCover = (
  context: CanvasRenderingContext2D,
  inks: Inks,
  cloth: Surface,
  { name, mark, index }: CoverArt,
) => {
  const [width, height] = [context.canvas.width, context.canvas.height];
  const [base, accent] = coverColours(index);
  context.fillStyle = base;
  context.fillRect(0, 0, width, height);
  drawPattern(context, patterns[index % patterns.length] ?? 'stripes', width, height);

  printGrain(context, cloth.map);
  // The cloth wraps round the board at the spine and dips into its hinge.
  const hinge = context.createLinearGradient(0, 0, 34, 0);
  hinge.addColorStop(0, 'rgba(0,0,0,0.45)');
  hinge.addColorStop(0.28, 'rgba(255,246,223,0.22)');
  hinge.addColorStop(0.58, 'rgba(0,0,0,0.42)');
  hinge.addColorStop(0.72, 'rgba(255,246,223,0.15)');
  hinge.addColorStop(1, 'rgba(0,0,0,0)');
  context.fillStyle = hinge;
  context.fillRect(0, 0, 34, height);
  context.textBaseline = 'middle';
  context.font = `500 22px ${inks.mono}`;
  context.fillStyle = accent;
  context.fillText(`No. ${String(index + 1).padStart(2, '0')}`, 37, 40);
  context.font = `500 18px ${inks.mono}`;
  context.fillStyle = 'rgba(246,239,226,0.6)';
  context.textAlign = 'right';
  context.fillText('ci-doctor', width - 28, 40);
  context.textAlign = 'left';

  const [middle, radius] = [height * 0.43, width * 0.3];
  context.fillStyle = 'rgba(0,0,0,0.32)';
  context.beginPath();
  context.arc(width / 2, middle, radius, 0, Math.PI * 2);
  context.fill();
  context.strokeStyle = accent;
  context.lineWidth = 7;
  context.stroke();
  context.beginPath();
  context.arc(width / 2, middle, radius + 10, 0, Math.PI * 2);
  context.lineWidth = 2;
  context.stroke();

  if (mark !== null) {
    const size = Math.round(width * 0.34);
    context.drawImage(tinted(mark, size, cream), (width - size) / 2, middle - size / 2);
  }

  context.fillStyle = 'rgba(0,0,0,0.44)';
  context.fillRect(0, height * 0.76, width, height * 0.24);
  context.fillStyle = accent;
  context.fillRect(0, height * 0.76, width, 6);
  context.font = `500 38px ${inks.mono}`;
  const room = width - 44;
  const size = Math.min(38, (38 * room) / context.measureText(name).width);
  context.font = `500 ${Math.floor(size)}px ${inks.mono}`;
  context.fillStyle = cream;
  context.textAlign = 'center';
  context.fillText(name, width / 2, height * 0.866);
  context.textAlign = 'left';

  context.strokeStyle = 'rgba(255,243,212,0.28)';
  context.lineWidth = 3;
  context.strokeRect(27, 10, width - 37, height * 0.76 - 21);
};

/** One die for the series. The hot foil around the mark and along the rule is smoother than the linen. */
const bindingOf = (cloth: Surface) => {
  const [width, height] = [384, 512];
  const { canvas, context } = canvasOf(width, height);
  context.drawImage(cloth.bumpMap.image, 0, 0, width, height);
  context.strokeStyle = '#d04cac';
  context.lineWidth = 7;
  context.beginPath();
  context.arc(width / 2, height * 0.43, width * 0.3, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = context.strokeStyle;
  context.fillRect(0, height * 0.76, width, 6);
  const metal = new CanvasTexture(canvas);
  metal.anisotropy = cloth.bumpMap.anisotropy;

  return metal;
};

/** The bookcase's sign, its poke, and the two materials the scene brightens at night: its status LEDs and its edge light. */
interface ShelfSign {
  readonly group: Group;
  readonly poke: () => void;
  readonly bulbs: MeshStandardMaterial;
  readonly sign: MeshStandardMaterial;
}

/**
 * The LED sign over the bookcase's front, on two posts: SKILLS as a dot-matrix panel over a
 * ticker of the skills' names, a row of status LEDs along its housing's top and an edge-lit strip
 * under its foot.
 */
const signOf = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  names: ReadonlyArray<string>,
): ShelfSign => {
  const led = ledSignOf(materials, inks, anisotropy, {
    word: 'SKILLS',
    ticker: names.length > 0 ? names.slice(0, 8).map((name) => name.toUpperCase()) : ['SKILLS'],
    width: 2.2,
    height: 0.42,
  });
  const bulbs = new MeshStandardMaterial({
    color: '#dcecff',
    emissive: new Color(inks.primary),
    emissiveIntensity: 1.4,
    roughness: 0.3,
  });
  const sign = new MeshStandardMaterial({
    color: '#0b0d0f',
    emissive: new Color(inks.primary),
    emissiveIntensity: 0.8,
    roughness: 0.4,
  });

  const bulb = ball(0.012);
  const panel = groupOf(
    [
      led.group,
      ...Array.from({ length: 5 }, (_, index) =>
        part(bulb, bulbs, [0.8 + index * 0.05, 0.218, 0.012]),
      ),
      part(box(2.0, 0.01, 0.02), sign, [0, -0.218, 0.012]),
    ],
    [0, 0.35, 0],
    [-0.28, 0, 0],
  );
  const group = groupOf([panel], [0, shelfSize.top, 0.12]);

  return { group, poke: led.poke, bulbs, sign };
};

/**
 * A book the visitor can point at and open, as the bookcase holds it.
 *
 * - `group` stands at its rest place on its ledge, leaning back with it.
 * - `pull` slides the book out along its ledge, 0 at rest to 1 fully out, toward the viewer and up
 *   a little, clear of the ledge's lip, shut.
 * - `hold` takes the book off its ledge into a robot's hands: by `share`, from 0, pulled out on its
 *   ledge, to 1, at `hands`, a place, turn and size in the world, its cover swung open about its
 *   spine by `open`, from 0, shut, to 1, open nearly flat, its pages toward the reader.
 * - `edges` locates both lower corners in the world, from the spine to the opening cover.
 * - `cover` is the book's own cover material, its print as its glow, for the scene to light.
 * - `hit` is an unseen box a little bigger than the book, which moves with it, for picking.
 */
export interface BookModel {
  readonly group: Group;
  readonly pull: (amount: number) => void;
  readonly hold: (hands: Matrix4, share: number, open: number) => void;
  readonly edges: (left: Vector3, right: Vector3) => void;
  readonly cover: MeshStandardMaterial;
  readonly hit: Mesh;
}

/** A book's place on its ledge, in its hands, and between, worked out each frame without making anything. */
const poses = {
  corner: new Vector3(),
  ledge: new Matrix4(),
  between: new Matrix4(),
  local: new Matrix4(),
  from: { at: new Vector3(), turn: new Quaternion(), size: new Vector3() },
  to: { at: new Vector3(), turn: new Quaternion(), size: new Vector3() },
};

/** How far a book's slide out along its ledge takes it, forward and up. */
const pulled = { out: 0.12, up: 0.03 } as const;

/** The skills bookcase: its group, its books in the skills' order, its sign's status LEDs and edge light, which the scene brightens at night, and its poke. */
export interface ShelfModel {
  readonly group: Group;
  readonly books: ReadonlyArray<BookModel>;
  readonly bulbs: MeshStandardMaterial;
  readonly sign: MeshStandardMaterial;
  /** Flashes the LED sign and races its ticker, for a visitor's click on the bookcase. */
  readonly poke: () => void;
}

interface ShelfBook {
  readonly name: string;
  readonly mark: HTMLImageElement | null;
}

/**
 * Builds the skills bookcase, facing out along its own front, which the scene turns: a
 * graphite case on a plinth, walnut behind its two tiers, each tier a ledge with an aluminium lip
 * holding seven books face-out, leaning back on a board; each book its skill's, in the skills'
 * order from the top tier's left; and over its front, on two posts, an LED sign reading SKILLS over a ticker of the skills' names.
 * The case and its sign are baked; each book stays apart, as it slides out and the visitor picks it.
 */
export const shelfModel = (
  materials: Materials,
  inks: Inks,
  anisotropy: number,
  books: ReadonlyArray<ShelfBook>,
): ShelfModel => {
  const { width, height, thick, gap, lean, foot } = book;
  const { surfaces } = materials;
  const cloth = surfaces.linen;
  const foil = bindingOf(cloth);
  const walnut = new MeshStandardMaterial({
    ...tiled(surfaces.walnut, 2, 1),
    color: '#c5824c',
    roughness: 0.64,
  });
  const pages = new MeshStandardMaterial({ ...surfaces.paper, color: '#fff3dc', roughness: 1 });
  const leafPages = (thick - 0.022) / 2;
  const [board, block, spine, face, hitBox] = [
    rounded(width, height, 0.012, 0.004),
    box(width - 0.016, height - 0.014, leafPages),
    rounded(0.016, height, thick, 0.006),
    new PlaneGeometry(width - 0.008, height - 0.008),
    new BoxGeometry(width + 0.02, height + 0.04, thick + 0.06),
  ];

  const bookModels = books.slice(0, tiers.length * perTier).map(({ name, mark }, index) => {
    const { canvas, context } = canvasOf(384, 512);
    drawCover(context, inks, cloth, { name, mark, index });
    const print = textureOf(canvas, anisotropy);
    const cover = crisp(
      new MeshStandardMaterial({
        map: print,
        emissiveMap: print,
        emissive: '#ffffff',
        emissiveIntensity: 0.12,
        roughness: 0.84,
        roughnessMap: foil,
        metalness: 0.78,
        metalnessMap: foil,
        bumpMap: foil,
        bumpScale: cloth.bumpScale,
      }),
    );
    const [base] = coverColours(index);
    const boards = new MeshStandardMaterial({ ...cloth, color: base, roughness: 0.78 });
    const back = new MeshStandardMaterial({
      ...cloth,
      color: new Color(base).multiplyScalar(0.72),
      roughness: 0.72,
    });

    const hit = new Mesh(hitBox, materials.glass);
    hit.position.set(0, height / 2, -thick / 2);
    hit.visible = false;
    const leaf = groupOf(
      [
        part(board, boards, [width / 2, height / 2, thick / 2 - 0.006]),
        part(block, pages, [width / 2 + 0.006, height / 2, thick / 2 - 0.011 - leafPages / 2]),
        part(face, cover, [width / 2, height / 2, thick / 2 + 0.0008]),
      ],
      [-width / 2, 0, -thick / 2],
    );
    const slider = groupOf([
      leaf,
      part(block, pages, [0.006, height / 2, -thick + 0.011 + leafPages / 2]),
      part(board, boards, [0, height / 2, -thick + 0.006]),
      part(spine, back, [-width / 2 + 0.008, height / 2, -thick / 2]),
      hit,
    ]);
    bake(leaf);
    bake(slider, [leaf]);
    const slide = (out: number) => {
      slider.position.set(0, pulled.up * out, pulled.out * out);
      slider.quaternion.identity();
      slider.scale.setScalar(1);
      leaf.rotation.y = 0;
    };

    const column = index % perTier;
    const x = (column - (perTier - 1) / 2) * (width + gap);
    const group = groupOf(
      [slider],
      [x, tiers[Math.floor(index / perTier)] ?? 0, foot],
      [-lean, 0, 0],
    );

    return {
      group,
      cover,
      hit,
      pull: (amount: number) => slide(Math.max(0, Math.min(1, amount))),
      edges: (left: Vector3, right: Vector3) => {
        const low = height * 0.2;
        slider.localToWorld(left.set(width / 2, low, -thick * 0.7));
        slider.localToWorld(right.set(-width / 2, low, -thick / 2));
        // Support the spine until the free corner has swung past it.
        const turn = MathUtils.smoothstep(-leaf.rotation.y, Math.PI / 2, Math.PI * 0.9);
        if (turn > 0)
          right.lerp(leaf.localToWorld(poses.corner.set(width, low, thick * 0.3)), turn);
      },
      hold: (hands: Matrix4, share: number, open: number) => {
        const { ledge, between, local, from, to } = poses;
        slide(1);
        group.updateWorldMatrix(true, false);
        slider.updateMatrix();
        ledge
          .multiplyMatrices(group.matrixWorld, slider.matrix)
          .decompose(from.at, from.turn, from.size);
        hands.decompose(to.at, to.turn, to.size);
        between.compose(
          from.at.lerp(to.at, share),
          from.turn.slerp(to.turn, share),
          from.size.lerp(to.size, share),
        );
        local.copy(group.matrixWorld).invert().multiply(between);
        local.decompose(slider.position, slider.quaternion, slider.scale);
        leaf.rotation.y = -open * Math.PI * 0.92;
      },
    };
  });

  const inner = shelfSize.halfWidth * 2 - 0.12;
  const tierParts = tiers.flatMap((at) => [
    part(rounded(inner, 0.03, 0.24, 0.008), materials.graphite, [0, at - 0.015, 0.04]),
    part(rounded(inner, 0.05, 0.02, 0.008), materials.aluminium, [0, at + 0.01, foot + 0.04]),
    part(box(inner - 0.02, 0.012, 0.004), materials.copper, [0, at + 0.009, foot + 0.051]),
    ...[-1, 1].map((side) =>
      part(
        cylinder(0.012, 0.012, 0.009, 8),
        materials.steel,
        [side * 1.4, at + 0.01, foot + 0.052],
        [Math.PI / 2, 0, 0],
      ),
    ),
    groupOf(
      [part(rounded(inner, 0.44, 0.02, 0.006), walnut, [0, 0.24, -thick - 0.012])],
      [0, at, foot],
      [-lean, 0, 0],
    ),
  ]);
  const marquee = signOf(
    materials,
    inks,
    anisotropy,
    books.map(({ name }) => name),
  );
  const group = groupOf([
    part(rounded(3, 0.1, 0.6, 0.02), materials.graphite, [0, 0.05, 0]),
    part(rounded(2.86, 0.057, 0.012, 0.005), walnut, [0, 0.06, 0.3]),
    part(box(2.84, 0.007, 0.006), materials.copper, [0, 0.031, 0.306]),
    ...[-1, 1].flatMap((side) => [
      part(rounded(0.06, shelfSize.top, 0.6, 0.02), materials.graphite, [
        side * 1.47,
        shelfSize.top / 2,
        0,
      ]),
      part(rounded(0.065, 1.1, 0.02, 0.008), materials.aluminium, [side * 1.47, 0.6, 0.3]),
      ...[0.09, 0.61, 1.1].map((y) => {
        const screw = screwOf(materials, [side * 1.47, y, 0.311]);
        screw.rotation.x = Math.PI / 2;

        return screw;
      }),
      part(cylinder(0.052, 0.064, 0.018, 20), materials.graphite, [side * 0.704, 1.166, 0.195]),
      part(cylinder(0.032, 0.036, 0.046, 16), materials.copper, [side * 0.704, 1.195, 0.195]),
    ]),
    part(rounded(inner, 1.04, 0.03, 0.01), walnut, [0, 0.62, -0.27]),
    part(rounded(3.04, 0.04, 0.62, 0.015), materials.aluminium, [0, shelfSize.top - 0.02, 0]),
    ...tierParts,
    ...bookModels.map((each) => each.group),
    marquee.group,
  ]);

  return {
    group: bake(
      group,
      bookModels.map((each) => each.group),
    ),
    books: bookModels,
    bulbs: marquee.bulbs,
    sign: marquee.sign,
    poke: marquee.poke,
  };
};
