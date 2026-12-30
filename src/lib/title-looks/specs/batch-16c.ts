import type { TitleLook } from "../types";

/** Ranks 201 to 250, one hand-made prop each (Dec 26 2026), row C: Kill Bill: Vol. 2, Spider-Man 3, How to Train Your Dragon. */
export const BATCH_16C: TitleLook[] = [
  {
    key: "movie:393",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Kill Bill: Vol. 2: she is buried alive and digs herself out. The bride with the sword in the low sun; the wall behind her goes on as packed, dry Texan earth with roots and stones, and the yellow title is buried in it. Somebody knocks from inside.",
    images: {
      backdrop: { tmdbPath: "/k1aoe8vcQV2WAboKxgy0s44Vrfb.jpg", focal: { x: 0.7, y: 0.4 } },
      logo: { tmdbPath: "/oWnoYWltTGSfTcUZrXYHwJ3Fl9j.png", scale: 1.3 },
    },
    palette: {
      accent: { l: 0.86, c: 0.17, h: 95 },
      secondary: { l: 0.6, c: 0.13, h: 55 },
      base: { l: 0.13, c: 0.025, h: 55 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "grave-earth" },
    },
  },
  {
    key: "movie:559",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Spider-Man 3: a man who falls to grains and builds himself again. The red suit and its black reflection in the wet window; on the dark side the title stands as sculpted sand, crumbles in the wind and pulls itself together.",
    images: {
      backdrop: { tmdbPath: "/7RuIBRl1nCsYMyh84NmU7HJ3EKb.jpg", focal: { x: 0.7, y: 0.5 } },
      logo: { tmdbPath: "/2qYEAMvFqhDBpqMj2DHcTEv6yt3.png", scale: 1.4 },
    },
    palette: {
      accent: { l: 0.78, c: 0.08, h: 75 },
      secondary: { l: 0.58, c: 0.2, h: 25 },
      base: { l: 0.12, c: 0.008, h: 250 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "living-sand" },
    },
  },
  {
    key: "movie:10191",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "How to Train Your Dragon: they first understand each other by drawing in the dirt. The hand and the nose in blue starlight; the title is drawn into the same dark ground, and somebody one does not see draws with you.",
    images: {
      backdrop: { tmdbPath: "/25pgiBaB0wjtrqLbckOKFYIwnz1.jpg", focal: { x: 0.6, y: 0.4 } },
      logo: { tmdbPath: "/bDwVyCDxtr1ZAyuOYrGAwTPra8w.png", scale: 1.4 },
    },
    palette: {
      accent: { l: 0.84, c: 0.07, h: 200 },
      secondary: { l: 0.62, c: 0.15, h: 258 },
      base: { l: 0.13, c: 0.045, h: 265 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "stick-lines" },
    },
  },
];
