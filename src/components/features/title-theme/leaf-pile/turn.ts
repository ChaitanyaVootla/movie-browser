/** Turning in space: quaternions as [x, y, z, w]. The page's axes: x right, y down, z towards the visitor. */
export type Quat = [number, number, number, number];
export type Vec3 = [number, number, number];

/** Turned by `angle` round the unit axis (x, y, z). */
export function around(x: number, y: number, z: number, angle: number): Quat {
  const s = Math.sin(angle / 2);
  return [x * s, y * s, z * s, Math.cos(angle / 2)];
}

/** Length, quicker than Math.hypot: this runs for every leaf in every frame. */
export const far = (x: number, y: number): number => Math.sqrt(x * x + y * y);

/** First `b`, then `a`. */
export function times(a: Quat, b: Quat): Quat {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}

/** Turns `q` on by the angular speed (radians a second) for `dt`, in place. */
export function spin(q: Quat, wx: number, wy: number, wz: number, dt: number): void {
  const h = dt / 2;
  const x = q[0];
  const y = q[1];
  const z = q[2];
  const w = q[3];
  q[0] = x + h * (wx * w + wy * z - wz * y);
  q[1] = y + h * (wy * w + wz * x - wx * z);
  q[2] = z + h * (wz * w + wx * y - wy * x);
  q[3] = w - h * (wx * x + wy * y + wz * z);
  settle(q);
}

function settle(q: Quat): void {
  const n = 1 / (Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1);
  q[0] *= n;
  q[1] *= n;
  q[2] *= n;
  q[3] *= n;
}

/** A share `t` of the short way from `q` to `to`, in place. */
export function towards(q: Quat, to: Quat, t: number): void {
  const side = q[0] * to[0] + q[1] * to[1] + q[2] * to[2] + q[3] * to[3] < 0 ? -1 : 1;
  for (let i = 0; i < 4; i++) q[i] += (to[i] * side - q[i]) * t;
  settle(q);
}

/** Where the leaf's upper face looks. */
export function faceOf(q: Quat, out: Vec3): Vec3 {
  const x = q[0];
  const y = q[1];
  const z = q[2];
  const w = q[3];
  out[0] = 2 * (x * z + w * y);
  out[1] = 2 * (y * z - w * x);
  out[2] = 1 - 2 * (x * x + y * y);
  return out;
}
