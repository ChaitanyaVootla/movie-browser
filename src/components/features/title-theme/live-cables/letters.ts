/** The title as metal: where each letter stands, and the points of its edge an arc can strike. */
import type { Point, Rect } from "../kit";

export interface Letters {
  ink: Rect;
  /** Left and right end of each letter (px on the layer). */
  spans: [number, number][];
  /** Points on the letters' edges: x, y and the letter's number in turn. */
  rim: Float32Array;
}

const INK = 128;

/** `alpha` = the logo's opacity at w x h. Neighbouring columns with ink are one letter. */
export function findLetters(alpha: ArrayLike<number>, w: number, h: number, ink: Rect): Letters {
  const spans: [number, number][] = [];
  const scale = ink.width / w;
  let from = -1;
  for (let x = 0; x <= w; x++) {
    let n = 0;
    if (x < w) for (let y = 0; y < h; y++) if (alpha[y * w + x] > INK) n++;
    const full = n > h * 0.03;
    if (full && from < 0) from = x;
    if (!full && from >= 0) {
      if (x - from > w * 0.012) spans.push([ink.left + from * scale, ink.left + x * scale]);
      from = -1;
    }
  }
  const rim: number[] = [];
  const is = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && alpha[y * w + x] > INK;
  const every = Math.max(2, Math.round(3 / scale));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if ((x + y) % every || !is(x, y) || (is(x - 1, y) && is(x + 1, y) && is(x, y - 1) && is(x, y + 1))) continue;
      const lx = ink.left + (x + 0.5) * scale;
      const k = spans.findIndex(([a, b]) => lx >= a && lx <= b);
      if (k >= 0) rim.push(lx, ink.top + (y + 0.5) * (ink.height / h), k);
    }
  }
  return { ink, spans, rim: Float32Array.from(rim) };
}

/** Letters nobody can read (a text title, a refused copy): one plain bar. */
export function plainBar(ink: Rect): Letters {
  const rim: number[] = [];
  for (let x = 0; x <= ink.width; x += 5) rim.push(ink.left + x, ink.top + ink.height * 0.14, 0, ink.left + x, ink.top + ink.height * 0.9, 0);
  for (let y = 0.2; y < 0.9; y += 0.06) rim.push(ink.left, ink.top + ink.height * y, 0, ink.left + ink.width, ink.top + ink.height * y, 0);
  return { ink, spans: [[ink.left, ink.left + ink.width]], rim: Float32Array.from(rim) };
}

export interface Strike extends Point {
  letter: number;
  far: number;
}

/** The nearest point of the letters' edge; `loose` px of luck make it another one each time. */
export function nearestRim(l: Letters, x: number, y: number, loose = 0, rng: () => number = Math.random): Strike | null {
  let best: Strike | null = null;
  let least = Infinity;
  for (let i = 0; i < l.rim.length; i += 3) {
    const far = Math.hypot(l.rim[i] - x, l.rim[i + 1] - y);
    const score = far + (loose > 0 && far < least + loose ? rng() * loose : 0);
    if (score < least) {
      least = score;
      best = { x: l.rim[i], y: l.rim[i + 1], letter: l.rim[i + 2], far };
    }
  }
  return best;
}

/** The upper edge of letter `k` at `share` of its width: what an arc running along the title steps on. */
export function crown(l: Letters, k: number, share: number): Point {
  const [a, b] = l.spans[k];
  const x = a + (b - a) * share;
  let top = Infinity;
  for (let i = 0; i < l.rim.length; i += 3) if (l.rim[i + 2] === k && Math.abs(l.rim[i] - x) < 5) top = Math.min(top, l.rim[i + 1]);
  return { x, y: Number.isFinite(top) ? top : l.ink.top + 4 };
}

/** How far the light of a charged letter reaches out of it (px), and how much coarser its picture is. */
export const HALO = 46;
const COARSE = 3;

/** The letters blurred twice, a tight and a wide glow in one: one byte per point, `HALO` px of room all round. */
export function haloOf(alpha: ArrayLike<number>, w: number, h: number): { data: Uint8Array; w: number; h: number } {
  const pad = Math.ceil(HALO / COARSE);
  const [W, H] = [Math.ceil(w / COARSE) + 2 * pad, Math.ceil(h / COARSE) + 2 * pad];
  let near = new Float32Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) near[(Math.floor(y / COARSE) + pad) * W + Math.floor(x / COARSE) + pad] += (alpha[y * w + x] ?? 0) / (COARSE * COARSE);
  const soft = (src: Float32Array, r: number): Float32Array<ArrayBuffer> => {
    let from = Float32Array.from(src);
    // Three box blurs one after another are as good as a round one.
    for (let pass = 0; pass < 6; pass++) {
      const [n, m, step, line] = pass % 2 ? [W, H, W, 1] : [H, W, 1, W];
      const to = new Float32Array(W * H);
      for (let i = 0; i < n; i++) {
        let sum = 0;
        for (let k = -r; k < m; k++) {
          if (k + r < m) sum += from[i * line + (k + r) * step];
          if (k - r - 1 >= 0) sum -= from[i * line + (k - r - 1) * step];
          if (k >= 0) to[i * line + k * step] = sum / (2 * r + 1);
        }
      }
      from = to;
    }
    return from;
  };
  near = soft(near, 1);
  const wide = soft(near, 4);
  return { data: Uint8Array.from(near, (v, i) => Math.min(255, v * 0.45 + wide[i] * 0.85)), w: W, h: H };
}
