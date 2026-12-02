/**
 * The three shapes the sand stage settles into. Each is painted in white on a
 * scratch canvas the size of the shape area, and the pixels that got paint
 * become homes for grains (the way `sand-title.tsx` samples the title text).
 */

type ShapePainter = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  fontFamily: string
) => void;

export interface ShapeMask {
  width: number;
  height: number;
  /** RGBA pixels of the painted shape. */
  data: Uint8ClampedArray;
  /** Painted area in CSS pixels. */
  area: number;
}

export interface ShapeHomes {
  x: Float32Array;
  y: Float32Array;
  /** Distance between neighbouring grains: how big a grain should be drawn. */
  spacing: number;
}

const ALPHA_FLOOR = 110;
/** Grains are never packed closer than this many CSS pixels. */
export const MIN_SPACING = 2;
const TOOTH_COUNT = 28;

/** Stop 1: a sandworm's mouth, head-on. Rings of teeth around a dark centre. */
const paintWormMouth: ShapePainter = (ctx, width, height) => {
  const cx = width / 2;
  const cy = height / 2;
  const r = Math.min(width, height) * 0.47;

  const ring = (radius: number, thickness: number) => {
    ctx.lineWidth = Math.max(2.5, thickness * r);
    ctx.beginPath();
    ctx.arc(cx, cy, radius * r, 0, Math.PI * 2);
    ctx.stroke();
  };

  ring(0.93, 0.1);

  // Teeth: thin triangles standing on the outer ring, pointing at the centre.
  const base = 0.88 * r;
  const halfAngle = (Math.PI / TOOTH_COUNT) * 0.72;
  for (let i = 0; i < TOOTH_COUNT; i += 1) {
    const angle = (i / TOOTH_COUNT) * Math.PI * 2 - Math.PI / 2;
    const tip = (i % 2 === 0 ? 0.56 : 0.63) * r;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle - halfAngle) * base, cy + Math.sin(angle - halfAngle) * base);
    ctx.lineTo(cx + Math.cos(angle + halfAngle) * base, cy + Math.sin(angle + halfAngle) * base);
    ctx.lineTo(cx + Math.cos(angle) * tip, cy + Math.sin(angle) * tip);
    ctx.closePath();
    ctx.fill();
  }

  // The throat: rings that thin out as they go down. The middle stays empty.
  ring(0.47, 0.055);
  ring(0.36, 0.042);
  ring(0.26, 0.03);
  ring(0.17, 0.022);
};

/** One crysknife, point up, with the guard at the origin. `length` is guard to tip. */
function knifePath(length: number): Path2D {
  const u = length / 0.8;
  const path = new Path2D();
  // Blade: the back curves over to the point, the belly comes back fuller.
  path.moveTo(-0.04 * u, 0);
  path.quadraticCurveTo(-0.05 * u, -0.46 * u, 0.055 * u, -0.8 * u);
  path.quadraticCurveTo(0.072 * u, -0.4 * u, 0.045 * u, 0);
  path.closePath();
  // Guard.
  path.rect(-0.07 * u, 0, 0.14 * u, 0.028 * u);
  // Grip, in five wrapped bands.
  for (let band = 0; band < 5; band += 1) {
    path.rect(-0.024 * u, (0.036 + band * 0.035) * u, 0.048 * u, 0.026 * u);
  }
  // Pommel.
  path.moveTo(0.034 * u, 0.236 * u);
  path.arc(0, 0.236 * u, 0.034 * u, 0, Math.PI * 2);
  return path;
}

const KNIFE_TILT = (28 * Math.PI) / 180;

/** Stop 2: two crysknives crossed at the middle. */
const paintKnives: ShapePainter = (ctx, width, height) => {
  // In units of u (see knifePath) a knife runs from -0.8 (tip) to 0.27 (pommel).
  const u = Math.min(height / 1.06, width / 0.7);
  const middle = (-0.8 + 0.27) / 2;
  const path = knifePath(0.8 * u);
  for (const side of [1, -1]) {
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(KNIFE_TILT * side);
    ctx.scale(side, 1);
    ctx.translate(0, -middle * u);
    ctx.fill(path);
    ctx.restore();
  }
};

