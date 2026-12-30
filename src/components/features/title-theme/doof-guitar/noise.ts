/** Four independent cloudy noises in one tile that repeats without a seam. Slopes, not values, sit on the grid: no lattice shows when it is stretched. */
import { createRng } from "../kit";

export const TILE = 256;
const OCTAVES = [[5, 0.5], [11, 0.28], [23, 0.15], [47, 0.07]] as const;
/** How far it spreads round its middle. */
const SPREAD = 0.215;
const MIDDLE = 0.46;

let made: Uint8ClampedArray | null = null;
/** The storm's own tile, made once for both stages. */
export const stormNoise = (): Uint8ClampedArray => (made ??= noiseTile(76));

export function noiseTile(seed: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(TILE * TILE * 4);
  const sum = new Float32Array(TILE * TILE);
  const rng = createRng(seed);
  for (let ch = 0; ch < 4; ch++) {
    sum.fill(0);
    for (const [cells, weight] of OCTAVES) {
      const gx = new Float32Array(cells * cells);
      const gy = new Float32Array(cells * cells);
      for (let i = 0; i < gx.length; i++) {
        const a = rng() * Math.PI * 2;
        gx[i] = Math.cos(a);
        gy[i] = Math.sin(a);
      }
      const cell = new Uint8Array(TILE);
      const part = new Float32Array(TILE);
      const ease = new Float32Array(TILE);
      for (let i = 0; i < TILE; i++) {
        const g = (i / TILE) * cells;
        cell[i] = Math.floor(g);
        const f = (part[i] = g - cell[i]);
        ease[i] = f * f * f * (f * (f * 6 - 15) + 10);
      }
      for (let y = 0; y < TILE; y++) {
        const up = cell[y] * cells;
        const down = ((cell[y] + 1) % cells) * cells;
        const v = part[y];
        const t = ease[y];
        for (let x = 0; x < TILE; x++) {
          const l = cell[x];
          const r = l + 1 === cells ? 0 : l + 1;
          const u = part[x];
          const s = ease[x];
          const top = (gx[up + l] * u + gy[up + l] * v) * (1 - s) + (gx[up + r] * (u - 1) + gy[up + r] * v) * s;
          const low = (gx[down + l] * u + gy[down + l] * (v - 1)) * (1 - s) + (gx[down + r] * (u - 1) + gy[down + r] * (v - 1)) * s;
          sum[y * TILE + x] += weight * (top * (1 - t) + low * t);
        }
      }
    }
    let [mean, square] = [0, 0];
    for (const v of sum) mean += v / sum.length;
    for (const v of sum) square += (v - mean) ** 2 / sum.length;
    const k = SPREAD / Math.sqrt(square);
    for (let i = 0; i < sum.length; i++) out[i * 4 + ch] = 255 * (MIDDLE + (sum[i] - mean) * k);
  }
  return out;
}
