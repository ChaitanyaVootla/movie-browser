/** Clouds as a small sheet that repeats without a seam: r = the big billows, g = the small ones, b and a = how each rises towards the sun (128 = level). Pure. */
import { createRng } from "../kit";

export const SHEET = 256;
/** Towards the sun, seen from above: low over the foot of the hero, so every letter throws its own shadow up the page. */
export const SUN: readonly [number, number] = [-0.42, 0.9075];

type Field = (x: number, y: number) => number;

/** Smooth hills. */
function hills(cells: number, seed: number): Field {
  const rng = createRng(seed);
  const v = Float32Array.from({ length: cells * cells }, () => rng());
  const at = (a: number, b: number) => v[(((b % cells) + cells) % cells) * cells + (((a % cells) + cells) % cells)];
  return (x, y) => {
    const [ix, iy] = [Math.floor(x), Math.floor(y)];
    const [fx, fy] = [x - ix, y - iy];
    const [sx, sy] = [fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)];
    const [p, q] = [at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sx, at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sx];
    return p + (q - p) * sy;
  };
}

/** Domes that press against each other, as the tops of clouds do. */
function domes(cells: number, seed: number): Field {
  const rng = createRng(seed);
  const n = cells * cells;
  const [px, py, r] = [0, 1, 2].map(() => Float32Array.from({ length: n }, () => rng()));
  return (x, y) => {
    const [ix, iy] = [Math.floor(x), Math.floor(y)];
    let best = 0;
    for (let b = iy - 1; b <= iy + 1; b++) {
      for (let a = ix - 1; a <= ix + 1; a++) {
        const i = (((b % cells) + cells) % cells) * cells + (((a % cells) + cells) % cells);
        const [dx, dy] = [a + 0.15 + 0.7 * px[i] - x, b + 0.15 + 0.7 * py[i] - y];
        const size = 0.84 + 0.36 * r[i];
        const d = 1 - (dx * dx + dy * dy) / (size * size);
        if (d > best) best = d;
      }
    }
    return Math.sqrt(best);
  };
}

export function* cloudSheet(seed = 11, n = SHEET): Generator<void, Uint8Array, void> {
  const [broad, warpX, warpY] = [hills(3, seed), hills(6, seed + 50), hills(6, seed + 51)];
  const big = [5, 11, 23].map((c, i) => ({ f: domes(c, seed + 1 + i), c, w: [1, 0.5, 0.24][i] }));
  const small = [9, 19, 41].map((c, i) => ({ f: domes(c, seed + 20 + i), c, w: [1, 0.55, 0.3][i] }));
  const height = [new Float32Array(n * n), new Float32Array(n * n)];
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const [u, v] = [x / n, y / n];
      const [du, dv] = [(warpX(u * 6, v * 6) - 0.5) * 0.055, (warpY(u * 6, v * 6) - 0.5) * 0.055];
      let [a, b] = [broad(u * 3, v * 3) * 1.5, 0];
      for (const o of big) a += o.f((u + du) * o.c, (v + dv) * o.c) * o.w;
      for (const o of small) b += o.f((u + dv) * o.c, (v + du) * o.c) * o.w;
      height[0][y * n + x] = a;
      height[1][y * n + x] = b;
    }
    if (y % 6 === 5) yield;
  }
  const out = new Uint8Array(n * n * 4);
  for (const [c, h] of height.entries()) {
    let [lo, hi] = [Infinity, -Infinity];
    for (const v of h) [lo, hi] = [Math.min(lo, v), Math.max(hi, v)];
    const at = (x: number, y: number) => h[((y + n) % n) * n + ((x + n) % n)];
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const i = (y * n + x) * 4;
        out[i + c] = Math.round(((at(x, y) - lo) / (hi - lo)) * 255);
        // Ground that falls away towards the sun faces it.
        const rise = ((at(x + 1, y) - at(x - 1, y)) * SUN[0] + (at(x, y + 1) - at(x, y - 1)) * SUN[1]) / (hi - lo);
        out[i + 2 + c] = Math.round(128 - 127 * Math.tanh(rise * (c === 0 ? 7 : 4)));
      }
    }
    yield;
  }
  return out;
}
