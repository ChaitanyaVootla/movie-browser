/** Turning and moving rigid things on plain numbers, and one box or chocolate half on two springs. Pure. */

export interface Pose {
  x: number;
  y: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
}
export type Quat = readonly [x: number, y: number, z: number, w: number];
export type V3 = readonly [number, number, number];

export const still = (): Pose => ({ x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 });

export const mul = (a: Quat, b: Quat): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];

/** The rotation about one axis (0 x, 1 y, 2 z). */
export function about(axis: 0 | 1 | 2, angle: number): Quat {
  const s = Math.sin(angle / 2);
  return [axis === 0 ? s : 0, axis === 1 ? s : 0, axis === 2 ? s : 0, Math.cos(angle / 2)];
}

/** Turned `yaw` first, then tipped by `pitch`, then rolled. */
export const facing = (yaw: number, pitch: number, roll = 0): Quat => mul(about(2, roll), mul(about(0, pitch), about(1, yaw)));

export function spin(q: Quat, v: V3): V3 {
  const [x, y, z, w] = q;
  const [a, b, c] = [y * v[2] - z * v[1] + w * v[0], z * v[0] - x * v[2] + w * v[1], x * v[1] - y * v[0] + w * v[2]];
  return [v[0] + 2 * (y * c - z * b), v[1] + 2 * (z * a - x * c), v[2] + 2 * (x * b - y * a)];
}
export const quatOf = (p: Pose): Quat => [p.qx, p.qy, p.qz, p.qw];
export function onBody(p: Pose, v: V3): V3 {
  const r = spin(quatOf(p), v);
  return [p.x + r[0], p.y + r[1], p.z + r[2]];
}
export function setPose(p: Pose, at: V3, q: Quat): void {
  [p.x, p.y, p.z] = at;
  [p.qx, p.qy, p.qz, p.qw] = q;
}

/** Turns a pose by a small rotation vector about the world's axes, and keeps it a rotation. */
export function turn(p: Pose, ax: number, ay: number, az: number): void {
  const q = mul([ax / 2, ay / 2, az / 2, 1], quatOf(p));
  const l = 1 / Math.hypot(...q);
  [p.qx, p.qy, p.qz, p.qw] = [q[0] * l, q[1] * l, q[2] * l, q[3] * l];
}

/** The rotation still missing from `p` to `to`, as axis times angle (world). */
export function missing(p: Pose, to: Quat): V3 {
  let e = mul(to, [-p.qx, -p.qy, -p.qz, p.qw]);
  if (e[3] < 0) e = [-e[0], -e[1], -e[2], -e[3]];
  const s = Math.hypot(e[0], e[1], e[2]);
  const k = s < 1e-5 ? 2 : (2 * Math.atan2(s, e[3])) / s;
  return [e[0] * k, e[1] * k, e[2] * k];
}

export interface Body extends Pose {
  vx: number;
  vy: number;
  vz: number;
  wx: number;
  wy: number;
  wz: number;
}
export const bodyAt = (at: V3, q: Quat): Body => ({ x: at[0], y: at[1], z: at[2], qx: q[0], qy: q[1], qz: q[2], qw: q[3], vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 });

/** One step towards a place and a way round. `k` is how hard (1/s²), `d` how damped (1 = just no swinging). Returns how far from rest it is. */
export function pull(b: Body, at: V3, q: Quat, k: number, d: number, dt: number, kTurn = k, dTurn = d): number {
  const c = 2 * d * Math.sqrt(k);
  const cTurn = 2 * dTurn * Math.sqrt(kTurn);
  const damp = 1 / (1 + c * dt);
  b.vx = (b.vx + (at[0] - b.x) * k * dt) * damp;
  b.vy = (b.vy + (at[1] - b.y) * k * dt) * damp;
  b.vz = (b.vz + (at[2] - b.z) * k * dt) * damp;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  const e = missing(b, q);
  const w = 1 / (1 + cTurn * dt);
  b.wx = (b.wx + e[0] * kTurn * dt) * w;
  b.wy = (b.wy + e[1] * kTurn * dt) * w;
  b.wz = (b.wz + e[2] * kTurn * dt) * w;
  turn(b, b.wx * dt, b.wy * dt, b.wz * dt);
  return Math.abs(at[0] - b.x) + Math.abs(at[1] - b.y) + Math.abs(at[2] - b.z) + 0.3 * Math.hypot(...e) + 0.05 * (Math.hypot(b.vx, b.vy, b.vz) + 0.3 * Math.hypot(b.wx, b.wy, b.wz));
}
