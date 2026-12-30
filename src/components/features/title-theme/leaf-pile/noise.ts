/** Two seamless tiles that every leaf is painted from: soft clouds (0..1, even spread) and a net of fine cells (1 on its threads). */
import { createRng } from "../kit";

export const TILE = 256;

export interface Tiles {
  cloud: Float32Array;
  fine: Float32Array;
  net: Float32Array;
}

/** Adds one octave of smooth value noise with `cells` cells across the tile. */
function octave(out: Float32Array, cells: number, amount: number, rng: () => number): void {
  const grid = Float32Array.from({ length: cells * cells }, rng);
  const ease = (t: number) => t * t * (3 - 2 * t);
  for (let y = 0; y < TILE; y++) {
    const gy = (y / TILE) * cells;
    const y0 = Math.floor(gy);
    const fy = ease(gy - y0);
    const a = (y0 % cells) * cells;
    const b = ((y0 + 1) % cells) * cells;
    for (let x = 0; x < TILE; x++) {
      const gx = (x / TILE) * cells;
      const x0 = Math.floor(gx);
      const fx = ease(gx - x0);
      const x1 = (x0 + 1) % cells;
      const top = grid[a + x0] + (grid[a + x1] - grid[a + x0]) * fx;
      const low = grid[b + x0] + (grid[b + x1] - grid[b + x0]) * fx;
      out[y * TILE + x] += (top + (low - top) * fy) * amount;
    }
  }
}

/** Stretched so that half of the tile lies under 0.5 and little is lost at the ends. */
function spread(a: Float32Array): Float32Array {
  let [mean, dev] = [0, 0];
  for (const v of a) mean += v / a.length;
  for (const v of a) dev += (v - mean) ** 2 / a.length;
  const k = 0.23 / Math.sqrt(dev || 1);
  return a.map((v) => Math.min(1, Math.max(0, 0.5 + (v - mean) * k)));
}

/** In slices: each `yield` is a good moment to let the page work. */
export function* noiseTiles(seed: number): Generator<void, Tiles, void> {
  const rng = createRng(seed);
  const cloud = new Float32Array(TILE * TILE);
  for (const [cells, amount] of [[4, 1], [9, 0.6], [19, 0.34], [41, 0.2]] as const) {
    octave(cloud, cells, amount, rng);
    yield;
  }
  const fine = new Float32Array(TILE * TILE);
  for (const [cells, amount] of [[34, 1], [71, 0.7], [128, 0.5]] as const) {
    octave(fine, cells, amount, rng);
    yield;
  }
  const net = new Float32Array(TILE * TILE);
  const cells = 30;
  const [px, py] = [Float32Array.from({ length: cells * cells }, rng), Float32Array.from({ length: cells * cells }, rng)];
  for (let y = 0; y < TILE; y++) {
    for (let x = 0; x < TILE; x++) {
      const [gx, gy] = [(x / TILE) * cells, (y / TILE) * cells];
      const [cx, cy] = [Math.floor(gx), Math.floor(gy)];
      let near = 9;
      let next = 9;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const k = ((cy + j + cells) % cells) * cells + ((cx + i + cells) % cells);
          const d = Math.hypot(cx + i + px[k] - gx, cy + j + py[k] - gy);
          if (d < near) [next, near] = [near, d];
          else if (d < next) next = d;
        }
      }
      net[y * TILE + x] = Math.max(0, 1 - (next - near) * 5);
    }
    if (y % 24 === 23) yield;
  }
  return { cloud: spread(cloud), fine: spread(fine), net };
}
