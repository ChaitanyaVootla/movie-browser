/** The tea things as meshes, turned and swept from a few drawn curves. Unit = the cup's rim radius, y up, the table at y = 0. */
import type { MeshData } from "./gl";
import { add, cross, unit, type Vec } from "./view";

type P2 = readonly [number, number];

/** A smooth curve through the points (Catmull-Rom), `n` steps between each two. */
export function through(points: readonly P2[], n: number): P2[] {
  const out: P2[] = [];
  const at = (i: number) => points[Math.max(0, Math.min(points.length - 1, i))];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      out.push([f(0), f(1)]);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

const pack = (rows: number, cols: number, at: (i: number, j: number) => { p: Vec; n: Vec; uv: P2 }): MeshData => {
  const corners = new Float32Array(rows * cols * 8);
  const faces = new Uint16Array((rows - 1) * (cols - 1) * 6);
  let f = 0;
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      const { p, n, uv } = at(i, j);
      corners.set([...p, ...n, ...uv], (i * cols + j) * 8);
      if (i < rows - 1 && j < cols - 1) {
        const a = i * cols + j;
        faces.set([a, a + 1, a + cols, a + 1, a + cols + 1, a + cols], f);
        f += 6;
      }
    }
  return { corners, faces };
};

/** Turned on the wheel: the profile (radius, height) goes round the axis. `v` = the uv's second share at a profile point. */
function lathe(profile: readonly P2[], turns: number, v: (p: P2, i: number) => number): MeshData {
  const normals = profile.map((_, i): P2 => {
    const [a, b] = [profile[Math.max(0, i - 1)], profile[Math.min(profile.length - 1, i + 1)]];
    const [dr, dy] = [b[0] - a[0], b[1] - a[1]];
    const l = Math.hypot(dr, dy) || 1;
    return [dy / l, -dr / l];
  });
  return pack(profile.length, turns + 1, (i, j) => {
    const a = (j / turns) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const [r, y] = profile[i];
    const [nr, ny] = normals[i];
    return { p: [r * c, y, r * s], n: [nr * c, ny, nr * s], uv: [j / turns, v(profile[i], i)] };
  });
}

/** The printed part of the cup's outside: from here to the lip. */
export const PRINT = { from: 0.24, to: 1.4 };
export const LIP = 1.42;
/** The tea's surface and its radius there. */
export const TEA = { y: 1.13, r: 0.895 };

const OUTSIDE: readonly P2[] = [[0.0, 0.17], [0.44, 0.17], [0.5, 0.14], [0.515, 0.1], [0.545, 0.1], [0.56, 0.15], [0.575, 0.2], [0.68, 0.245], [0.8, 0.345], [0.882, 0.5], [0.925, 0.7], [0.948, 0.92], [0.966, 1.14], [0.986, 1.31], [1.004, 1.395]];
const INSIDE: readonly P2[] = [[0.962, 1.388], [0.945, 1.3], [0.925, 1.14], [0.906, 0.92], [0.88, 0.7], [0.83, 0.5], [0.72, 0.35], [0.4, 0.25], [0, 0.23]];

/** uv.y: 0..1 up the print outside; 2 + depth under the lip inside. */
export function cup(): MeshData {
  const outer = through(OUTSIDE, 4);
  const lip = Array.from({ length: 7 }, (_, i): P2 => {
    const a = ((i + 1) / 8) * Math.PI;
    return [0.983 + 0.021 * Math.cos(a), 1.396 + 0.024 * Math.sin(a)];
  });
  const profile = [...outer, ...lip, ...through(INSIDE, 4)];
  const turn = outer.length + 3;
  return lathe(profile, 112, ([, y], i) => (i <= turn ? (y - PRINT.from) / (PRINT.to - PRINT.from) : 2 + LIP - y));
}

export const SAUCER = { r: 1.66, rim: 0.35, well: 0.105 };
/** uv.y: 0..1 = the radius on its upper face; -1 underneath. */
export function saucer(): MeshData {
  const top: readonly P2[] = [[0, SAUCER.well], [0.5, SAUCER.well], [0.6, 0.1], [0.68, 0.115], [0.95, 0.165], [1.25, 0.232], [1.5, 0.302], [1.625, 0.344]];
  const under: readonly P2[] = [[1.648, 0.328], [1.5, 0.262], [1.2, 0.17], [0.95, 0.1], [0.86, 0.07], [0.85, 0.0], [0.8, 0.0], [0.78, 0.05], [0, 0.06]];
  const lip = Array.from({ length: 5 }, (_, i): P2 => {
    const a = Math.PI * 0.62 - ((i + 1) / 6) * Math.PI * 1.05;
    return [1.642 + 0.016 * Math.cos(a), 0.343 + 0.013 * Math.sin(a)];
  });
  const upper = through(top, 5);
  const n = upper.length + 2;
  // Wound the other way round so that the normals point out of the china.
  const profile = [...upper, ...lip, ...through(under, 3)].reverse();
  return lathe(profile, 112, ([r], i) => (profile.length - 1 - i <= n ? r / SAUCER.r : -1));
}

