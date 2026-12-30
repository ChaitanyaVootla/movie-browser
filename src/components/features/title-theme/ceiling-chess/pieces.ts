/** Turned wooden chess pieces of ordinary tournament shape as meshes (pure). One unit = one square; they stand on y = 0. */
import { KINDS, type Kind } from "./game";

export interface Mesh {
  /** x, y, z, normal, how deep in a groove. */
  data: Float32Array;
  list: Uint16Array;
}
type V3 = readonly [number, number, number];
export const EACH = 7;

class Maker {
  readonly out: number[] = [];
  readonly tris: number[] = [];
  get count(): number {
    return this.out.length / EACH;
  }
  vertex(p: V3, n: V3, cave: number): void {
    const l = Math.hypot(...n) || 1;
    this.out.push(...p, n[0] / l, n[1] / l, n[2] / l, cave);
  }
  /** A flat face with four corners, seen from where they run round counter-clockwise. */
  face(a: V3, b: V3, c: V3, d: V3, cave = 0): void {
    const [u, v] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]]];
    const n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const o = this.count;
    for (const p of [a, b, c, d]) this.vertex(p, n, cave);
    this.tris.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  /** A net of points, `wide` round (closed) by the rows of `at`. */
  net(rows: number, wide: number, at: (row: number, t: number) => V3, cave: (row: number, t: number) => number = () => 0): void {
    const o = this.count;
    for (let j = 0; j < rows; j++) for (let i = 0; i < wide; i++) {
      const [t, e] = [i / wide, 0.5 / wide];
      const [p, l, r] = [at(j, t), at(j, t - e), at(j, t + e)];
      const [a, b] = [at(Math.max(0, j - 1), t), at(Math.min(rows - 1, j + 1), t)];
      const [u, v] = [[r[0] - l[0], r[1] - l[1], r[2] - l[2]], [b[0] - a[0], b[1] - a[1], b[2] - a[2]]];
      this.vertex(p, [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]], cave(j, t));
    }
    for (let j = 1; j < rows; j++) for (let i = 0; i < wide; i++) {
      const [a, b, c, d] = [o + (j - 1) * wide + i, o + (j - 1) * wide + ((i + 1) % wide), o + j * wide + ((i + 1) % wide), o + j * wide + i];
      this.tris.push(a, b, c, a, c, d);
    }
  }
  done(): Mesh {
    return { data: new Float32Array(this.out), list: new Uint16Array(this.tris) };
  }
}

/** Radius and height, from the foot up; `bend` bows the way to it, STEM is the hollow line of a body. */
type Outline = readonly (readonly [r: number, y: number, bend?: number])[];
const STEM = -1;

/** The foot every piece has: a plinth, a round moulding, a step. */
const foot = (r: number): Outline => [[r * 0.94, 0], [r, 0.02], [r, 0.075], [r * 0.93, 0.1], [r * 0.9, 0.115], [r * 0.95, 0.15, 0.03], [r * 0.86, 0.2, 0.02], [r * 0.78, 0.215], [r * 0.74, 0.235]];
const ball = (r: number, y: number, from = -0.75): Outline => Array.from({ length: 9 }, (_, i) => {
  const a = from + ((Math.PI / 2 - from) * i) / 8;
  return [Math.cos(a) * r, y + Math.sin(a) * r] as const;
});
/** Two rings, the lower one wide: the collar under a head. */
const collar = (r: number, y: number): Outline => [[r * 1.5, y, 0.01], [r * 1.72, y + 0.022], [r * 1.5, y + 0.05], [r * 1.12, y + 0.06], [r * 1.28, y + 0.082], [r * 1.08, y + 0.104]];

