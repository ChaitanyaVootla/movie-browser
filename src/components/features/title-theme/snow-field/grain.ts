/** The fine relief of snow in one tile that repeats without a seam: slopes (r, g), height (b). */
import { createRng } from "../kit";

export const TILE = 256;

export function* grainTile(seed: number): Generator<void, Uint8Array, void> {
  const N = TILE;
  const h = new Float32Array(N * N);
  const rng = createRng(seed);
  for (const [cells, weight] of [[12, 0.5], [28, 0.42], [64, 0.36], [128, 0.3], [256, 0.16]] as const) {
    const grid = Float32Array.from({ length: cells * cells }, () => rng() - 0.5);
    const at = Array.from({ length: N }, (_, i) => {
      const g = (i / N) * cells;
      const k = Math.floor(g);
      const f = g - k;
      return [k % cells, (k + 1) % cells, f * f * (3 - 2 * f)] as const;
    });
    for (let y = 0; y < N; y++) {
      const [y0, y1, fy] = at[y];
      for (let x = 0; x < N; x++) {
        const [x0, x1, fx] = at[x];
        const a = grid[y0 * cells + x0] * (1 - fx) + grid[y0 * cells + x1] * fx;
        const b = grid[y1 * cells + x0] * (1 - fx) + grid[y1 * cells + x1] * fx;
        h[y * N + x] += weight * (a * (1 - fy) + b * fy);
      }
      if (y % 32 === 31) yield;
    }
  }
  const out = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const i = (y * N + x) * 4;
      const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)];
      const dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
      out[i] = 127.5 + 300 * dx;
      out[i + 1] = 127.5 + 300 * dy;
      out[i + 2] = Math.max(0, Math.min(255, 127.5 + 190 * h[y * N + x]));
      out[i + 3] = 255;
    }
    if (y % 48 === 47) yield;
  }
  return out;
}
