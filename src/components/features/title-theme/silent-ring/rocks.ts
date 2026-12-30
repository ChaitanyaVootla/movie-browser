/** Five broken rocks: chipped flat sides, craters, crumbs; as meshes and as a small map of how far out their skin lies. */
import { between, clamp, createRng } from "../kit";
import { unit, type V3 } from "./belt";

const hash = (x: number, y: number, z: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
function noise(x: number, y: number, z: number): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)];
  const f = [x - i, y - j, z - k].map((t) => t * t * (3 - 2 * t));
  let sum = 0;
  for (let c = 0; c < 8; c++) {
    const [a, b, d] = [c & 1, (c >> 1) & 1, c >> 2];
    sum += hash(i + a, j + b, k + d) * (a ? f[0] : 1 - f[0]) * (b ? f[1] : 1 - f[1]) * (d ? f[2] : 1 - f[2]);
  }
  return sum;
}

/** How far out the skin of rock `which` lies, by direction. */
export function rockOf(which: number): (d: V3) => number {
  const rng = createRng(91 + which * 17);
  const any = (): V3 => unit([rng() - 0.5, rng() - 0.5, rng() - 0.5]);
  const flats = Array.from({ length: 11 }, () => ({ n: any(), h: between(rng, 0.7, 0.94) }));
  const pits = Array.from({ length: 13 }, (_, i) => ({ n: any(), a: i < 3 ? between(rng, 0.3, 0.52) : between(rng, 0.08, 0.22) }));
  const o = which * 7.7;
  return ([x, y, z]) => {
    let r = 0.86 + 0.42 * (noise(x * 1.3 + o, y * 1.3, z * 1.3) - 0.35);
    for (const f of flats) {
      const c = f.n[0] * x + f.n[1] * y + f.n[2] * z;
      if (c > 0.25) r = Math.min(r, f.h / c + 0.02);
    }
    for (const p of pits) {
      const t = Math.acos(clamp(p.n[0] * x + p.n[1] * y + p.n[2] * z, -1, 1)) / p.a;
      if (t < 1.7) r += p.a * (0.13 * Math.exp(-(((t - 1.02) / 0.2) ** 2)) - (t < 1 ? 0.34 * (1 - t * t) : 0));
    }
    return r + 0.1 * (noise(x * 4 + o, y * 4, z * 4) - 0.5) + 0.045 * (noise(x * 10, y * 10 + o, z * 10) - 0.5) + 0.018 * (noise(x * 24, y * 24, z * 24 + o) - 0.5);
  };
}

/** A ball of triangles, each split `times` times over. */
export function ball(times: number): { points: V3[]; faces: number[] } {
  const g = (1 + Math.sqrt(5)) / 2;
  const points: V3[] = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map((p) => unit(p as V3));
  let faces = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  for (let t = 0; t < times; t++) {
    const known = new Map<number, number>();
    const half = (a: number, b: number) => {
      const key = Math.min(a, b) * 65536 + Math.max(a, b);
      const old = known.get(key);
      if (old !== undefined) return old;
      const [p, q] = [points[a], points[b]];
      points.push(unit([p[0] + q[0], p[1] + q[1], p[2] + q[2]]));
      known.set(key, points.length - 1);
      return points.length - 1;
    };
    const next: number[] = [];
    for (let i = 0; i < faces.length; i += 3) {
      const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]];
      const [d, e, f] = [half(a, b), half(b, c), half(c, a)];
      next.push(a, d, f, b, e, d, c, f, e, d, e, f);
    }
    faces = next;
  }
  return { points, faces };
}

/** Place and normal of every corner. */
export function meshOf(rock: (d: V3) => number, times: number): { corners: Float32Array<ArrayBuffer>; faces: Uint16Array<ArrayBuffer> } {
  const { points, faces } = ball(times);
  const corners = new Float32Array(points.length * 6);
  points.forEach((p, i) => {
    const r = rock(p);
    corners.set([p[0] * r, p[1] * r, p[2] * r], i * 6);
  });
  const at = (i: number, k: number) => corners[i * 6 + k];
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = [faces[i], faces[i + 1], faces[i + 2]];
    const [u, v] = [[0, 1, 2].map((k) => at(b, k) - at(a, k)), [0, 1, 2].map((k) => at(c, k) - at(a, k))];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    for (const j of [a, b, c]) for (let k = 0; k < 3; k++) corners[j * 6 + 3 + k] += n[k];
  }
  for (let i = 0; i < points.length; i++) {
    const l = Math.hypot(at(i, 3), at(i, 4), at(i, 5)) || 1;
    for (let k = 3; k < 6; k++) corners[i * 6 + k] /= l;
  }
  return { corners, faces: new Uint16Array(faces) };
}

export const MAP = 64;
/** The skin's distance (0.4 to 1.4 as 0 to 255) over an unfolded octahedron. */
export function mapOf(rock: (d: V3) => number): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(MAP * MAP);
  for (let j = 0; j < MAP; j++) for (let i = 0; i < MAP; i++) {
    let [x, y] = [((i + 0.5) / MAP) * 2 - 1, ((j + 0.5) / MAP) * 2 - 1];
    const z = 1 - Math.abs(x) - Math.abs(y);
    if (z < 0) [x, y] = [(1 - Math.abs(y)) * Math.sign(x), (1 - Math.abs(x)) * Math.sign(y)];
    out[j * MAP + i] = clamp((rock(unit([x, y, z])) - 0.4) * 255, 0, 255);
  }
  return out;
}
