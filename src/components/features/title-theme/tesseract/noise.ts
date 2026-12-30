/**
 * A small tileable 3D noise volume for the clouds, threads, frost and flaws of the block: four
 * independent channels of seeded random values, softened with two passes of a
 * [1 2 1] blur along each axis (wrapping), then stretched back to the full
 * 0..255 range. Sampled with trilinear filtering and REPEAT, it is smooth
 * value noise; one texture fetch gives four layers. Pure (tested).
 */

export const NOISE_SIZE = 32;

function mulberry(seed: number): () => number {
  let a = seed | 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function blurAxis(src: Float32Array, dst: Float32Array, n: number, stride: number): void {
  const total = n * n * n;
  for (let i = 0; i < total; i++) {
    // Coordinate along this axis, to wrap.
    const c = Math.floor(i / stride) % n;
    const prev = c === 0 ? i + stride * (n - 1) : i - stride;
    const next = c === n - 1 ? i - stride * (n - 1) : i + stride;
    dst[i] = ((src[prev] ?? 0) + 2 * (src[i] ?? 0) + (src[next] ?? 0)) * 0.25;
  }
}

/** RGBA8 voxels, x fastest, NOISE_SIZE on a side. */
export function* noiseWork(seed: number, n = NOISE_SIZE): Generator<void, Uint8Array, void> {
  const rnd = mulberry(seed);
  const total = n * n * n;
  const out = new Uint8Array(total * 4);
  let a = new Float32Array(total);
  let b = new Float32Array(total);
  for (let ch = 0; ch < 4; ch++) {
    for (let i = 0; i < total; i++) a[i] = rnd();
    for (let pass = 0; pass < 2; pass++) {
      for (const stride of [1, n, n * n]) {
        blurAxis(a, b, n, stride);
        yield;
        const t = a;
        a = b;
        b = t;
      }
    }
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = 0; i < total; i++) {
      const v = a[i] ?? 0;
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }
    const k = hi > lo ? 255 / (hi - lo) : 0;
    for (let i = 0; i < total; i++) out[i * 4 + ch] = Math.round(((a[i] ?? 0) - lo) * k);
  }
  return out;
}

/** The same in one go. */
export function buildNoiseVolume(seed: number, n = NOISE_SIZE): Uint8Array {
  const work = noiseWork(seed, n);
  for (;;) {
    const step = work.next();
    if (step.done) return step.value;
  }
}
