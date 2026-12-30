/** The outlines of the logo's letters, for arcs that crawl along the metal. Pure. */
import type { Rng } from "../kit";
import type { Guide } from "./bolt";

/** One closed outline: x, y every SPACING px, in the alpha map's pixels. */
export type Loop = number[];
export const SPACING = 4;

/** Follows the edges between ink and no ink; loops shorter than `least` px are specks. */
export function traceLoops(alpha: ArrayLike<number>, w: number, h: number, least = 34, ink = 128): Loop[] {
  const inside = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && alpha[y * w + x] > ink;
  const W = w + 1;
  // Directed unit edges with the ink on their right: vertex -> next vertex (two where corners touch).
  const next = new Int32Array(W * (h + 1) * 2).fill(-1);
  const put = (x0: number, y0: number, x1: number, y1: number) => {
    const at = (y0 * W + x0) * 2;
    next[next[at] < 0 ? at : at + 1] = y1 * W + x1;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!inside(x, y)) continue;
      if (!inside(x, y - 1)) put(x, y, x + 1, y);
      if (!inside(x + 1, y)) put(x + 1, y, x + 1, y + 1);
      if (!inside(x, y + 1)) put(x + 1, y + 1, x, y + 1);
      if (!inside(x - 1, y)) put(x, y + 1, x, y);
    }
  }
  const loops: Loop[] = [];
  for (let v = 0; v < next.length / 2; v++) {
    while (next[v * 2] >= 0 || next[v * 2 + 1] >= 0) {
      const raw: number[] = [];
      let at = v;
      for (;;) {
        const slot = next[at * 2 + 1] >= 0 ? at * 2 + 1 : at * 2;
        const to = next[slot];
        if (to < 0) break;
        next[slot] = -1;
        raw.push(at % W, Math.floor(at / W));
        at = to;
      }
      if (raw.length / 2 >= least) loops.push(even(raw));
    }
  }
  return loops;
}

/** Smooths the stairs of the pixel edge and keeps a point every SPACING px. */
function even(raw: number[]): Loop {
  const n = raw.length / 2;
  const out: Loop = [];
  for (let i = 0; i < n; i += SPACING) {
    let [x, y] = [0, 0];
    for (let k = -3; k <= 3; k++) {
      const j = ((i + k + n) % n) * 2;
      x += raw[j];
      y += raw[j + 1];
    }
    out.push(x / 7, y / 7);
  }
  return out;
}

/** The point of the outlines nearest to (x, y): loop, index, distance. `skip` leaves one loop out. */
export function nearest(loops: readonly Loop[], x: number, y: number, skip = -1, towards = 0): { loop: number; i: number; d: number } | null {
  let best: { loop: number; i: number; d: number } | null = null;
  for (let l = 0; l < loops.length; l++) {
    if (l === skip) continue;
    const p = loops[l];
    for (let i = 0; i < p.length; i += 2) {
      const dx = p[i] - x;
      if (towards && dx * towards < 0) continue;
      const d = Math.hypot(dx, p[i + 1] - y);
      if (!best || d < best.d) best = { loop: l, i: i / 2, d };
    }
  }
  return best;
}

/** A way along the metal from (x, y) towards `dir` (-1 left, 1 right): it hugs an edge, jumps to the next letter, hugs again. */
export function crawl(loops: readonly Loop[], x: number, y: number, dir: 1 | -1, length: number, leap: number, rng: Rng): Guide {
  const guide: Guide = [];
  let at = nearest(loops, x, y);
  if (!at) return guide;
  let done = 0;
  for (let hop = 0; hop < 9 && done < length; hop++) {
    const p = loops[at.loop];
    const n = p.length / 2;
    const px = (i: number) => p[(((i % n) + n) % n) * 2];
    // Along the edge the way that leads towards `dir` soonest.
    const ahead = 9;
    const turn = (px(at.i + ahead) - px(at.i - ahead)) * dir >= 0 ? 1 : -1;
    const run = Math.round((26 + rng() * 78) / SPACING);
    let i: number = at.i;
    for (let k = 0; k < run && done < length; k++) {
      const j = (((i % n) + n) % n) * 2;
      guide.push(p[j], p[j + 1], 0);
      done += SPACING;
      i += turn;
      if (k > 5 && (px(i) - px(i - turn)) * dir < -1.5) break;
    }
    const m = guide.length;
    if (m < 3) break;
    const [gx, gy] = [guide[m - 3], guide[m - 2]];
    const to = nearest(loops, gx + dir * 5, gy, at.loop, dir);
    if (!to || to.d > leap) {
      at = { loop: at.loop, i, d: 0 };
      continue;
    }
    done += to.d;
    at = to;
  }
  return guide;
}
