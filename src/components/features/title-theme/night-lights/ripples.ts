/** A square of small waves that fits itself on all sides: steepness along both axes and height, one byte each. Pure. */
import type { Rng } from "../kit";

export const TILE = 256;

/** Fills rows `from`..`to`, so that the page can breathe in between. Create the waves once with `wavesOf`. */
export interface Wave {
  kx: number;
  ky: number;
  at: number;
  tall: number;
}

export function wavesOf(rng: Rng): Wave[] {
  const out: Wave[] = [];
  for (let i = 0; i < 46; i++) {
    // More of the long ones, all a little crosswise to the wind (which blows along x and towards the viewer).
    const k = 3 + 31 * ((i + 0.5) / 46) ** 1.5;
    const a = 1.05 + (rng() + rng() + rng() - 1.5) * 1.25;
    const kx = Math.round(Math.cos(a) * k);
    const ky = Math.round(Math.sin(a) * k);
    if (!kx && !ky) continue;
    out.push({ kx, ky, at: Math.floor(rng() * TILE), tall: (0.7 + 0.6 * rng()) / Math.hypot(kx, ky) ** 1.18 });
  }
  return out;
}

const SIN = Float32Array.from({ length: TILE }, (_, i) => Math.sin((i / TILE) * Math.PI * 2));

export function rippleRows(waves: readonly Wave[], out: Uint8Array, from: number, to: number): void {
  const mask = TILE - 1;
  const steep = 1 / Math.sqrt(waves.reduce((s, w) => s + ((w.tall * Math.hypot(w.kx, w.ky)) ** 2) / 4, 0));
  const tall = 1 / Math.sqrt(waves.reduce((s, w) => s + (w.tall * w.tall) / 2, 0));
  for (let y = from; y < to; y++)
    for (let x = 0; x < TILE; x++) {
      let [sx, sy, h] = [0, 0, 0];
      for (const w of waves) {
        const p = (w.kx * x + w.ky * y + w.at) & mask;
        const c = SIN[(p + TILE / 4) & mask] * w.tall;
        h += SIN[p] * w.tall;
        sx += c * w.kx;
        sy += c * w.ky;
      }
      const o = (y * TILE + x) * 4;
      // One standard deviation is 40 steps.
      out[o] = 128 + Math.max(-127, Math.min(127, sx * steep * 40));
      out[o + 1] = 128 + Math.max(-127, Math.min(127, sy * steep * 40));
      out[o + 2] = 128 + Math.max(-127, Math.min(127, h * tall * 40));
      out[o + 3] = 255;
    }
}
