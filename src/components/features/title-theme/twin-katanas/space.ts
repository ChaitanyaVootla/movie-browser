/**
 * The air in front of the photo as a small 3D stage. Units are css px on the plane of the title (z = 0); x runs right,
 * y runs DOWN like the screen, z comes toward the viewer. Pure.
 */
export type V3 = [number, number, number];
export type Quat = [number, number, number, number];

export interface Camera {
  cx: number;
  cy: number;
  /** The eye's distance from the title's plane. */
  p: number;
}

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** How large a thing at depth z looks (1 on the title's plane). */
export const scaleAt = (cam: Camera, z: number): number => cam.p / Math.max(40, cam.p - z);
export const depthFor = (cam: Camera, scale: number): number => cam.p - cam.p / scale;
export function toScreen(cam: Camera, p: V3): { x: number; y: number; s: number } {
  const s = scaleAt(cam, p[2]);
  return { x: cam.cx + (p[0] - cam.cx) * s, y: cam.cy + (p[1] - cam.cy) * s, s };
}
/** The point at depth z that is seen at (x, y). */
export function fromScreen(cam: Camera, x: number, y: number, z: number): V3 {
  const s = scaleAt(cam, z);
  return [cam.cx + (x - cam.cx) / s, cam.cy + (y - cam.cy) / s, z];
}

export const qMul = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
export const qTurn = (axis: V3, angle: number): Quat => {
  const s = Math.sin(angle / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
};
const qUnit = (q: Quat): Quat => {
  const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
};
export function qRotate(q: Quat, v: V3): V3 {
  const u: V3 = [q[0], q[1], q[2]];
  const t = cross(u, v).map((c) => 2 * c) as V3;
  return add(add(v, t, q[3]), cross(u, t));
}
export const qBack = (q: Quat): Quat => [-q[0], -q[1], -q[2], q[3]];
/** The turn that takes the object's nose (+x) to `dir`. */
export function qNose(dir: V3): Quat {
  const d = unit(dir);
  if (d[0] < -0.9999) return [0, 0, 1, 0];
  const c = cross([1, 0, 0], d);
  return qUnit([c[0], c[1], c[2], 1 + d[0]]);
}
/** Turns `q` by the angular velocity `w` (rad/s, world axes) for `dt`. */
export function qSpin(q: Quat, w: V3, dt: number): Quat {
  const a = Math.hypot(w[0], w[1], w[2]) * dt;
  return a < 1e-6 ? q : qUnit(qMul(qTurn(unit(w), a), q));
}
export function qSlerp(a: Quat, b: Quat, t: number): Quat {
  const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  return qUnit([a[0] + (b[0] * s - a[0]) * t, a[1] + (b[1] * s - a[1]) * t, a[2] + (b[2] * s - a[2]) * t, a[3] + (b[3] * s - a[3]) * t]);
}
