/**
 * A tileable fractal value-noise texture (R8), built once in JS so the shader
 * samples turbulence with one texture read instead of hashing per pixel.
 * The x axis is the disk's azimuth (must wrap), the y axis is radius.
 */

function hash(x: number, y: number, seed: number): number {
  // Integer hash (xorshift-multiply), deterministic across runs.
  let h = (x * 374761393 + y * 668265263 + seed * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

function valueNoise(x: number, y: number, period: number, seed: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const fx = x - xi;
  const fy = y - yi;
  const sx = fx * fx * (3 - 2 * fx);
  const sy = fy * fy * (3 - 2 * fy);
  const x0 = ((xi % period) + period) % period;
  const y0 = ((yi % period) + period) % period;
  const x1 = (x0 + 1) % period;
  const y1 = (y0 + 1) % period;
  const a = hash(x0, y0, seed);
  const b = hash(x1, y0, seed);
  const c = hash(x0, y1, seed);
  const d = hash(x1, y1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

export function buildNoiseTexture(size = 256): Uint8Array {
  const out = new Uint8Array(size * size);
  const octaves = 5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let sum = 0;
      let amp = 0.55;
      let norm = 0;
      let period = 8;
      for (let o = 0; o < octaves; o++) {
        const f = period / size;
        sum += amp * valueNoise(x * f, y * f, period, o + 1);
        norm += amp;
        amp *= 0.55;
        period *= 2;
      }
      out[y * size + x] = Math.round(Math.min(1, Math.max(0, sum / norm)) * 255);
    }
  }
  return out;
}
