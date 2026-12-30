/** Corn rows: one stalk of corn as a mesh, in metres: stem, leaves that arch over, an ear, the tassel. Pure. */
import { between, createRng } from "../kit/rng";
import { TALL } from "./layout";

/** Position 3, normal 3, then: along the part 0..1, across -1..1, kind, how far out it hangs. */
export const POINT_FLOATS = 10;
export const KIND = { leaf: 0, stem: 1, tassel: 2, ear: 3 } as const;

type V3 = [number, number, number];
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

export interface Mesh {
  points: Float32Array<ArrayBuffer>;
  order: Uint16Array<ArrayBuffer>;
}

export function stalkMesh(seed: number, fine: boolean): Mesh {
  const rng = createRng(seed * 7919 + 13);
  const points: number[] = [];
  const order: number[] = [];
  const put = (p: V3, n: V3, u: number, v: number, kind: number, out: number) => points.push(...p, ...n, u, v, kind, out) / POINT_FLOATS - 1;

  const leaf = (foot: number, turn: number, long: number, wide: number, lift: number, droop: number, kink: number) => {
    const n = fine ? 13 : 5;
    const twist = between(rng, -0.9, 0.9);
    const [ca, sa] = [Math.cos(turn), Math.sin(turn)];
    let at: V3 = [ca * 0.012, foot, sa * 0.012];
    const first = points.length / POINT_FLOATS;
    const wave = rng() * 7;
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      let angle = lift + (droop - lift) * Math.pow(u, 1.25);
      if (kink > 0 && u > kink) angle = Math.max(angle, 2.5);
      const along: V3 = [ca * Math.sin(angle), Math.cos(angle), sa * Math.sin(angle)];
      if (i) at = add(at, along, long / n);
      const t = twist * u * u;
      const flat: V3 = [-sa, 0, ca];
      const up = cross(flat, along);
      const side = unit([flat[0] * Math.cos(t) + up[0] * Math.sin(t), flat[1] * Math.cos(t) + up[1] * Math.sin(t), flat[2] * Math.cos(t) + up[2] * Math.sin(t)]);
      const face = unit(cross(side, along));
      const half = wide * Math.min(1, 0.35 + u * 4) * Math.pow(1 - u, 0.62) + (i === n ? 0 : 0.0015);
      const curl = 0.32 * half;
      for (const v of [-1, 0, 1]) {
        const ripple = v ? Math.sin(u * 17 + wave + v) * 0.011 * (1 - u) : 0;
        const p = add(add(at, side, v * half), face, (v ? curl : 0) + ripple);
        put(p, unit(add(face, side, -v * 0.42)), u, v, KIND.leaf, long * u);
      }
      if (i) for (const j of [0, 1]) {
        const a = first + (i - 1) * 3 + j;
        order.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
      }
    }
  };
  /** Rings round an axis: stem and ear. */
  const tube = (from: V3, way: V3, long: number, radius: (u: number) => number, rings: number, sides: number, kind: number) => {
    const side = unit(cross(way, [0.3, 0.1, 1]));
    const other = cross(way, side);
    const first = points.length / POINT_FLOATS;
    for (let i = 0; i <= rings; i++) for (let j = 0; j <= sides; j++) {
      const u = i / rings;
      const a = (j / sides) * Math.PI * 2;
      const n = unit(add([side[0] * Math.cos(a), side[1] * Math.cos(a), side[2] * Math.cos(a)], other, Math.sin(a)));
      put(add(add(from, way, long * u), n, radius(u)), n, u, (j / sides) * 2 - 1, kind, kind === KIND.ear ? 0.1 : 0);
      if (i && j) {
        const [p, q] = [first + (i - 1) * (sides + 1) + j - 1, first + i * (sides + 1) + j - 1];
        order.push(p, p + 1, q, p + 1, q + 1, q);
      }
    }
  };

  const stemTop = TALL - 0.33;
  tube([0, 0, 0], [0, 1, 0], stemTop + 0.05, (u) => (fine ? 0.0145 : 0.018) * (1 - 0.55 * u), fine ? 7 : 2, fine ? 6 : 3, KIND.stem);
  const leaves = fine ? 11 : 8;
  const turn = rng() < 0.5 ? 0 : Math.PI;
  for (let i = 0; i < leaves; i++) {
    const u = i / (leaves - 1);
    const mid = 1 - Math.abs(u - 0.5) * 1.1;
    leaf(0.35 + u * (stemTop - 0.42), turn + i * Math.PI + between(rng, -0.6, 0.6), between(rng, 0.6, 0.76) + 0.24 * mid, (fine ? 0.056 : 0.062) * (0.72 + 0.4 * mid) * between(rng, 0.85, 1.15),
      between(rng, 0.32, 0.6), between(rng, 1.7, 2.75) - u * 0.5, rng() < 0.24 ? between(rng, 0.4, 0.7) : 0);
  }
  const ears = rng() < 0.6 ? 2 : 1;
  for (let i = 0; i < ears; i++) {
    const a = turn + i * Math.PI + 0.4;
    const way = unit([Math.cos(a) * 0.42, 1, Math.sin(a) * 0.42]);
    tube([Math.cos(a) * 0.02, 1.12 + i * 0.2, Math.sin(a) * 0.015], way, 0.27, (v) => 0.042 * Math.pow(Math.sin(Math.min(1, v * 1.05 + 0.12) * Math.PI), 0.55) + 0.003, fine ? 8 : 3, fine ? 8 : 4, KIND.ear);
  }
  // The tassel: one straight spike and fingers that hang over.
  const spikes = fine ? 11 : 5;
  for (let i = 0; i < spikes; i++) {
    const a = i * 2.4 + rng();
    const lift = i === 0 ? 0.02 : between(rng, 0.25, 0.75);
    const long = i === 0 ? 0.38 : between(rng, 0.2, 0.32);
    const n = fine ? 5 : 2;
    const wide = fine ? 0.0085 : 0.02;
    let at: V3 = [0, stemTop - 0.02 + (i ? (i / spikes) * 0.1 : 0), 0];
    const first = points.length / POINT_FLOATS;
    for (let j = 0; j <= n; j++) {
      const u = j / n;
      const angle = lift + u * u * (i ? 1.15 : 0.12);
      const along: V3 = [Math.cos(a) * Math.sin(angle), Math.cos(angle), Math.sin(a) * Math.sin(angle)];
      if (j) at = add(at, along, long / n);
      const w = wide * (0.55 + 0.6 * Math.sin(u * 2.9)) * (j === n ? 0.3 : 1);
      // Two crossed ribbons read as round from every side.
      for (const v of [-1, 1]) put(add(at, [-Math.sin(a) * 0.8, 0.1, Math.cos(a) * 0.8 + 0.5], v * w), [0, 0.5, 0.85], u, v, KIND.tassel, 0.12 * u);
      if (j) {
        const p = first + (j - 1) * 2;
        order.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
      }
    }
  }
  return { points: new Float32Array(points), order: new Uint16Array(order) };
}
