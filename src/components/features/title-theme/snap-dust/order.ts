/**
 * Who goes, and in what order. Pure.
 *
 * The snap takes exactly half of the letters, whole, chosen at random. Across
 * the logo it travels from one side to the other; inside a letter it starts at
 * one corner and its edges, and eats inward (the way people go in the film: a
 * hand frays first, then it spreads). Noise makes the front ragged, in patches
 * a few flakes wide rather than single specks.
 */

import type { Cells } from "./cells";

export type Rng = () => number;

/** mulberry32: small, seedable, good enough for motion. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Exactly half of `n` letters (an odd count rounds either way at random), as a
 * 0/1 mask. Never all of them and never none, as long as there are two.
 */
export function pickHalf(n: number, rng: Rng): Uint8Array {
  const mask = new Uint8Array(n);
  if (n < 2) return mask;
  const take = n % 2 === 0 ? n / 2 : rng() < 0.5 ? (n - 1) / 2 : (n + 1) / 2;
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (let i = 0; i < take; i += 1) mask[order[i]] = 1;
  return mask;
}

/**
 * Half of each row of letters: the big title letters and the small subtitle
 * letters are halved apart, so the snap takes half of every word rather than,
 * by chance, mostly the small ones. Rules (shapes much wider than tall) are
 * not letters: they stay.
 */
export function pickHalfByRow(boxes: readonly Bounds[], rng: Rng): Uint8Array {
  const n = boxes.length;
  const mask = new Uint8Array(n);
  const tallest = boxes.reduce((m, b) => Math.max(m, b.y1 - b.y0), 0);
  const rows: number[][] = [[], []];
  boxes.forEach((b, k) => {
    const h = b.y1 - b.y0;
    if (b.x1 - b.x0 > h * 5) return;
    rows[h >= tallest * 0.5 ? 0 : 1].push(k);
  });
  for (const row of rows) {
    const half = pickHalf(row.length, rng);
    row.forEach((k, j) => {
      mask[k] = half[j];
    });
  }
  // A logo of one letter per row: take one of the whole set at least.
  if (!mask.some((v) => v) && n >= 2) mask[Math.floor(rng() * n)] = 1;
  return mask;
}

function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise, 0..1, features about `scale` units wide. */
export function valueNoise(x: number, y: number, scale: number, seed: number): number {
  const fx = x / scale;
  const fy = y / scale;
  const ix = Math.floor(fx);
  const iy = Math.floor(fy);
  const tx = fx - ix;
  const ty = fy - iy;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);
  const a = hash(ix, iy, seed);
  const b = hash(ix + 1, iy, seed);
  const c = hash(ix, iy + 1, seed);
  const d = hash(ix + 1, iy + 1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

export interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * When each cell of the chosen letters turns to ash, 0..1 of the snap's
 * duration (`Infinity` for cells that stay). `fromRight` runs the sweep right
 * to left. The order inside each letter starts at a random corner.
 */
export function snapTimes(
  cells: Cells,
  letters: readonly Bounds[],
  chosen: Uint8Array,
  rng: Rng,
  fromRight = false
): Float32Array {
  const out = new Float32Array(cells.count).fill(Infinity);
  let left = Infinity;
  let right = -Infinity;
  for (let k = 0; k < letters.length; k += 1) {
    if (!chosen[k]) continue;
    left = Math.min(left, letters[k].x0);
    right = Math.max(right, letters[k].x1);
  }
  if (!Number.isFinite(left)) return out;
  const span = Math.max(1, right - left);
  const seed = Math.floor(rng() * 1e9);
  const noiseScale = cells.size * 5;
  let lo = Infinity;
  let hi = -Infinity;
  for (let k = 0; k < letters.length; k += 1) {
    if (!chosen[k]) continue;
    const box = letters[k];
    // The corner this letter frays from: mostly a top one (the wind lifts it).
    const cornerX = rng() < 0.5 ? box.x0 : box.x1;
    const cornerY = rng() < 0.75 ? box.y0 : box.y1;
    const diag = Math.max(1, Math.hypot(box.x1 - box.x0, box.y1 - box.y0));
    const deepest = Math.max(1, cells.maxDepth[k]);
    for (let i = cells.start[k]; i < cells.start[k + 1]; i += 1) {
      const cx = cells.x[i] + cells.size / 2;
      const cy = cells.y[i] + cells.size / 2;
      const along = fromRight ? (right - cx) / span : (cx - left) / span;
      const corner = Math.hypot(cx - cornerX, cy - cornerY) / diag;
      const inward = cells.depth[i] / deepest;
      const noise = valueNoise(cx, cy, noiseScale, seed) - 0.5;
      const t = 0.5 * along + 0.3 * corner + 0.2 * inward + 0.32 * noise;
      out[i] = t;
      if (t < lo) lo = t;
      if (t > hi) hi = t;
    }
  }
  // Normalise to 0..1.
  const range = Math.max(1e-6, hi - lo);
  for (let i = 0; i < cells.count; i += 1) if (out[i] !== Infinity) out[i] = (out[i] - lo) / range;
  return out;
}

/**
 * Scroll: how far (0..1 of the scroll range) the page must move before each
 * cell goes. Left to right, ragged, never at 0 (a nudge does nothing).
 */
export function scrollThresholds(cells: Cells, width: number, seed: number): Float32Array {
  const out = new Float32Array(cells.count);
  const noiseScale = cells.size * 6;
  for (let i = 0; i < cells.count; i += 1) {
    const cx = cells.x[i] + cells.size / 2;
    const cy = cells.y[i] + cells.size / 2;
    const along = cx / Math.max(1, width);
    const noise = valueNoise(cx, cy, noiseScale, seed);
    out[i] = Math.min(0.97, 0.06 + 0.72 * along + 0.2 * noise);
  }
  return out;
}

/** Cell indices sorted by `times` (ascending), only finite ones. */
export function sortedByTime(times: Float32Array): Int32Array {
  const idx: number[] = [];
  for (let i = 0; i < times.length; i += 1) if (Number.isFinite(times[i])) idx.push(i);
  idx.sort((a, b) => times[a] - times[b]);
  return Int32Array.from(idx);
}
