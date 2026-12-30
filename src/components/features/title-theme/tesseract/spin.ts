/** Turning: quaternions [w, x, y, z] in a space with y up and z towards the visitor. Pure. */
export type Quat = readonly [number, number, number, number];
export type Vec3 = readonly [number, number, number];

export const mul = (a: Quat, b: Quat): Quat => [
  a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3],
  a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2],
  a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1],
  a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0],
];
export const dot4 = (a: Quat, b: Quat): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
export function unit(q: Quat): Quat {
  const l = Math.hypot(...q) || 1;
  return [q[0] / l, q[1] / l, q[2] / l, q[3] / l];
}
export function turn(axis: Vec3, angle: number): Quat {
  const l = Math.hypot(...axis) || 1;
  const s = Math.sin(angle / 2) / l;
  return [Math.cos(angle / 2), axis[0] * s, axis[1] * s, axis[2] * s];
}
/** Turns `q` on by the angular velocity `w` (rad/s, seen from the room) for `dt`. */
export function advance(q: Quat, w: Vec3, dt: number): Quat {
  const speed = Math.hypot(...w);
  return speed < 1e-6 ? q : unit(mul(turn(w, speed * dt), q));
}
/** Object to room, column-major, for a GLSL mat3. */
export function matrix([w, x, y, z]: Quat): number[] {
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w),
    2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w),
    2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y),
  ];
}
export function apply(m: readonly number[], v: Vec3): Vec3 {
  return [m[0] * v[0] + m[3] * v[1] + m[6] * v[2], m[1] * v[0] + m[4] * v[1] + m[7] * v[2], m[2] * v[0] + m[5] * v[1] + m[8] * v[2]];
}
/** Room to object. */
export function unapply(m: readonly number[], v: Vec3): Vec3 {
  return [m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]];
}

/** The 24 ways a cube can be turned and look the same. */
export const SAME: readonly Quat[] = (() => {
  const h = Math.SQRT1_2;
  const out: Quat[] = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
  for (const s of [h, -h]) out.push([h, s, 0, 0], [h, 0, s, 0], [h, 0, 0, s], [0, h, s, 0], [0, 0, h, s], [0, s, 0, h]);
  for (const x of [0.5, -0.5]) for (const y of [0.5, -0.5]) for (const z of [0.5, -0.5]) out.push([0.5, x, y, z]);
  return out;
})();

/** How it hangs when nobody touches it: a corner towards the visitor, three faces to see, a little askew. */
export const REST: Quat = unit(mul(turn([0, 0, 1], -0.09), mul(turn([1, 0, 0], 0.5), turn([0, 1, 0], -0.64))));

/** The rest pose nearest to `q`: any of the 24 looks alike, so it never has far to go. */
export function nearestRest(q: Quat): Quat {
  let best: Quat = REST;
  let most = -1;
  for (const s of SAME) {
    const t = mul(REST, s);
    const d = dot4(t, q);
    if (Math.abs(d) > most) {
      most = Math.abs(d);
      best = d < 0 ? [-t[0], -t[1], -t[2], -t[3]] : t;
    }
  }
  return best;
}
/** The turn (axis times angle, room) that brings `q` to `to`. */
export function towards(q: Quat, to: Quat): Vec3 {
  const d = mul(to, [q[0], -q[1], -q[2], -q[3]]);
  const sign = d[0] < 0 ? -1 : 1;
  const s = Math.hypot(d[1], d[2], d[3]);
  if (s < 1e-6) return [0, 0, 0];
  const k = (2 * Math.atan2(s, Math.abs(d[0])) * sign) / s;
  return [d[1] * k, d[2] * k, d[3] * k];
}
