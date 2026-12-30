/** Smooth value noise for the parts of the glass that are worked out once, on the page's side. */
const hash = (x: number, y: number, seed: number): number => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

const ease = (t: number) => t * t * (3 - 2 * t);

/** 0..1, one bump per unit. */
export function valueNoise(x: number, y: number, seed = 0): number {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  const [fx, fy] = [ease(x - ix), ease(y - iy)];
  const top = hash(ix, iy, seed) * (1 - fx) + hash(ix + 1, iy, seed) * fx;
  const low = hash(ix, iy + 1, seed) * (1 - fx) + hash(ix + 1, iy + 1, seed) * fx;
  return top * (1 - fy) + low * fy;
}

/** Four sizes of it at once, 0..1. */
export function cloud(x: number, y: number, seed = 0): number {
  let [sum, size, scale] = [0, 0.5, 1];
  for (let i = 0; i < 4; i++) {
    sum += size * valueNoise(x * scale, y * scale, seed + i * 17);
    size *= 0.5;
    scale *= 2.03;
  }
  return sum / 0.9375;
}