/** Where the handle sits: to the left and a little towards us, as in the film. */
export const HANDLE = Math.PI * 0.9;
export function handle(): MeshData {
  const line = through([[0.9, 1.2], [1.0, 1.235], [1.17, 1.262], [1.34, 1.2], [1.43, 1.04], [1.41, 0.84], [1.28, 0.65], [1.11, 0.545], [0.98, 0.515], [0.86, 0.5]], 6);
  const [c, s] = [Math.cos(HANDLE), Math.sin(HANDLE)];
  const side: Vec = [-s, 0, c];
  const ring = 18;
  return pack(line.length, ring + 1, (i, j) => {
    const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [tr, ty] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    // Across the strap, in the handle's plane.
    const out: Vec = [-ty * c, tr, -ty * s];
    const k = i / (line.length - 1);
    const root = Math.exp(-((k / 0.13) ** 2)) + Math.exp(-(((1 - k) / 0.13) ** 2));
    const [thick, wide] = [0.047 + 0.03 * root, 0.082 + 0.05 * root - 0.016 * Math.sin(k * Math.PI)];
    const t = (j / ring) * Math.PI * 2;
    const [x, z] = [Math.cos(t), Math.sin(t)];
    const p = add(add([line[i][0] * c, line[i][1], line[i][0] * s], out, x * thick), side, z * wide);
    return { p, n: unit(add([out[0] * x * wide, out[1] * x * wide, out[2] * x * wide], side, z * thick)), uv: [k, j / ring] };
  });
}

/** The spoon lies along +x: the bowl's tip at 0, the handle's end at SPOON.length; +y is the hollow side. */
export const SPOON = { length: 2.62, bowl: 0.66 };
const curve = (points: readonly P2[]) => (x: number): number => {
  for (let i = 1; i < points.length; i++)
    if (x <= points[i][0]) {
      const [a, b] = [points[i - 1], points[i]];
      const t = (x - a[0]) / (b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * t * t * (3 - 2 * t);
    }
  return points[points.length - 1][1];
};
export function spoon(): MeshData {
  const B = SPOON.bowl;
  const stem = curve([[B * 0.96, 0.06], [B + 0.2, 0.046], [1.5, 0.054], [2.2, 0.092], [2.45, 0.112], [SPOON.length, 0.09]]);
  const width = (x: number) => {
    const egg = x < B ? 0.205 * Math.sqrt(Math.max(0, 1 - ((x - B * 0.46) / (x < B * 0.46 ? B * 0.46 : B * 0.56)) ** 2)) : 0;
    const end = SPOON.length - x;
    return Math.max(egg, x > B * 0.8 ? stem(x) : 0) * (end < 0.09 ? Math.sqrt(Math.max(0, 1 - ((0.09 - end) / 0.09) ** 2)) : 1);
  };
  const deep = (x: number) => (x < B ? 0.105 * Math.sin(Math.PI * Math.min(1, x / B) ** 0.85) : 0);
  const lift = curve([[0, 0], [B, 0.02], [B + 0.3, 0.075], [1.7, 0.1], [SPOON.length, 0.06]]);
  const thick = curve([[0, 0.012], [B * 0.8, 0.016], [B + 0.12, 0.036], [1.3, 0.03], [SPOON.length, 0.021]]);
  const rows = 96;
  const ring = 24;
  const at = (i: number, j: number): Vec => {
    const s = i / rows;
    // Closer steps at both rounded ends.
    const x = SPOON.length * (s + 0.1 * Math.sin(s * Math.PI * 2) * -1);
    const t = (j / ring) * Math.PI * 2;
    const c = Math.cos(t);
    // A raised thread along the edge of the handle, like old plate.
    const thread = x > 1.1 ? 0.006 * Math.exp(-(((Math.abs(c) - 0.8) / 0.09) ** 2)) * Math.sign(Math.sin(t)) : 0;
    return [x, lift(x) - deep(x) * (1 - c * c) + thick(x) * Math.sin(t) + thread, width(x) * c];
  };
  return pack(rows + 1, ring + 1, (i, j) => {
    const du = add(at(Math.min(rows, i + 1), j), at(Math.max(0, i - 1), j), -1);
    const dv = add(at(i, j + 1), at(i, j - 1), -1);
    return { p: at(i, j), n: unit(cross(dv, du)), uv: [i / rows, j / ring] };
  });
}

/** A flat disc of rings, finer in the middle where the whirl is steep: the tea, and the shadow's ground. uv = its place, -1..1. */
export function disc(rings: number, turns: number, power: number): MeshData {
  return pack(rings + 1, turns + 1, (i, j) => {
    const r = (i / rings) ** power;
    const a = (j / turns) * Math.PI * 2;
    return { p: [r * Math.cos(a), 0, r * Math.sin(a)], n: [0, 1, 0], uv: [r * Math.cos(a), r * Math.sin(a)] };
  });
}
