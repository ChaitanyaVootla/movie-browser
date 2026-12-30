/** Small vectors for the moth. World: hero px, x right, y UP (minus the layer's y), z towards the viewer; the letters' face is z = 0. */
export type V3 = [number, number, number];
/** An axis system: right, up (its back), forward. */
export type Axes = [V3, V3, V3];

export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a: V3): number => Math.sqrt(dot(a, a));
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export function norm(a: V3): V3 {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
/** `v` turned by `angle` about the unit axis `k`. */
export function turn(v: V3, k: V3, angle: number): V3 {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const x = cross(k, v);
  const d = dot(k, v) * (1 - c);
  return [v[0] * c + x[0] * s + k[0] * d, v[1] * c + x[1] * s + k[1] * d, v[2] * c + x[2] * s + k[2] * d];
}
/** Right, up and forward from a forward and a rough up. */
export function axesOf(forward: V3, up: V3): Axes {
  const f = norm(forward);
  const r = norm(cross(f, up));
  return [r, cross(r, f), f];
}
/** A place given in shares of `size` along the axes. */
export const place = (at: V3, [r, u, f]: Axes, p: V3, size: number): V3 => [
  at[0] + (r[0] * p[0] + u[0] * p[1] + f[0] * p[2]) * size,
  at[1] + (r[1] * p[0] + u[1] * p[1] + f[1] * p[2]) * size,
  at[2] + (r[2] * p[0] + u[2] * p[1] + f[2] * p[2]) * size,
];
/** A direction given along the axes. */
export const along = ([r, u, f]: Axes, p: V3): V3 => [
  r[0] * p[0] + u[0] * p[1] + f[0] * p[2],
  r[1] * p[0] + u[1] * p[1] + f[1] * p[2],
  r[2] * p[0] + u[2] * p[1] + f[2] * p[2],
];
export const TAU = Math.PI * 2;
export const rad = (deg: number): number => (deg * Math.PI) / 180;
