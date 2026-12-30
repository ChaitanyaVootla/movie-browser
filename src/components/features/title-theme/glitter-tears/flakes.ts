/** Lays the flakes out: heaps on the letter tops, dust under them, and the tears' tracks. Pure. */
import { shelves, type Letters, type Track } from "./trace";

/** One flake at home: place (css px, letters' corner), size, tint 0..1, tilt of its face, and when it grows back (s). */
export interface Flake { x: number; y: number; size: number; tint: number; tiltX: number; tiltY: number; angle: number; when: number; track: number; at: number }

const gauss = (rng: () => number): number => (rng() + rng() + rng() - 1.5) / 0.75;
export function makeFlake(rng: () => number, size: number, x = 0, y = 0): Flake {
  // Mostly small, a few big chips; most lie nearly flat, so a light finds only some of them at a time.
  const big = rng();
  return { x, y, size: size * (big > 0.94 ? 2.3 + rng() * 0.9 : 1 + rng() * 0.95), tint: rng(), tiltX: gauss(rng) * 0.5, tiltY: gauss(rng) * 0.5, angle: rng() * 6.283, when: 0, track: -1, at: 0 };
}
export interface LayOptions { size: number; width: number; tops: ArrayLike<number>; letters: Letters; tracks: readonly Track[] }

export function layFlakes({ size, width, tops, letters, tracks }: LayOptions, rng: () => number): Flake[] {
  const out: Flake[] = [], unit = size * 1.12, shelf = shelves(tops, letters.scale, width);
  const inked = (x: number, y: number) => {
    const px = Math.round(x * letters.scale), py = Math.round(y * letters.scale);
    return px >= 0 && py >= 0 && px < letters.w && py < letters.h && letters.alpha[py * letters.w + px] > 110;
  };
  const wave = [rng() * 9, rng() * 9, rng() * 9];
  const heap = (x: number) => 0.55 + 0.3 * Math.sin(x * 0.13 + wave[0]) + 0.22 * Math.sin(x * 0.31 + wave[1]) + 0.12 * Math.sin(x * 0.9 + wave[2]);
  shelf.forEach(({ y, flat }, x) => {
    if (flat <= 0) return;
    const high = Math.max(0, heap(x)) * flat * 5.8 * size;
    for (let i = 0, n = (high * 1.35) / size + rng(); i < n; i++) {
      const k = rng() ** 1.35;
      out.push({ ...makeFlake(rng, unit, x + rng(), y + 1.6 * size - k * (high + 1.6 * size)), when: rng() * 0.5 });
    }
    // Dust that caught on the front of the letter, less and less further down.
    for (let i = 0, n = 4.6 * flat; i < n; i++) {
      const down = -Math.log(1 - rng() * 0.96) * 11 * size, fx = x + rng(), fy = y + down;
      if (inked(fx, fy)) out.push({ ...makeFlake(rng, unit * 0.9, fx, fy), when: 0.2 + (down / (40 * size)) * 0.6 + rng() * 0.3 });
    }
  });
  tracks.forEach(({ points, half, free }, track) => {
    const n = points.length;
    points.forEach((p, i) => {
      const k = i / n, hung = i > free ? (i - free) / Math.max(1, n - free) : 0;
      // Full at the head and at the drop, thin and broken between.
      const rough = 0.5 + 0.5 * Math.sin(i * 0.17 + track * 5.3) * Math.sin(i * 0.053 + track);
      const wide = half * (0.62 + 0.4 * rough + 0.6 * (1 - Math.min(1, i / (14 * size))) - 0.5 * hung + 1.35 * Math.max(0, 1 - (n - 1 - i) / (5.5 * size)) ** 0.6);
      const thick = 0.5 + 0.9 * rough * (1 - 0.35 * hung) + (n - i < 8 * size ? 0.8 : 0);
      for (let q = 0, m = (wide * 2 * thick * 0.84) / (size * size) + rng() - 0.35; q < m; q++) {
        const across = gauss(rng) * 0.62 * wide;
        out.push({ ...makeFlake(rng, unit, p.x + across, p.y + rng()), when: 0.45 + k * 1.5 + rng() * 0.12, track, at: i });
      }
    });
  });
  return out;
}
