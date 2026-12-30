/** Turning in space. The plant's own axes: x to the right, y up, z towards the visitor; 1 = one css pixel. Quaternions are [x, y, z, w]. */
export type Vec3 = [number, number, number];
export type Quat = [number, number, number, number];

export const dot = (a: Readonly<Vec3>, b: Readonly<Vec3>): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Readonly<Vec3>, b: Readonly<Vec3>): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const sub = (a: Readonly<Vec3>, b: Readonly<Vec3>): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const plus = (a: Readonly<Vec3>, b: Readonly<Vec3>, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const size = (a: Readonly<Vec3>): number => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const unit = (a: Readonly<Vec3>): Vec3 => {
  const n = 1 / (size(a) || 1);
  return [a[0] * n, a[1] * n, a[2] * n];
};

/** Turned by `angle` round a unit axis. */
export function around(axis: Readonly<Vec3>, angle: number): Quat {
  const s = Math.sin(angle / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
}

/** Turned by a vector whose direction is the axis and whose length is the angle, `share` of it. */
export function byVector(w: Readonly<Vec3>, share = 1): Quat {
  const a = size(w) * share;
  if (a < 1e-6) return [0, 0, 0, 1];
  const s = (Math.sin(a / 2) * share) / a;
  return [w[0] * s, w[1] * s, w[2] * s, Math.cos(a / 2)];
}

/** First `b`, then `a`. */
export const times = (a: Readonly<Quat>, b: Readonly<Quat>): Quat => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];

export function turn(q: Readonly<Quat>, v: Readonly<Vec3>): Vec3 {
  const x = 2 * (q[1] * v[2] - q[2] * v[1]);
  const y = 2 * (q[2] * v[0] - q[0] * v[2]);
  const z = 2 * (q[0] * v[1] - q[1] * v[0]);
  return [v[0] + q[3] * x + q[1] * z - q[2] * y, v[1] + q[3] * y + q[2] * x - q[0] * z, v[2] + q[3] * z + q[0] * y - q[1] * x];
}

/** The shortest turn that takes one unit direction to another. */
export function between(from: Readonly<Vec3>, to: Readonly<Vec3>): Quat {
  const d = dot(from, to);
  if (d < -0.9999) return Math.abs(from[0]) < 0.9 ? around(unit(cross(from, [1, 0, 0])), Math.PI) : around(unit(cross(from, [0, 1, 0])), Math.PI);
  const c = cross(from, to);
  return level([c[0], c[1], c[2], 1 + d]);
}

export function level(q: Quat): Quat {
  const n = 1 / (Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3]) || 1);
  return [q[0] * n, q[1] * n, q[2] * n, q[3] * n];
}

/** Turned on by the angular speed `w` (radians a second) for `dt`. */
export function spun(q: Readonly<Quat>, w: Readonly<Vec3>, dt: number): Quat {
  return level(times(byVector([w[0] * dt, w[1] * dt, w[2] * dt]), q));
}

/** A share `t` of the short way from one to the other. */
export function partWay(a: Readonly<Quat>, b: Readonly<Quat>, t: number): Quat {
  const side = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  return level([a[0] + (b[0] * side - a[0]) * t, a[1] + (b[1] * side - a[1]) * t, a[2] + (b[2] * side - a[2]) * t, a[3] + (b[3] * side - a[3]) * t]);
}

/** The attitude in which the y axis points along `up` and the z axis looks as far as it can along `front`. */
export function facing(up: Readonly<Vec3>, front: Readonly<Vec3>): Quat {
  const y = unit(up);
  let x = cross(y, front);
  if (size(x) < 1e-3) x = cross(y, [0.3, 0.1, 1]);
  x = unit(x);
  const z = cross(x, y);
  const t = x[0] + y[1] + z[2];
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    return level([(y[2] - z[1]) / s, (z[0] - x[2]) / s, (x[1] - y[0]) / s, s / 4]);
  }
  if (x[0] > y[1] && x[0] > z[2]) {
    const s = Math.sqrt(1 + x[0] - y[1] - z[2]) * 2;
    return level([s / 4, (y[0] + x[1]) / s, (z[0] + x[2]) / s, (y[2] - z[1]) / s]);
  }
  if (y[1] > z[2]) {
    const s = Math.sqrt(1 + y[1] - x[0] - z[2]) * 2;
    return level([(y[0] + x[1]) / s, s / 4, (z[1] + y[2]) / s, (z[0] - x[2]) / s]);
  }
  const s = Math.sqrt(1 + z[2] - x[0] - y[1]) * 2;
  return level([(z[0] + x[2]) / s, (z[1] + y[2]) / s, s / 4, (x[1] - y[0]) / s]);
}
