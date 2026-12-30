/** Pure: how deep every point lies in the letters, so that the shader can raise them like padded satin stitch. */

const FAR = 1e9;
/** Squared distance to the nearest 0 along a line (Felzenszwalb and Huttenlocher). */
function sweep(f: Float64Array, n: number, out: Float64Array, v: Int32Array, z: Float64Array): void {
  let k = 0;
  v[0] = 0;
  z[0] = -FAR;
  z[1] = FAR;
  const meet = (q: number) => (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * q - 2 * v[k]);
  for (let q = 1; q < n; q++) {
    let s = meet(q);
    while (s <= z[k]) {
      k--;
      s = meet(q);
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

/** Distance of every pixel of the given kind to the nearest one of the other. */
export function distances(alpha: ArrayLike<number>, w: number, h: number, inside: boolean): Float32Array {
  const g = new Float64Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = alpha[i] >= 128 === inside ? 1e7 : 0;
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
  return Float32Array.from(g, (d) => Math.sqrt(d));
}

/** Css px that a full byte stands for. */
export const DEPTH = 14;
/** Two bytes a pixel: how deep inside, how far outside. `fine` = pixels per css px; the edge itself keeps the picture's softness. */
export function depthsOf(alpha: ArrayLike<number>, w: number, h: number, fine: number): Uint8Array {
  const [a, b] = [distances(alpha, w, h, true), distances(alpha, w, h, false)];
  const out = new Uint8Array(w * h * 2);
  const byte = (d: number) => Math.min(255, Math.round((Math.max(0, d - 0.5) / fine / DEPTH) * 255));
  for (let i = 0; i < w * h; i++) {
    out[i * 2] = byte(a[i]);
    out[i * 2 + 1] = byte(b[i]);
  }
  return out;
}
