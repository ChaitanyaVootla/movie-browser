/** Smooth value noise on plain numbers, for paint. */
const hash = (x: number, y: number): number => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** One value per cell, 0..1. */
export const grit = (x: number, y: number): number => hash(Math.floor(x), Math.floor(y));
export function noise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy);
  const b = hash(ix + 1, iy);
  const c = hash(ix, iy + 1);
  const d = hash(ix + 1, iy + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Two layers of it, 0..1. */
export const cloud = (x: number, y: number): number => noise(x, y) * 0.65 + noise(x * 2.3 + 7.1, y * 2.3 + 3.7) * 0.35;
