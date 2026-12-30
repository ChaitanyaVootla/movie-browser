/**
 * The bat's skin: one wing (the other is its mirror) and the body, as a fixed set of triangles whose points are worked
 * out for every step of the wing beat and of the fold, and stored in a table (a texture: one column per point, one row
 * per pose). The GPU then only looks two rows up and blends them, for hundreds of bats in one draw.
 */
import { lerp, smoothstep } from "../kit";
import { along, beat, bendOut, fold, layoutWing, type Bone, type V2, type V3, type WingLayout, type WingPose } from "./skeleton";

export const BEAT_ROWS = 32;
export const FOLD_ROWS = 16;
export const ROWS = BEAT_ROWS + FOLD_ROWS;

/** Which part of the paint a point belongs to. */
export const enum Part {
  Wing = 0,
  Body = 1,
}
export interface BatMesh {
  /** Points per bat before mirroring (columns of the table). */
  points: number;
  /** Per corner: column, side (+1 right, -1 left, 0 body), paint u, v, part. */
  corners: Float32Array;
  cornerCount: number;
  index: Uint16Array;
  /** xyz + packed normal, ROWS x points. */
  table: Float32Array;
}

const mix2 = (a: V2, b: V2, t: number): V2 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
/** The free edge between two bone tips: skin is pulled in towards the hand. */
function hem(a: V2, b: V2, to: V2, u: number, depth: number): V2 {
  const m = mix2(a, b, 0.5);
  const [dx, dy] = [to[0] - m[0], to[1] - m[1]];
  const l = Math.hypot(dx, dy) || 1;
  const d = depth * Math.hypot(b[0] - a[0], b[1] - a[1]) * 4 * u * (1 - u);
  const p = mix2(a, b, u);
  return [p[0] + (dx / l) * d, p[1] + (dy / l) * d];
}
const HIP: V2 = [0.055, -0.19];
const HIP_AT = 0.66;
/** Where the arm (shoulder, elbow, wrist) is at `u`. */
const ELBOW_AT = 0.4;
const armAt = (l: WingLayout, u: number): V2 => (u < ELBOW_AT ? mix2(l.shoulder, l.elbow, u / ELBOW_AT) : mix2(l.elbow, l.wrist, (u - ELBOW_AT) / (1 - ELBOW_AT)));

interface Patch {
  nu: number;
  nv: number;
  /** Flat place and how far the skin swells there (0 on bones and on the free edge's tips). */
  at: (l: WingLayout, u: number, v: number) => [V2, number];
}
const between = (p: (l: WingLayout) => Bone, q: (l: WingLayout) => Bone, depth: number, nu: number, nv: number): Patch => ({
  nu,
  nv,
  at: (l, u, v) => {
    const [P, Q] = [p(l), q(l)];
    const flat = mix2(along(P, v), along(Q, v), u);
    const edge = hem(P.b, Q.b, l.wrist, u, depth);
    const line = mix2(P.b, Q.b, u);
    const k = v * v * v;
    return [[flat[0] + (edge[0] - line[0]) * k, flat[1] + (edge[1] - line[1]) * k], 4 * u * (1 - u) * Math.sin(Math.min(1, v * 1.15) * 2.1)];
  },
});
const PATCHES: readonly Patch[] = [
  // Along the front: the second finger lies against the third and stiffens the edge.
  { nu: 2, nv: 5, at: (l, u, v) => [mix2(along(l.third, v * 0.86), v < 0.82 ? along(l.lead, v / 0.82) : mix2(l.lead.b, along(l.third, 0.86), (v - 0.82) / 0.18), u), 0] },
  between((l) => l.third, (l) => l.fourth, 0.2, 5, 7),
  between((l) => l.fourth, (l) => l.fifth, 0.22, 5, 7),
  // From the arm and the fifth finger to the body and the ankle.
  {
    nu: 8,
    nv: 7,
    at: (l, u, v) => {
      const top = armAt(l, u);
      const low = hem(l.ankle, l.fifth.b, l.elbow, u, 0.17);
      // Down the flank, then along the leg.
      const inner: V2 = v < HIP_AT ? mix2(l.shoulder, HIP, v / HIP_AT) : mix2(HIP, l.ankle, (v - HIP_AT) / (1 - HIP_AT));
      const outer = along(l.fifth, v);
      const pick = (i: 0 | 1) =>
        lerp(top[i], low[i], v) + lerp(inner[i], outer[i], u) - lerp(lerp(l.shoulder[i], l.wrist[i], u), lerp(l.ankle[i], l.fifth.b[i], u), v);
      return [[pick(0), pick(1)], Math.sin(Math.PI * u) * Math.sin(Math.PI * Math.min(1, v * 0.85)) * 1.35];
    },
  },
  // In front of the arm, neck to wrist.
  { nu: 6, nv: 2, at: (l, u, v) => [mix2(armAt(l, u), hem(l.neck, l.wrist, l.elbow, u, 0.1), v), 0.25 * Math.sin(Math.PI * u) * v] },
  // Between the legs (half of it).
  { nu: 2, nv: 2, at: (l, u, v) => [mix2(mix2([0, -0.2], [0.05, -0.2], u), hem(l.tail, l.ankle, [0, 0], u, 0.1), v), 0] },
];
/** Narrow solid pieces: the thumb claw, the leg and the toes, as flat slivers. */
const slivers = (l: WingLayout): [V2, V2, V2][] => {
  const [w, t] = [l.wrist, l.thumb];
  const [ax, ay] = l.ankle;
  return [
    [[w[0] - 0.013, w[1] - 0.012], [w[0] + 0.016, w[1] - 0.004], t],
    [[0.035, -0.2], [0.066, -0.19], [ax, ay]],
    [[ax - 0.014, ay + 0.03], [ax + 0.014, ay + 0.03], [ax - 0.014, ay - 0.035]],
    [[ax - 0.004, ay + 0.02], [ax + 0.016, ay + 0.02], [ax + 0.017, ay - 0.03]],
  ];
};

