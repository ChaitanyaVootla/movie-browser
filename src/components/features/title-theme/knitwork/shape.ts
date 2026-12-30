/**
 * Pure: the logo's pixels to letters. All lengths are UNITS: the logo is 500 wide whatever its size on the page.
 * The logo carries a violet edge behind its green face; only the face is knitted.
 */

export const TITLE = 500;
/** Pixels of our mask per unit. */
export const FINE = 2;

export interface Letter {
  /** Its own piece of the mask, in units and mask pixels. */
  left: number;
  top: number;
  right: number;
  bottom: number;
  w: number;
  h: number;
  /** Distance to the outline in units, more than 0 inside. */
  d: Float32Array;
}

/** How much of each pixel is the face, 0..1. `rgba` is the logo drawn at TITLE * FINE wide. */
export function faceOf(rgba: ArrayLike<number>): Float32Array {
  const out = new Float32Array(rgba.length / 4);
  for (let i = 0; i < out.length; i++) {
    const [g, a] = [rgba[i * 4 + 1], rgba[i * 4 + 3]];
    out[i] = (a / 255) * Math.max(0, Math.min(1, (g - 92) / 78));
  }
  return out;
}

const FAR = 1e9;
/** Squared distance to the nearest 0 along a line of `f` (Felzenszwalb and Huttenlocher). */
function sweep(f: Float64Array, n: number, out: Float64Array, v: Int32Array, z: Float64Array): void {
  let k = 0;
  v[0] = 0;
  z[0] = -FAR;
  z[1] = FAR;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = FAR;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    out[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}
/** Distance of every pixel to the nearest one of the other kind. */
function distances(on: Uint8Array, w: number, h: number): Float32Array {
  const run = (inside: boolean): Float64Array => {
    const g = Float64Array.from(on, (v) => ((v === 1) === inside ? 1e7 : 0));
    const n = Math.max(w, h);
    const [f, out, v, z] = [new Float64Array(n), new Float64Array(n), new Int32Array(n), new Float64Array(n + 1)];
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) f[y] = g[y * w + x];
      sweep(f, h, out, v, z);
      for (let y = 0; y < h; y++) g[y * w + x] = out[y];
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) f[x] = g[y * w + x];
      sweep(f, w, out, v, z);
      for (let x = 0; x < w; x++) g[y * w + x] = out[x];
    }
    return g;
  };
  const [a, b] = [run(true), run(false)];
  return Float32Array.from(on, (v, i) => (v ? Math.sqrt(a[i]) - 0.5 : 0.5 - Math.sqrt(b[i])) / FINE);
}

