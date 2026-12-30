/** The letters as ground for six feet: where their top edge is, and real places on them to hold. Pure; layer px, y down. */
import { clamp, type Rect } from "../kit";
import type { V3 } from "./vec";

export interface Ground {
  ink: Rect;
  /** First ink from above per column of the letters (px from their top), Infinity in a gap. */
  tops: Float32Array;
  /** Smoothed top edge the body follows, per column. */
  level: Float32Array;
  /** The height its body keeps above: the tallest stem near each column, rounded off. */
  crown: Float32Array;
  /** Is there ink at this place of the layer? */
  solid: (x: number, y: number) => boolean;
}
/** How thick the letters are, px: the far feet hold their back edge. */
export const THICK = 9;

/** `tops` = the first ink per column (px from the top of the letters), one per px of their width. */
export function groundOf(ink: Rect, tops: Float32Array, size: number, solid?: (x: number, y: number) => boolean): Ground {
  const w = tops.length;
  const h = ink.height;
  const reach = Math.max(4, Math.round(size * 0.2));
  const rough = new Float32Array(w);
  let last = 0;
  for (let x = 0; x < w; x++) {
    const near: number[] = [];
    for (let k = Math.max(0, x - reach); k <= Math.min(w - 1, x + reach); k++) if (tops[k] < h * 0.6) near.push(tops[k]);
    near.sort((a, b) => a - b);
    last = near.length > 2 ? near[Math.floor(near.length * 0.3)] : last;
    rough[x] = last;
  }
  let level = rough;
  for (let pass = 0; pass < 2; pass++) {
    const next = new Float32Array(w);
    let sum = 0;
    const at = (i: number) => level[clamp(i, 0, w - 1)];
    for (let i = -reach; i <= reach; i++) sum += at(i);
    for (let x = 0; x < w; x++) {
      next[x] = sum / (2 * reach + 1);
      sum += at(x + reach + 1) - at(x - reach);
    }
    level = next;
  }
  // It stays above whatever is tall under its body and its hind wings.
  const half = Math.round(size * 0.2);
  const soft = Math.round(size * 0.06);
  const high = level.map((l, x) => {
    let y = l;
    for (let k = Math.max(0, x - half); k <= Math.min(w - 1, x + half); k++) y = Math.min(y, tops[k]);
    return y;
  });
  const crown = high.map((_, x) => {
    let sum = 0;
    for (let k = -soft; k <= soft; k++) sum += high[clamp(x + k, 0, w - 1)];
    return sum / (2 * soft + 1);
  });
  return {
    ink,
    tops,
    level,
    crown,
    solid: solid ?? ((x, y) => y - ink.top - tops[clamp(Math.round(x - ink.left), 0, w - 1)] < 8),
  };
}

const along = (g: Ground, line: Float32Array, x: number): number => {
  const i = clamp(x - g.ink.left, 0, line.length - 1.001);
  const k = Math.floor(i);
  return g.ink.top + line[k] + (line[k + 1] - line[k]) * (i - k);
};
export const levelAt = (g: Ground, x: number): number => along(g, g.level, x);
export const crownAt = (g: Ground, x: number): number => along(g, g.crown, x);

/**
 * The hold nearest to x: on the top edge, at its back (`deep` < 0) or on the face just under the edge (`deep` > 0, px towards the viewer).
 * World place (y up).
 */
export function holdAt(g: Ground, x: number, deep: number, size: number): V3 {
  const n = g.tops.length;
  const want = x - g.ink.left;
  const flat = levelAt(g, x) - g.ink.top;
  let best = -1;
  let cost = Infinity;
  const reach = Math.ceil(size * 0.45);
  for (let i = Math.max(0, Math.floor(want - reach)); i <= Math.min(n - 1, want + reach); i++) {
    if (!Number.isFinite(g.tops[i])) continue;
    // A narrow point or the round of a letter's shoulder is a poorer hold than a flat top.
    const slope = Math.abs(g.tops[Math.max(0, i - 2)] - g.tops[Math.min(n - 1, i + 2)]);
    const c = Math.abs(i - want) + Math.abs(g.tops[i] - flat) * 0.9 + Math.min(12, Number.isFinite(slope) ? slope : 6) * 0.35;
    if (c < cost) {
      cost = c;
      best = i;
    }
  }
  if (best < 0) return [x, -levelAt(g, x), clamp(deep, -THICK, 3)];
  const px = g.ink.left + best;
  const top = g.ink.top + g.tops[best];
  let y = top + (deep > 0 ? 2 + Math.min(size * 0.14, deep * 0.75) : 1);
  while (y > top + 1 && !g.solid(px, y)) y -= 1;
  return [px, -y, deep > 0 ? 1.5 : Math.max(-THICK, deep)];
}
