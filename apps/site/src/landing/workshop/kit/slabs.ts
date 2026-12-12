/** The casting and its sealer share coordinates. Red holds height, green holds roughness. */
interface Slabs {
  readonly colour: CanvasRenderingContext2D;
  readonly finish: CanvasRenderingContext2D;
  readonly slab: number;
  readonly offsetX: number;
  readonly offsetY: number;
  readonly random: () => number;
}

/** A little variation between pours, and a halo of fine aggregate around the occasional void. */
export const pourSlabs = ({ colour, finish, slab, offsetX, offsetY, random }: Slabs) => {
  const { width, height } = colour.canvas;
  finish.save();
  finish.scale(finish.canvas.width / width, finish.canvas.height / height);

  for (let x = offsetX - slab; x < width; x += slab) {
    for (let y = offsetY - slab; y < height; y += slab) {
      const warm = random() > 0.5;
      const tint = warm ? '207,180,142' : '31,55,79';
      colour.fillStyle = `rgba(${tint},${0.018 + random() * 0.069})`;
      colour.fillRect(x, y, slab, slab);
      finish.fillStyle = warm ? 'rgba(130,226,0,0.13)' : 'rgba(128,80,0,0.14)';
      finish.fillRect(x, y, slab, slab);
    }
  }

  // Keep the small depressions in the relief as well as the pigment. The secondary
  // flecks at each site break up the straight repeat of the underlying concrete.
  for (let site = 0; site < 1250; site++) {
    const x = random() * width;
    const y = random() * height;
    const r = 0.55 + random() ** 3 * 2;
    const pale = random() < 0.32;
    colour.fillStyle = pale ? 'rgba(224,207,172,0.31)' : 'rgba(28,27,26,0.4)';
    finish.fillStyle = pale ? '#b69200' : '#37dc00';

    for (let fleck = 0; fleck < 4; fleck++) {
      const px = x + (random() - 0.5) * fleck * 7;
      const py = y + (random() - 0.5) * fleck * 5;
      const size = r / (1 + fleck * 0.32);
      colour.fillRect(px, py, size * 1.25, size);
      finish.fillRect(px, py, size * 1.25, size);
    }
  }

  finish.restore();
};

/** A saw cut with a low rubber bead. Nicks expose the lighter, rougher cement on both lips. */
const seal = (
  colour: CanvasRenderingContext2D,
  finish: CanvasRenderingContext2D,
  length: number,
  random: () => number,
) => {
  const bevel = colour.createLinearGradient(-8, 0, 8, 0);
  bevel.addColorStop(0, 'rgba(24,21,18,0)');
  bevel.addColorStop(0.31, 'rgba(37,35,31,0.24)');
  bevel.addColorStop(0.38, 'rgba(16,17,18,0.82)');
  bevel.addColorStop(0.5, '#343637');
  bevel.addColorStop(0.57, '#262729');
  bevel.addColorStop(0.64, 'rgba(219,211,194,0.42)');
  bevel.addColorStop(0.71, 'rgba(51,47,42,0.15)');
  bevel.addColorStop(1, 'rgba(24,21,18,0)');
  colour.fillStyle = bevel;
  colour.fillRect(-8, 0, 16, length);
  finish.fillStyle = '#99bb00';
  finish.fillRect(-3, 0, 6, length);
  finish.fillStyle = '#14d800';
  finish.fillRect(-1.65, 0, 3.3, length);

  for (let y = random() * 32; y < length; y += 12 + random() * 74) {
    const side = random() < 0.5 ? -1 : 1;
    const reach = 2.3 + random() ** 3 * 5.8;
    const nick = new Path2D();
    nick.moveTo(side, y);
    nick.lineTo(reach * side, y + 2);
    nick.lineTo(reach * side * 0.84, y + reach);
    nick.lineTo(side, y + reach * (1 + random() * 2));
    nick.closePath();
    colour.fillStyle = 'rgba(223,208,180,0.38)';
    colour.fill(nick);
    colour.save();
    colour.translate(-side * 0.92, -0.91);
    colour.fillStyle = 'rgba(30,28,28,0.67)';
    colour.fill(nick);
    colour.restore();
    finish.fillStyle = '#47ef00';
    finish.fill(nick);
  }
};

/** Cut through the dried paint too. Reversing the axes keeps the lit lips on the same side. */
export const sealSlabs = ({ colour, finish, slab, offsetX, offsetY, random }: Slabs) => {
  const { width, height } = colour.canvas;
  const scaleX = finish.canvas.width / width;
  const scaleY = finish.canvas.height / height;

  for (const across of [false, true]) {
    const from = across ? offsetY : offsetX;
    const to = across ? height : width;

    for (let at = from; at <= to; at += slab) {
      colour.save();
      finish.save();
      finish.scale(scaleX, scaleY);

      for (const layer of [colour, finish]) {
        if (across) layer.transform(0, 1, 1, 0, 0, at);
        else layer.translate(at, 0);
      }

      seal(colour, finish, across ? width : height, random);
      colour.restore();
      finish.restore();
    }
  }
};
