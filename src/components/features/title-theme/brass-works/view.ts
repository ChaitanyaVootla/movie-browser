/** How the works stand in the room: turned towards the light on the right, seen with a little perspective. And back from a pointer to a wheel. Pure. */
import type { Kind, Scene } from "./layout";
import type { Vec2 } from "./mesh";

export type Vec3 = readonly [number, number, number];
/** Column-major, as WebGL wants it. */
export type Mat3 = readonly number[];

/** Eye to the works, in works units. */
export const EYE = 1150;

/** Turned by `yaw` (its face to the right) and `pitch` (its face up). */
export function turned(yaw: number, pitch: number, roll = 0): Mat3 {
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  const col = (x: number, y: number, z: number): number[] => {
    const [x1, y1] = [x * cr - y * sr, x * sr + y * cr];
    const [x2, z2] = [x1 * cy + z * sy, -x1 * sy + z * cy];
    return [x2, y1 * cp + z2 * sp, -y1 * sp + z2 * cp];
  };
  return [...col(1, 0, 0), ...col(0, 1, 0), ...col(0, 0, 1)];
}

export const times = (m: Mat3, v: Vec3): Vec3 => [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
/** By the transposed matrix: back from the room into the works. */
export const back = (m: Mat3, v: Vec3): Vec3 => [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];

export interface View {
  rot: Mat3;
  /** Point of the works that stands at (cx, cy) in the hero, its scale there. */
  pivot: Vec3;
  scale: number;
  cx: number;
  cy: number;
}

export const REST_YAW: Record<Kind, number> = { wide: 0.4, close: 0.4, tall: 0.36 };
export const REST_PITCH: Record<Kind, number> = { wide: 0.12, close: 0.12, tall: 0.2 };

export function restView(s: Scene): View {
  return { rot: turned(REST_YAW[s.kind], REST_PITCH[s.kind]), pivot: [s.pivot[0], s.pivot[1], 30], scale: s.scale, cx: s.cx, cy: s.cy };
}

/** Works to hero px. */
export function toScreen(v: View, p: Vec3): Vec2 {
  const w = times(v.rot, [p[0] - v.pivot[0], p[1] - v.pivot[1], p[2] - v.pivot[2]]);
  const k = (v.scale * EYE) / (EYE - w[2]);
  return [v.cx + w[0] * k, v.cy - w[1] * k];
}

/** The point of the works at height `z` under a point of the hero. */
export function toWorks(v: View, x: number, y: number, z: number): Vec2 {
  const eye = back(v.rot, [0, 0, EYE]);
  const ray = back(v.rot, [(x - v.cx) / v.scale, (v.cy - y) / v.scale, -EYE]);
  const t = (z - v.pivot[2] - eye[2]) / ray[2];
  return [eye[0] + ray[0] * t + v.pivot[0], eye[1] + ray[1] * t + v.pivot[1]];
}

/** Light seen from the works: an even projection along `light` (a direction in the room) that holds a ball of radius `r` round `mid`. Column-major 4x4. */
export function lightMatrix(rot: Mat3, light: Vec3, mid: Vec3, r: number, deep: number): number[] {
  const l = back(rot, light);
  const n = Math.hypot(...l);
  const w: Vec3 = [l[0] / n, l[1] / n, l[2] / n];
  const ul = Math.hypot(w[1], w[0]) || 1;
  const u: Vec3 = [-w[1] / ul, w[0] / ul, 0];
  const v: Vec3 = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
  const d = (a: Vec3) => a[0] * mid[0] + a[1] * mid[1] + a[2] * mid[2];
  return [u[0] / r, v[0] / r, -w[0] / deep, 0, u[1] / r, v[1] / r, -w[1] / deep, 0, u[2] / r, v[2] / r, -w[2] / deep, 0, -d(u) / r, -d(v) / r, d(w) / deep, 1];
}