const OUTLINES: Readonly<Record<Kind, Outline>> = {
  p: [...foot(0.265), [0.082, 0.55, STEM], ...collar(0.092, 0.55), [0.08, 0.665], ...ball(0.142, 0.785)],
  n: [...foot(0.3), [0.225, 0.25], [0.2, 0.28], [0.21, 0.3], [0, 0.3]],
  b: [...foot(0.29), [0.092, 0.74, STEM], ...collar(0.105, 0.74), [0.09, 0.86], [0.152, 0.98, 0.026], [0.128, 1.09, 0.018], [0.036, 1.2, 0.012], [0.03, 1.205], ...ball(0.046, 1.238)],
  r: [...foot(0.305), [0.14, 0.62, STEM], [0.155, 0.66], [0.215, 0.7], [0.225, 0.715], [0.205, 0.74], [0.215, 0.755], [0.238, 0.86], [0.238, 0.885], [0.168, 0.885], [0.16, 0.83], [0, 0.82]],
  q: [...foot(0.325), [0.1, 0.95, STEM], ...collar(0.115, 0.95), [0.1, 1.07], [0.125, 1.2, -0.012], [0.196, 1.335, -0.014], [0.2, 1.35], [0.178, 1.352], [0.15, 1.3], [0.1, 1.345, 0.02], [0.045, 1.372, 0.01], [0.034, 1.376], ...ball(0.05, 1.412)],
  k: [...foot(0.335), [0.107, 1.02, STEM], ...collar(0.122, 1.02), [0.108, 1.14], [0.13, 1.27, -0.01], [0.195, 1.42, -0.012], [0.198, 1.438], [0.17, 1.45], [0.1, 1.51, 0.022], [0.04, 1.53, 0.006], [0.034, 1.55], [0, 1.55]],
};

/** The outline in small steps. */
export function outlineOf(kind: Kind): [number, number][] {
  const out: [number, number][] = [];
  OUTLINES[kind].forEach(([r, y, bend], i, all) => {
    const from = all[i - 1];
    if (!from || bend === undefined) {
      out.push([r, y]);
      return;
    }
    const [dr, dy] = [r - from[0], y - from[1]];
    const l = Math.hypot(dr, dy) || 1;
    for (let k = 1; k <= 16; k++) {
      const t = k / 16;
      if (bend === STEM) {
        out.push([r - dr * (Math.exp(-4.6 * t) - Math.exp(-4.6) * t), from[1] + dy * t]);
        continue;
      }
      const b = Math.sin(Math.PI * t) * bend;
      out.push([from[0] + dr * t + (dy / l) * b, from[1] + dy * t - (dr / l) * b]);
    }
  });
  return out;
}

function turned(m: Maker, line: readonly (readonly [number, number])[], around: number, shape: (r: number, y: number, t: number) => readonly [number, number] = (r, y) => [r, y]): void {
  const edges = line.slice(1).map((p, i) => {
    const [dr, dy] = [p[0] - line[i][0], p[1] - line[i][1]];
    const l = Math.hypot(dr, dy) || 1;
    return [dy / l, -dr / l] as const;
  });
  const soft = (a: readonly [number, number] | undefined, b: readonly [number, number]) => (a && a[0] * b[0] + a[1] * b[1] > 0.72 ? ([a[0] + b[0], a[1] + b[1]] as const) : b);
  edges.forEach((e, i) => {
    const o = m.count;
    const ends = [soft(edges[i - 1], e), soft(edges[i + 1], e)];
    // Where the outline turns inwards on both sides lies old polish and dirt.
    const cave = [line[i], line[i + 1]].map(([r, y]) => {
      let deep = 0;
      for (const [q, h] of line) if (Math.abs(h - y) < 0.09) deep = Math.max(deep, (q - r) * (1 - Math.abs(h - y) / 0.09));
      return Math.min(1, deep / 0.06);
    });
    for (let k = 0; k < 2; k++) for (let a = 0; a <= around; a++) {
      const t = a / around;
      const [c, s] = [Math.cos(t * Math.PI * 2), Math.sin(t * Math.PI * 2)];
      const [r, y] = shape(line[i + k][0], line[i + k][1], t);
      m.vertex([c * r, y, s * r], [c * ends[k][0], ends[k][1], s * ends[k][0]], cave[k]);
    }
    for (let a = 0; a < around; a++) m.tris.push(o + a, o + a + 1, o + around + 2 + a, o + a, o + around + 2 + a, o + around + 1 + a);
  });
}

