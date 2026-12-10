/**
 * Seeded randomness. A prop takes one seed per page view (or a dev `?<prop>Seed=N`
 * to replay a run), so its motion is irregular but reproducible in a shoot.
 */

/** A random number in [0, 1). */
export type Rng = () => number;

/** mulberry32: small, fast, good enough for motion and texture. Same seed, same sequence. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fresh 32-bit seed (Math.random), for when no seed was asked for. */
export function randomSeed(): number {
  return (Math.random() * 2 ** 32) >>> 0;
}

/** A number in [min, max). */
export function between(rng: Rng, min: number, max: number): number {
  return min + (max - min) * rng();
}

/** One item of a non-empty list. */
export function pick<T>(rng: Rng, items: readonly [T, ...T[]]): T {
  return items[Math.min(items.length - 1, Math.floor(rng() * items.length))];
}
