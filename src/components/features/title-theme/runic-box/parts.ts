/**
 * What the box is built from. Pure. The cube reaches from -1 to 1; a face has its own axes u (right),
 * v (up), h (out). Its plates lie like a pinwheel round a medallion, inside a frame of beams. All that
 * lies above CUT belongs to the upper layer, which can turn.
 */
export const CUT = 0.35;
const EDGE = 0.83;
const GAP = 0.017;

export interface Part {
  /** 0..3 = the sides (front, right, back, left), 4 = top, 5 = bottom; frame parts use 0. */
  face: number;
  /** Centre and half size in the face's u, v, h. */
  c: readonly [number, number, number];
  half: readonly [number, number, number];
  kind: "plate" | "frame" | "core";
  upper: boolean;
  dice: number;
}
/** Floats per part for the shader. */
export const PART_FLOATS = 9;

type Span = readonly [u0: number, u1: number, v0: number, v1: number];
const PINWHEEL: readonly Span[] = [
  [-EDGE, CUT, CUT, EDGE],
  [CUT, EDGE, -CUT, EDGE],
  [-CUT, EDGE, -EDGE, -CUT],
  [-EDGE, -CUT, -EDGE, CUT],
];
/** On the sides the turning seam cuts the right-hand plate in two. */
const SIDE: readonly Span[] = [PINWHEEL[0], [CUT, EDGE, CUT, EDGE], [CUT, EDGE, -CUT, CUT], PINWHEEL[2], PINWHEEL[3]];

export function buildParts(rng: () => number): Part[] {
  const parts: Part[] = [];
  const plate = (face: number, [u0, u1, v0, v1]: Span, upper: boolean) => {
    const low = 0.955 + (rng() - 0.5) * 0.024;
    parts.push({ face, c: [(u0 + u1) / 2, (v0 + v1) / 2, low - 0.055], half: [(u1 - u0) / 2 - GAP, (v1 - v0) / 2 - GAP, 0.055], kind: "plate", upper, dice: rng() });
  };
  for (let face = 0; face < 4; face++) {
    SIDE.forEach((s) => plate(face, s, s[2] >= CUT));
    plate(face, [-CUT, CUT, -CUT, CUT], false);
  }
  for (const face of [4, 5]) for (const s of [...PINWHEEL, [-CUT, CUT, -CUT, CUT] as const]) plate(face, s, face === 4);
  const frame = (x: number, y: number, z: number, hx: number, hy: number, hz: number) =>
    parts.push({ face: 0, c: [x, y, z], half: [hx, hy, hz], kind: "frame", upper: y > CUT, dice: rng() });
  const [mid, t] = [0.918, 0.082];
  const long = 0.8;
  for (const a of [-mid, mid]) {
    for (const b of [-mid, mid]) {
      frame(0, a, b, long, t, t);
      frame(b, a, 0, t, t, long);
      frame(a, (CUT + GAP + long) / 2, b, t, (long - CUT - GAP) / 2, t);
      frame(a, (CUT - GAP - long) / 2, b, t, (long + CUT - GAP) / 2, t);
      for (const y of [-0.905, 0.905]) frame(a * 0.99, y, b * 0.99, 0.118, 0.118, 0.118);
    }
  }
  parts.push({ face: 0, c: [0, 0, 0], half: [0.8, 0.8, 0.8], kind: "core", upper: false, dice: 0 });
  return parts;
}
/** The medallions, one on each face. */
export const DISCS: readonly Part[] = [0, 1, 2, 3, 4, 5].map((face) => ({ face, c: [0, 0, 0.972], half: [0.285, 0.285, 0.05], kind: "plate", upper: face === 4, dice: 0.31 * face }));

export const packPart = (p: Part): number[] => [...p.c, ...p.half, p.face, p.kind === "core" ? 2 : p.kind === "frame" ? 1 : 0, p.upper ? 1 : 0];

