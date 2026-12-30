import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group W: Pirates of the Caribbean: At World's End, Reservoir Dogs, The Falcon and the Winter Soldier. */
export const BATCH_15W: TitleLook[] = [
  {
    key: "movie:500",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Their names are colours: the still's four coloured shadows (pink, yellow, blue, orange), with brown and white on the outer sides, run down the black wall as six thick wet paints. The letters are cut out of them down to the wall, and each letter of the big word stands in one paint. A stroke draws the paints into each other, a click throws one more on, the third pours all six down on both sides of the men, who are never covered. On narrower pages the prop moves the page's own still to the right so that the men stand clear of the title (six-paints/still-shift.ts); the letter gaps are measured on this logo (six-paints/six-paints.ts).",
    images: {
      backdrop: { tmdbPath: "/aEqbFDt6dYL0PU9R87DI6JIvqIP.jpg", focal: { x: 0.4, y: 0.3 } },
      logo: { tmdbPath: "/gBtwDC7oE4R4TbkUJpEWlBsxwOm.png" },
    },
    palette: {
      accent: { l: 0.72, c: 0.17, h: 55 },
      secondary: { l: 0.7, c: 0.18, h: 355 },
      base: { l: 0.08, c: 0, h: 0 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "six-paints", slot: "overlay" },
    },
  },
];
