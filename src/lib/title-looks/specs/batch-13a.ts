import type { TitleLook } from "../types";

/** Dec 10 batch 13a: new custom-prop titles (owned by one Fable builder). */
export const BATCH_13A: TitleLook[] = [
  {
    key: "movie:771",
    version: 1,
    frozenAt: "2026-12-10",
    tier: "top",
    notes:
      "Home Alone: Kevin armed with two hair dryers on the right, the house behind him, open winter sky on the left. Title-card yellow accent, Christmas red secondary, a dark step of the snow-blue sky as the ground. The one living thing is his trap: a dripping paint can on a rope from the top of the hero, swaying; a click lets it go for one big swing. Nothing else.",
    images: {
      // Kevin right of centre (face at 0.70, 0.30), pale empty sky on the left for the rope and the can.
      // Runner-up /bCFhGBYSLFSVdZmBZ6sENhMmi2Z.jpg (with the burglars: busier left).
      backdrop: { tmdbPath: "/uEQKOFpVybov18UDgKYGjGsj9e9.jpg", focal: { x: 0.72, y: 0.18 } },
      logo: { tmdbPath: "/iBtfiGQXX1p52i2jzsYixKxZEyF.png" },
    },
    palette: {
      accent: { l: 0.88, c: 0.17, h: 98 },
      secondary: { l: 0.58, c: 0.22, h: 27 },
      base: { l: 0.16, c: 0.04, h: 250 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "paint-can", params: { faceX: 0.7, faceY: 0.3, faceR: 0.085 } },
    },
  },
  {
    key: "movie:329",
    version: 1,
    frozenAt: "2026-12-10",
    tier: "top",
    notes:
      "Jurassic Park: the T. rex out of the paddock in the rain on the right, the dark fence line on the left. Amber accent, the logo's red secondary, a blue-black rain ground. The one living thing is where it all began: a rough amber stone beside the logo, dark until a light passes behind it and shows the mosquito inside. Nothing else (no rain layer: the stone is the look).",
    images: {
      // T. rex far right (head at 0.82, 0.42), the tour car low centre, dark rain and fence on the left.
      // Runner-up /4SyDTF02R5BepqSdQmOaNCHObzF.jpg (3840 wide, tighter: the rex sits nearer the centre).
      backdrop: { tmdbPath: "/4h7NlPXThTOocpIYY4MB3dN0aWx.jpg", focal: { x: 0.78, y: 0.3 } },
      logo: { tmdbPath: "/7mk6WxEiJq5rd2m69nKptREhgu8.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.15, h: 75 },
      secondary: { l: 0.58, c: 0.2, h: 28 },
      base: { l: 0.12, c: 0.025, h: 240 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "amber" },
    },
  },
];
