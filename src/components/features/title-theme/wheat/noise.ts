/** Four independent cloudy noises in one tile that repeats without a seam: strands, cloud edges, dust. */
import { createRng } from "../kit";

export const TILE = 128;

export function noiseTile(seed: number): Uint8Array {
  const out = new Uint8Array(TILE * TILE * 4);
  const rng = createRng(seed);
  const sum = new Float32Array(TILE * TILE);
  for (let ch = 0; ch < 4; ch++) {
    sum.fill(0);
    for (const [cells, weight] of [[8, 0.55], [16, 0.3], [32, 0.15]] as const) {
      const grid = Float32Array.from({ length: cells * cells }, () => rng());
      const at = Array.from({ length: TILE }, (_, i) => {
        const g = (i / TILE) * cells;
        const k = Math.floor(g);
        const f = g - k;
        return [k % cells, (k + 1) % cells, f * f * (3 - 2 * f)] as const;
      });
      for (let y = 0; y < TILE; y++) {
        const [y0, y1, fy] = at[y];
        for (let x = 0; x < TILE; x++) {
          const [x0, x1, fx] = at[x];
          const a = grid[y0 * cells + x0] * (1 - fx) + grid[y0 * cells + x1] * fx;
          const b = grid[y1 * cells + x0] * (1 - fx) + grid[y1 * cells + x1] * fx;
          sum[y * TILE + x] += weight * (a * (1 - fy) + b * fy);
        }
      }
    }
    // Stretched so that thresholds in the shaders mean something: mean 0.5, most of it within 0..1.
    for (let i = 0; i < sum.length; i++) out[i * 4 + ch] = 255 * Math.min(1, Math.max(0, 0.5 + (sum[i] - 0.5) * 1.9));
  }
  return out;
}
