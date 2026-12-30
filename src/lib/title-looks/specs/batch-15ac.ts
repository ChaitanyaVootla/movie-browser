import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group AC: Sherlock, Black Mirror, Arrow. */
export const BATCH_15AC: TitleLook[] = [
  {
    key: "series:19885",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Both men in the ruined flat, the yellow face still on the old wallpaper. That wallpaper goes on to the left (it repeats, so it is taken from the photo itself) and the title is painted on it. A heavy magnifying glass of brass and dark wood lies there and really bends title and picture; under it stand things nobody sees otherwise: finger prints, the visitor's own among them, red thread, three scrawls every fan knows. The second click sends out the ring of a forensic lamp, on the third the glass runs along the title and everything it has passed stays, tied together by the thread, until it is gone again. Repeat of the paper, yellow face and people are measured on this still (magnifier/glass.glsl.ts, magnifier.ts): change it only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/fqPIrIatL7teNAgUKeyiI0sy0md.jpg", focal: { x: 0.5, y: 0.2 } },
      logo: { tmdbPath: "/kLNgQIfRHlhUbnBxyeqVmApOyqM.png", scale: 1.25 },
    },
    palette: {
      accent: { l: 0.82, c: 0.13, h: 88 },
      secondary: { l: 0.62, c: 0.07, h: 200 },
      base: { l: 0.1, c: 0.022, h: 215 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "magnifier", slot: "overlay" },
    },
  },
];
