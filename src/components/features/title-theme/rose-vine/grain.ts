/** Four kinds of noise in one small picture that repeats: coarse, finer, broad, and the single hairs of the velvet. */
import { createRng } from "../kit";

export const GRAIN = 256;

export function* paintGrain(seed = 7): Generator<void, Uint8Array, void> {
  const n = GRAIN;
  const out = new Uint8Array(n * n * 4);
  const rng = createRng(seed);
  const plan: [number, number, number][] = [
    [8, 5, 0.55],
    [20, 4, 0.6],
    [4, 4, 0.5],
    [64, 2, 0.9],
  ];
  for (let c = 0; c < 4; c++) {
    const [cells, octaves, keep] = plan[c];
    const sum = new Float32Array(n * n);
    let weight = 1;
    for (let o = 0; o < octaves; o++) {
      const size = Math.min(n, cells * 2 ** o);
      const grid = Float32Array.from({ length: size * size }, () => rng());
      for (let y = 0; y < n; y++) {
        const v = (y / n) * size;
        const y0 = Math.floor(v);
        let fy = v - y0;
        fy = fy * fy * (3 - 2 * fy);
        const [a, b] = [(y0 % size) * size, ((y0 + 1) % size) * size];
        for (let x = 0; x < n; x++) {
          const u = (x / n) * size;
          const x0 = Math.floor(u);
          let fx = u - x0;
          fx = fx * fx * (3 - 2 * fx);
          const x1 = (x0 + 1) % size;
          const top = grid[a + x0] + (grid[a + x1] - grid[a + x0]) * fx;
          const low = grid[b + x0] + (grid[b + x1] - grid[b + x0]) * fx;
          sum[y * n + x] += weight * (top + (low - top) * fy);
        }
        if (y % 64 === 63) yield;
      }
      weight *= keep;
    }
    let lo = Infinity;
    let hi = -Infinity;
    for (const v of sum) {
      lo = Math.min(lo, v);
      hi = Math.max(hi, v);
    }
    for (let i = 0; i < n * n; i++) out[i * 4 + c] = Math.round((255 * (sum[i] - lo)) / (hi - lo));
    yield;
  }
  return out;
}

/** Runs a long calculation a few milliseconds at a time, between the page's own work. Returns how to stop it. */
export function piecemeal<T>(work: Generator<void, T, void>, done: (result: T) => void, slice = 5): () => void {
  let timer = 0;
  const go = () => {
    const until = performance.now() + slice;
    for (;;) {
      const r = work.next();
      if (r.done) {
        done(r.value);
        return;
      }
      if (performance.now() > until) break;
    }
    timer = window.setTimeout(go, 0);
  };
  timer = window.setTimeout(go, 0);
  return () => window.clearTimeout(timer);
}
