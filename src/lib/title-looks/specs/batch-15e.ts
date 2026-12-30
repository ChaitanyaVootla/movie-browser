import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group E: The Incredibles, The Amazing Spider-Man, Ratatouille. */
export const BATCH_15E: TitleLook[] = [
  {
    key: "movie:9806",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Incredibles: the four of them ready at the edge of the jungle. The prop is the title itself: every letter a heavy piece of white rubber that stands on the still's own red earth, which goes on under the title. Pull one and it stretches, thins and snaps back into its neighbours; a click sends a dent through the whole word; seeds and drops from the trees bounce off it. The letters are cut from this logo and the ground is measured on this still (elastic/stage.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/lxwzY9vNwjDgxWKt3zZ6zcU6rEJ.jpg", focal: { x: 0.62, y: 0.6 } },
      logo: { tmdbPath: "/3HPRaJU7yuBsG13wFrW3Znxo5R0.png" },
    },
    palette: {
      accent: { l: 0.63, c: 0.21, h: 29 },
      secondary: { l: 0.62, c: 0.1, h: 48 },
      base: { l: 0.115, c: 0.018, h: 130 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "elastic" },
    },
  },
  {
    key: "movie:1930",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Amazing Spider-Man: he drops through the night, the lit city far below. The prop is height: the letters are the flat roofs of towers seen straight from above, their lit fronts fall away in true perspective to a street with slow traffic. The pointer leans you over the edge, a click puts a tower's lights out floor by floor, the third go lets clouds fill the streets. The letters' outlines come from this logo (letter-towers/outline.ts), the city's light and colour from this still.",
    images: {
      backdrop: { tmdbPath: "/pYVpGk7U7brMCny0SxJUvTyPHmi.jpg", focal: { x: 0.64, y: 0.4 } },
      logo: { tmdbPath: "/fyR4avS6RGAFgHHlIXJG6HR2qz1.png", scale: 1.15 },
    },
    palette: {
      accent: { l: 0.78, c: 0.08, h: 225 },
      secondary: { l: 0.74, c: 0.12, h: 62 },
      base: { l: 0.11, c: 0.022, h: 232 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "letter-towers" },
    },
  },
  {
    key: "movie:2062",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Ratatouille: supper over the roofs of Paris. The small one on the open hand and the city at dusk behind them; in front, at an open window, the edge of an old wooden worktop with the title standing on it and, beside the last letter, a heavy old copper pan of our own on a small blue gas flame, with slices of courgette, aubergine, tomato and yellow pepper that can be tossed and caught.",
    images: {
      backdrop: { tmdbPath: "/zeoaHdXRDd5IoUiMVsNhwTZm78B.jpg", focal: { x: 0.8, y: 0.35 } },
      logo: { tmdbPath: "/5rOOsVxvoBgeFqneF65rGTog90H.png" },
    },
    palette: {
      accent: { l: 0.74, c: 0.13, h: 52 },
      secondary: { l: 0.62, c: 0.11, h: 285 },
      base: { l: 0.13, c: 0.028, h: 290 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "copper-pan" },
    },
  },
];
