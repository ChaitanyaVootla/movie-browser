/** Edge of Tomorrow: what one throw sends up: clods, splinters, a few big ones close to the eye, sand and sparks. Pure. */
import { createRng, type Rect } from "../kit";
import { REST } from "./time";

export const EYE = 3.2;
/** way x, y, z (reaches at rest), size (css px); seed, drawn out, weight, blur. */
export const PART = 8;

export interface Parts {
  clods: Float32Array<ArrayBuffer>;
  /** So many of them lie behind the dust. */
  behind: number;
  sand: Float32Array<ArrayBuffer>;
}

/** Where a way of flying stands in the resting picture, css px. */
export function restAt(foot: { x: number; y: number }, reach: number, way: readonly [number, number, number], heavy: number): readonly [x: number, y: number, k: number] {
  const y = way[1] - 0.05 * heavy * REST;
  const k = EYE / Math.max(0.35, EYE - way[2]);
  return [foot.x + way[0] * k * reach, foot.y - (0.42 + (y - 0.42) * k) * reach, k];
}

const touches = (x: number, y: number, r: number, b: Rect) => x > b.left - r && x < b.left + b.width + r && y > b.top - r && y < b.top + b.height + r;

export function throwParts(seed: number, foot: { x: number; y: number }, reach: number, size: number, keep: readonly Rect[], light = false): Parts {
  const rng = createRng(seed * 7919 + 11);
  const clods: number[][] = [];
  const way = (out: number, wide: number): [number, number, number] => {
    // Up and out, more of it steep than flat.
    const a = rng() * Math.PI * 2;
    const lean = wide * Math.sqrt(rng());
    return [Math.sin(lean) * Math.cos(a) * out, Math.cos(lean) * out + 0.03, Math.sin(lean) * Math.sin(a) * out];
  };
  const free = (w: [number, number, number], heavy: number, r: number) => {
    const [x, y, k] = restAt(foot, reach, w, heavy);
    return !keep.some((b) => touches(x, y, r * k * 1.1, b));
  };
  const many = light ? 90 : 175;
  for (let i = 0; i < many; i++) {
    const big = rng() ** 5;
    const heavy = 0.7 + 0.9 * rng();
    const long = rng() < 0.36 ? 0.7 + 0.3 * rng() : 0.25 * rng();
    const r = (1.3 + 4.6 * rng() ** 3 + 12 * big) * size * (long > 0.5 ? 1.5 : 1);
    for (let n = 0; n < 6; n++) {
      const w = way(0.42 + 0.92 * rng(), 1.42);
      if (r > 5 * size && !free(w, heavy, r)) continue;
      clods.push([...w, r, rng(), long, heavy, 0]);
      break;
    }
  }
  // Close to the eye: large, dark, out of focus, each on its own.
  const near: [number, number][] = [];
  for (let i = 0; i < (light ? 3 : 6); i++) for (let n = 0; n < 40; n++) {
    const z = 0.95 + 0.75 * rng();
    const w: [number, number, number] = [(rng() - 0.58) * 1.5, 0.08 + 0.95 * rng(), z];
    const r = (13 + 25 * rng()) * size;
    const [x, y] = restAt(foot, reach, w, 1);
    if (!free(w, 1, r) || near.some((o) => Math.hypot(o[0] - x, o[1] - y) < 0.4 * reach)) continue;
    near.push([x, y]);
    clods.push([...w, r, rng(), rng() < 0.35 ? 0.85 : 0.1, 1, 0.35 + 0.45 * (z - 0.9)]);
    break;
  }
  clods.sort((a, b) => a[2] - b[2]);
  const sand: number[][] = [];
  // Sand flies in sheets: many grains share a way.
  const sheets = Array.from({ length: 17 }, () => way(1, 1.5));
  for (let i = 0; i < (light ? 420 : 1100); i++) {
    const s = sheets[Math.floor(rng() * sheets.length)];
    const loose = rng() < 0.25;
    const out = 0.45 + 0.85 * rng() ** 0.8;
    const w = loose ? way(out, 1.5) : s.map((v) => v * out + (rng() - 0.5) * 0.17 * out);
    const glow = rng() < 0.075 ? 1 : 0;
    sand.push([w[0], Math.max(0.02, w[1]), w[2], (0.45 + 1.5 * rng() ** 3 + glow * 0.25) * Math.max(0.75, size), rng(), glow, 0.5 + 0.8 * rng(), 0]);
  }
  return { clods: new Float32Array(clods.flat()), behind: clods.filter((c) => c[2] < -0.12).length, sand: new Float32Array(sand.flat()) };
}
