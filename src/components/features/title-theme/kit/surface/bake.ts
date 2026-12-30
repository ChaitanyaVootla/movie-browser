/** The textures every surface shares, worked out once in small slices: the distance to the letters, a relief that repeats, where the texts and people are. */
import { clamp, type Point, type Rect } from "../geometry";

/** Runs a long calculation a few milliseconds at a time, between the page's own work. Returns how to stop it. */
export function piecemeal<T>(work: Generator<void, T, void>, done: (result: T) => void, slice = 6): () => void {
  let timer = 0;
  const go = () => {
    const until = performance.now() + slice;
    for (;;) {
      const r = work.next();
      if (r.done) return done(r.value);
      if (performance.now() > until) break;
    }
    timer = window.setTimeout(go, 0);
  };
  timer = window.setTimeout(go, 0);
  return () => window.clearTimeout(timer);
}

export interface Cut {
  /** Signed distance to the letters in shares of the logo's width, negative inside; `pad` more on every side (the same shares). */
  data: Float32Array<ArrayBuffer>;
  w: number;
  h: number;
  pad: number;
}

/** Distance field of the letters (Felzenszwalb), exact to a part of a pixel. `alpha` is w x h. */
export function* cutLetters(alpha: ArrayLike<number>, w: number, h: number): Generator<void, Cut, void> {
  const pad = Math.round(w * 0.08);
  const [W, H] = [w + 2 * pad, h + 2 * pad];
  const [out, inn] = [new Float32Array(W * H).fill(1e10), new Float32Array(W * H)];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = alpha[y * w + x] / 255;
      const i = (y + pad) * W + x + pad;
      out[i] = a >= 1 ? 0 : a <= 0 ? 1e10 : Math.max(0, 0.5 - a) ** 2;
      inn[i] = a <= 0 ? 0 : a >= 1 ? 1e10 : Math.max(0, a - 0.5) ** 2;
    }
  }
  yield;
  const n = Math.max(W, H);
  const [f, z, v] = [new Float64Array(n), new Float64Array(n + 1), new Int32Array(n)];
  const line = (g: Float32Array, from: number, step: number, long: number) => {
    let k = 0;
    v[0] = 0;
    z[0] = -1e20;
    z[1] = 1e20;
    for (let q = 0; q < long; q++) f[q] = g[from + q * step];
    for (let q = 1; q < long; q++) {
      let s = 0;
      do {
        const r = v[k];
        s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2;
      } while (s <= z[k] && --k > -1);
      k++;
      v[k] = q;
      z[k] = s;
      z[k + 1] = 1e20;
    }
    for (let q = 0, i = 0; q < long; q++) {
      while (z[i + 1] < q) i++;
      g[from + q * step] = f[v[i]] + (q - v[i]) ** 2;
    }
  };
  for (const g of [out, inn]) {
    for (let x = 0; x < W; x++) {
      line(g, x, W, H);
      if (x % 48 === 47) yield;
    }
    for (let y = 0; y < H; y++) {
      line(g, y * W, 1, W);
      if (y % 24 === 23) yield;
    }
  }
  for (let i = 0; i < W * H; i++) out[i] = clamp(Math.sqrt(out[i]) - Math.sqrt(inn[i]), -pad, pad) / w;
  return { data: out, w: W, h: H, pad: pad / w };
}

/** Distance to the letters at a point of the layer, css px; far away it is only "far". */
export function letterDistance(cut: Cut, ink: Rect, x: number, y: number): number {
  const inner = cut.w / (1 + 2 * cut.pad);
  const i = clamp(Math.round(((x - ink.left) / ink.width + cut.pad) * inner), 0, cut.w - 1);
  const j = clamp(Math.round(((y - ink.top) / ink.width + cut.pad) * inner), 0, cut.h - 1);
  return cut.data[j * cut.w + i] * ink.width;
}

export const TILE = 512;
/** Slopes are kept in a byte: this much is 1. */
export const STEEP = 0.16;

