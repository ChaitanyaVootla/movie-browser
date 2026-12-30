/** The stone's surface as one small tile that repeats without a seam: its slopes, its height and large stains. Made once, a few rows at a time. */

export const TILE = 256;

export function hash(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth noise on a grid of `cells` to the tile, 0..1; `u`, `v` in shares of the tile. */
function smooth(u: number, v: number, cells: number, seed: number): number {
  const [x, y] = [u * cells, v * cells];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [a, b] = [x - i, y - j];
  const [s, t] = [a * a * (3 - 2 * a), b * b * (3 - 2 * b)];
  const [i0, j0] = [((i % cells) + cells) % cells, ((j % cells) + cells) % cells];
  const [i1, j1] = [(i0 + 1) % cells, (j0 + 1) % cells];
  const top = hash(i0, j0, seed) * (1 - s) + hash(i1, j0, seed) * s;
  const low = hash(i0, j1, seed) * (1 - s) + hash(i1, j1, seed) * s;
  return top * (1 - t) + low * t;
}

/** Small round holes: gas bubbles that the lava kept. Depth 0..1. */
function holes(u: number, v: number, cells: number, seed: number): number {
  const [x, y] = [u * cells, v * cells];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  let deep = 0;
  for (let b = -1; b <= 1; b++) {
    for (let a = -1; a <= 1; a++) {
      const [p, q] = [(i + a + cells) % cells, (j + b + cells) % cells];
      if (hash(p, q, seed + 5) > 0.55) continue;
      const r = 0.1 + 0.26 * hash(p, q, seed + 7);
      const d = Math.hypot(x - i - a - hash(p, q, seed + 1), y - j - b - hash(p, q, seed + 3)) / r;
      if (d < 1) deep = Math.max(deep, 1 - d * d);
    }
  }
  return deep;
}

/** RGBA: slope across, slope along, height, stains. */
export function* stoneTile(): Generator<void, Uint8Array, void> {
  const n = TILE;
  const high = new Float32Array(n * n);
  const stain = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const [u, v] = [x / n, y / n];
      let h = 0;
      let share = 0.27;
      for (let o = 0, c = 4; o < 6; o++, c *= 2, share *= 0.78) h += (smooth(u, v, c, 11 + o) - 0.5) * share * 2;
      // Shallow flakes: the surface breaks in steps, not in hills.
      const step = smooth(u, v, 9, 41) * 5;
      const f = step - Math.floor(step);
      h += (f < 0.12 ? f / 0.12 : 1) * 0.1 - 0.05;
      h -= holes(u, v, 46, 71) * 0.2;
      high[y * n + x] = h;
      stain[y * n + x] = smooth(u, v, 5, 91) * 0.55 + smooth(u, v, 13, 92) * 0.3 + smooth(u, v, 37, 93) * 0.15;
    }
    if (y % 4 === 3) yield;
  }
  const out = new Uint8Array(n * n * 4);
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const at = (a: number, b: number) => high[((y + b + n) % n) * n + ((x + a + n) % n)];
      const o = (y * n + x) * 4;
      out[o] = byte(0.5 - (at(1, 0) - at(-1, 0)) * 1.5);
      out[o + 1] = byte(0.5 - (at(0, 1) - at(0, -1)) * 1.5);
      out[o + 2] = byte(0.5 + at(0, 0) * 0.8);
      out[o + 3] = byte(stain[y * n + x]);
    }
    if (y % 32 === 31) yield;
  }
  return out;
}
