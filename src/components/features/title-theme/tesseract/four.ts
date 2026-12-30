/**
 * The real thing: a cube in four dimensions. 16 corners, 24 square faces, turned in planes that hold the fourth
 * axis, seen from a point on that axis (which makes two cubes, one in the other) and then as any solid is seen. Pure.
 */
import { apply } from "./spin";

/** From where on the fourth axis it is seen: the inner cube is (D-1)/(D+1) of the outer one. */
export const EYE4 = 2.6;
export const INNER = (EYE4 - 1) / (EYE4 + 1);
/** Distance of the eye from its middle, in half edges. */
export const EYE = 7;

export interface Face {
  /** The two axes it lies along, and its corners in ring order. */
  axes: readonly [number, number];
  corners: readonly (readonly [number, number, number, number])[];
}
export const FACES: readonly Face[] = (() => {
  const out: Face[] = [];
  for (let a = 0; a < 4; a++)
    for (let b = a + 1; b < 4; b++) {
      const [c, d] = [0, 1, 2, 3].filter((i) => i !== a && i !== b);
      for (const sc of [-1, 1])
        for (const sd of [-1, 1]) {
          const corner = (u: number, v: number) => {
            const p: [number, number, number, number] = [0, 0, 0, 0];
            [p[a], p[b], p[c], p[d]] = [u, v, sc, sd];
            return p;
          };
          out.push({ axes: [a, b], corners: [corner(-1, -1), corner(1, -1), corner(-1, 1), corner(1, 1)] });
        }
    }
  return out;
})();

/** Turned by `xw` in the plane of x and the fourth axis, then by `yw`. */
export function turn4(p: readonly [number, number, number, number], xw: number, yw: number): [number, number, number, number] {
  const [c, s, d, t] = [Math.cos(xw), Math.sin(xw), Math.cos(yw), Math.sin(yw)];
  const x = c * p[0] - s * p[3];
  const w = s * p[0] + c * p[3];
  return [x, d * p[1] - t * w, p[2], t * p[1] + d * w];
}
/** Into our three dimensions; at rest the outer cube has half edge 1. */
export function shadow(p: readonly [number, number, number, number]): [number, number, number] {
  const k = (EYE4 - 1) / (EYE4 - p[3]);
  return [p[0] * k, p[1] * k, p[2] * k];
}

/** Per corner: x, y (half edges times w), w · u, v · its place in 3D · the face's normal. */
export const CORNER = 11;
export const FLOATS = 24 * 4 * CORNER;

/** Writes the 24 faces back to front. `m`: object to room; `size`: how big against the block. */
export function writeFaces(out: Float32Array, m: readonly number[], xw: number, yw: number, size = 1): void {
  const list = FACES.map((f) => {
    const at = f.corners.map((c) => {
      const p = turn4(c, xw, yw);
      const [x, y, z] = shadow(p);
      return { p: apply(m, [x * size, y * size, z * size]), depth4: EYE4 - p[3] };
    });
    const [a, b, c] = at.map((v) => v.p);
    const [u, v] = [[b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const l = Math.hypot(...n) || 1;
    return { at, n: n.map((k) => k / l), z: at.reduce((s, q) => s + q.p[2], 0) };
  }).sort((p, q) => p.z - q.z);
  let i = 0;
  for (const f of list)
    f.at.forEach(({ p, depth4 }, k) => {
      // Both eyes in one weight: the lines on the face then run as true as the face itself.
      const w = (depth4 * (EYE - p[2])) / (EYE * EYE4);
      out[i++] = p[0] * (EYE / (EYE - p[2])) * w;
      out[i++] = p[1] * (EYE / (EYE - p[2])) * w;
      out[i++] = w;
      out[i++] = k & 1;
      out[i++] = k >> 1;
      out[i++] = p[0];
      out[i++] = p[1];
      out[i++] = p[2];
      for (const c of f.n) out[i++] = c;
    });
}