const hash = (x: number, y: number, seed: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** Smooth noise, -1..1, on `cells` cells to the tile. */
function smooth(u: number, v: number, cells: number, seed: number): number {
  const [x, y] = [u * cells, v * cells];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [a, b] = [x - i, y - j];
  const [s, t] = [a * a * a * (a * (a * 6 - 15) + 10), b * b * b * (b * (b * 6 - 15) + 10)];
  const [k, l] = [(i + 1) % cells, (j + 1) % cells];
  const top = hash(i, j, seed) * (1 - s) + hash(k, j, seed) * s;
  const low = hash(i, l, seed) * (1 - s) + hash(k, l, seed) * s;
  return (top * (1 - t) + low * t) * 2 - 1;
}
/** 0 on the border between two cells of a broken plate, 1 well inside one. */
function plates(u: number, v: number, cells: number): number {
  const [x, y] = [u * cells, v * cells];
  const [i, j] = [Math.floor(x), Math.floor(y)];
  let [first, second] = [9, 9];
  for (let b = -1; b <= 1; b++) {
    for (let a = -1; a <= 1; a++) {
      const [p, q] = [(i + a + cells) % cells, (j + b + cells) % cells];
      const d = Math.hypot(i + a + 0.1 + 0.8 * hash(p, q, 61) - x, j + b + 0.1 + 0.8 * hash(p, q, 62) - y);
      if (d < first) [first, second] = [d, first];
      else if (d < second) second = d;
    }
  }
  return Math.min(1, (second - first) * 1.6);
}

let kept: Uint8Array<ArrayBuffer> | null = null;
/** RGBA, repeats without a seam: height, slope across, slope down, plates. The same for every surface of the page view. */
export function* reliefTile(): Generator<void, Uint8Array<ArrayBuffer>, void> {
  if (kept) return kept;
  const n = TILE;
  const high = new Float32Array(n * n);
  const out = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let [h, share] = [0, 0.5];
      for (let o = 0, c = 6; o < 6; o++, c *= 2, share *= 0.52) h += smooth(x / n, y / n, c, 11 + o) * share;
      high[y * n + x] = h;
      out[(y * n + x) * 4 + 3] = plates((x + 7 * h) / n, (y + 9 * h) / n, 9) * 255;
    }
    if (y % 4 === 3) yield;
  }
  const byte = (v: number) => clamp(Math.round((v * 0.5 + 0.5) * 255), 0, 255);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const at = (a: number, b: number) => high[((y + b + n) % n) * n + ((x + a + n) % n)];
      const o = (y * n + x) * 4;
      out[o] = byte(at(0, 0) * 1.3);
      out[o + 1] = byte((at(1, 0) - at(-1, 0)) / 2 / STEEP);
      out[o + 2] = byte((at(0, 1) - at(0, -1)) / 2 / STEEP);
    }
    if (y % 32 === 31) yield;
  }
  kept = out;
  return out;
}

/** Distance to an outline, negative inside it. */
export function outlineDistance(line: readonly Point[], x: number, y: number): number {
  let inside = false;
  let best = 1e9;
  for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
    const [a, b] = [line[j], line[i]];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const t = clamp(((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    best = Math.min(best, (a.x + dx * t - x) ** 2 + (a.y + dy * t - y) ** 2);
  }
  return Math.sqrt(best) * (inside ? -1 : 1);
}
export const boxDistance = (r: Rect, x: number, y: number): number => Math.hypot(Math.max(r.left - x, 0, x - r.left - r.width), Math.max(r.top - y, 0, y - r.top - r.height));

/** Two distances a cell, css px: to the texts and buttons, to the people. */
export function bakeRoom(width: number, height: number, texts: readonly Rect[], people: readonly Point[]): { data: Float32Array<ArrayBuffer>; w: number; h: number } {
  const cell = Math.max(4, width / 300);
  const [w, h] = [Math.ceil(width / cell), Math.ceil(height / cell)];
  const data = new Float32Array(w * h * 2);
  for (let j = 0, o = 0; j < h; j++) {
    for (let i = 0; i < w; i++, o += 2) {
      const [x, y] = [((i + 0.5) / w) * width, ((j + 0.5) / h) * height];
      data[o] = texts.reduce((m, r) => Math.min(m, boxDistance(r, x, y)), 1e3);
      data[o + 1] = people.length > 2 ? Math.min(1e3, outlineDistance(people, x, y)) : 1e3;
    }
  }
  return { data, w, h };
}
