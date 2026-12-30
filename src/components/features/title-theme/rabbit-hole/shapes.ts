/** Builds small meshes from sheets, turned bodies, tubes and boxes (pure). Corner = place 3, normal 3, picture 2, material 1. */
export type V3 = readonly [number, number, number];
export type V4 = readonly [number, number, number, number];
export const CORNER = 9;

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => {
  const n = Math.hypot(...a) || 1;
  return [a[0] / n, a[1] / n, a[2] / n];
};

/** The turn a, then b. */
export const quatMul = (b: V4, a: V4): V4 => [
  b[3] * a[0] + b[0] * a[3] + b[1] * a[2] - b[2] * a[1],
  b[3] * a[1] - b[0] * a[2] + b[1] * a[3] + b[2] * a[0],
  b[3] * a[2] + b[0] * a[1] - b[1] * a[0] + b[2] * a[3],
  b[3] * a[3] - b[0] * a[0] - b[1] * a[1] - b[2] * a[2],
];
export const quatAbout = (axis: V3, angle: number): V4 => {
  const [x, y, z] = unit(axis);
  const s = Math.sin(angle / 2);
  return [x * s, y * s, z * s, Math.cos(angle / 2)];
};
export const quatTurn = (q: V4, v: V3): V3 => {
  const u: V3 = [q[0], q[1], q[2]];
  const t = add(cross(u, v), v, q[3]);
  return add(v, cross(u, t), 2);
};
/** The turn whose axes are x, y and z (right-handed, unit). */
export function quatOf(x: V3, y: V3, z: V3): V4 {
  const trace = x[0] + y[1] + z[2];
  if (trace > 0) {
    const s = Math.sqrt(trace + 1) * 2;
    return [(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4];
  }
  if (x[0] > y[1] && x[0] > z[2]) {
    const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2;
    return [s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s];
  }
  if (y[1] > z[2]) {
    const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2;
    return [(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s];
  }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2;
  return [(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s];
}

export class Shape {
  readonly points: number[] = [];
  readonly order: number[] = [];

  /** A grid of `nu` x `nv` over `at(u, v)`, u and v 0..1. The shader turns normals towards the eye. */
  sheet(nu: number, nv: number, at: (u: number, v: number) => V3, m: number): this {
    const first = this.points.length / CORNER;
    const e = 1e-3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const [u, v] = [i / nu, j / nv];
      const p = at(u, v);
      const inner = Math.min(1 - 4 * e, Math.max(4 * e, v));
      const n = unit(cross(add(at(u + e, inner), at(u - e, inner), -1), add(at(u, inner + e), at(u, inner - e), -1)));
      this.points.push(...p, ...n, u, v, m);
      if (i < nu && j < nv) {
        const a = first + j * (nu + 1) + i;
        this.order.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1);
      }
    }
    return this;
  }
  /** Turned round the y axis through `[radius, height]`. */
  lathe(profile: readonly (readonly [number, number])[], m: number, around = 22, fine = 1, off: V3 = [0, 0, 0]): this {
    const n = profile.length - 1;
    return this.sheet(around, n * fine, (u, v) => {
      const t = Math.min(n - 1e-6, Math.max(0, v * n));
      const [i, f] = [Math.floor(t), t % 1];
      const r = profile[i][0] + (profile[i + 1][0] - profile[i][0]) * f;
      const y = profile[i][1] + (profile[i + 1][1] - profile[i][1]) * f;
      return [off[0] + Math.cos(u * Math.PI * 2) * r, off[1] + y, off[2] + Math.sin(u * Math.PI * 2) * r];
    }, m);
  }
  tube(path: (t: number) => V3, radius: (t: number) => number, m: number, long = 12, around = 8): this {
    return this.sheet(around, long, (u, v) => {
      const e = 1e-3;
      const along = unit(add(path(v + e), path(v - e), -1));
      const side = unit(cross(along, Math.abs(along[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      const other = cross(along, side);
      const r = radius(v);
      const [c, s] = [Math.cos(u * Math.PI * 2) * r, Math.sin(u * Math.PI * 2) * r];
      return add(add(path(v), side, c), other, s);
    }, m);
  }
  box(at: V3, size: V3, m: number): this {
    const [w, h, d] = size.map((s) => s / 2);
    for (const [n, a, b] of [[[0, 0, d], [w, 0, 0], [0, h, 0]], [[0, 0, -d], [-w, 0, 0], [0, h, 0]], [[w, 0, 0], [0, 0, -d], [0, h, 0]], [[-w, 0, 0], [0, 0, d], [0, h, 0]], [[0, h, 0], [w, 0, 0], [0, 0, -d]], [[0, -h, 0], [w, 0, 0], [0, 0, d]]] as [V3, V3, V3][])
      this.sheet(1, 1, (u, v) => add(add(add(at, n), a, u * 2 - 1), b, v * 2 - 1), m);
    return this;
  }
}

/** The materials, as in `things` of shaders.ts. */
const [WOOD, COVER, PAPER, CHINA, BRASS, GLOW, DIAL, CLOTH, BARK, CARD, GLASS, PICTURE] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

const book = () => new Shape()
  .box([-0.47, 0, 0], [0.06, 1, 1], COVER).box([0.47, 0, 0], [0.06, 1, 1], COVER)
  .sheet(6, 1, (u, v) => { const a = Math.PI * u; return [Math.cos(a) * 0.5, v - 0.5, 0.42 + Math.sin(a) * 0.12]; }, COVER)
  .box([0, 0, -0.03], [0.88, 0.93, 0.88], PAPER);

const openBook = () => {
  const s = new Shape();
  for (const k of [-1, 1]) {
    s.sheet(10, 1, (u, v) => [k * u * 0.5, 0.1 * Math.sin(u * 2.6) + 0.05 - 0.09 * u, (v - 0.5) * 0.7], PAPER);
    s.sheet(1, 1, (u, v) => [k * u * 0.53, -0.035 + 0.02 * u, (v - 0.5) * 0.76], COVER);
    s.sheet(1, 1, (u, v) => [k * 0.5, 0.04 - v * 0.055, (u - 0.5) * 0.7], PAPER);
  }
  return s;
};

const cup = () => new Shape()
  .lathe([[0, -0.2], [0.13, -0.2], [0.15, -0.16], [0.13, -0.13], [0.22, -0.06], [0.28, 0.05], [0.31, 0.17], [0.34, 0.24], [0.325, 0.245], [0.29, 0.16], [0.26, 0.06]], CHINA, 26, 2)
  .lathe([[0.27, 0.12], [0.001, 0.12]], GLASS, 26)
  .tube((t) => { const a = -1.25 + t * 2.7; return [0.29 + Math.cos(a) * 0.13, 0.04 + Math.sin(a) * 0.13, 0]; }, () => 0.024, CHINA)
  .lathe([[0, -0.23], [0.2, -0.235], [0.36, -0.2], [0.5, -0.15], [0.51, -0.165], [0.36, -0.225], [0.2, -0.26], [0, -0.26]], CHINA, 30, 2);

const teapot = () => new Shape()
  .lathe([[0, -0.32], [0.2, -0.32], [0.22, -0.28], [0.33, -0.2], [0.42, -0.06], [0.43, 0.05], [0.38, 0.17], [0.27, 0.26], [0.19, 0.29], [0.2, 0.31], [0.13, 0.36], [0.05, 0.38], [0.04, 0.4], [0.065, 0.43], [0.05, 0.47], [0, 0.48]], CHINA, 30, 2)
  .tube((t) => [0.36 + 0.33 * t, -0.08 + 0.04 * t + 0.34 * t * t, 0], (t) => 0.095 - 0.055 * t, CHINA, 14, 12)
  .tube((t) => { const a = Math.PI * (0.38 + t * 1.2); return [-0.37 + Math.cos(a) * 0.24, 0.04 + Math.sin(a) * 0.24, 0]; }, (t) => 0.03 + 0.012 * Math.sin(t * Math.PI), CHINA, 16, 10);

const clock = () => new Shape()
  .lathe([[0, -0.13], [0.36, -0.13], [0.46, -0.1], [0.5, -0.02], [0.5, 0.05], [0.47, 0.1], [0.43, 0.115], [0.41, 0.09]], BRASS, 40, 2)
  .lathe([[0.42, 0.085], [0.001, 0.085]], DIAL, 40)
  .tube((t) => [Math.cos(t * 6.283) * 0.09, 0, -0.6 + Math.sin(t * 6.283) * 0.09], () => 0.02, BRASS, 18)
  .tube((t) => [0, 0, -0.49 - t * 0.05], () => 0.045, BRASS, 2)
  .tube((t) => [-0.22 - t * 0.09, 0, 0.44 + t * 0.12], () => 0.03, BRASS, 2).tube((t) => [0.22 + t * 0.09, 0, 0.44 + t * 0.12], () => 0.03, BRASS, 2);

const chair = () => {
  const s = new Shape().box([0, 0, 0], [0.46, 0.05, 0.46], WOOD).box([0, 0.05, 0], [0.4, 0.06, 0.4], CLOTH);
  const turned = (t: number) => 0.024 + 0.009 * Math.sin(t * 26) * Math.sin(t * Math.PI);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) s.tube((t) => [x * (0.2 + t * 0.035), -t * 0.44, z * (0.2 + t * 0.035)], turned, WOOD, 14);
  for (const x of [-1, 1]) s.tube((t) => [x * 0.21, t * 0.6, -0.21 - t * t * 0.09], turned, WOOD, 14);
  for (const x of [-0.11, 0, 0.11]) s.tube((t) => [x, 0.03 + t * 0.46, -0.21 - t * t * 0.055], () => 0.013, WOOD, 6, 6);
  return s.sheet(10, 3, (u, v) => [(u - 0.5) * 0.5, 0.47 + v * 0.16 * (0.75 + 0.5 * Math.sin(u * Math.PI)), -0.28 - v * 0.03 - 0.03 * Math.sin(u * Math.PI)], WOOD)
    .tube((t) => [0.21, -0.22, -0.21 + t * 0.42], () => 0.013, WOOD, 3, 6).tube((t) => [-0.21, -0.22, -0.21 + t * 0.42], () => 0.013, WOOD, 3, 6);
};

const card = () => new Shape().sheet(6, 8, (u, v) => [(u - 0.5) * 0.66, 0.05 * Math.sin(v * 3.1 + u), v - 0.5], CARD);

const lamp = () => new Shape()
  .tube((t) => [0, -0.3 + 0.12 * Math.sin(t * 1.57), -0.42 + t * 0.42], () => 0.028, BRASS)
  .lathe([[0, -0.2], [0.1, -0.19], [0.2, -0.13], [0.22, -0.06], [0.16, 0], [0.09, 0.03], [0.12, 0.06], [0.11, 0.09]], BRASS, 20, 2)
  .lathe([[0.1, 0.08], [0.17, 0.16], [0.2, 0.26], [0.17, 0.37], [0.1, 0.46], [0.075, 0.56], [0.07, 0.7]], GLOW, 20, 2);

const shelf = () => {
  const s = new Shape().box([0, -0.02, 0], [1, 0.045, 0.24], WOOD);
  for (const x of [-0.36, 0.36]) s.tube((t) => [x, -0.04 - 0.15 * Math.sin(t * 1.57), 0.09 - t * 0.2], () => 0.016, BRASS, 8, 6);
  return s;
};

const jar = () => new Shape().lathe([[0, -0.5], [0.24, -0.5], [0.3, -0.42], [0.34, -0.1], [0.31, 0.16], [0.2, 0.28], [0.2, 0.36], [0.24, 0.38], [0.22, 0.44], [0.08, 0.48], [0, 0.49]], CHINA, 18, 2);
const bottle = () => new Shape()
  .lathe([[0, -0.5], [0.2, -0.5], [0.23, -0.45], [0.23, -0.05], [0.18, 0.08], [0.08, 0.16], [0.075, 0.32], [0.1, 0.33], [0.1, 0.38], [0.07, 0.38]], GLASS, 20, 2)
  .lathe([[0.065, 0.34], [0.075, 0.48], [0, 0.48]], WOOD, 12);
const key = () => new Shape()
  .tube((t) => [Math.cos(t * 6.283) * 0.16, Math.sin(t * 6.283) * 0.13 + 0.36, 0], () => 0.034, BRASS, 22)
  .tube((t) => [0, 0.23 - t * 0.7, 0], (t) => 0.032 + 0.014 * Math.max(0, 1 - Math.abs(t - 0.08) * 14), BRASS, 16)
  .box([0.09, -0.38, 0], [0.16, 0.055, 0.035], BRASS).box([0.07, -0.27, 0], [0.12, 0.05, 0.035], BRASS);
const frame = () => {
  const s = new Shape().sheet(1, 1, (u, v) => [(u - 0.5) * 0.72, (v - 0.5) * 0.92, 0.012], PICTURE);
  for (const k of [-1, 1]) s.tube((t) => [k * 0.4, (t - 0.5) * 1.08, 0.03], () => 0.05, BRASS, 2, 6).tube((t) => [(t - 0.5) * 0.88, k * 0.5, 0.03], () => 0.05, BRASS, 2, 6);
  return s;
};
/** Roots creep down the wall (y), a little before it (z). */
const root = (seed: number) => {
  const s = new Shape();
  const wave = (t: number, k: number) => Math.sin(t * (4 + k) + seed * 3 + k) * 0.09 + Math.sin(t * 11 + k * 5 + seed) * 0.028;
  s.tube((t) => [wave(t, 1), 0.6 - t * 1.5, 0.03 + 0.05 * Math.sin(t * 7 + seed)], (t) => 0.045 * (1 - t * 0.85), BARK, 30, 7);
  for (let i = 0; i < 4; i++) {
    const from = 0.16 + i * 0.19;
    const side = i % 2 ? 1 : -1;
    s.tube((t) => [wave(from, 1) + side * (t * 0.26 + 0.05 * Math.sin(t * 9 + i)), 0.6 - from * 1.5 - t * (0.2 + 0.12 * i), 0.03 + 0.05 * t], (t) => 0.022 * (1 - t * 0.9), BARK, 14, 5);
  }
  return s;
};

export const KINDS = {
  book, openBook, cup, teapot, clock, chair, card, lamp, shelf, jar, bottle, key, frame, rootA: () => root(1), rootB: () => root(2.3),
} satisfies Record<string, () => Shape>;
export type Kind = keyof typeof KINDS;
export const KIND_LIST = Object.keys(KINDS) as Kind[];