/** Body rings: y, half width, half depth, height of the middle. A thick furry chest, a short neck, a fox-like head. */
const RINGS: readonly [number, number, number, number][] = [
  [-0.262, 0.012, 0.012, 0],
  [-0.225, 0.046, 0.042, 0],
  [-0.14, 0.075, 0.068, -0.004],
  [-0.04, 0.096, 0.086, -0.01],
  [0.06, 0.112, 0.1, -0.012],
  [0.135, 0.1, 0.092, -0.004],
  [0.185, 0.072, 0.07, 0.008],
  [0.222, 0.08, 0.07, 0.016],
  [0.258, 0.062, 0.052, 0.012],
  [0.29, 0.033, 0.032, 0.002],
  [0.315, 0.014, 0.014, -0.004],
];
const SIDES = 10;
/** Middle of the head, and how much larger it is on a hanging bat. */
const HEAD = 0.222;
const HEAD_SIZE = 1.75;
/** Ears (right side; mirrored): the rim from the inner base over the tip to the outer base, and the hollow in it. Tall, turned out a little. */
const EAR: readonly V3[] = [
  [0.012, 0.262, 0.03],
  [0.03, 0.322, 0.036],
  [0.074, 0.392, 0.05],
  [0.092, 0.318, 0.046],
  [0.082, 0.24, 0.026],
];
const HOLLOW: V3 = [0.056, 0.292, 0.062];

/** The flat layout every bat's paint is made on. */
export const PAINT_LAYOUT: WingLayout = layoutWing({ arm: 0, hand: 0, sweep: 0 });
/** Paint space: the wing's flat box, then the body in a strip under it. */
export const PAINT = { x0: -0.02, x1: 1.1, y0: -0.42, y1: 0.36, wingV: 0.8 };
export const paintU = (x: number): number => (x - PAINT.x0) / (PAINT.x1 - PAINT.x0);
export const paintV = (y: number): number => ((PAINT.y1 - y) / (PAINT.y1 - PAINT.y0)) * PAINT.wingV;

export function poseOfRow(row: number): WingPose {
  return row < BEAT_ROWS ? beat(row / BEAT_ROWS) : fold((row - BEAT_ROWS) / (FOLD_ROWS - 1));
}

/** Two numbers of 12 bits in one float: a direction on the sphere. */
export function packNormal([x, y, z]: V3): number {
  const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let [u, v] = [x / l, y / l];
  if (z < 0) [u, v] = [(1 - Math.abs(v)) * (u < 0 ? -1 : 1), (1 - Math.abs(u)) * (v < 0 ? -1 : 1)];
  return Math.round((u * 0.5 + 0.5) * 4095) * 4096 + Math.round((v * 0.5 + 0.5) * 4095);
}

