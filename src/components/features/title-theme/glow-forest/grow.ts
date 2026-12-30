/** What grows in the wood, as one mesh (pure): ferns leaf by leaf, and shelves of fungus. Page px, z towards us. */
import type { Rng } from "../kit/rng";

type V = readonly [number, number, number];
export interface Plant {
  x: number;
  y: number;
  /** Length of its fronds. */
  size: number;
  /** 0 before us .. 1 deep in the mist. */
  far: number;
}
/** Place 3, normal 3, across -1..1, along 0..1, how far out on the plant, seed (whole part: 0 fern, 1 fungus), mist. */
export const STRIDE = 11;
export const KIND = { fern: 0, fungus: 1 } as const;

const add = (a: V, b: V, k: number): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V): V => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** The same number for the same seed. */
const rngFree = (n: number) => Math.abs(Math.sin(n * 91.7)) % 1;

export function grow(plants: readonly Plant[], shelves: readonly { x: number; y: number; r: number; side: number }[], rng: Rng): Float32Array {
  const out: number[] = [];
  const put = (p: V, n: V, u: number, v: number, t: number, seed: number, far: number) => out.push(...p, ...n, u, v, t, seed, far);
  for (const { x, y, r, side } of shelves) {
    const seed = 1 + rng() * 0.98;
    const [n, m] = [14, 5];
    const at = (i: number, j: number, low: number): V => {
      const [a, q] = [(i / n) * Math.PI - Math.PI / 2, j / m];
      const edge = r * (1 + 0.07 * Math.sin(i * 2.1 + seed * 40));
      return [x + side * Math.cos(a) * q * edge, y + (low ? 0.10 * r * (1 - q) + 1.5 : -0.34 * r * Math.sqrt(Math.max(0, 1 - q * q))) + Math.sin(a) * q * edge * 0.30, 40 + Math.sin(a) * q * edge];
    };
    for (const low of [1, 0])
      for (let i = 0; i < n; i++)
        for (let j = 0; j < m; j++)
          for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) {
            const [q, w] = [(j + b) / m, ((i + a) / n) * Math.PI - Math.PI / 2];
            put(at(i + a, j + b, low), unit([side * Math.cos(w) * q, low ? 0.8 : -(1.15 - q), 0.35 + Math.sin(w) * q]), low ? 1 : -1, q, w, seed, 0);
          }
  }
  // Painted from the back to the front, so that the soft edges of the leaflets lie right: one entry per leaflet.
  const leaflets: { order: number; from: number; to: number }[] = [];
  const first = out.length;
  for (const { x, y, size, far } of plants) {
    const fronds = 6 + Math.floor(rng() * 2);
    for (let f = 0; f < fronds; f++) {
      const seed = rng() * 0.98;
      const turn = ((f + 0.2 + rng() * 0.6) / fronds) * Math.PI * 2;
      // Every other frond is young and stands up, the rest lean far out.
      const young = f % 2 === 1;
      const [long, lie] = [size * (young ? 0.95 + 0.25 * rng() : 0.8 + 0.4 * rng()), young ? 0.22 + 0.2 * rng() : 0.55 + 0.4 * rng()];
      const go: V = [Math.cos(turn), 0, Math.sin(turn)];
      // It climbs, bends over and hangs at the tip.
      const at = (t: number): V => [x + go[0] * long * lie * t * (0.5 + 0.5 * t), y - long * (1.2 * t - (0.18 + lie * 0.62) * t ** 2.4), go[2] * long * lie * t * (0.5 + 0.5 * t)];
      const many = Math.max(8, Math.min(14, Math.round(long / 15)));
      const step = 0.84 / many;
      for (let i = -Math.floor(0.16 / step); i < many; i++) {
        const t = 0.16 + step * i;
        const [here, next, on] = [at(t), at(t + step), at(t + step * 0.5)];
        const along = unit([next[0] - here[0], next[1] - here[1], next[2] - here[2]]);
        const face = unit(cross(along, [-go[2], 0, go[0]]));
        const wide = unit(cross(face, along));
        const from = out.length;
        const [w0, w1] = [t, t + step].map((q) => Math.max(0.8, size * 0.014 * (1.06 - q)));
        for (const [p, w] of [[here, -w0], [next, -w1], [here, w0], [here, w0], [next, -w1], [next, w1]] as const) put(add(p, wide, w), face, Math.sign(w), -1, t, seed, far);
        if (i >= 0) {
          const reach = long * 0.3 * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * (i / many)) ** 0.8) + 3;
          const half = Math.min(reach * 0.24, Math.hypot(next[0] - here[0], next[1] - here[1], next[2] - here[2]) * 0.56);
          for (const side of [-1, 1]) {
            // Each leaflet has its own twist, droops and folds along its middle.
            const twist = (rng() - 0.5) * 0.7;
            const dir = unit(add(add(add([0, 0, 0], wide, side), along, 0.35 + 0.3 * rng()), face, twist * 0.5));
            const over = unit(cross(dir, face));
            const steps = 4;
            const point = (v: number, u: number): V => {
              const p = add(add(on, dir, reach * v), over, u * half);
              return [p[0], p[1] + reach * (0.10 + 0.18 * rngFree(seed + i)) * v * v + Math.abs(u) * half * 0.22, p[2]];
            };
            for (let s = 0; s < steps; s++) {
              const [q, r] = [s / steps, (s + 1) / steps];
              for (const u of [-1, 1]) {
                const n = unit(add(add(face, over, u * 0.42), dir, 0.35 * q + twist));
                for (const [v, w] of [[q, 0], [r, 0], [q, u], [q, u], [r, 0], [r, u]]) put(point(v, w), n, w, v, t, seed, far);
              }
            }
          }
        }
        leaflets.push({ order: -far * 1e4 + here[2], from, to: out.length });
      }
    }
  }
  leaflets.sort((p, q) => p.order - q.order);
  return new Float32Array([...out.slice(0, first), ...leaflets.flatMap((l) => out.slice(l.from, l.to))]);
}
