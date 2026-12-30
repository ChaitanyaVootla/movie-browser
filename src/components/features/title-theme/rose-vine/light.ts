/** Where the light of the still comes from, and the views it is measured from. Pure. */
import { cross, dot, unit, type Vec3 } from "./turn";

/** Column-major 4x4. */
export type Mat4 = Float32Array;

export const KEY_DIR: Vec3 = unit([0.80, 0.46, 0.40]);
export const KEY_COLOUR: Vec3 = [2.5, 1.62, 0.9];

/** The hall: gold from the window's side, a little cool dark from the left, a warm floor. */
export const SKY: readonly (readonly [Vec3, Vec3])[] = [
  [unit([0.45, 0.42, 0.78]), [0.34, 0.24, 0.17]],
  [unit([-0.52, 0.3, 0.8]), [0.13, 0.11, 0.115]],
  [unit([0.96, 0.05, 0.28]), [0.62, 0.38, 0.18]],
  [unit([0.72, 0.22, -0.66]), [1.7, 1.0, 0.42]],
  [unit([0.12, 0.98, 0.15]), [0.32, 0.21, 0.13]],
  [unit([-0.45, 0.62, -0.64]), [0.3, 0.19, 0.11]],
  [unit([-0.94, 0.08, 0.32]), [0.07, 0.065, 0.08]],
  [unit([0.2, -0.74, 0.64]), [0.08, 0.05, 0.035]],
];

export interface Bounds {
  min: Vec3;
  max: Vec3;
}

/** Looks at the whole plant from the direction `from`: to 0..1 in x, y and depth (0 = nearest to the light). */
export function shadowView(from: Vec3, b: Bounds): Mat4 {
  const x = unit(cross(Math.abs(from[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], from));
  const y = cross(from, x);
  const lo: Vec3 = [Infinity, Infinity, Infinity];
  const hi: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < 8; i++) {
    const c: Vec3 = [i & 1 ? b.max[0] : b.min[0], i & 2 ? b.max[1] : b.min[1], i & 4 ? b.max[2] : b.min[2]];
    [x, y, from].forEach((axis, k) => {
      const v = dot(c, axis);
      lo[k] = Math.min(lo[k], v);
      hi[k] = Math.max(hi[k], v);
    });
  }
  const m = new Float32Array(16);
  [x, y, from].forEach((axis, k) => {
    const s = (k === 2 ? -1 : 1) / (hi[k] - lo[k]);
    for (let c = 0; c < 3; c++) m[c * 4 + k] = axis[c] * s;
    m[12 + k] = -(k === 2 ? hi[k] : lo[k]) * s;
  });
  m[15] = 1;
  return m;
}

/** From 0..1 to the corners of the drawing area. */
export function toClip(m: Mat4): Mat4 {
  const out = new Float32Array(m);
  for (let c = 0; c < 4; c++) for (let k = 0; k < 3; k++) out[c * 4 + k] = m[c * 4 + k] * 2 - m[c * 4 + 3];
  return out;
}

/** The visitor's view: straight on, the letters' plane exactly on the page, things in front a little larger. */
export function pageView(width: number, height: number, eye: Vec3): Mat4 {
  const d = eye[2];
  const m = new Float32Array(16);
  m[0] = 2 / width;
  m[5] = 2 / height;
  m[8] = -(2 * eye[0]) / (width * d) + 1 / d;
  m[9] = -(2 * eye[1]) / (height * d) - 1 / d;
  m[10] = -1 / 700;
  m[11] = -1 / d;
  m[12] = -1;
  m[13] = 1;
  m[15] = 1;
  return m;
}
/** Where a point of the plant is on the page (css px, y down). */
export function onPage(p: Readonly<Vec3>, eye: Readonly<Vec3>): [number, number] {
  const k = eye[2] / (eye[2] - p[2]);
  return [eye[0] + (p[0] - eye[0]) * k, -(eye[1] + (p[1] - eye[1]) * k)];
}
/** The other way round, at depth `z`. */
export function fromPage(x: number, y: number, z: number, eye: Readonly<Vec3>): Vec3 {
  const k = (eye[2] - z) / eye[2];
  return [eye[0] + (x - eye[0]) * k, eye[1] + (-y - eye[1]) * k, z];
}
