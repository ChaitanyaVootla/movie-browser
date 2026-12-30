/** Small vector helpers for the raven's body (units: 1 = its standing height). x forward / right of the picture, y up, z to the bird's right / toward us. */
export type V3 = [number, number, number];

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3): number => Math.hypot(a[0], a[1], a[2]);
export const norm = (a: V3): V3 => {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Three orthogonal unit axes: f = forward, u = up (its back), r = its right side. */
export interface Basis {
  f: V3;
  u: V3;
  r: V3;
}

/** yaw 0 looks along +x (right), -90 degrees looks at us; pitch up; roll leans its right side down. Radians. */
export function basis(yaw: number, pitch: number, roll: number): Basis {
  const [cy, sy, cp, sp, cr, sr] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  const f: V3 = [cp * cy, sp, -cp * sy];
  const r0: V3 = [sy, 0, cy];
  const u0 = cross(r0, f);
  return { f, u: add(scale(u0, cr), r0, sr), r: add(scale(r0, cr), u0, -sr) };
}

/** An offset given along a basis' axes, as a point: o + f*x + u*y + r*z. */
export const at = (b: Basis, o: V3, x: number, y: number, z: number): V3 => [
  o[0] + b.f[0] * x + b.u[0] * y + b.r[0] * z,
  o[1] + b.f[1] * x + b.u[1] * y + b.r[1] * z,
  o[2] + b.f[2] * x + b.u[2] * y + b.r[2] * z,
];

/** The nearest equal angle to `near` (no turn over half a circle). */
export function unwind(angle: number, near: number): number {
  const t = Math.PI * 2;
  let d = (angle - near) % t;
  if (d > Math.PI) d -= t;
  if (d < -Math.PI) d += t;
  return near + d;
}
