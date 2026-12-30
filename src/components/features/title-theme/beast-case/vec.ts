/** Small vector and rotation helpers for the case, the Niffler and the wings. Matrices are 3x3, column-major: [x axis, y axis, z axis]. */
export type V3 = [number, number, number];
export type M3 = [number, number, number, number, number, number, number, number, number];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a: V3): number => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export const norm = (a: V3): V3 => mul(a, 1 / (len(a) || 1));
export const mix3 = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export const IDENTITY: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const apply = (m: M3, v: V3): V3 => [
  m[0] * v[0] + m[3] * v[1] + m[6] * v[2],
  m[1] * v[0] + m[4] * v[1] + m[7] * v[2],
  m[2] * v[0] + m[5] * v[1] + m[8] * v[2],
];
/** Written out: it runs some forty times for every frame. */
export const times = (a: M3, b: M3): M3 => [
  a[0] * b[0] + a[3] * b[1] + a[6] * b[2], a[1] * b[0] + a[4] * b[1] + a[7] * b[2], a[2] * b[0] + a[5] * b[1] + a[8] * b[2],
  a[0] * b[3] + a[3] * b[4] + a[6] * b[5], a[1] * b[3] + a[4] * b[4] + a[7] * b[5], a[2] * b[3] + a[5] * b[4] + a[8] * b[5],
  a[0] * b[6] + a[3] * b[7] + a[6] * b[8], a[1] * b[6] + a[4] * b[7] + a[7] * b[8], a[2] * b[6] + a[5] * b[7] + a[8] * b[8],
];
export const turned = (m: M3): M3 => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
/** About x (roll of a body that looks along x). */
export function rotX(a: number): M3 {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [1, 0, 0, 0, c, s, 0, -s, c];
}
/** About y (heading). */
export function rotY(a: number): M3 {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [c, 0, -s, 0, 1, 0, s, 0, c];
}
/** The same turn about y, for one point. */
export function headed(a: number, v: V3): V3 {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [c * v[0] + s * v[2], v[1], c * v[2] - s * v[0]];
}
/** About z (pitch: positive lifts the nose). */
export function rotZ(a: number): M3 {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  return [c, s, 0, -s, c, 0, 0, 0, 1];
}
/** Axes from a direction and a hint of where the side points. */
export function frame(dir: V3, side: V3): M3 {
  const x = norm(dir);
  const y = norm(cross(side, x));
  const z = cross(x, y);
  return [x[0], x[1], x[2], y[0], y[1], y[2], z[0], z[1], z[2]];
}
/** The turn that takes one frame to another. */
export const between = (from: M3, to: M3): M3 => times(to, turned(from));

/** Two bones from `a` to `c`: where the joint sits, on the side `pole` points to. Too far = a straight limb. */
export function joint(a: V3, c: V3, l1: number, l2: number, pole: V3): V3 {
  const d = sub(c, a);
  const reach = Math.min(len(d), (l1 + l2) * 0.999);
  const x = norm(d);
  const along = (l1 * l1 - l2 * l2 + reach * reach) / (2 * reach || 1);
  const out = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  const p = norm(sub(pole, mul(x, dot(pole, x))));
  return add(a, add(mul(x, along), mul(p, out)));
}
