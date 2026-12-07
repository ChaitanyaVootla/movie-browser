/**
 * Smooth noise for particle motion and cloud textures.
 *
 * Simplex noise (2D and 3D) written from Stefan Gustavson's paper
 * "Simplex noise demystified" (2005), whose reference Java implementation
 * is released into the public domain. Curl noise follows Bridson et al.,
 * "Curl-Noise for Procedural Fluid Flow" (SIGGRAPH 2007): the curl of a
 * scalar noise field is divergence-free, so particles swirl and curl
 * instead of bunching up the way sine wobble or raw noise velocity does.
 * The PRNG is mulberry32 (Tommy Ettinger, public domain).
 */

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const F2 = 0.5 * (Math.sqrt(3) - 1);
const G2 = (3 - Math.sqrt(3)) / 6;
const F3 = 1 / 3;
const G3 = 1 / 6;
// The 12 edge midpoints of a cube, flattened (x, y, z).
const GRAD = new Float32Array([
  1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1,
]);

export interface Noise {
  /** 2D simplex noise, about -1..1. */
  n2(x: number, y: number): number;
  /** 3D simplex noise, about -1..1. */
  n3(x: number, y: number, z: number): number;
}

export function createNoise(seed: number): Noise {
  const rnd = mulberry32(seed);
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = p[i];
    p[i] = p[j];
    p[j] = tmp;
  }
  const perm = new Uint8Array(512);
  const pm = new Uint8Array(512); // gradient index * 3
  for (let i = 0; i < 512; i++) {
    perm[i] = p[i & 255];
    pm[i] = (perm[i] % 12) * 3;
  }

  function n2(xin: number, yin: number): number {
    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s);
    const j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const x0 = xin - (i - t);
    const y0 = yin - (j - t);
    const i1 = x0 > y0 ? 1 : 0;
    const j1 = 1 - i1;
    const x1 = x0 - i1 + G2;
    const y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2;
    const y2 = y0 - 1 + 2 * G2;
    const ii = i & 255;
    const jj = j & 255;
    let n = 0;
    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 > 0) {
      const gi = pm[ii + perm[jj]];
      t0 *= t0;
      n += t0 * t0 * (GRAD[gi] * x0 + GRAD[gi + 1] * y0);
    }
    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 > 0) {
      const gi = pm[ii + i1 + perm[jj + j1]];
      t1 *= t1;
      n += t1 * t1 * (GRAD[gi] * x1 + GRAD[gi + 1] * y1);
    }
    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 > 0) {
      const gi = pm[ii + 1 + perm[jj + 1]];
      t2 *= t2;
      n += t2 * t2 * (GRAD[gi] * x2 + GRAD[gi + 1] * y2);
    }
    return 70 * n;
  }

  function n3(xin: number, yin: number, zin: number): number {
    const s = (xin + yin + zin) * F3;
    const i = Math.floor(xin + s);
    const j = Math.floor(yin + s);
    const k = Math.floor(zin + s);
    const t = (i + j + k) * G3;
    const x0 = xin - (i - t);
    const y0 = yin - (j - t);
    const z0 = zin - (k - t);
    // Which simplex corner comes 2nd and 3rd (no array allocation: hot path).
    let i1 = 0;
    let j1 = 0;
    let k1 = 0;
    let i2 = 0;
    let j2 = 0;
    let k2 = 0;
    if (x0 >= y0) {
      if (y0 >= z0) {
        i1 = 1;
        i2 = 1;
        j2 = 1;
      } else if (x0 >= z0) {
        i1 = 1;
        i2 = 1;
        k2 = 1;
      } else {
        k1 = 1;
        i2 = 1;
        k2 = 1;
      }
    } else if (y0 < z0) {
      k1 = 1;
      j2 = 1;
      k2 = 1;
    } else if (x0 < z0) {
      j1 = 1;
      j2 = 1;
      k2 = 1;
    } else {
      j1 = 1;
      i2 = 1;
      j2 = 1;
    }
    const x1 = x0 - i1 + G3;
    const y1 = y0 - j1 + G3;
    const z1 = z0 - k1 + G3;
    const x2 = x0 - i2 + 2 * G3;
    const y2 = y0 - j2 + 2 * G3;
    const z2 = z0 - k2 + 2 * G3;
    const x3 = x0 - 1 + 3 * G3;
    const y3 = y0 - 1 + 3 * G3;
    const z3 = z0 - 1 + 3 * G3;
    const ii = i & 255;
    const jj = j & 255;
    const kk = k & 255;
    let n = 0;
    let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
    if (t0 > 0) {
      const gi = pm[ii + perm[jj + perm[kk]]];
      t0 *= t0;
      n += t0 * t0 * (GRAD[gi] * x0 + GRAD[gi + 1] * y0 + GRAD[gi + 2] * z0);
    }
    let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
    if (t1 > 0) {
      const gi = pm[ii + i1 + perm[jj + j1 + perm[kk + k1]]];
      t1 *= t1;
      n += t1 * t1 * (GRAD[gi] * x1 + GRAD[gi + 1] * y1 + GRAD[gi + 2] * z1);
    }
    let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
    if (t2 > 0) {
      const gi = pm[ii + i2 + perm[jj + j2 + perm[kk + k2]]];
      t2 *= t2;
      n += t2 * t2 * (GRAD[gi] * x2 + GRAD[gi + 1] * y2 + GRAD[gi + 2] * z2);
    }
    let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
    if (t3 > 0) {
      const gi = pm[ii + 1 + perm[jj + 1 + perm[kk + 1]]];
      t3 *= t3;
      n += t3 * t3 * (GRAD[gi] * x3 + GRAD[gi + 1] * y3 + GRAD[gi + 2] * z3);
    }
    return 32 * n;
  }

  return { n2, n3 };
}

