/** Packed, dry earth as a heap of single bodies (pure): clods of every size, stones, and roots that hang through it. */
import { between, type Rect, type Rng } from "../kit";
import type { Body } from "./ground/bake-ground";

export const [CLOD, STONE, ROOT] = [0, 1, 2];
/** Radii of the clods, css px, and how much of the ground each size would cover alone. Small ones fill, big ones carry the form. */
const SIZES: readonly (readonly [from: number, to: number, cover: number])[] = [[0.8, 1.6, 0.75], [1.6, 3.2, 0.6], [3.2, 6.5, 0.4], [6.5, 13, 0.34], [13, 23, 0.3], [23, 38, 0.17]];

/** A root: a chain of overlapping balls that wanders and gets thinner. */
export function rootOf(rng: Rng, x: number, y: number, way: number, long: number, r: number, lift: number): Body[] {
  const out: Body[] = [];
  const along = way;
  let bend = 0;
  const tone = between(rng, 0.52, 0.66);
  for (let gone = 0; gone < long; ) {
    const now = r * (1 - 0.86 * (gone / long)) + 0.45;
    const step = Math.max(0.6, now * 0.36);
    // It wanders, but never ties a knot.
    bend = bend * 0.985 + ((rng() - 0.5) * 0.05 - (way - along) * 0.0016) * (step / 1.4);
    way += bend * step * 0.35;
    x += Math.cos(way) * step;
    y += Math.sin(way) * step;
    gone += step;
    out.push([x, y, now * between(rng, 0.96, 1.06), way, rng(), ROOT, lift * (0.75 + 0.25 * Math.sin(gone / 37)), 0.95, tone, 1]);
    if (now > 1.5 && rng() < 0.012 * step) out.push(...rootOf(rng, x, y, way + (rng() < 0.5 ? -1 : 1) * between(rng, 0.5, 1.2), long * between(rng, 0.15, 0.4), now * 0.5, lift * 0.8));
  }
  return out;
}

/** All bodies of the ground on `area`; `ink` is where the letters lie, `size` the scale of the whole. */
export function earth(rng: Rng, area: Rect, ink: Rect, size: number): Body[] {
  const out: Body[] = [];
  const all = area.width * area.height;
  for (const [from, to, cover] of SIZES) {
    const mean = ((from + to) / 2) * size;
    const n = Math.min(42_000, Math.round((all * cover) / (Math.PI * mean * mean)));
    for (let i = 0; i < n; i++) {
      const r = between(rng, from, to) * size;
      const x = area.left + rng() * area.width;
      const y = area.top + rng() * area.height;
      const stone = from > 1 && rng() < 0.035;
      // Big ones lie deeper, small ones also on top of the big ones.
      const lift = r > 8 ? -r * between(rng, 0.25, 0.6) : r > 3 ? r * between(rng, -0.7, 0.3) : rng() < 0.12 ? between(rng, 1, 9) : r * between(rng, -0.95, 0.15);
      out.push([x, y, r, rng() * 6.283, rng(), stone ? STONE : CLOD, lift, stone ? between(rng, 0.5, 0.75) : between(rng, 0.7, 1.15), stone ? between(rng, 0.74, 0.98) : between(rng, 0.06, 0.48), between(rng, 1, 1.35)]);
    }
  }
  const [w, h] = [area.width, area.height];
  const roots: readonly (readonly [number, number, number, number, number, number])[] = [
    [ink.left + ink.width * 0.12, area.top - 8, 1.25, h * 0.42, 5, 9],
    [ink.left + ink.width * 0.94, area.top - 8, 1.9, h * 0.8, 6.5, 9],
    [area.left + w * 0.86, area.top - 6, 1.7, h * 0.9, 4, 8],
    [area.left - 8, ink.top + ink.height * 0.92, -0.12, w * 0.5, 4.2, 8],
    [ink.left + ink.width * 0.55, area.top - 6, 1.4, h * 0.3, 2.6, 7],
    [area.left + w * 0.7, area.top + h + 8, -1.9, h * 0.6, 4.5, 8],
  ];
  for (const [x, y, way, long, r, lift] of roots) out.push(...rootOf(rng, x, y, way, long, r * size, lift));
  return out;
}
