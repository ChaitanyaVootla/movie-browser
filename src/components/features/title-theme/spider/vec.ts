/** Small vector and rotation helpers. World space: px, x right, y UP, z towards the visitor; the pane is z = 0. */
export type V3 = [number, number, number];
export type Quat = [number, number, number, number];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3): number => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const dist = (a: V3, b: V3): number => len(sub(a, b));
export const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export function norm(a: V3, otherwise: V3 = [0, 0, 1]): V3 {
  const l = len(a);
  return l < 1e-6 ? otherwise : [a[0] / l, a[1] / l, a[2] / l];
}
export const wrapAngle = (a: number): number => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

/** The animal's own axes in the world: its right, forward, and up (its back). */
export interface Axes {
  r: V3;
  f: V3;
  u: V3;
}
/** A right-handed frame looking along `f` with its back towards `u`. */
export function axesFrom(f: V3, u: V3): Axes {
  const forward = norm(f, [0, 1, 0]);
  const r = norm(cross(forward, u), [1, 0, 0]);
  return { r, f: forward, u: cross(r, forward) };
}
/** On the pane, heading `a` (radians, counter-clockwise from the right). */
export const axesOnPane = (a: number): Axes => axesFrom([Math.cos(a), Math.sin(a), 0], [0, 0, 1]);

export const toWorld = (at: V3, x: Axes, p: V3, k = 1): V3 => [
  at[0] + (x.r[0] * p[0] + x.f[0] * p[1] + x.u[0] * p[2]) * k,
  at[1] + (x.r[1] * p[0] + x.f[1] * p[1] + x.u[1] * p[2]) * k,
  at[2] + (x.r[2] * p[0] + x.f[2] * p[1] + x.u[2] * p[2]) * k,
];

export function quatOf({ r, f, u }: Axes): Quat {
  const t = r[0] + f[1] + u[2];
  if (t > 0) {
    const s = Math.sqrt(t + 1) * 2;
    return [(f[2] - u[1]) / s, (u[0] - r[2]) / s, (r[1] - f[0]) / s, s / 4];
  }
  if (r[0] > f[1] && r[0] > u[2]) {
    const s = Math.sqrt(1 + r[0] - f[1] - u[2]) * 2;
    return [s / 4, (f[0] + r[1]) / s, (u[0] + r[2]) / s, (f[2] - u[1]) / s];
  }
  if (f[1] > u[2]) {
    const s = Math.sqrt(1 + f[1] - r[0] - u[2]) * 2;
    return [(f[0] + r[1]) / s, s / 4, (u[1] + f[2]) / s, (u[0] - r[2]) / s];
  }
  const s = Math.sqrt(1 + u[2] - r[0] - f[1]) * 2;
  return [(u[0] + r[2]) / s, (u[1] + f[2]) / s, s / 4, (r[1] - f[0]) / s];
}
export function axesOf([x, y, z, w]: Quat): Axes {
  return {
    r: [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
    f: [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
    u: [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
  };
}
export function slerp(a: Quat, b: Quat, t: number): Quat {
  let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const s = d < 0 ? -1 : 1;
  d *= s;
  const w = Math.acos(Math.min(1, d));
  const [ka, kb] = w < 1e-4 ? [1 - t, t] : [Math.sin((1 - t) * w) / Math.sin(w), Math.sin(t * w) / Math.sin(w)];
  const q = a.map((v, i) => v * ka + b[i] * s * kb) as Quat;
  const l = Math.hypot(...q) || 1;
  return q.map((v) => v / l) as Quat;
}
/** Turned about its own axes: nose up, right side down, nose to its left (radians). */
export function tipped(x: Axes, pitch: number, roll: number, yaw: number): Axes {
  let { r, f, u } = x;
  const spin = (a: V3, b: V3, k: number): [V3, V3] => {
    const [c, s] = [Math.cos(k), Math.sin(k)];
    return [add(scale(a, c), scale(b, s)), sub(scale(b, c), scale(a, s))];
  };
  [f, r] = spin(f, scale(r, -1), yaw);
  r = scale(r, -1);
  [f, u] = spin(f, u, pitch);
  [u, r] = spin(u, r, roll);
  return { r, f, u };
}
