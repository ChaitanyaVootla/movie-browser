/**
 * Sixteen small hoarfrost crystals as pictures of ridges: single blades, pairs, and little stepped plates.
 * A ridge's birth (0 at the foot, 1 at the last tip) lets one picture grow and shrink.
 */
import { createRidges, type Ridges } from "./segments";

export const TILE = { w: 128, h: 256, across: 8, down: 2 } as const;
export const TILES = TILE.across * TILE.down;
export const KINDS = { blade: [0, 1, 2, 3, 4, 5], pair: [6, 7, 8, 9], plate: [10, 11, 12, 13, 14, 15] } as const;

const FOOT = 8;
const LONG = 236;
const WIDEST = TILE.w / 2 - 6;

/** All pictures into one sheet of ridges, in the sheet's pixels with y down. */
export function bladeSheet(rng: () => number): Ridges {
  const out = createRidges(1024);
  for (let tile = 0; tile < TILES; tile++) {
    const left = (tile % TILE.across) * TILE.w + TILE.w / 2;
    const foot = Math.floor(tile / TILE.across) * TILE.h + TILE.h - FOOT;
    /** A blade from the foot: it widens, keeps its width, and ends in a point that is not in the middle. */
    const blade = (x: number, lean: number, long: number, half: number) => {
      const steps = [[0, 0.55], [0.22, 1], [0.62, 0.92], [0.84, 0.6], [1, 0.06]] as const;
      for (let i = 0; i < steps.length - 1; i++) {
        const [[a, wa], [b, wb]] = [steps[i], steps[i + 1]];
        const at = (q: number): [number, number] => [Math.max(-WIDEST, Math.min(WIDEST, x + lean * q * long)), q * long];
        const [[x0, y0], [x1, y1]] = [at(a), at(b)];
        out.add(left + x0, foot - y0, left + x1, foot - y1, half * wa, half * wb, (a * long) / LONG, (b * long) / LONG);
      }
    };
    if (tile < 6) {
      blade(0, (rng() - 0.5) * 0.12, LONG, 17 + rng() * 9);
      // A step on its side, as they grow in layers.
      blade((rng() < 0.5 ? -1 : 1) * 14, 0, LONG * (0.4 + rng() * 0.25), 11);
    } else if (tile < 10) {
      blade(-8, -0.1 - rng() * 0.08, LONG * (0.7 + rng() * 0.2), 14 + rng() * 5);
      blade(8, 0.05 + rng() * 0.1, LONG, 15 + rng() * 6);
    } else {
      // A plate: columns side by side, each ending a little higher than the last.
      const n = 4 + Math.floor(rng() * 2);
      const way = rng() < 0.5 ? -1 : 1;
      for (let i = 0; i < n; i++) blade(way * (i - (n - 1) / 2) * 17, way * (i - (n - 1) / 2) * 0.035, LONG * (0.6 + (0.4 * i) / (n - 1)) * (0.92 + rng() * 0.08), 12.5);
    }
  }
  return out;
}
