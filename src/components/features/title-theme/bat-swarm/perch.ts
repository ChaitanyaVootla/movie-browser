/** Where a bat can hang on the title: from the lower edge of a letter, its feet on the letter's face, over as little of the letters as possible. Pure. */
import type { Point } from "../kit";

export interface Hold extends Point {
  /** Length it can hang there, px. */
  length: number;
}
export interface HoldOptions {
  /** How long a hanging bat would like to be, and the least that still looks like one. */
  length: number;
  least: number;
  /** Free px under the letters (down to the next line of text). */
  below: number;
  /** Least distance between two bats. */
  apart: number;
  count: number;
}
const INK = 128;
/** Its thin legs may lie over a letter; what is under them may hide this much of it at most. */
const LEGS = 0.24;
const MOST = 0.15;
/** Half as wide as this, from the feet down: narrow at the legs, widest at the breast, then the ears. */
const halfAt = (t: number): number => (t < 0.12 ? 0.05 : t < 0.5 ? 0.05 + (t - 0.12) * 0.37 : t < 0.75 ? 0.19 : 0.13);

/** `alpha` is the title's ink, w x h px; the holds are in its px. Best first. */
export function findHolds(alpha: ArrayLike<number>, w: number, h: number, o: HoldOptions): Hold[] {
  if (alpha.length < w * h || w < 12 || h < 6) return [];
  const ink = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && alpha[y * w + x] > INK;
  const found: (Hold & { cost: number })[] = [];
  const grip = Math.max(1, Math.round(o.length * 0.05));
  // Not half off the ends of the title.
  const side = Math.max(grip, Math.round(o.least * 0.4));
  for (let x = side; x < w - side; x += 2)
    for (let edge = 2; edge <= h; edge++) {
      // A lower edge both feet can hold.
      if (!ink(x, edge - 1) || ink(x, edge) || ![-grip, grip].every((d) => ink(x + d, edge - 1) || ink(x + d, edge - 2) || ink(x + d, edge - 3))) continue;
      const room = h + o.below - edge;
      const length = Math.min(o.length, room / (1 - LEGS));
      if (length < o.least) continue;
      // Only as far up the face as it needs to.
      const y = edge - Math.round(Math.max(0, length - room));
      if (!ink(x, y - 1) && y !== edge) continue;
      // Rows in which a bar of the letter goes on past it on both sides: hidden, it turns an E into an F.
      let [covered, all, bar] = [0, 0, 0];
      for (let yy = y + 1; yy < y + length; yy += 2) {
        const half = Math.round(length * halfAt((yy - y) / length));
        if (yy > y + length * 0.25 && ink(x - half + 1, yy) && ink(x, yy) && (ink(x + half + 2, yy) || ink(x - half - 2, yy))) bar++;
        for (let xx = x - half; xx <= x + half; xx += 2) {
          all++;
          if (ink(xx, yy)) covered++;
        }
      }
      const share = covered / Math.max(1, all);
      if (share > MOST) continue;
      found.push({ x, y, length, cost: share * 3 + (1 - length / o.length) * 0.5 + (bar > 1 ? 5 : 0) });
    }
  found.sort((a, b) => a.cost - b.cost);
  const out: Hold[] = [];
  for (const { x, y, length, cost } of found) {
    // The bars only when there is hardly anything else.
    if (out.length >= o.count || (cost >= 0.6 && out.length > 2)) break;
    if (out.every((p) => Math.abs(p.x - x) >= o.apart)) out.push({ x, y, length });
  }
  return out;
}

/** On a phone there is little room under the letters: some hang from the dark upper edge of the picture, in the clear sky beside him. */
export function ceilingHolds(width: number, clear: number): Hold[] {
  return ([[0.14, 56], [0.37, 66], [0.62, 50], [0.86, 60], [0.24, 46]] as const).map(([u, length]) => ({ x: Math.round(u * clear), y: 3, length: Math.round(length * Math.min(1.25, width / 390)) }));
}

/** Without readable letters: along their lower edge. */
export function plainHolds(w: number, h: number, o: HoldOptions): Hold[] {
  const length = Math.min(o.length, o.below);
  const all = Math.min(o.count, Math.floor(w / o.apart));
  if (length < o.least) return [];
  return Array.from({ length: all }, (_, i) => ({ x: (w * (i + 0.5)) / all, y: h, length }));
}
