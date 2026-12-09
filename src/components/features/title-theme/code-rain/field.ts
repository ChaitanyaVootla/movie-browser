/**
 * Where the rain may fall, as a strength 0..1 per grid cell (canvas space:
 * CSS px, origin = the prop layer's top left). Pure: the controller measures
 * the boxes, this turns them into a mask the drawing multiplies in.
 *
 * Desktop: full strength on the left of the hero, fading out before the face
 * in the still; held to 45% behind the logo and the text so they stay crisp;
 * dissolving over the bottom 18% into the page. Phone: behind the text block
 * under the picture, same holds.
 */

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Ellipse {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

export interface FieldSpec {
  width: number;
  height: number;
  phone: boolean;
  /** Desktop: full strength up to `full` x width, nothing past `reach` x width. */
  full: number;
  reach: number;
  /** The title logo and the rest of the text column (badges, Watch row). */
  holds: readonly Box[];
  /** Where nothing may fall: the face in the still, its hands. */
  exclusions: readonly Ellipse[];
}

/** Strength kept behind the logo and the text. */
export const HOLD = 0.45;
/** Margin around a held box, and the width of its soft edge. */
const HOLD_PAD = 24;
const HOLD_FEATHER = 22;
/** Soft edge of an exclusion, as a share of its radius. */
const EXCL_FEATHER = 0.35;
/** Strength kept under the desktop navbar (DESIGN.md: h-16). */
export const NAV_HOLD = 0.3;
/** The bottom share of the layer the rain dissolves over. */
const BOTTOM_FADE = 0.18;

export function smoothstep(e0: number, e1: number, x: number): number {
  if (e1 === e0) return x < e0 ? 0 : 1;
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

/** Desktop's left-to-right falloff. */
export function xStrength(x: number, spec: Pick<FieldSpec, "width" | "phone" | "full" | "reach">): number {
  if (spec.phone) {
    // Thin at the very edges only.
    return smoothstep(0, 10, x) * smoothstep(spec.width, spec.width - 10, x);
  }
  const u = x / Math.max(1, spec.width);
  return 1 - smoothstep(spec.full, spec.reach, u);
}

export function yStrength(y: number, spec: Pick<FieldSpec, "height" | "phone">): number {
  const h = Math.max(1, spec.height);
  // Desktop: the transparent navbar sits over the hero's top 64px; keep its links readable.
  const top = spec.phone ? smoothstep(0, 56, y) : NAV_HOLD + (1 - NAV_HOLD) * smoothstep(52, 84, y);
  const bottom = 1 - smoothstep(h * (1 - BOTTOM_FADE), h, y);
  return top * bottom;
}

/** 1 away from every held box, `HOLD` inside one (plus its pad), soft between. */
export function holdStrength(x: number, y: number, holds: readonly Box[]): number {
  let s = 1;
  for (const b of holds) {
    const dx = Math.max(b.left - HOLD_PAD - x, 0, x - (b.left + b.width + HOLD_PAD));
    const dy = Math.max(b.top - HOLD_PAD - y, 0, y - (b.top + b.height + HOLD_PAD));
    const d = Math.hypot(dx, dy);
    const k = HOLD + (1 - HOLD) * smoothstep(0, HOLD_FEATHER, d);
    if (k < s) s = k;
  }
  return s;
}

/** 0 inside an exclusion ellipse, 1 outside its soft edge. */
export function exclusionStrength(x: number, y: number, exclusions: readonly Ellipse[]): number {
  let s = 1;
  for (const e of exclusions) {
    if (e.rx <= 0 || e.ry <= 0) continue;
    const r = Math.hypot((x - e.cx) / e.rx, (y - e.cy) / e.ry);
    const k = smoothstep(1, 1 + EXCL_FEATHER, r);
    if (k < s) s = k;
  }
  return s;
}

export function strengthAt(x: number, y: number, spec: FieldSpec): number {
  const sx = xStrength(x, spec);
  if (sx <= 0) return 0;
  const sy = yStrength(y, spec);
  if (sy <= 0) return 0;
  return sx * sy * holdStrength(x, y, spec.holds) * exclusionStrength(x, y, spec.exclusions);
}

/** A grid's mask (column-major: index = col * rows + row), sampled at cell centres. */
export function buildMask(
  cols: number,
  rows: number,
  pitchX: number,
  pitchY: number,
  spec: FieldSpec
): Float32Array {
  const out = new Float32Array(cols * rows);
  for (let c = 0; c < cols; c++) {
    const x = (c + 0.5) * pitchX;
    const sx = xStrength(x, spec);
    if (sx <= 0) continue;
    for (let r = 0; r < rows; r++) {
      const y = (r + 0.5) * pitchY;
      const sy = yStrength(y, spec);
      if (sy <= 0) continue;
      out[c * rows + r] = sx * sy * holdStrength(x, y, spec.holds) * exclusionStrength(x, y, spec.exclusions);
    }
  }
  return out;
}

/** How wanted a column is (its mask at the column's widest point), for spawning. */
export function columnWeights(mask: Float32Array, cols: number, rows: number): Float32Array {
  const out = new Float32Array(cols);
  for (let c = 0; c < cols; c++) {
    let m = 0;
    let sum = 0;
    for (let r = 0; r < rows; r++) {
      const v = mask[c * rows + r] ?? 0;
      sum += v;
      if (v > m) m = v;
    }
    // Mostly its peak, a little of its average (a column held behind text all the way still rains).
    out[c] = rows > 0 ? m * 0.7 + (sum / rows) * 0.3 : 0;
  }
  return out;
}

/** `object-position` "64% 28%" (what the hero sets from the pinned focal) as fractions. */
export function parseFocal(objectPosition: string | null | undefined): { x: number; y: number } | null {
  if (!objectPosition) return null;
  const m = objectPosition.trim().match(/^(-?[\d.]+)%\s+(-?[\d.]+)%$/);
  if (!m) return null;
  const x = Number(m[1]) / 100;
  const y = Number(m[2]) / 100;
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) };
}

/** An ellipse given in fractions of the picture, in canvas space. */
export function imageEllipse(image: Box, fx: number, fy: number, rxFrac: number, ryFrac: number): Ellipse {
  return {
    cx: image.left + fx * image.width,
    cy: image.top + fy * image.height,
    rx: rxFrac * image.width,
    ry: ryFrac * image.height,
  };
}
