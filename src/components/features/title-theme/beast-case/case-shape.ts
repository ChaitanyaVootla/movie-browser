/**
 * Newt's case in its own units: 10 wide, 6.6 deep, 2.74 high, lying shut with its latches towards us (+z). Pure numbers and one mesh.
 * Parts that move by themselves: the box, the lid (hinged behind), two hasps (hinged on the lid), the handle (hangs in its rings).
 */
import type { V3 } from "./vec";

export const HALF = { x: 5, z: 3.3 } as const;
export const RIM = 1.72;
export const TOP = 2.74;
export const LATCH_X = 3.25;
export const PART = { box: 0, lid: 1, haspLeft: 2, haspRight: 3, handle: 4 } as const;
export const PARTS = 5;
/** Where each part turns, about the x axis. */
export const HINGE: Record<"lid" | "hasp" | "handle", V3> = { lid: [0, RIM + 0.04, -HALF.z], hasp: [0, 1.98, HALF.z + 0.09], handle: [0, 1.06, HALF.z + 0.12] };
/** What a vertex is made of. */
export const KIND = { leather: 0, trim: 1, lining: 2, brass: 3, strap: 4 } as const;
export const CASE_SIZES = [3, 3, 4] as const; // position, normal, (kind, part, u, v)

export interface CaseMesh {
  data: Float32Array;
  index: Uint16Array;
}

interface Row {
  /** Inwards from the outline, and height. */
  d: number;
  y: number;
  /** Normal: outwards and up. */
  out: number;
  up: number;
  kind: number;
}

/** A rounded oblong seen from above, `d` inside the outline: point and outward normal at step i. */
function outline(d: number, round: number): { p: V3; n: V3 }[] {
  const [hx, hz] = [HALF.x - d, HALF.z - d];
  const r = Math.max(0, Math.min(round - d, hx, hz));
  const list: { p: V3; n: V3 }[] = [];
  const corners: readonly [number, number, number][] = [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]];
  const sides = [14, 8, 14, 8];
  for (const [k, [sx, sz, q]] of corners.entries()) {
    const c = [sx * (hx - r), sz * (hz - r)];
    for (let i = 0; i <= 5; i++) {
      const a = (q + i / 5) * (Math.PI / 2);
      const n: V3 = [Math.cos(a), 0, Math.sin(a)];
      list.push({ p: [c[0] + n[0] * r, 0, c[1] + n[2] * r], n });
    }
    // Along the side to the next corner.
    const [nx, nz] = corners[(k + 1) % 4];
    const to = [nx * (hx - r), nz * (hz - r)];
    const a = (q + 1) * (Math.PI / 2);
    const n: V3 = [Math.cos(a), 0, Math.sin(a)];
    for (let i = 1; i < sides[k]; i++) {
      const t = i / sides[k];
      list.push({ p: [c[0] + (to[0] - c[0]) * t + n[0] * r, 0, c[1] + (to[1] - c[1]) * t + n[2] * r], n });
    }
  }
  return list;
}

