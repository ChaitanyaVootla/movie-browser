/**
 * The ink lives in the logo's own pixels ("units"): x 0..500, y 0..129 with y down, whatever size the
 * title is shown at. The climb map carries a border of PAD units round the letters.
 */
export const LOGO = { w: 500, h: 129 } as const;
export const PAD = 16;
export const GRID = { w: LOGO.w + PAD * 2, h: LOGO.h + PAD * 2 } as const;
/** How high the ink stands is kept per column of the title. */
export const BINS = 64;
/** The letters' baseline; a few points reach below it. */
export const FOOT = 109;

export interface Vec {
  x: number;
  y: number;
}
/** The part of the unit plane the canvas shows. */
export interface Bounds {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const easeIn = (t: number) => t * t * t;

/** The letters' lowest points, where a drop always hangs: [x, y, radius]. */
export const POINTS: readonly (readonly [x: number, y: number, r: number])[] = [
  [66, 126, 5.4],
  [248, 125, 7.4],
  [457, 126, 6],
];
/** Upper serifs a drop can gather at: the way of its wet run down the letter, ending at the point it hangs from. */
export const SERIFS: readonly (readonly [Vec, Vec, Vec])[] = [
  [{ x: 85.5, y: 37 }, { x: 82, y: 50 }, { x: 83, y: 62.5 }],
  [{ x: 110, y: 15 }, { x: 126, y: 15 }, { x: 127.4, y: 29 }],
  [{ x: 185, y: 36 }, { x: 188, y: 50 }, { x: 191.5, y: 62.5 }],
  [{ x: 275, y: 15 }, { x: 291, y: 15 }, { x: 292.6, y: 30 }],
  [{ x: 319, y: 15.5 }, { x: 336, y: 13 }, { x: 333, y: 34 }],
  [{ x: 390, y: 36 }, { x: 393, y: 50 }, { x: 396.5, y: 62.5 }],
  [{ x: 489.5, y: 34 }, { x: 485, y: 48 }, { x: 485, y: 61 }],
];
