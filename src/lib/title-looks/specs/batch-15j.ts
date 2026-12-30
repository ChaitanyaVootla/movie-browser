import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group J: Spider-Man: Into the Spider-Verse, Dunkirk, Bohemian Rhapsody. */
export const BATCH_15J: TitleLook[] = [
  {
    key: "movie:424694",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Bohemian Rhapsody: the still's own rig of red, blue and amber stage lamps goes on over the dark left side as a whole tilted wall of old lamps, each with its own filament that warms and cools; the title is a tin sign set with small bulbs in front of it (the page logo is hidden, the prop draws it). A stroke leaves a trail of white hot lamps, a click sends a wave of light, the second changes the coloured sheets, the third is answered by the wall. The grid follows the rig of this still, the bulbs are traced from this logo, and below 1440 px the prop moves the still up to 150 px to the right (stage-lamps/wall.ts, bulbs.ts): change still or logo only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/xcaSYLBhmDzJ6P14bcKe0KTh3QV.jpg", focal: { x: 0.6, y: 0.2 } },
      logo: { tmdbPath: "/tUE42dYyTkYeKzriiSSZt03OZpX.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.16, h: 75 },
      secondary: { l: 0.62, c: 0.2, h: 22 },
      base: { l: 0.1, c: 0.045, h: 265 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "stage-lamps", slot: "overlay" },
    },
  },
  {
    key: "movie:324857",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Into the Spider-Verse: the leap of faith, the city hanging upside down over him. That city goes on to the left as a comic page printed in four inks (our own towers, our own screen): the dots lie on rays round the point where the still's towers meet, so the page seems to fall. The plates slide out of register under the hand and spring back; the third go tears cyan, magenta and yellow apart, title included, and slams them together again. His outline, his left edge and the towers' far point are measured on this still (print-dots/print-dots.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/o1UKhrt254nLNqNkAwdNVVKJsfF.jpg", focal: { x: 0.5, y: 0.2 } },
      logo: { tmdbPath: "/hOSJGmh7FET9PdjlIuVTUUbi51S.png", scale: 1.2 },
    },
    palette: {
      accent: { l: 0.62, c: 0.23, h: 25 },
      secondary: { l: 0.78, c: 0.13, h: 225 },
      base: { l: 0.13, c: 0.04, h: 255 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "print-dots", slot: "overlay" },
    },
  },
];
