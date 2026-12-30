/** The title read as a thing ice can hold on to: the distance to its edge, and points along that edge with the way out. Pure. */

/** Room round the letters in the distance map (px on the page), and samples per px. */
export const PAD = 22;
export const FINE = 2;

export interface Outline {
  /** Distance to the letters' edge in px (negative inside), `w` x `h` samples, `FINE` a px; its corner lies PAD px up and left of the letters. */
  distance: Float32Array;
  w: number;
  h: number;
  /** Edge points: x, y (px from the letters' corner), the way out nx, ny, and 0 or 1 for the line of the title. */
  edge: Float32Array;
  /** Where the second line of the title begins (px from the letters' top). */
  split: number;
}
export const EDGE = 5;

/** Squared distances along one row or column (Felzenszwalb). */
function sweep(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array): void {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) ** 2 + f[v[k]];
  }
}

function* away(alpha: Uint8ClampedArray, w: number, h: number, inside: boolean): Generator<void, Float32Array, void> {
  const FAR = 1e9;
  const g = new Float32Array(w * h);
  // A half-covered sample lies on the edge: that keeps the slopes smooth.
  for (let i = 0; i < g.length; i++) {
    const a = (inside ? 255 - alpha[i] : alpha[i]) / 255;
    g[i] = a >= 0.99 ? 0 : a > 0.01 ? Math.max(0, 0.5 - a) ** 2 : FAR;
  }
  const n = Math.max(w, h);
  const [f, d, v, z] = [new Float64Array(n), new Float64Array(n), new Int32Array(n), new Float64Array(n + 1)];
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = g[y * w + x];
    sweep(f, h, d, v, z);
    for (let y = 0; y < h; y++) g[y * w + x] = d[y];
    if (x % 200 === 199) yield;
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = g[y * w + x];
    sweep(f, w, d, v, z);
    for (let x = 0; x < w; x++) g[y * w + x] = Math.sqrt(d[x]);
    if (y % 50 === 49) yield;
  }
  return g;
}

/** `alpha`: the title's opacity, `w` x `h` samples at FINE a px with PAD px of nothing all round. */
export function* outlineOf(alpha: Uint8ClampedArray, w: number, h: number, split: number, every = 1.6): Generator<void, Outline, void> {
  const out = yield* away(alpha, w, h, false);
  const into = yield* away(alpha, w, h, true);
  const distance = new Float32Array(w * h);
  for (let i = 0; i < distance.length; i++) distance[i] = (out[i] - into[i]) / FINE;
  yield;
  const edge: number[] = [];
  const cell = every;
  const taken = new Set<number>();
  const at = (x: number, y: number) => distance[y * w + x];
  const far = 3;
  for (let y = far; y < h - far; y++) {
    for (let x = far; x < w - far; x++) {
      // A hard edge falls between two samples: half a pixel either way.
      if (Math.abs(at(x, y)) > 0.52) continue;
      const [px, py] = [x / FINE - PAD, y / FINE - PAD];
      const key = Math.floor(px / cell + 500) * 4096 + Math.floor(py / cell + 500);
      if (taken.has(key)) continue;
      const [gx, gy] = [at(x + far, y) - at(x - far, y), at(x, y + far) - at(x, y - far)];
      const l = Math.hypot(gx, gy);
      if (l < 0.6) continue;
      taken.add(key);
      edge.push(px, py, gx / l, gy / l, py > split ? 1 : 0);
    }
  }
  return { distance, w, h, edge: Float32Array.from(edge), split };
}

/** The clear row between the title's two lines, in samples from the top; the full height when there is only one. */
export function splitRow(alpha: Uint8ClampedArray, w: number, h: number): number {
  const rows = new Float64Array(h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (alpha[y * w + x] > 96) rows[y]++;
  let top = 0;
  while (top < h && rows[top] < w * 0.02) top++;
  let y = top;
  while (y < h && rows[y] >= w * 0.01) y++;
  const gap = y;
  while (y < h && rows[y] < w * 0.01) y++;
  return y < h ? Math.round((gap + y) / 2) : h;
}
