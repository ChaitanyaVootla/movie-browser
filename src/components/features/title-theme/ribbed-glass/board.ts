/**
 * The board the ten hands work on: the title's own shape, read from its pixels, with a margin round it, and a few
 * tools they share. Everything here is in the board's pixels; the title is INK_W wide on it at every window size.
 */
import { PAINTED_ONCE, clamp, smoothstep } from "../kit";
import type { Grain } from "./noise";

export const INK_W = 880;
export const PAD_X = 44;
export const PAD_Y = 56;

export interface Board {
  w: number;
  h: number;
  /** Height of the title. */
  inkH: number;
  /** Distance to the edge of the letters, + inside. */
  d: Float32Array;
  /** Left and right end of every letter. */
  letters: readonly (readonly [number, number])[];
  grain: Grain;
  random: () => number;
}

const FAR = 1e9;

/** Squared distance to the nearest zero along one line (Felzenszwalb and Huttenlocher). */
function line(f: Float32Array, out: Float32Array, n: number, v: Int32Array, z: Float32Array): void {
  let k = 0;
  v[0] = 0;
  z[0] = -FAR;
  z[1] = FAR;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * (q - v[k]));
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * (q - v[k]));
    }
    v[++k] = q;
    z[k] = s;
    z[k + 1] = FAR;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    out[q] = (q - v[k]) ** 2 + f[v[k]];
  }
}

/** Distance to the edge of what is above half in `alpha`, + inside. Yields as it goes. */
export function* distances(alpha: ArrayLike<number>, w: number, h: number): Generator<void, Float32Array, void> {
  const n = Math.max(w, h);
  const [f, g, v, z] = [new Float32Array(n), new Float32Array(n), new Int32Array(n), new Float32Array(n + 1)];
  const side = function* (inside: boolean): Generator<void, Float32Array, void> {
    const d = Float32Array.from({ length: w * h }, (_, i) => (alpha[i] > 127 === inside ? 1e6 : 0));
    yield;
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) f[y] = d[y * w + x];
      line(f, g, h, v, z);
      for (let y = 0; y < h; y++) d[y * w + x] = g[y];
      if (x % 96 === 95) yield;
    }
    for (let y = 0; y < h; y++) {
      line(d.subarray(y * w, y * w + w), g, w, v, z);
      d.set(g.subarray(0, w), y * w);
      if (y % 48 === 47) yield;
    }
    return d;
  };
  const [into, out] = [yield* side(true), yield* side(false)];
  for (let i = 0; i < into.length; i++) into[i] = into[i] > 0 ? Math.sqrt(into[i]) - 0.5 : 0.5 - Math.sqrt(out[i]);
  return into;
}

/** The letters as spans of columns with ink: a gap of `least` empty columns parts two of them. */
export function letterSpans(alpha: ArrayLike<number>, w: number, h: number, least = 3): [number, number][] {
  const spans: [number, number][] = [];
  let empty = least;
  for (let x = 0; x < w; x++) {
    let n = 0;
    for (let y = 0; y < h; y++) if (alpha[y * w + x] > 127) n++;
    if (n < 2) {
      empty++;
      continue;
    }
    if (empty >= least) spans.push([x, x + 1]);
    else spans[spans.length - 1][1] = x + 1;
    empty = 0;
  }
  return spans.filter(([a, b]) => b - a > 0.02 * w);
}

export type Ctx = CanvasRenderingContext2D;

/** An empty sheet of the board's size. */
export function sheet(b: Board): Ctx {
  const c = document.createElement("canvas");
  c.width = b.w;
  c.height = b.h;
  const ctx = c.getContext("2d", PAINTED_ONCE);
  if (!ctx) throw new Error("no 2d canvas");
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  return ctx;
}

/** Really draws what was asked for so far: a canvas puts it off until somebody looks, and then all of it is due at once. */
export const flush = (ctx: Ctx): void => void ctx.getImageData(0, 0, 1, 1);

