import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group V: V for Vendetta, Blade Runner 2049, Black Swan. */
export const BATCH_15V: TitleLook[] = [
  {
    key: "movie:44214",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The poster's white and black as one plumage: real white feathers fill the empty side like a swan's wing, and black ones push up through them from below, where the texts lie. A stroke turns feathers over along its way, a click plucks one that sails down; on the third the black takes all of it and the title turns white, then the white comes back. The wing ends before her (black-feathers/black-feathers.ts, people outline): change the still only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/g0geLM1zXpLb9mpqKw1ePcA5bTJ.jpg", focal: { x: 0.5, y: 0.3 } },
      logo: { tmdbPath: "/rwnaQnLhCc8OrVBuCy2xDVYV8Ge.png", scale: 1.25 },
    },
    palette: {
      accent: { l: 0.9, c: 0.012, h: 290 },
      secondary: { l: 0.55, c: 0.2, h: 22 },
      base: { l: 0.09, c: 0.006, h: 285 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "black-feathers", slot: "overlay" },
    },
  },
  {
    key: "movie:752",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The mask, the rose, the red: thousands of black dominoes stand on a black floor in front of him. They are set like bricks, so one that is tipped always takes two with it, and the chain opens a red V by itself; the title's letters are part of the chain. The still is moved to the right and the field ends at his cloak (dominoes/dominoes.ts, people outline): change the still only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/4vU0t17acqu8eeV3KypxD5QUpyZ.jpg", focal: { x: 0.5, y: 0 } },
      logo: { tmdbPath: "/eU5LgDV25aMytJi35DOVgG53FOL.png", scale: 1.2 },
    },
    palette: {
      accent: { l: 0.62, c: 0.23, h: 25 },
      secondary: { l: 0.88, c: 0.03, h: 80 },
      base: { l: 0.09, c: 0.02, h: 20 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "dominoes", slot: "overlay" },
    },
  },
];
