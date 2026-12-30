/**
 * The child's paper boat as one real sheet. The crease pattern is the true one, and every step moves along
 * the way stiff paper can go: the test checks that no edge of a facet changes its length, from the flat page
 * to the boat. Units: half the page's width. Body space: x along the boat, y up, z towards the viewer.
 */
import { clamp, smoothstep } from "../kit";

export type Vec3 = [number, number, number];

/** Half the page's height (an exercise-book page), and the brim that gives. */
export const HALF_TALL = 1.28;
const BRIM = HALF_TALL - 1;
/** How far the boat's floor halves swing from the flat packet (180 = flat packet the other way up). */
const OPEN = (116 * Math.PI) / 180;

/** How far each step is done, 0..1, in the order a child does them. */
export interface Folds {
  /** The page in half. */
  half: number;
  /** Both top corners to the middle. */
  corners: number;
  /** The brims up: a paper hat. */
  brims: number;
  /** The hat opened and pressed flat the other way: a square. */
  square: number;
  /** Its two free points up. */
  points: number;
  /** Opened and pressed flat again. */
  packet: number;
  /** The two points pulled apart: the boat. */
  pull: number;
}
export const FLAT: Folds = { half: 0, corners: 0, brims: 0, square: 0, points: 0, packet: 0, pull: 0 };
export const BOAT: Folds = { half: 1, corners: 1, brims: 1, square: 1, points: 1, packet: 1, pull: 1 };

/** The corners of the crease pattern on the page (u, v): each side's own, right / left and front / back. */
const NAMES = ["O", "E+", "E-", "D+", "D-", "Ff", "Cf", "Fb", "Cb", "M+f", "M-f", "M+b", "M-b", "R+f", "R-f", "R+b", "R-b", "Sf", "Sb", "S1+f", "S1-f", "S1+b", "S1-b", "S2+f", "S2-f", "S2+b", "S2-b", "S3+f", "S3-f", "S3+b", "S3-b"] as const;
type Name = (typeof NAMES)[number];
export const CORNERS = NAMES.length;
const at = Object.fromEntries(NAMES.map((n, i) => [n, i])) as Record<Name, number>;

export const PAGE: readonly (readonly [number, number])[] = NAMES.map((name) => {
  const s = name.includes("-") ? -1 : 1;
  const t = name.endsWith("b") ? -1 : 1;
  const spot = ({ O: [0, 0], E: [1, 0], D: [0.5, 0], F: [0, 1], C: [0, 0.5], M: [0.5, 0.5], R: [1, 1], S: [0, HALF_TALL], S1: [BRIM, HALF_TALL], S2: [1 - BRIM, HALF_TALL], S3: [1, HALF_TALL] } as Record<string, [number, number]>)[name.replace(/[+-]?[fb]?$/, "")];
  return [spot[0] * s, spot[1] * t] as const;
});

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: Vec3, b: Vec3): Vec3 => add(a, b, -1);
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const between3 = (a: Vec3, b: Vec3, t: number): Vec3 => add(a, sub(b, a), t);
const unit3 = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

/** A point that lands on `land` when its flap is folded over the line a-b (turn = 1), coming over on the side of `n`. */
function over(a: Vec3, b: Vec3, land: Vec3, n: Vec3, turn: number): Vec3 {
  const line = unit3(sub(b, a));
  const foot = add(a, line, dot(sub(land, a), line));
  const r = sub(land, foot);
  const angle = turn * Math.PI;
  return add(add(foot, r, -Math.cos(angle)), n, Math.hypot(...r) * Math.sin(angle));
}