const row = (d: number, y: number, out: number, up: number, kind: number): Row => ({ d, y, out, up, kind });
const { leather, trim, lining } = KIND;
/** From under the box, up its side, over the rim and down inside. */
const BOX: readonly Row[] = [
  row(1.2, 0, 0, -1, leather), row(0.24, 0, 0, -1, leather), row(0.08, 0.05, 0.6, -0.8, leather), row(0, 0.24, 1, 0, leather), row(0, 0.8, 1, 0, leather), row(0, 1.46, 1, 0, leather),
  row(0, 1.46, 1, -0.4, trim), row(-0.055, 1.52, 1, 0, trim), row(-0.055, 1.63, 1, 0.2, trim), row(0.02, 1.71, 0.4, 1, trim), row(0.14, RIM, 0, 1, trim), row(0.25, 1.68, -0.7, 0.7, trim),
  row(0.27, 1.6, -1, 0, lining), row(0.27, 0.9, -1, 0, lining), row(0.27, 0.12, -1, 0, lining), row(0.3, 0.1, 0, 1, lining), row(1.6, 0.1, 0, 1, lining), row(HALF.z, 0.1, 0, 1, lining),
];
/** From inside the lid, over its rim, up its side and across the top. */
const LID: readonly Row[] = [
  row(HALF.z, 2.6, 0, -1, lining), row(2.2, 2.6, 0, -1, lining), row(1.2, 2.58, 0, -1, lining), row(0.5, 2.52, -0.4, -0.9, lining), row(0.27, 2.36, -1, -0.2, lining), row(0.27, 1.84, -1, 0, lining),
  row(0.25, 1.8, -0.7, -0.7, trim), row(0.14, 1.77, 0, -1, trim), row(0.02, 1.78, 0.4, -1, trim), row(-0.045, 1.84, 1, -0.2, trim), row(-0.045, 1.94, 1, 0, trim), row(0, 2.0, 1, 0.4, trim),
  row(0, 2.0, 1, 0, leather), row(0, 2.46, 1, 0.05, leather), row(0.09, 2.65, 0.75, 0.66, leather), row(0.28, 2.73, 0.2, 0.98, leather),
  row(0.8, 2.77, 0.05, 1, leather), row(1.5, 2.8, 0.03, 1, leather), row(2.4, 2.82, 0.01, 1, leather), row(HALF.z, 2.83, 0, 1, leather),
];

