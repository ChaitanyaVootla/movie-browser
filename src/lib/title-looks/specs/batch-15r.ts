import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group R: The Departed, X-Men: Days of Future Past, Gravity. */
export const BATCH_15R: TitleLook[] = [
  {
    key: "movie:1422",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Two men, each on the wrong side, and a wall between them: the still's grey room goes on to the left as a police interview room's one-way mirror. Where our side is light it is a mirror and the title stands white on it; where the hand brings light behind the pane the mirror gives way to the red room on the other side and the title turns red. Our own room: a table, two chairs, a lamp; nobody in it. The pane and its post are fitted to this still (one-way-glass/one-way-glass.ts): change the still only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/347B6bIPWTUneNwcoJGnYpMC36M.jpg", focal: { x: 0.6, y: 0.2 } },
      logo: { tmdbPath: "/hgwPIc6SntSABkOcVby7inDKRSw.png", scale: 1.1 },
    },
    palette: {
      accent: { l: 0.66, c: 0.21, h: 27 },
      secondary: { l: 0.86, c: 0.04, h: 95 },
      base: { l: 0.1, c: 0.01, h: 120 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "one-way-glass", slot: "overlay" },
    },
  },
  {
    key: "movie:127585",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The kitchen where time stands still: the still is full of water that hangs in the air. One great splash of our own grows out of its spray to the left round the title and hangs there, every drop a lens with the picture upside down in it. The hand walks round it and pushes drops aside; the second click lets time run for a moment and takes it back, the third lets everything fall and then runs time backwards until the splash hangs again. Splash and people are fitted to this still (still-water/splash.ts): change the still only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/8p0l3xRpVH3CHm6LKoXZdFlWaAm.jpg", focal: { x: 0.45, y: 0.4 } },
      logo: { tmdbPath: "/2hwCRQT0IyM6dAyiF1LG5o7uKG5.png", scale: 1.1 },
    },
    palette: {
      accent: { l: 0.82, c: 0.06, h: 215 },
      secondary: { l: 0.76, c: 0.14, h: 72 },
      base: { l: 0.12, c: 0.02, h: 225 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "still-water", slot: "overlay" },
    },
  },
];