/** Where every corner of the crease pattern is. Writes 3 numbers a corner into `out`. */
export function foldSheet(f: Folds, out: Float32Array): Float32Array {
  const put = (name: Name, p: Vec3) => out.set(p, at[name] * 3);
  const O: Vec3 = [0, 0, 0];
  // Pressed square: the hat's rim goes from left-right to front-back. ry * fy = 1 keeps every edge its length.
  const a = 1 + (Math.SQRT2 - 1) * f.square;
  const rim = Math.sqrt(Math.max(0, 2 - a * a));
  // The points up and pressed again: my * fy = 0.5 does the same for the small square.
  const b = Math.SQRT1_2 - (Math.SQRT1_2 - 0.5) * f.packet;
  const late = f.packet > 0;
  const fy = late ? -0.5 / b : -1 / a;
  const fz = Math.sqrt(Math.max(0, 1 - fy * fy));
  const swing = f.points * Math.PI;
  const psi = f.pull * OPEN;
  for (const t of [1, -1] as const) {
    const back = t < 0;
    const s = back ? "b" : "f";
    let F: Vec3 = [0, fy, fz * t];
    let C: Vec3 = [0, fy / 2, (fz * t) / 2];
    if (f.pull > 0) {
      // The floor halves swing up and out about the line between the two bottom corners; the sail stays.
      C = [0, -0.5, 0];
      F = [0, -0.5 - 0.5 * Math.cos(psi), 0.5 * Math.sin(psi) * t];
    }
    const rise = -0.5 * Math.cos(psi);
    const tip = Math.sqrt(0.5 / (1 + 4 * rise * rise));
    const side = (e: 1 | -1) => {
      let M: Vec3 = [(rim / 2) * e, -a / 2, 0];
      let R: Vec3 = [rim * e, -a, 0];
      if (f.points > 0) R = [Math.SQRT1_2 * Math.sin(swing) * e, -Math.SQRT1_2 * (1 + Math.cos(swing)), 0];
      if (late) {
        M = [Math.sqrt(Math.max(0, 0.5 - b * b)) * e, -b, 0];
        R = [0, 0, 0];
      }
      if (f.pull > 0) {
        M = [0.5 * e, -0.5, 0];
        R = [(0.5 + 2 * tip * rise) * e, -0.5 + tip, 0];
      }
      return { M, R };
    };
    // The page's back half hangs behind the front one, or stands up over it before the first fold.
    const turn = (1 - f.half) * Math.PI;
    const hang = (p: Vec3): Vec3 => (back && f.half < 1 ? [p[0], p[1] * Math.cos(turn), p[2] + p[1] * Math.sin(turn)] : p);
    put(`F${s}`, hang(F));
    put(`C${s}`, hang(C));
    const near = f.pull > 0 ? add(F, C, -1) : sub(F, O);
    const brim = (land: Vec3, a0: Vec3, b0: Vec3, k: number) => {
      const n = unit3(cross(sub(b0, a0), sub(land, a0)));
      const out3: Vec3 = n[2] * t < 0 ? [-n[0], -n[1], -n[2]] : n;
      return over(a0, b0, land, out3, k);
    };
    for (const e of [1, -1] as const) {
      const c = e > 0 ? "+" : "-";
      const { M, R } = side(e);
      put(`M${c}${s}`, hang(M));
      put(`R${c}${s}`, hang(R));
      const up = clamp(f.brims * 1.25, 0, 1);
      const tuck = clamp(f.brims * 5 - 4, 0, 1);
      const s1 = between3(F, M, BRIM * 2);
      const s2 = between3(M, R, 1 - 2 * BRIM);
      put(`S1${c}${s}`, hang(up < 1 ? brim(s1, F, R, up) : s1));
      put(`S2${c}${s}`, hang(up < 1 ? brim(s2, F, R, up) : s2));
      const loose = add(s2, sub(R, F), BRIM);
      const tucked = between3(F, R, 1 - BRIM);
      // The brim's corner sticks out past the slope, then goes round it to the other side.
      const n: Vec3 = [0, 0, -t];
      const s3 = tuck <= 0 ? brim(loose, F, R, up) : tuck >= 1 ? tucked : over(s2, R, tucked, n, tuck);
      put(`S3${c}${s}`, hang(s3));
      if (!back) {
        const e1 = f.corners < 1 ? over(O, R, F, [0, 0, 1], f.corners) : F;
        put(`E${c}`, e1);
        put(`D${c}`, f.corners < 1 ? between3(O, e1, 0.5) : C);
      }
    }
    const s0 = f.pull > 0 ? add(F, near, -2 * BRIM) : add(F, near, -BRIM);
    put(`S${s}`, hang(f.brims < 0.8 ? brim(s0, F, side(1).R, clamp(f.brims * 1.25, 0, 1)) : s0));
  }
  put("O", O);
  return out;
}

/** One facet: three corners, how many layers it lies off the body when folded (along the page's front side), and what it is. */
export interface Facet {
  corners: readonly [number, number, number];
  lift: number;
  /** 0 body, 1 corner flap, 2 brim. */
  part: 0 | 1 | 2;
}

