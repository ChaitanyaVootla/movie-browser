/** Four even noises in one small tile (8, 16, 32 and 64 cells to its side), for wood, skin, flames and ground. */
import { createRng } from "../kit";

export const NOISE = 128;

export function* noiseTile(seed: number): Generator<void, Uint8Array, void> {
  const rng = createRng(seed);
  const out = new Uint8Array(NOISE * NOISE * 4);
  const ease = (t: number) => t * t * (3 - 2 * t);
  for (let c = 0; c < 4; c++) {
    const cells = 8 << c;
    const values = Float32Array.from({ length: cells * cells }, () => rng());
    const step = cells / NOISE;
    for (let y = 0; y < NOISE; y++) {
      const v = y * step;
      const j = Math.floor(v);
      const b = ease(v - j);
      const [r0, r1] = [j * cells, ((j + 1) % cells) * cells];
      for (let x = 0; x < NOISE; x++) {
        const u = x * step;
        const i = Math.floor(u);
        const a = ease(u - i);
        const k = (i + 1) % cells;
        const top = values[r0 + i] * (1 - a) + values[r0 + k] * a;
        const low = values[r1 + i] * (1 - a) + values[r1 + k] * a;
        out[(y * NOISE + x) * 4 + c] = Math.round(255 * (top * (1 - b) + low * b));
      }
      if (y % 32 === 31) yield;
    }
  }
  return out;
}