export function buildCase(): CaseMesh {
  const data: number[] = [];
  const index: number[] = [];
  const count = () => data.length / 10;
  const vertex = (p: V3, n: V3, kind: number, part: number, u = 0, v = 0) => {
    const l = Math.hypot(...n) || 1;
    data.push(p[0], p[1], p[2], n[0] / l, n[1] / l, n[2] / l, kind, part, u, v);
  };
  const shell = (rows: readonly Row[], part: number) => {
    const from = count();
    let cols = 0;
    for (const r of rows) {
      const ring = outline(r.d, 0.34);
      cols = ring.length;
      for (const { p, n } of ring) vertex([p[0], r.y, p[2]], [n[0] * r.out, r.up, n[2] * r.out], r.kind, part);
    }
    for (let i = 0; i + 1 < rows.length; i++) {
      if (rows[i].kind !== rows[i + 1].kind) continue;
      for (let j = 0; j < cols; j++) {
        const [a, b] = [from + i * cols + j, from + i * cols + ((j + 1) % cols)];
        index.push(a, a + cols, b, b, a + cols, b + cols);
      }
    }
  };
  /** A plate with bevelled edges, its front at z1. */
  const plate = (cx: number, cy: number, hw: number, hh: number, z0: number, z1: number, part: number, bevel = 0.05) => {
    const from = count();
    const ring: readonly [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (const [k, [x, y]] of ring.entries()) {
      const [nx, ny] = ring[(k + 1) % 4];
      const n: V3 = [(x + nx) / 2, (y + ny) / 2, 0];
      const at = from + k * 6;
      for (const [px, py] of [[x, y], [nx, ny]] as const) {
        vertex([cx + px * hw, cy + py * hh, z0], n, KIND.brass, part, px, py);
        vertex([cx + px * hw, cy + py * hh, z1 - bevel], [n[0], n[1], 0.5], KIND.brass, part, px, py);
        vertex([cx + px * (hw - bevel), cy + py * (hh - bevel), z1], [n[0] * 0.5, n[1] * 0.5, 1], KIND.brass, part, px * (1 - bevel / hw), py * (1 - bevel / hh));
      }
      index.push(at, at + 3, at + 1, at + 1, at + 3, at + 4, at + 1, at + 4, at + 2, at + 2, at + 4, at + 5);
    }
    const face = count();
    for (const [x, y] of ring) vertex([cx + x * (hw - bevel), cy + y * (hh - bevel), z1], [0, 0, 1], KIND.brass, part, x * (1 - bevel / hw), y * (1 - bevel / hh));
    index.push(face, face + 1, face + 2, face, face + 2, face + 3);
  };
  /** A tube along a path, oval across: radii in the plane of `up` and beside it. */
  const tube = (path: readonly V3[], radii: readonly (readonly [number, number])[], up: V3, kind: number, part: number, cols = 10) => {
    const from = count();
    path.forEach((p, i) => {
      const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
      const t: V3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(...t) || 1;
      const s: V3 = [(t[1] * up[2] - t[2] * up[1]) / l, (t[2] * up[0] - t[0] * up[2]) / l, (t[0] * up[1] - t[1] * up[0]) / l];
      const sl = Math.hypot(...s) || 1;
      const side: V3 = [s[0] / sl, s[1] / sl, s[2] / sl];
      const top: V3 = [(side[1] * t[2] - side[2] * t[1]) / l, (side[2] * t[0] - side[0] * t[2]) / l, (side[0] * t[1] - side[1] * t[0]) / l];
      for (let j = 0; j <= cols; j++) {
        const w = (j / cols) * Math.PI * 2;
        const [c, d] = [Math.cos(w), Math.sin(w)];
        const [ra, rb] = radii[i];
        const at = (k: 0 | 1 | 2) => p[k] + top[k] * c * ra + side[k] * d * rb;
        vertex([at(0), at(1), at(2)], [top[0] * c * rb + side[0] * d * ra, top[1] * c * rb + side[1] * d * ra, top[2] * c * rb + side[2] * d * ra], kind, part, i / (path.length - 1), j / cols);
      }
    });
    for (let i = 0; i + 1 < path.length; i++)
      for (let j = 0; j < cols; j++) {
        const a = from + i * (cols + 1) + j;
        index.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1);
      }
  };

  shell(BOX, PART.box);
  shell(LID, PART.lid);
  const front = HALF.z;
  for (const s of [-1, 1] as const) {
    const x = s * LATCH_X;
    const part = s < 0 ? PART.haspLeft : PART.haspRight;
    plate(x, 0.94, 0.52, 0.46, front - 0.05, front + 0.09, PART.box);
    // The staple the hasp closes over.
    plate(x, 1.0, 0.13, 0.17, front, front + 0.2, PART.box, 0.03);
    plate(x, 2.24, 0.52, 0.2, front - 0.05, front + 0.08, PART.lid);
    tube([[x - 0.42, 1.98, front + 0.13], [x + 0.42, 1.98, front + 0.13]], [[0.075, 0.075], [0.075, 0.075]], [0, 1, 0], KIND.brass, part);
    plate(x, 1.36, 0.34, 0.6, front + 0.12, front + 0.22, part);
    // The lip a thumb goes under.
    tube([[x - 0.33, 0.77, front + 0.24], [x + 0.33, 0.77, front + 0.24]], [[0.07, 0.13], [0.07, 0.13]], [0, 1, 0], KIND.brass, part, 8);
    // Rings and plates of the handle.
    plate(s * 1.42, 1.06, 0.24, 0.24, front - 0.05, front + 0.08, PART.box, 0.04);
    const ring: V3[] = Array.from({ length: 13 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return [s * 1.42 + 0.02 * Math.cos(a), 1.02 + 0.17 * Math.sin(a), front + 0.16 + 0.15 * Math.cos(a)];
    });
    tube(ring, ring.map(() => [0.04, 0.04] as const), [1, 0, 0], KIND.brass, PART.box, 6);
  }
  const grip: V3[] = [];
  const thick: [number, number][] = [];
  for (let i = 0; i <= 22; i++) {
    const t = (i / 22) * 2 - 1;
    const a = Math.abs(t);
    const drop = 1 - a ** 3.2;
    grip.push([1.46 * Math.sign(t) * (1 - (1 - a) ** 1.25), 1.02 - 0.66 * drop, front + 0.2 + 0.42 * drop]);
    thick.push([0.09 + 0.07 * (1 - a ** 4), 0.13 + 0.12 * (1 - a ** 4)]);
  }
  tube(grip, thick, [0, 0.55, 1], KIND.strap, PART.handle, 12);
  return { data: Float32Array.from(data), index: Uint16Array.from(index) };
}