/** A piece of a ring: one tooth of the rook's battlement. */
function tooth(m: Maker, a0: number, a1: number, r0: number, r1: number, y0: number, y1: number): void {
  const n = 5;
  const p = (r: number, a: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
  for (let i = 0; i < n; i++) {
    const [a, b] = [a0 + ((a1 - a0) * i) / n, a0 + ((a1 - a0) * (i + 1)) / n];
    m.face(p(r1, a, y0), p(r1, a, y1), p(r1, b, y1), p(r1, b, y0));
    m.face(p(r0, b, y0), p(r0, b, y1), p(r0, a, y1), p(r0, a, y0), 0.6);
    m.face(p(r0, a, y1), p(r0, b, y1), p(r1, b, y1), p(r1, a, y1));
  }
  m.face(p(r0, a0, y0), p(r0, a0, y1), p(r1, a0, y1), p(r1, a0, y0), 0.3);
  m.face(p(r1, a1, y0), p(r1, a1, y1), p(r0, a1, y1), p(r0, a1, y0), 0.3);
}

/** A flat bar with four sides, `w0` wide at the bottom and `w1` at the top, along `d` from `o`. */
function bar(m: Maker, o: readonly [number, number], d: readonly [number, number], long: number, w0: number, w1: number, thick: number): void {
  const [nx, ny] = [-d[1], d[0]];
  const p = (t: number, side: number, z: number): V3 => {
    const w = (t === 0 ? w0 : w1) * side;
    return [o[0] + d[0] * long * t + nx * w, o[1] + d[1] * long * t + ny * w, z * thick];
  };
  for (const z of [1, -1]) m.face(p(0, z, z), p(0, -z, z), p(1, -z, z), p(1, z, z));
  m.face(p(0, -1, 1), p(0, -1, -1), p(1, -1, -1), p(1, -1, 1));
  m.face(p(0, 1, -1), p(0, 1, 1), p(1, 1, 1), p(1, 1, -1));
  m.face(p(1, 1, 1), p(1, -1, 1), p(1, -1, -1), p(1, 1, -1));
}

/** The horse: neck and head as one bent, flattened body. x, y, half width in its plane, half thickness. */
const HORSE: readonly (readonly [number, number, number, number])[] = [
  [0.0, 0.22, 0.225, 0.2], [0.012, 0.36, 0.225, 0.165], [-0.01, 0.53, 0.2, 0.135], [-0.055, 0.67, 0.172, 0.112], [-0.085, 0.8, 0.16, 0.1],
  [-0.055, 0.92, 0.158, 0.098], [0.035, 0.965, 0.152, 0.104], [0.135, 0.925, 0.132, 0.1], [0.225, 0.855, 0.104, 0.082], [0.3, 0.79, 0.086, 0.07], [0.352, 0.745, 0.082, 0.068], [0.385, 0.717, 0.062, 0.052], [0.397, 0.707, 0.001, 0.001],
];
const [ROWS, HEAD] = [52, 25];
function horse(m: Maker): void {
  const at = (row: number) => {
    const f = (row / (ROWS - 1)) * (HORSE.length - 1);
    const i = Math.min(HORSE.length - 2, Math.floor(f));
    const t = f - i;
    const q = (k: 0 | 1 | 2 | 3) => {
      const [a, b, c, d] = [HORSE[Math.max(0, i - 1)][k], HORSE[i][k], HORSE[i + 1][k], HORSE[Math.min(HORSE.length - 1, i + 2)][k]];
      return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    };
    return [q(0), q(1), Math.max(0.0005, q(2)), Math.max(0.0005, q(3))] as const;
  };
  /** A place on the body: `c` 1 = back and forehead, -1 = throat and jaw; `s` to the side. */
  const on = (row: number, c: number, s: number): V3 => {
    const [x, y, a, b] = at(row);
    const [p, q] = [at(Math.max(0, row - 1)), at(Math.min(ROWS - 1, row + 1))];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const [bx, by] = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
    return [x + bx * a * c, y + by * a * c, b * s];
  };
  const place = (row: number, t: number): V3 => {
    const w = t * Math.PI * 2;
    const [c, s] = [Math.cos(w), Math.sin(w)];
    // The jaw is a round plate, the muzzle before it is slimmer; the neck is thin at the throat.
    const jaw = Math.exp(-(((row - 29) / 5) ** 2)) * (c < 0.35 ? 1 : 0.4);
    const slim = Math.exp(-(((row - 39) / 4) ** 2)) * 0.22;
    const thin = row < HEAD && c < 0 ? 1 - 0.3 * -c : 1;
    return on(row, c, Math.sign(s) * Math.abs(s) ** 0.82 * (1 + jaw * 0.26 - slim) * thin);
  };
  m.net(ROWS, 32, place, (row, t) => {
    const w = t * Math.PI * 2;
    const [c, s] = [Math.cos(w), Math.abs(Math.sin(w))];
    // The line of the mouth, the nostril, the edge of the jaw.
    const mouth = row > 41 && c < -0.2 && c > -0.62 ? 0.95 : 0;
    const nose = Math.hypot((row - 45.5) / 1.6, (c - 0.35) / 0.3) < 1 && s > 0.3 ? 1 : 0;
    const throat = row > 20 && row < 27 && c < -0.2 ? 0.7 : 0;
    return Math.max(mouth, nose, throat, row < 7 ? 0.6 - row * 0.08 : 0);
  });
  // The mane: locks one over the other down the neck.
  for (let i = 0; i < 9; i++) {
    const row = 5 + i * 2.5;
    const [a, b] = [on(row, 0.62, 0), on(row + 5.4, 0.98, 0)];
    m.net(6, 12, (j, t) => {
      const [k, w] = [j / 5, t * Math.PI * 2];
      const r = 0.062 * Math.sqrt(Math.max(0, 1 - (k * 1.02) ** 2)) * (j === 5 ? 0.05 : 1);
      const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
      const l = Math.hypot(dx, dy) || 1;
      const out = 0.035 * k;
      return [a[0] + dx * (1 - k) - (dy / l) * (out + Math.cos(w) * r * 0.9), a[1] + dy * (1 - k) + (dx / l) * (out + Math.cos(w) * r * 0.9), Math.sin(w) * r * 1.05];
    }, (j) => (j < 2 ? 0.75 : 0.1));
  }
  for (const z of [1, -1]) {
    // Ears, and an eye under its brow.
    m.net(6, 10, (j, t) => {
      const [k, w] = [j / 5, t * Math.PI * 2];
      const r = 0.045 * (1 - k ** 1.7) + 0.0005;
      return [-0.035 + Math.cos(w) * r * 1.1 + k * 0.03, 1.055 + k * 0.135, z * (0.055 + k * 0.012 + Math.sin(w) * r * 0.75)];
    }, (j, t) => (j > 0 && j < 5 && Math.cos(t * Math.PI * 2) > 0.5 ? 0.9 : 0));
    m.net(7, 12, (j, t) => {
      const [e, w] = [(j / 6) * Math.PI * 0.5, t * Math.PI * 2 * z];
      return [0.085 + Math.cos(w) * Math.cos(e) * 0.034, 0.975 + Math.sin(w) * Math.cos(e) * 0.026, z * (0.088 + Math.sin(e) * 0.028)];
    }, (j) => (j < 2 ? 1 : 0.1));
  }
}

export function meshOf(kind: Kind): Mesh {
  const m = new Maker();
  const line = outlineOf(kind);
  // A queen's coronet has nine hollows.
  turned(m, line, kind === "q" ? 72 : 44, kind === "q" ? (r, y, t) => [r, y > 1.3 && y < 1.36 && r > 0.15 ? y + 0.032 * Math.abs(Math.sin(t * Math.PI * 9)) - 0.012 : y] : undefined);
  if (kind === "r") for (let i = 0; i < 6; i++) tooth(m, (i / 6) * Math.PI * 2 + 0.17, ((i + 1) / 6) * Math.PI * 2 - 0.17, 0.168, 0.238, 0.88, 0.965);
  if (kind === "k") {
    bar(m, [0, 1.54], [0, 1], 0.19, 0.022, 0.044, 0.026);
    for (const x of [1, -1]) bar(m, [0, 1.645], [x, 0], 0.085, 0.02, 0.04, 0.025);
  }
  if (kind === "n") horse(m);
  return m.done();
}

export const HEIGHT: Readonly<Record<Kind, number>> = { p: 0.93, n: 1.17, b: 1.28, r: 0.965, q: 1.46, k: 1.73 };
export const PROFILE_STEPS = 64;
/** For every kind the radius at PROFILE_STEPS heights up to its own, for the shadows. */
export function profiles(): Float32Array {
  const out = new Float32Array(PROFILE_STEPS * KINDS.length);
  KINDS.forEach((kind, k) => {
    const line = outlineOf(kind);
    for (let i = 0; i < PROFILE_STEPS; i++) {
      const y = ((i + 0.5) / PROFILE_STEPS) * HEIGHT[kind];
      let r = 0.03;
      for (let j = 1; j < line.length; j++) {
        const [a, b] = [line[j - 1], line[j]];
        if ((a[1] - y) * (b[1] - y) <= 0 && Math.abs(b[1] - a[1]) > 1e-5) r = Math.max(r, a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]));
      }
      if (kind === "n" && y > 0.3) r = y < 0.9 ? 0.17 : 0.17 * Math.max(0.2, 1 - (y - 0.9) / 0.3);
      if (kind === "r" && y > 0.88) r = 0.238;
      if (kind === "k" && y > 1.6 && y < 1.69) r = 0.085;
      out[k * PROFILE_STEPS + i] = r;
    }
  });
  return out;
}