/** What was drawn on a sheet in white, 0..1. */
export function* strength(b: Board, ctx: Ctx): Generator<void, Float32Array, void> {
  flush(ctx);
  yield;
  const px = ctx.getImageData(0, 0, b.w, b.h).data;
  const out = new Float32Array(b.w * b.h);
  yield;
  for (let i = 0; i < out.length; i++) {
    out[i] = (px[i * 4] * px[i * 4 + 3]) / 65025;
    if (i % 65536 === 65535) yield;
  }
  return out;
}

/** Goes over every pixel, a few rows at a time. */
export function* each(b: Board, visit: (x: number, y: number, i: number) => void): Generator<void, void, void> {
  for (let y = 0; y < b.h; y++) {
    for (let x = 0, i = y * b.w; x < b.w; x++, i++) visit(x, y, i);
    if (y % 10 === 9) yield;
  }
}

/** Slope of a height map at a pixel; the borders are flat. */
export function slope(b: Board, map: Float32Array, x: number, y: number, i: number, reach = 1): [number, number] {
  if (x < reach || y < reach || x >= b.w - reach || y >= b.h - reach) return [0, 0];
  return [(map[i + reach] - map[i - reach]) / (2 * reach), (map[i + reach * b.w] - map[i - reach * b.w]) / (2 * reach)];
}

/** The lamp of the still: from the upper left. */
export const LAMP = [-0.52, -0.6, 0.61] as const;
/** Light on a surface that rises by `sx`, `sy` per pixel. 0.61 on a flat one. */
export function lit(sx: number, sy: number): number {
  return Math.max(0, (-sx * LAMP[0] - sy * LAMP[1] + LAMP[2]) / Math.hypot(sx, sy, 1));
}

export type Rgb = readonly [number, number, number];
export const mix = (a: Rgb, b: Rgb, t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export function put(out: Uint8ClampedArray, i: number, c: Rgb, light: number, alpha: number): void {
  out[i * 4] = c[0] * light;
  out[i * 4 + 1] = c[1] * light;
  out[i * 4 + 2] = c[2] * light;
  out[i * 4 + 3] = alpha * 255;
}

export const step = (a: number, b: number, v: number): number => smoothstep(a, b, v);
export const unit = (v: number): number => clamp(v, 0, 1);

/** How the letters are written: middle lines of their strokes on the title, 880 by 198. Measured on this logo. */
export const STROKES: readonly { half: number; line: readonly (readonly [number, number])[] }[] = [
  { half: 21, line: [[164, 50], [150, 26], [95, 17], [42, 28], [30, 56], [52, 86], [110, 97], [160, 112], [181, 138], [164, 168], [104, 181], [44, 171], [36, 142]] },
  { half: 25, line: [[245, 6], [252, 60], [256, 110], [247, 190]] },
  { half: 18, line: [[250, 23], [320, 22], [368, 28], [391, 54], [386, 88], [350, 107], [262, 109]] },
  { half: 25, line: [[461, 6], [468, 60], [472, 110], [464, 180]] },
  { half: 18, line: [[450, 175], [520, 174], [602, 175]] },
  { half: 25, line: [[647, 6], [654, 60], [658, 110], [650, 190]] },
  { half: 17, line: [[694, 23], [780, 22], [876, 24]] },
  { half: 25, line: [[784, 22], [791, 60], [795, 110], [787, 190]] },
];

/** Points every `gap` pixels on a smooth line through `points`, with the way it goes there. */
export function along(points: readonly (readonly [number, number])[], gap: number): { x: number; y: number; dx: number; dy: number }[] {
  const out: { x: number; y: number; dx: number; dy: number }[] = [];
  const p = (i: number) => points[clamp(i, 0, points.length - 1)];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    const n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / gap));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const at2 = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3);
      const to = (q: 0 | 1) => 0.5 * (c[q] - a[q] + 2 * (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t + 3 * (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t);
      const [dx, dy] = [to(0), to(1)];
      const l = Math.hypot(dx, dy) || 1;
      out.push({ x: at2(0), y: at2(1), dx: dx / l, dy: dy / l });
    }
  }
  return out;
}
