/** Turning and moving rigid things: the few quaternion steps the slices and the pan need, on plain numbers. Pure. */

export interface Pose {
  x: number;
  y: number;
  z: number;
  qx: number;
  qy: number;
  qz: number;
  qw: number;
}

export const still = (): Pose => ({ x: 0, y: 0, z: 0, qx: 0, qy: 0, qz: 0, qw: 1 });

export function copyPose(from: Pose, to: Pose): void {
  to.x = from.x;
  to.y = from.y;
  to.z = from.z;
  to.qx = from.qx;
  to.qy = from.qy;
  to.qz = from.qz;
  to.qw = from.qw;
}

/** Turns a pose by the small rotation vector (about the world's axes), and keeps it a rotation. */
export function turn(p: Pose, ax: number, ay: number, az: number): void {
  const { qx, qy, qz, qw } = p;
  let x = qx + 0.5 * (ax * qw + ay * qz - az * qy);
  let y = qy + 0.5 * (ay * qw + az * qx - ax * qz);
  let z = qz + 0.5 * (az * qw + ax * qy - ay * qx);
  let w = qw - 0.5 * (ax * qx + ay * qy + az * qz);
  const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
  x *= l;
  y *= l;
  z *= l;
  w *= l;
  p.qx = x;
  p.qy = y;
  p.qz = z;
  p.qw = w;
}

/** The rotation about a unit axis. */
export function setTurn(p: Pose, x: number, y: number, z: number, angle: number): void {
  const s = Math.sin(angle / 2);
  p.qx = x * s;
  p.qy = y * s;
  p.qz = z * s;
  p.qw = Math.cos(angle / 2);
}

/** Between two poses, `t` 0 to 1, the short way round. */
export function between(a: Pose, b: Pose, t: number, out: Pose): void {
  const s = a.qx * b.qx + a.qy * b.qy + a.qz * b.qz + a.qw * b.qw < 0 ? -t : t;
  const k = 1 - t;
  out.x = a.x * k + b.x * t;
  out.y = a.y * k + b.y * t;
  out.z = a.z * k + b.z * t;
  const x = a.qx * k + b.qx * s;
  const y = a.qy * k + b.qy * s;
  const z = a.qz * k + b.qz * s;
  const w = a.qw * k + b.qw * s;
  const l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1);
  out.qx = x * l;
  out.qy = y * l;
  out.qz = z * l;
  out.qw = w * l;
}

/** The pose as nine numbers, the turned x, y and z axis one after the other, into `m` from `at`. */
export function axes(p: Pose, m: Float64Array | Float32Array, at = 0): void {
  const { qx, qy, qz, qw } = p;
  m[at] = 1 - 2 * (qy * qy + qz * qz);
  m[at + 1] = 2 * (qx * qy + qw * qz);
  m[at + 2] = 2 * (qx * qz - qw * qy);
  m[at + 3] = 2 * (qx * qy - qw * qz);
  m[at + 4] = 1 - 2 * (qx * qx + qz * qz);
  m[at + 5] = 2 * (qy * qz + qw * qx);
  m[at + 6] = 2 * (qx * qz + qw * qy);
  m[at + 7] = 2 * (qy * qz - qw * qx);
  m[at + 8] = 1 - 2 * (qx * qx + qy * qy);
}
