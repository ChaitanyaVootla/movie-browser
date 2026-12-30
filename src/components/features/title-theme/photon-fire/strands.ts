/** Photon fire: the threads of light, each one an instance that the shader bends along its stream. Pure. */
import { between, type Rng } from "../kit/rng";
import { BURSTS } from "./photon";

export const KIND = { stream: 0, spark: 1, tail: 2, burst: 3 } as const;
/** ribbon, place across it (-1..1), seed, kind; start along the way, how much of it, brightness, half width (css px). */
export const STRAND_FLOATS = 8;
export const GOLD_RIBBONS = 8;
export const RIBBONS = 13;

export function spinStrands(rng: Rng): Float32Array<ArrayBuffer> {
  const out: number[] = [];
  for (let k = 0; k < RIBBONS; k++) {
    const n = 58;
    for (let i = 0; i < n; i++) {
      // Few are bright, many are only a shimmer: that is what makes it light and not wire.
      const bright = 0.1 + 0.9 * rng() ** 5;
      out.push(k, -1 + (2 * (i + rng())) / n, rng(), KIND.stream, 0, 1, bright, between(rng, 0.45, 0.8));
    }
    // Its soft body.
    for (let i = 0; i < 7; i++) out.push(k, -0.9 + i * 0.3, rng(), KIND.stream, 0, 1, between(rng, 0.5, 1), between(rng, 7, 17));
    for (let i = 0; i < 15; i++) out.push(k, between(rng, -1.5, 1.5), rng(), KIND.spark, rng(), between(rng, 0.004, 0.018), between(rng, 0.8, 2.2), between(rng, 0.6, 1.3));
  }
  for (let i = 0; i < 54; i++) out.push(0, -1 + (2 * (i + 0.5)) / 54, rng(), KIND.tail, 0, between(rng, 0.5, 1), 0.25 + rng() ** 3, between(rng, 0.5, 1));
  for (let i = 0; i < 7; i++) out.push(0, -0.6 + i * 0.2, rng(), KIND.tail, 0, 0.9, 1.1, between(rng, 6, 12));
  for (let b = 0; b < BURSTS; b++) for (let i = 0; i < 74; i++) out.push(b, -1 + (2 * i) / 74, rng(), KIND.burst, 0, 1, 0.3 + rng() ** 2, rng() < 0.12 ? 5 : between(rng, 0.5, 1));
  return new Float32Array(out);
}