export const FACETS: readonly Facet[] = (["f", "b"] as const).flatMap((s) =>
  (["+", "-"] as const).flatMap((c) => {
    const [F, C, M, R, S0, S1, S2, S3] = [`F${s}`, `C${s}`, `M${c}${s}`, `R${c}${s}`, `S${s}`, `S1${c}${s}`, `S2${c}${s}`, `S3${c}${s}`] as Name[];
    const [E, D] = [`E${c}`, `D${c}`] as Name[];
    const flap = s === "f" ? -1 : 2;
    const brim = s === "f" ? -3 : -1;
    const list: [Name, Name, Name, number, 0 | 1 | 2][] = [
      ["O", C, M, 0, 0], [C, F, M, 0, 0], [F, R, M, 0, 0],
      ["O", M, D, flap, 1], [D, M, E, flap, 1], [M, R, E, flap, 1],
      [F, S0, S1, brim, 2], [F, S1, S2, brim, 2], [F, S2, R, brim, 2], [R, S2, S3, brim, 2],
    ];
    return list.map(([p, q, r, lift, part]): Facet => {
      const [a, b, d] = [PAGE[at[p]], PAGE[at[q]], PAGE[at[r]]];
      // Counter-clockwise seen from the page's front (x = u, y = -v), so that every normal is the front's.
      const area = (b[0] - a[0]) * -(d[1] - a[1]) - (d[0] - a[0]) * -(b[1] - a[1]);
      return { corners: area > 0 ? [at[p], at[q], at[r]] : [at[p], at[r], at[q]], lift, part };
    });
  }),
);

/** Vertex data for the shader: corner numbers (3), weights (3), page u v, lift, part = 10 floats a vertex; each facet cut into n x n. */
export function sheetMesh(n: number): Float32Array {
  const out: number[] = [];
  for (const { corners, lift, part } of FACETS) {
    const vertex = (i: number, j: number) => {
      const w = [1 - (i + j) / n, i / n, j / n];
      const u = corners.reduce((sum, c, k) => sum + PAGE[c][0] * w[k], 0);
      const v = corners.reduce((sum, c, k) => sum + PAGE[c][1] * w[k], 0);
      out.push(...corners, ...w, u, v, lift, part);
    };
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n - i; j++) {
        vertex(i, j);
        vertex(i + 1, j);
        vertex(i, j + 1);
        if (i + j < n - 1) {
          vertex(i + 1, j);
          vertex(i + 1, j + 1);
          vertex(i, j + 1);
        }
      }
  }
  return new Float32Array(out);
}
export const MESH_STRIDE = 10;

/** The bottom corners of the boat are 0.5 under the sail's tip: body y of the keel. */
export const KEEL = -0.5;
/** The bow's tip in the finished boat. */
export const TIP = (() => {
  const rise = -0.5 * Math.cos(OPEN);
  const tip = Math.sqrt(0.5 / (1 + 4 * rise * rise));
  return { x: 0.5 + 2 * tip * rise, y: tip };
})();

const quick = (t: number, from: number, to: number) => smoothstep(from, to, t);

/** Folding in the air, seconds from the first fold. `turn` = how the packet is turned between the hands (yaw, radians). */
export function foldingAt(t: number): { folds: Folds; turn: number; done: boolean } {
  const pull = quick(t, 1.82, 2.2);
  return {
    folds: {
      half: quick(t, 0, 0.34),
      corners: quick(t, 0.32, 0.62),
      brims: quick(t, 0.6, 0.92),
      square: quick(t, 0.92, 1.26),
      points: quick(t, 1.24, 1.52),
      packet: quick(t, 1.52, 1.82),
      // Pulled a little too far, then it gives.
      pull: t > 1.82 ? clamp(pull + 0.07 * Math.sin(clamp((t - 2.0) / 0.5, 0, 1) * Math.PI) * (1 - clamp((t - 2.3) / 0.4, 0, 1)), 0, 1.08) : 0,
    },
    turn: (-Math.PI / 2) * (2 - quick(t, 0.94, 1.28) - quick(t, 1.5, 1.84)),
    done: t > 2.24,
  };
}

/** Coming apart on the water, seconds: the same way back, slow and soaked. `lie` = laid down, `over` = which side is up (0..2 quarter turns). */
export function openingAt(t: number): { folds: Folds; lie: number; over: number; done: boolean } {
  const back = (from: number, to: number) => 1 - smoothstep(from, to, t);
  return {
    folds: { pull: back(0.2, 2.2), packet: back(1.9, 3.1), points: back(2.9, 3.9), square: back(3.7, 4.9), brims: back(4.7, 5.7), corners: back(5.4, 6.5), half: back(6.2, 8.4) },
    lie: smoothstep(0, 1.9, t),
    over: smoothstep(1.9, 3.1, t) + smoothstep(3.7, 4.9, t),
    done: t > 8.4,
  };
}