/** Stop 3: the numeral, in the page's display face. */
const paintNumeral: ShapePainter = (ctx, width, height, fontFamily) => {
  const text = "III";
  const probe = 200;
  const spaced = ctx as CanvasRenderingContext2D & { letterSpacing?: string };
  const setFont = (size: number) => {
    ctx.font = `400 ${size}px ${fontFamily}`;
    if ("letterSpacing" in ctx) spaced.letterSpacing = `${size * 0.03}px`;
  };

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  setFont(probe);
  const metrics = ctx.measureText(text);
  const inkLeft = metrics.actualBoundingBoxLeft;
  const inkWidth = inkLeft + metrics.actualBoundingBoxRight;
  const ascent = metrics.actualBoundingBoxAscent;
  if (!(inkWidth > 0) || !(ascent > 0)) return;

  const scale = Math.min((width * 0.7) / inkWidth, (height * 0.62) / ascent);
  const size = probe * scale;
  setFont(size);
  const x = width / 2 - (inkWidth * scale) / 2 + inkLeft * scale;
  const y = height / 2 + (ascent * scale) / 2;
  // The face is drawn with hairlines; a stroke gives the sand some body to hold.
  ctx.lineWidth = size * 0.014;
  ctx.lineJoin = "round";
  ctx.strokeText(text, x, y);
  ctx.fillText(text, x, y);
};

export const STAGE_SHAPES: readonly ShapePainter[] = [paintWormMouth, paintKnives, paintNumeral];

export function rasterise(
  paint: ShapePainter,
  width: number,
  height: number,
  fontFamily: string
): ShapeMask | null {
  const scratch = document.createElement("canvas");
  scratch.width = width;
  scratch.height = height;
  const ctx = scratch.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;
  ctx.fillStyle = "#fff";
  ctx.strokeStyle = "#fff";
  paint(ctx, width, height, fontFamily);

  const { data } = ctx.getImageData(0, 0, width, height);
  let area = 0;
  for (let i = 3; i < data.length; i += 4) {
    if ((data[i] ?? 0) > ALPHA_FLOOR) area += 1;
  }
  return area > 0 ? { width, height, data, area } : null;
}

/**
 * Exactly `count` homes on the painted pixels, spread evenly with a little
 * jitter so they read as sand and not as a grid. A shape too small to seat
 * every grain doubles some up; the order is shuffled so that which grain goes
 * where has nothing to do with where it was in the last shape.
 */
export function homesFromMask(
  mask: ShapeMask,
  count: number,
  offsetX: number,
  offsetY: number
): ShapeHomes {
  const { width, height, data } = mask;
  let spacing = Math.max(MIN_SPACING, Math.sqrt(mask.area / count));
  const found: number[] = [];

  for (let attempt = 0; attempt < 10; attempt += 1) {
    found.length = 0;
    for (let y = spacing / 2; y < height; y += spacing) {
      for (let x = spacing / 2; x < width; x += spacing) {
        const jx = x + (Math.random() - 0.5) * spacing * 0.7;
        const jy = y + (Math.random() - 0.5) * spacing * 0.7;
        const px = Math.min(width - 1, Math.max(0, Math.round(jx)));
        const py = Math.min(height - 1, Math.max(0, Math.round(jy)));
        if ((data[(py * width + px) * 4 + 3] ?? 0) > ALPHA_FLOOR) found.push(jx, jy);
      }
    }
    if (found.length / 2 <= count) break;
    spacing *= Math.sqrt(found.length / 2 / count) * 1.01;
  }

  const seats = Math.min(count, found.length / 2);
  const x = new Float32Array(count);
  const y = new Float32Array(count);
  for (let i = 0; i < count; i += 1) {
    const seat = i < seats ? i : Math.floor(Math.random() * seats);
    const nudge = i < seats ? 0 : spacing * 0.5;
    x[i] = offsetX + (found[seat * 2] ?? width / 2) + (Math.random() - 0.5) * nudge;
    y[i] = offsetY + (found[seat * 2 + 1] ?? height / 2) + (Math.random() - 0.5) * nudge;
  }
  // Fisher-Yates over the pairs.
  for (let i = count - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tx = x[i] ?? 0;
    const ty = y[i] ?? 0;
    x[i] = x[j] ?? 0;
    y[i] = y[j] ?? 0;
    x[j] = tx;
    y[j] = ty;
  }
  return { x, y, spacing };
}