/** The pieces of the face from left to right; each is measured only when it is asked for, so that no step takes long. */
export function cutLetters(face: ArrayLike<number>, w: number, h: number): (() => Letter)[] {
  const mark = new Int32Array(w * h);
  const out: { mid: number; make: () => Letter }[] = [];
  const pad = 6;
  let next = 0;
  for (let i = 0; i < w * h; i++) {
    if (mark[i] || face[i] < 0.5) continue;
    next++;
    const stack = [i];
    mark[i] = next;
    let [x0, y0, x1, y1, size] = [w, h, 0, 0, 0];
    while (stack.length) {
      const p = stack.pop() as number;
      const [x, y] = [p % w, Math.floor(p / w)];
      size++;
      [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
      for (const [q, ok] of [[p - 1, x > 0], [p + 1, x < w - 1], [p - w, y > 0], [p + w, y < h - 1]] as const) {
        if (!ok || mark[q] || face[q] < 0.5) continue;
        mark[q] = next;
        stack.push(q);
      }
    }
    if (size < 60 * FINE * FINE) continue;
    const [bw, bh] = [x1 - x0 + 1 + pad * 2, y1 - y0 + 1 + pad * 2];
    const on = new Uint8Array(bw * bh);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (mark[y * w + x] === next) on[(y - y0 + pad) * bw + x - x0 + pad] = 1;
    out.push({ mid: x0 + x1, make: () => ({ left: x0 / FINE, top: y0 / FINE, right: (x1 + 1) / FINE, bottom: (y1 + 1) / FINE, w: bw, h: bh, d: distances(on, bw, bh) }) });
  }
  return out.sort((a, b) => a.mid - b.mid).map((l) => l.make);
}

const PAD = 6;
/** Distance to the outline at a unit position, smooth between pixels. */
export function deep(l: Letter, x: number, y: number): number {
  const u = Math.max(0, Math.min(l.w - 1.001, (x - l.left) * FINE + PAD - 0.5));
  const v = Math.max(0, Math.min(l.h - 1.001, (y - l.top) * FINE + PAD - 0.5));
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const [a, b] = [u - i, v - j];
  const o = j * l.w + i;
  return (l.d[o] * (1 - a) + l.d[o + 1] * a) * (1 - b) + (l.d[o + l.w] * (1 - a) + l.d[o + l.w + 1] * a) * b;
}
/** Which way is out. */
export function outward(l: Letter, x: number, y: number, reach = 1.2): [number, number] {
  const gx = deep(l, x - reach, y) - deep(l, x + reach, y);
  const gy = deep(l, x, y - reach) - deep(l, x, y + reach);
  const n = Math.hypot(gx, gy) || 1;
  return [gx / n, gy / n];
}
/** The parts of a line at height `y` that lie in the letter. */
export function spansAt(l: Letter, y: number, least: number): [number, number][] {
  const out: [number, number][] = [];
  const step = 0.25;
  let from = NaN;
  for (let x = l.left - 1; x <= l.right + 1; x += step) {
    const on = deep(l, x, y) > 0;
    if (on && Number.isNaN(from)) from = x - step / 2;
    if (!on && !Number.isNaN(from)) {
      if (x - step / 2 - from >= least) out.push([from, x - step / 2]);
      from = NaN;
    }
  }
  return out;
}
/** Points every `pitch` or so along the outline, each with the way out. */
export function rimOf(l: Letter, pitch: number): { x: number; y: number; nx: number; ny: number }[] {
  const out: { x: number; y: number; nx: number; ny: number }[] = [];
  const seen = new Uint8Array(l.w * l.h);
  const at = (i: number, j: number) => (i < 0 || j < 0 || i >= l.w || j >= l.h ? -1 : l.d[j * l.w + i]);
  const rim = (i: number, j: number) => at(i, j) > 0 && (at(i - 1, j) <= 0 || at(i + 1, j) <= 0 || at(i, j - 1) <= 0 || at(i, j + 1) <= 0);
  for (let j = 0; j < l.h; j++) {
    for (let i = 0; i < l.w; i++) {
      if (!rim(i, j) || seen[j * l.w + i]) continue;
      // Walk along this line of the outline.
      const line: [number, number][] = [];
      let [x, y] = [i, j];
      for (let go = true; go; ) {
        seen[y * l.w + x] = 1;
        line.push([x, y]);
        go = false;
        for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]]) {
          if (!rim(x + a, y + b) || seen[(y + b) * l.w + x + a]) continue;
          [x, y, go] = [x + a, y + b, true];
          break;
        }
      }
      if (line.length < 12) continue;
      let far = 0;
      for (let k = 1; k < line.length; k++) far += Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]) / FINE;
      const each = far / Math.max(1, Math.round(far / pitch));
      let [gone, next] = [0, each / 2];
      for (let k = 1; k < line.length; k++) {
        gone += Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]) / FINE;
        if (gone < next) continue;
        next += each;
        const [px, py] = [l.left + (line[k][0] - PAD + 0.5) / FINE, l.top + (line[k][1] - PAD + 0.5) / FINE];
        const [nx, ny] = outward(l, px, py, 1.6);
        out.push({ x: px, y: py, nx, ny });
      }
    }
  }
  return out;
}