/** Fractal (fbm) 2D noise, about -1..1. */
export function fbm2(n: Noise, x: number, y: number, octaves: number, gain = 0.5, lacunarity = 2.03): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let f = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * n.n2(x * f + o * 17.3, y * f - o * 11.1);
    norm += amp;
    amp *= gain;
    f *= lacunarity;
  }
  return sum / norm;
}

/**
 * Value noise with quintic smoothing, about -1..1. Several times cheaper
 * than simplex; used where many samples are taken once (baked textures),
 * where its faint grid bias is hidden by domain warping and blur.
 */
export function createValueNoise(seed: number): (x: number, y: number) => number {
  const rnd = mulberry32(seed);
  const vals = new Float32Array(256);
  const perm = new Uint8Array(512);
  for (let i = 0; i < 256; i++) {
    vals[i] = rnd() * 2 - 1;
    perm[i] = i;
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const tmp = perm[i];
    perm[i] = perm[j];
    perm[j] = tmp;
  }
  for (let i = 0; i < 256; i++) perm[256 + i] = perm[i];
  const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  return (x: number, y: number) => {
    const xf = Math.floor(x);
    const yf = Math.floor(y);
    const ix = xf & 255;
    const iy = yf & 255;
    const u = fade(x - xf);
    const v = fade(y - yf);
    const a = vals[perm[perm[ix] + iy]];
    const b = vals[perm[perm[ix + 1] + iy]];
    const c = vals[perm[perm[ix] + iy + 1]];
    const d = vals[perm[perm[ix + 1] + iy + 1]];
    const top = a + (b - a) * u;
    return top + (c + (d - c) * u - top) * v;
  };
}

/** Fractal sum of any 2D noise function, about -1..1. */
export function fbmOf(f: (x: number, y: number) => number, x: number, y: number, octaves: number, gain = 0.5): number {
  let sum = 0;
  let amp = 1;
  let norm = 0;
  let k = 1;
  for (let o = 0; o < octaves; o++) {
    sum += amp * f(x * k + o * 17.3, y * k - o * 11.1);
    norm += amp;
    amp *= gain;
    k *= 2.03;
  }
  return sum / norm;
}

/** Shared output of `curl`, so the hot loop allocates nothing. */
export const curlOut = { x: 0, y: 0 };

/**
 * Curl of a 3D noise potential at (x, y) and time z. The result is a
 * divergence-free 2D flow with magnitude about 0..3.
 */
export function curl(n: Noise, x: number, y: number, z: number): typeof curlOut {
  const e = 0.08;
  const dpdy = (n.n3(x, y + e, z) - n.n3(x, y - e, z)) / (2 * e);
  const dpdx = (n.n3(x + e, y, z) - n.n3(x - e, y, z)) / (2 * e);
  curlOut.x = dpdy;
  curlOut.y = -dpdx;
  return curlOut;
}

/** A slow 0..1 signal (gusts, breathing) from 2D noise along a time line. */
export function signal(n: Noise, t: number, lane: number): number {
  return 0.5 + 0.5 * (0.7 * n.n2(t, lane) + 0.3 * n.n2(t * 2.7, lane + 31.7));
}
