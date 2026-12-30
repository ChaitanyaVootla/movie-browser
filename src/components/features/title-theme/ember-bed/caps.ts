/**
 * Snow on the letters: it gathers on the flat pieces of their tops, one heap a piece, and slides off when the storm or a
 * crack in the fire shakes it. Pure; px of the letters' ink.
 */
import { clamp, type Rng } from "../kit";

export interface Heap {
  /** Columns it lies on. */
  from: number;
  to: number;
  /** The letter's top there. */
  y: number;
  /** How high it may get, how high it is. */
  most: number;
  high: number;
  /** Sliding: seconds since it let go, or below 0. */
  slide: number;
}

/** The level pieces of the letters' tops: at least `least` columns whose height hardly changes. */
export function heapsOf(tops: Float32Array | null, inkHeight: number, rng: Rng, least = 7): Heap[] {
  if (!tops) return [];
  const heaps: Heap[] = [];
  let from = 0;
  const end = (to: number) => {
    const n = to - from;
    if (n >= least && Number.isFinite(tops[from])) {
      let y = Infinity;
      for (let i = from; i < to; i++) y = Math.min(y, tops[i]);
      const most = clamp(n * 0.17, 1.4, inkHeight * 0.13) * (0.7 + rng() * 0.45);
      // Nothing stays on the low serifs inside a letter: there the wind does not reach.
      if (y < inkHeight * 0.6) heaps.push({ from, to, y, most, high: most * (0.45 + rng() * 0.5), slide: -1 });
    }
    from = to;
  };
  for (let i = 1; i < tops.length; i++) {
    const [a, b] = [tops[i - 1], tops[i]];
    if (!(Math.abs(a - b) <= 1) || (Number.isFinite(b) && Number.isFinite(tops[from]) && Math.abs(b - tops[from]) > 2.4)) end(i);
  }
  end(tops.length);
  return heaps;
}

/** Heaps grow by what falls on them; one that slides is gone in a blink. Returns whether anything is worth drawing again. */
export function stepHeaps(heaps: readonly Heap[], snow: number, dt: number): boolean {
  let moved = false;
  for (const h of heaps) {
    if (h.slide >= 0) {
      h.slide += dt;
      h.high *= Math.exp(-dt * 13);
      moved = true;
      if (h.slide > 0.45) h.slide = -1;
    } else if (h.high < h.most) h.high = Math.min(h.most, h.high + snow * dt * h.most * 0.055);
  }
  return moved;
}

/**
 * One row of bytes, a column of the letters each: red, the top (quarter px, 8 px of margin above); green, how high the
 * snow lies (sixteenth px), rounded towards the ends of its piece.
 */
export function writeCaps(heaps: readonly Heap[], width: number, out: Uint8Array): void {
  out.fill(0);
  for (const h of heaps) {
    const [mid, half] = [(h.from + h.to - 1) / 2, (h.to - h.from) / 2];
    // A heap's sides are as steep as snow stands.
    const side = Math.max(1, h.high * 1.7);
    for (let x = Math.max(0, h.from); x < Math.min(width, h.to); x++) {
      const t = clamp((half - Math.abs(x - mid)) / side, 0, 1);
      const round = Math.sin((t * Math.PI) / 2) ** 0.7 * (0.86 + 0.14 * Math.sin(x * 0.21 + h.from));
      out[x * 4] = clamp(Math.round((h.y + 8) * 4), 0, 255);
      out[x * 4 + 1] = clamp(Math.round(h.high * round * 16), 0, 255);
      out[x * 4 + 3] = 255;
    }
  }
}