export function buildMesh(): BatMesh {
  const wingTris: [number, number, number][] = [];
  const bodyTris: [number, number, number][] = [];
  const paint: [number, number, Part][] = [];
  const flat: ((l: WingLayout, pose: WingPose) => V3)[] = [];
  const wingPoint = (fn: (l: WingLayout) => [V2, number]) => {
    const [[x, y]] = fn(PAINT_LAYOUT);
    paint.push([paintU(x), paintV(y), Part.Wing]);
    flat.push((l, pose) => {
      const [p, s] = fn(l);
      return bendOut(p[0], p[1], s * pose.swell, pose);
    });
    return flat.length - 1;
  };
  for (const { nu, nv, at } of PATCHES) {
    const first = flat.length;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) wingPoint((l) => at(l, i / nu, j / nv));
    for (let j = 0; j < nv; j++)
      for (let i = 0; i < nu; i++) {
        const a = first + j * (nu + 1) + i;
        wingTris.push([a, a + 1, a + nu + 2], [a, a + nu + 2, a + nu + 1]);
      }
  }
  for (let n = 0; n < slivers(PAINT_LAYOUT).length; n++) {
    const ids = [0, 1, 2].map((k) => wingPoint((l) => [slivers(l)[n][k], 0.12]));
    wingTris.push([ids[0], ids[1], ids[2]]);
  }
  const wingPoints = flat.length;

  const bodyPoint = (p: V3, u: number, v: number, ear = false) => {
    paint.push([u, PAINT.wingV + 0.02 + v * (0.98 - PAINT.wingV), Part.Body]);
    // In flight the head reaches forward. Hanging it is bent back: the face looks out from the breast, the ears stay up,
    // and it is drawn larger than life, or nobody would see a face in it.
    flat.push((_, pose) => {
      const up = smoothstep(0.6, 1, pose.arm);
      if (up <= 0 || p[1] < 0.2) return [...p];
      const turn = ear ? 0 : up * 1.4 * smoothstep(0.19, 0.25, p[1]);
      const [dy, dz] = [p[1] - HEAD, p[2]];
      const big = 1 + up * (HEAD_SIZE - 1);
      return [p[0] * big * (ear ? 1.12 : 1), HEAD + (Math.cos(turn) * dy + Math.sin(turn) * dz) * big, (Math.cos(turn) * dz - Math.sin(turn) * dy) * big - up * 0.03];
    });
    return flat.length - 1;
  };
  const rings = RINGS.map(([y, w, d, mid], r) =>
    Array.from({ length: SIDES + 1 }, (_, i) => {
      const a = (i / SIDES) * Math.PI * 2;
      return bodyPoint([Math.sin(a) * w, y, mid + Math.cos(a) * d], i / SIDES, r / (RINGS.length - 1));
    })
  );
  for (let r = 0; r + 1 < rings.length; r++)
    for (let i = 0; i < SIDES; i++) bodyTris.push([rings[r][i], rings[r][i + 1], rings[r + 1][i + 1]], [rings[r][i], rings[r + 1][i + 1], rings[r + 1][i]]);
  for (const side of [1, -1]) {
    // The rim is pale, the hollow dark; the back is fur.
    const point = (q: V3, u: number, v: number, back: number) => bodyPoint([q[0] * side, q[1], q[2] + back], u, v, true);
    for (const back of [0, 0.022]) {
      const rim = EAR.map((q) => point(q, 0.4, back ? 0.5 : 0.96, back));
      const deep = point(HOLLOW, 0.5, back ? 0.5 : 0.84, back);
      for (let i = 0; i < rim.length; i++) {
        const [p, q] = [rim[i], rim[(i + 1) % rim.length]];
        bodyTris.push(side > 0 === !back ? [p, q, deep] : [q, p, deep]);
      }
    }
  }

  const points = flat.length;
  const table = new Float32Array(points * ROWS * 4);
  const tris = [...wingTris, ...bodyTris];
  for (let row = 0; row < ROWS; row++) {
    const pose = poseOfRow(row);
    const l = layoutWing(pose);
    const at = flat.map((fn) => fn(l, pose));
    const n = at.map((): V3 => [0, 0, 0]);
    for (const t of tris) {
      const [a, b, c] = [at[t[0]], at[t[1]], at[t[2]]];
      const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      const f: V3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      for (const i of t) for (let k = 0; k < 3; k++) n[i][k] += f[k];
    }
    at.forEach((p, i) => {
      const o = (row * points + i) * 4;
      table.set(p, o);
      table[o + 3] = packNormal(n[i]);
    });
  }

  const corners: number[] = [];
  const index: number[] = [];
  const put = (list: readonly [number, number, number][], side: number, from: number, count: number) => {
    const first = corners.length / 5;
    for (let i = from; i < from + count; i++) corners.push(i, side, paint[i][0], paint[i][1], paint[i][2]);
    for (const t of list) index.push(first + t[0] - from, first + t[1] - from, first + t[2] - from);
  };
  put(bodyTris, 0, wingPoints, points - wingPoints);
  put(wingTris, 1, 0, wingPoints);
  put(wingTris, -1, 0, wingPoints);
  return { points, corners: new Float32Array(corners), cornerCount: corners.length / 5, index: new Uint16Array(index), table };
}

/** The outline of a bat with open wings, seen from above, as a closed polygon in half wingspans (for the shapes the cape breaks into). */
export function outline(): V2[] {
  const l = layoutWing({ arm: 0.12, hand: 0.1, sweep: 0.05 });
  const right: V2[] = [[0.02, 0.27], [0.1, 0.392], [0.086, 0.22], l.neck, hem(l.neck, l.wrist, l.elbow, 0.5, 0.1), l.wrist, l.thumb, l.lead.b, along(l.third, 0.85), l.third.b];
  for (const [a, b, to, d] of [[l.third.b, l.fourth.b, l.wrist, 0.2], [l.fourth.b, l.fifth.b, l.wrist, 0.22], [l.fifth.b, l.ankle, l.elbow, 0.17], [l.ankle, l.tail, [0, 0] as V2, 0.1]] as const)
    for (const u of [0.25, 0.5, 0.75, 1]) right.push(hem(a, b, to, u, d));
  return [...right, ...right.slice(0, -1).reverse().map(([x, y]): V2 => [-x, y])];
}
