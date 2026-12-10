/**
 * The logo catching Mjolnir's light: the upper edges of every letter stroke
 * (a thin line where ink meets the air above it), lit along x by the thread
 * of light over the head, by sparks, and by the ring that spreads along the
 * letters when it lands. Pure; the drawing is in `run-mjolnir.ts`.
 */

/**
 * Pure: a mask (0..255 per pixel, w x h) of the strokes' upper edges: inked
 * pixels with no ink `gap` rows above them, `thick` px deep.
 */
export function upperEdges(alpha: ArrayLike<number>, w: number, h: number, { ink = 96, thick = 3, gap = 2 } = {}): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h);
  if (alpha.length < w * h) return out;
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      if (alpha[y * w + x] <= ink) continue;
      let open = true;
      for (let k = 1; k <= gap && open; k++) if (y - k >= 0 && alpha[(y - k) * w + x] > ink) open = false;
      if (!open) continue;
      for (let k = 0; k < thick && y + k < h; k++) {
        if (alpha[(y + k) * w + x] <= ink) break;
        out[(y + k) * w + x] = Math.max(out[(y + k) * w + x], 255 - k * 70);
      }
    }
  }
  return out;
}

export interface LightSource {
  /** Centre x (same space as the profile) and half-width of the glow. */
  x: number;
  spread: number;
  /** 0..1. */
  amount: number;
}

/**
 * The ring after a landing at x0, `t` s in, over `reach` px: a bright band
 * running out both ways (eased, fading as it goes) and a flash at the foot.
 */
export function ringLight(x: number, x0: number, t: number, reach: number, duration = 0.9): number {
  if (t < 0 || t > duration) return 0;
  const u = t / duration;
  const r = reach * (1 - Math.pow(1 - u, 2.2));
  const band = Math.exp(-Math.pow((Math.abs(x - x0) - r) / 34, 2)) * Math.pow(1 - u, 1.3);
  const flash = Math.exp(-Math.pow((x - x0) / 46, 2)) * Math.exp(-t / 0.12);
  return Math.min(1, band * 0.95 + flash);
}

/** Pure: light at x from a set of soft sources (Gaussian, summed, capped at 1). */
export function sourceLight(x: number, sources: readonly LightSource[]): number {
  let v = 0;
  for (const s of sources) v += s.amount * Math.exp(-Math.pow((x - s.x) / Math.max(1, s.spread), 2));
  return Math.min(1, v);
}

/** Samples a light profile across [0, width] into gradient stops (offset 0..1, alpha 0..1). */
export function lightStops(width: number, light: (x: number) => number, step = 10): { offset: number; alpha: number }[] {
  const n = Math.max(2, Math.ceil(width / step) + 1);
  const out: { offset: number; alpha: number }[] = [];
  for (let i = 0; i < n; i++) {
    const x = (width * i) / (n - 1);
    out.push({ offset: i / (n - 1), alpha: Math.max(0, Math.min(1, light(x))) });
  }
  return out;
}
