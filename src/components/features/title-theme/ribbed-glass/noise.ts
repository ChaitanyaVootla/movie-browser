/** Tiled noise pictures, made once and looked up while the ten hands are drawn. Pure. */

/** Side of a tile; coordinates wrap. */
export const TILE = 512;
const MASK = TILE - 1;

export const at = (tile: Float32Array, x: number, y: number): number => tile[((y & MASK) << 9) | (x & MASK)];

/** Value noise, 0..1, its cells `cx` by `cy` pixels (powers of two). */
function layer(out: Float32Array, random: () => number, cx: number, cy: number, gain: number): void {
  const [nx, ny] = [TILE / cx, TILE / cy];
  const grid = Float32Array.from({ length: nx * ny }, random);
  const fade = (n: number) => Float32Array.from({ length: n }, (_, i) => (i / n) ** 2 * (3 - (2 * i) / n));
  const [fx, fy] = [fade(cx), fade(cy)];
  for (let y = 0; y < TILE; y++) {
    const j = Math.floor(y / cy);
    const [a, b, v] = [j * nx, ((j + 1) % ny) * nx, fy[y % cy]];
    for (let i = 0; i < nx; i++) {
      const k = (i + 1) % nx;
      const left = grid[a + i] + (grid[b + i] - grid[a + i]) * v;
      const step = grid[a + k] + (grid[b + k] - grid[a + k]) * v - left;
      for (let q = 0, o = y * TILE + i * cx; q < cx; q++, o++) out[o] += gain * (left + step * fx[q]);
    }
  }
}

export interface Grain {
  /** Single grains. */
  fine: Float32Array;
  /** Blots of a few pixels. */
  mid: Float32Array;
  /** Clouds. */
  soft: Float32Array;
  /** Long hairs, left to right. */
  hair: Float32Array;
}

const KINDS: readonly (readonly [keyof Grain, readonly (readonly [number, number, number])[]])[] = [
  ["fine", [[1, 1, 0.55], [2, 2, 0.45]]],
  ["mid", [[4, 4, 0.4], [8, 8, 0.6]]],
  ["soft", [[16, 16, 0.18], [32, 32, 0.3], [64, 64, 0.52]]],
  ["hair", [[32, 1, 0.5], [64, 4, 0.5]]],
];

/** Yields between layers. */
export function* makeGrain(random: () => number): Generator<void, Grain, void> {
  const made: Partial<Grain> = {};
  for (const [name, layers] of KINDS) {
    const tile = new Float32Array(TILE * TILE);
    for (const [cx, cy, gain] of layers) {
      layer(tile, random, cx, cy, gain);
      yield;
    }
    made[name] = tile;
  }
  return made as Grain;
}
