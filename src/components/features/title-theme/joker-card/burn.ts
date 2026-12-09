/**
 * "Everything burns": the landed card is eaten from one corner by a thin
 * glowing line. Paper browns ahead of the line, the line itself glows orange
 * to yellow and flickers, and behind it a ragged black edge of char lasts a
 * moment before it falls away.
 *
 * The fire's arrival time is a field over the card (distance from the corner,
 * roughened by value noise so the edge is ragged and runs faster along some
 * fibres), computed once per burn. Each frame is one pass over the card's
 * pixels (a few tens of thousands), only during the burn. Pure apart from the
 * ImageData it writes.
 */

import type { Rng } from "./aero";

export interface BurnField {
  w: number;
  h: number;
  /** Arrival "time" per pixel, in card-diagonal units (0 at the corner). */
  t: Float32Array;
  /** The latest arrival on the card. */
  max: number;
  /** Pixel indices sorted by arrival, and the arrivals in that order: a frame touches only the band near the line. */
  order: Uint32Array;
  sorted: Float32Array;
}

function hash(x: number, y: number, seed: number): number {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Value noise in [0, 1): smooth between hashed lattice points. */
export function valueNoise(x: number, y: number, seed: number): number {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const a = hash(x0, y0, seed);
  const b = hash(x0 + 1, y0, seed);
  const c = hash(x0, y0 + 1, seed);
  const d = hash(x0 + 1, y0 + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

/** The fire's arrival field for a w x h (device px) card lit at a bottom corner (-1 left, 1 right). */
export function burnField(w: number, h: number, corner: -1 | 1, rng: Rng): BurnField {
  const t = new Float32Array(w * h);
  const cx = corner < 0 ? 0 : w;
  const cy = h;
  const diag = Math.hypot(w, h);
  const seed = Math.floor(rng() * 1e6);
  // The noise lattice in card terms, so the edge looks the same at any resolution.
  const k1 = 7 / w;
  const k2 = 19 / w;
  let max = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const d = Math.hypot(x - cx, y - cy) / diag;
      const n = valueNoise(x * k1, y * k1, seed) * 0.7 + valueNoise(x * k2, y * k2, seed + 7) * 0.3;
      // Fire climbs: a little faster upward than across.
      const v = d * (1 - 0.12 * ((cy - y) / h)) + (n - 0.5) * 0.17;
      t[y * w + x] = v;
      if (v > max) max = v;
    }
  }
  const order = Uint32Array.from({ length: t.length }, (_, i) => i).sort((a, b) => t[a] - t[b]);
  const sorted = Float32Array.from(order, (i) => t[i]);
  return { w, h, t, max, order, sorted };
}

/** Bands behind and ahead of the line, card-diagonal units. */
const CHAR = 0.035;
const LINE = 0.013;
const SCORCH = 0.075;

/** Where the burning line is at progress p (0..1): it starts slowly, catches, and runs. */
export function burnFront(p: number, field: BurnField): number {
  const e = p <= 0 ? 0 : p >= 1 ? 1 : Math.pow(p, 1.45);
  // Ends past the far corner by the char band, so at p = 1 nothing is left.
  return -0.06 + (field.max + 0.06 + CHAR + 0.01) * e;
}

export interface BurnGlow {
  /** Centroid of the glowing line (device px of the card canvas) and how much of it there is. */
  x: number;
  y: number;
  amount: number;
  /** The rectangle of pixels this frame wrote (device px), for a partial putImageData; empty when w = 0. */
  dirty: { x: number; y: number; w: number; h: number };
}

/** First index in `sorted` whose value is >= v. */
function lowerBound(sorted: Float32Array, v: number): number {
  let lo = 0;
  let hi = sorted.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (sorted[mid] < v) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Advances the burn in `out` (w*h*4 RGBA, the card as it looked last frame; start
 * from a copy of `art`) from front `prevFront` to `front`. Only pixels whose look
 * can change are touched: from the char band behind the old line to the scorch
 * ahead of the new one. `time` (s) drives the flicker.
 */
export function renderBurn(
  out: Uint8ClampedArray,
  art: Uint8ClampedArray,
  field: BurnField,
  front: number,
  time: number,
  prevFront = -Infinity
): BurnGlow {
  const { t, w, order, sorted } = field;
  let gx = 0;
  let gy = 0;
  let gn = 0;
  let x0 = w;
  let y0 = field.h;
  let x1 = -1;
  let y1 = -1;
  const lo = lowerBound(sorted, prevFront - CHAR - 0.002);
  const hi = lowerBound(sorted, front + SCORCH);
  for (let k = lo; k < hi; k++) {
    const i = order[k];
    const px = i % w;
    const py = (i / w) | 0;
    if (px < x0) x0 = px;
    if (px > x1) x1 = px;
    if (py < y0) y0 = py;
    if (py > y1) y1 = py;
    const o = i * 4;
    const a = art[o + 3];
    const d = t[i] - front;
    if (a === 0 || d < -CHAR) {
      out[o + 3] = 0;
      continue;
    }
    if (d < 0) {
      // Char: black, curling, thinning to nothing.
      const c = (d + CHAR) / CHAR;
      out[o] = 26;
      out[o + 1] = 17;
      out[o + 2] = 13;
      out[o + 3] = a * c * c * 0.95;
      continue;
    }
    if (d < LINE) {
      // The line: yellow-white in the middle, orange at its edges, flickering.
      const m = 1 - Math.abs(d / LINE - 0.45) * 1.8;
      const f = 0.78 + 0.22 * Math.sin(t[i] * 140 + time * 23);
      const hot = Math.max(0, m) * f;
      out[o] = 255;
      out[o + 1] = 105 + 135 * hot;
      out[o + 2] = 25 + 120 * hot * hot;
      out[o + 3] = a;
      gx += px;
      gy += py;
      gn++;
      continue;
    }
    // Scorch: the paper browns and darkens ahead of the line.
    const s = Math.pow(1 - (d - LINE) / (SCORCH - LINE), 1.6);
    const br = 1 - 0.62 * s;
    out[o] = art[o] * br + 92 * s * 0.55;
    out[o + 1] = art[o + 1] * br + 48 * s * 0.4;
    out[o + 2] = art[o + 2] * br * (1 - 0.3 * s);
    out[o + 3] = a;
  }
  const dirty = x1 >= 0 ? { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } : { x: 0, y: 0, w: 0, h: 0 };
  return gn > 0 ? { x: gx / gn, y: gy / gn, amount: gn, dirty } : { x: 0, y: 0, amount: 0, dirty };
}
