// Batch 07: Crime and drama classics
import type { TitleLook } from "../types";

export const BATCH_07: TitleLook[] = [
  {
    key: "movie:680",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Pulp Fiction: Vincent and Jules, guns up, pointing left straight at the title. Title-card yellow accent, pulp red secondary. In front of them, big and low on a dark table, lies an old leather case that never quite shuts: a line of gold burns along its rim. Now and then it opens a finger's width by itself; drag the lid to any angle and the light climbs over the letters, the wall and the two men with it, as light only. Clicks: the latches fly up; it slams itself and opens again; the third time the light presses out through every needle hole while the case lifts and turns. We never see what is inside.",
    images: {
      // Vincent and Jules right of centre, guns pointing left at the title.
      backdrop: { tmdbPath: "/suaEOtk1N1sgg2MTM7oZd2cfVp3.jpg", focal: { x: 0.58, y: 0.35 } },
      logo: { tmdbPath: "/oU7zwos6WQC69G18eD5FkoUf9hS.png" },
    },
    palette: {
      accent: { l: 0.86, c: 0.16, h: 95 },
      secondary: { l: 0.6, c: 0.21, h: 27 },
      base: { l: 0.13, c: 0.02, h: 80 },
    },
    layers: {
      // Thin warm smoke was tried and removed (render Dec 9): it showed as grey puffs low by
      // the Watch row, not haze in the doorway light. With the prop: no air, light or grain.
      air: [],
      light: null,
      film: null,
      skin: { id: "briefcase" },
    },
  },
  {
    key: "movie:13",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Forrest Gump: Forrest on his bench in the Savannah park, cream suit, blue checks, old trees behind; the still moves aside so that the place beside him is free. There, on the same bench, lies the box of chocolates he offers to whoever sits down: white card, sky-blue satin, twelve chocolates in pleated papers, in the light that falls through the trees. Take one and break it: something else is inside every time. His shirt's blue accent, the suit's cream secondary, the dark green of the trees as the ground.",
    images: {
      // The film's own bench; its empty left half runs under the title.
      backdrop: { tmdbPath: "/esIkb7Wkfk016ZNpqX24w0gbgkb.jpg", focal: { x: 0.42, y: 0.25 } },
      logo: { tmdbPath: "/as10mpHSWebQVXwMbwQfWYfR27F.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.09, h: 235 },
      secondary: { l: 0.9, c: 0.03, h: 80 },
      base: { l: 0.15, c: 0.025, h: 150 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "chocolate-box" },
    },
  },
];
