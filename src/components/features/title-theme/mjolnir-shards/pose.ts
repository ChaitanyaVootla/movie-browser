/** Small matrix helpers for the pieces: rotations, and where a piece lands on the canvas. Pure. */
import { rotation } from "../kit";
import type { Vec3 } from "./pieces";

/** Row-major 3x3, object to world. */
export type Mat3 = readonly number[];

/** Object to world, from yaw, pitch, roll. */
export const turnMatrix = ([yaw, pitch, roll]: Vec3): Mat3 => rotation(yaw, pitch, roll);
export function mul(a: Mat3, b: Mat3): Mat3 {
  const o: number[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]);
  return o;
}
export const apply = (m: Mat3, v: Vec3): Vec3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
/** The inverse of a rotation, applied. */
export const applyT = (m: Mat3, v: Vec3): Vec3 => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];

export const CAM = 5;
export interface View {
  /** Canvas side (any unit) and the shader's uZoom. */
  side: number;
  zoom: number;
}
/** Where a world point lands on the canvas, y down. `k` = canvas units per world unit there. */
export function project(v: View, p: Vec3): { x: number; y: number; k: number } {
  const k = ((v.side * v.zoom) / 2) * (CAM / (CAM - p[2]));
  return { x: v.side / 2 + p[0] * k, y: v.side / 2 - p[1] * k, k };
}
