import type { TitleLook } from "../types";

/** Top 100, one hand-made prop each (Dec 24 2026), group L. */
export const BATCH_14L: TitleLook[] = [
  {
    key: "series:119051",
    version: 2,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Wednesday: under her black umbrella in the purple storm. Pale violet accent on the storm's purple ground; the still's rain carries on hard beside the title (stage zone). Black ink of our own with a will stands in the white letters: wet gloss with a violet rim, it climbs, hangs from the serifs, reaches for the pointer and can be drawn through the air. A struck letter throws its ink; the third time all of it writes one flourish and rains upwards. None of it touches her; far lightning is a glow on the left.",
    images: {
      // Wednesday and her umbrella right of centre; storm cloud and Nevermore spires on the left.
      backdrop: { tmdbPath: "/boR3zZPyrO2DzSdsLQO0MqKgdLX.jpg", focal: { x: 0.62, y: 0.4 } },
      logo: { tmdbPath: "/tfFLrJbiv64mo8PANcTSI2kuhM8.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.08, h: 295 },
      secondary: { l: 0.7, c: 0.1, h: 260 },
      base: null,
    },
    layers: {
      air: [{ kind: "rain", intensity: 1.3, density: 1.3, zone: "stage", seed: 119051 }],
      light: null,
      film: null,
      skin: { id: "living-ink" },
    },
  },
  {
    key: "series:75006",
    version: 2,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "The Umbrella Academy: the siblings in a cold yard with long shadows. Academy-blazer crimson accent on a rain-slate ground. A worn black umbrella with one bent rib stands open beside the title; the downpour is the prop's own, so it is dry underneath.",
    images: {
      // The seven outdoors in cool light, right of centre. No umbrella in the still: ours is the only one.
      backdrop: { tmdbPath: "/1dD9uPAsYMsnx6hZ1HHBFsBCvic.jpg", focal: { x: 0.8, y: 0.4 } },
      logo: { tmdbPath: "/w1q14sj3wqwIqH2cqLvJLm0DVd5.png" },
    },
    palette: {
      accent: { l: 0.72, c: 0.15, h: 20 },
      secondary: { l: 0.74, c: 0.05, h: 240 },
      base: { l: 0.155, c: 0.025, h: 250 },
    },
    layers: {
      air: [], // the downpour is the prop's own, so it can be dry under the cloth
      light: null,
      film: null,
      skin: { id: "umbrella" },
    },
  },
  {
    key: "series:63174",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Lucifer: two dark faces against a red room. Great bone-white wings, singed at the very tips, folded behind the gold title with the long flight feathers crossing below it; a click spreads them. Low warm club haze, no embers.",
    images: {
      // Two faces right of centre in red light; the left is almost black. No wings in the still.
      backdrop: { tmdbPath: "/owMWF0qLlzJteHvP4WkGJqTpOIs.jpg", focal: { x: 0.7, y: 0.4 } },
      logo: { tmdbPath: "/vI2mH4P2qiaRD9cxPSBWyU7PawL.png" },
    },
    palette: {
      accent: { l: 0.68, c: 0.18, h: 27 },
      secondary: { l: 0.79, c: 0.1, h: 75 },
      base: { l: 0.12, c: 0.03, h: 22 },
    },
    layers: {
      air: [{ kind: "smoke", intensity: 0.6, density: 0.8, color: "warm", zone: "stage", seed: 63174 }],
      light: null,
      film: null,
      skin: { id: "devil-wings" },
    },
  },
];
