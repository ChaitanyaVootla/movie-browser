/** Smooth value noise for the shape of the snow (CPU side). */
const hash = (x: number, y: number, seed: number): number => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export function noise(x: number, y: number, seed: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [x - i, y - j];
  const [u, v] = [fx * fx * fx * (fx * (fx * 6 - 15) + 10), fy * fy * fy * (fy * (fy * 6 - 15) + 10)];
  const a = hash(i, j, seed);
  const b = hash(i + 1, j, seed);
  const c = hash(i, j + 1, seed);
  const d = hash(i + 1, j + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

const ease = (t: number): number => t * t * (3 - 2 * t);

/**
 * What the wind draws: long low ridges, a gentle back and a rounded lee side, that run slantwise, bend, and lose
 * themselves in smooth snow (straight and unbroken they would be waves of water). -0.3..1.
 */
export function ridge(x: number, y: number, seed: number): number {
  const p = y * 0.0092 + x * 0.0021 + 1.5 * noise(x * 0.0031, y * 0.0036, seed + 3) + 0.22 * noise(x * 0.011, y * 0.01, seed + 5);
  const n = Math.floor(p);
  const f = p - n;
  const back = f < 0.68 ? ease(f / 0.68) : 1 - ease((f - 0.68) / 0.32);
  // Each has its own strength along its length; two neighbours meet at height 0.
  const own = noise(x * 0.0044 + n * 7.3, n * 3.1, seed + 9);
  return back * ease(Math.min(1, Math.max(0, (own - 0.2) / 0.55)));
}