/** Seams light comes out of: from (u, v) to (u, v) on a face, and whether the upper layer carries it. */
export function seams(): number[][] {
  const out: number[][] = [];
  const add = (face: number, u0: number, v0: number, u1: number, v1: number) => out.push([u0, v0, u1, v1, face, v0 > CUT || v1 > CUT || face === 4 ? 1 : 0]);
  for (let face = 0; face < 6; face++) {
    if (face < 4) add(face, -1, CUT, 1, CUT);
    else add(face, -EDGE, CUT, CUT, CUT);
    add(face, CUT, -CUT, CUT, CUT);
    add(face, CUT, CUT, CUT, EDGE);
    add(face, -CUT, -CUT, EDGE, -CUT);
    add(face, -CUT, -EDGE, -CUT, CUT);
  }
  return out;
}

export interface Mesh {
  /** Per vertex: sign (3), inset (3), normal (3). A point is sign * (half - inset * bevel). */
  verts: Float32Array;
  index: Uint16Array;
}
/** A box whose edges are chamfered; the faces' own normals run over the chamfer, so it shades as rounded. */
export function bevelBox(): Mesh {
  const verts: number[] = [];
  const index: number[] = [];
  const at = (c: number, axis: number) => c * 3 + axis;
  const sign = (c: number, axis: number) => ((c >> axis) & 1 ? 1 : -1);
  for (let c = 0; c < 8; c++) for (let axis = 0; axis < 3; axis++) for (const f of [(a: number) => sign(c, a), (a: number) => (a === axis ? 0 : 1), (a: number) => (a === axis ? sign(c, a) : 0)]) verts.push(f(0), f(1), f(2));
  const quad = (a: number, b: number, c: number, d: number) => index.push(a, b, c, a, c, d);
  for (let axis = 0; axis < 3; axis++) {
    const [b1, b2] = [1 << ((axis + 1) % 3), 1 << ((axis + 2) % 3)];
    for (const s of [0, 1 << axis]) quad(at(s, axis), at(s | b1, axis), at(s | b1 | b2, axis), at(s | b2, axis));
    // The four edges along this axis join the two other faces.
    const [o1, o2] = [(axis + 1) % 3, (axis + 2) % 3];
    for (const s of [0, b1, b2, b1 | b2]) quad(at(s, o1), at(s | (1 << axis), o1), at(s | (1 << axis), o2), at(s, o2));
  }
  for (let c = 0; c < 8; c++) index.push(at(c, 0), at(c, 1), at(c, 2));
  return { verts: new Float32Array(verts), index: new Uint16Array(index) };
}
/** Radius and height down the medallion, middle first. */
const TURNED: readonly (readonly [number, number])[] = [[0, 1.3], [0.07, 1.25], [0.13, 1.05], [0.16, 0.7], [0.82, 0.62], [0.85, 0.95], [0.89, 1.05], [0.95, 0.95], [1, 0.5], [1, -1]];
export function disc(around = 48): Mesh {
  const verts: number[] = [];
  const index: number[] = [];
  for (let i = 1; i < TURNED.length; i++) {
    const [[r0, h0], [r1, h1]] = [TURNED[i - 1], TURNED[i]];
    // Heights are small against the radius: the normal is taken at the real proportions.
    const [dr, dh] = [(r1 - r0) * 0.285, (h1 - h0) * 0.05];
    const l = Math.hypot(dr, dh) || 1;
    const base = verts.length / 9;
    for (let k = 0; k <= around; k++) {
      const a = (k / around) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      for (const [r, h] of [[r0, h0], [r1, h1]]) verts.push(c * r, s * r, h, 0, 0, 0, (c * -dh) / l, (s * -dh) / l, dr / l);
      if (k < around) index.push(base + k * 2, base + k * 2 + 1, base + k * 2 + 3, base + k * 2, base + k * 2 + 3, base + k * 2 + 2);
    }
  }
  return { verts: new Float32Array(verts), index: new Uint16Array(index) };
}
