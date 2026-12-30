import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group U: Despicable Me, Toy Story 3, Star Wars: Episode I - The Phantom Menace. */
export const BATCH_15U: TitleLook[] = [
  {
    key: "movie:20352",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Gru before the full moon, and in the same night, on a dark polished floor, the title as big clear yellow jelly: the moon shines through it and throws its light before the letters. A slap runs through all of them as a wave, the hand pulls them along, the second click makes them jump and land, the third shakes them into small cubes that flow together again. The logo stays at 1.15 so that it fits the low hero at 1024 px; the jelly itself is drawn up to a quarter larger where there is room (yellow-jelly/yellow-jelly.ts), and at tablet width, where the title stands on Gru, only the letters are drawn.",
    images: {
      backdrop: { tmdbPath: "/oCFBzoJTke5NoyzK0E2EoBC52l6.jpg", focal: { x: 0.6, y: 0.3 } },
      logo: { tmdbPath: "/ifdpF1fpr1gW0M29xTnEgGzEi87.png", scale: 1.15 },
    },
    palette: {
      accent: { l: 0.87, c: 0.17, h: 95 },
      secondary: { l: 0.75, c: 0.1, h: 245 },
      base: { l: 0.14, c: 0.05, h: 262 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "yellow-jelly", slot: "overlay" },
    },
  },
  {
    key: "movie:1893",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "His painted face fills the picture, and the one thing everybody remembers with it is the blade with two ends. So it hangs over the title: a long hilt of our own design with a red blade at each end, before the hall's steel wall, which goes on from the picture and takes its light. It turns through the room by itself, cuts the wall where the hand leads it, strikes with one end and then the other, and at the third click becomes a wheel of light behind the letters. The man's outline and head are fitted to this still (red-blade/staff.ts, red-blade.ts): a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/9YCTvqzELOKyVwgTFnVI5JQGLuv.jpg", focal: { x: 0.5, y: 0.4 } },
      logo: { tmdbPath: "/ixpUM1tb5Agndhaz5Fh8MFUiul7.png" },
    },
    palette: {
      accent: { l: 0.66, c: 0.22, h: 27 },
      secondary: { l: 0.7, c: 0.05, h: 265 },
      base: { l: 0.12, c: 0.02, h: 270 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "red-blade", slot: "overlay" },
    },
  },
  {
    key: "movie:10193",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Toy Story 3: the toys on the porch, looking after the boy who has just given them away. The porch goes on to the left and the title stands in the same row, nine worn letter blocks with real weight: they are lifted, thrown and swept off, and as soon as nobody touches them they get up and jump home by themselves. Second click: a wave of somersaults. Third: all of them fly up and land as SO LONG with a heart, for a breath and a half.",
    images: {
      backdrop: { tmdbPath: "/zz1mS1itLl43k6CCf9SQOU0a1Z0.jpg", focal: { x: 0.5, y: 0.5 } },
      logo: { tmdbPath: "/70Ke3UzRtSyUEVlP0txAIMar8zq.png" },
    },
    palette: {
      accent: { l: 0.83, c: 0.16, h: 88 },
      secondary: { l: 0.6, c: 0.18, h: 258 },
      base: { l: 0.14, c: 0.03, h: 62 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "wooden-blocks", slot: "overlay" },
    },
  },
];
