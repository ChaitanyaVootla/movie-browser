/** Smooth value noise, 0..1. */
const at = (x: number, y: number): number => {
  let n = Math.imul(x + 4096, 374761393) ^ Math.imul(y + 4096, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};

export function noise(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [f, g] = [x - i, y - j];
  const [u, v] = [f * f * (3 - 2 * f), g * g * (3 - 2 * g)];
  const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1)];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x: number, y: number, octaves = 4): number {
  let [sum, amp, total] = [0, 0.5, 0];
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise(x, y);
    total += amp;
    amp *= 0.5;
    [x, y] = [x * 1.62 - y * 1.18 + 17.3, x * 1.18 + y * 1.62 + 5.1];
  }
  return sum / total;
}
