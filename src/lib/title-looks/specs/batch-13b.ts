import type { TitleLook } from "../types";

/** Dec 10 batch 13b: new custom-prop titles (owned by one Fable builder). */
export const BATCH_13B: TitleLook[] = [
  {
    key: "movie:10681",
    version: 1,
    frozenAt: "2026-12-10",
    tier: "top",
    notes:
      "WALL·E: the little robot on his trash hill at dusk, set right, with the violet sky open on the left and no painted plant. Seedling green accent, his rust-orange secondary, the dusk's violet-black as the ground. The one living thing is the seedling in the old boot standing on the logo: its leaves turn to the pointer as if it were the sun, a click puts out one more leaf. Nothing else in the air.",
    images: {
      // WALL·E on the trash heap right of centre under a dusk sky; runner-up /qxSArjpoHUOIzP5ha3EHvWbPCdY.jpg.
      backdrop: { tmdbPath: "/ai2FicMUxLCurVkjtYdSvVDWRmS.jpg", focal: { x: 0.68, y: 0.35 } },
      logo: { tmdbPath: "/rgD6xUFYfQqfI28ZbqtvDPRwzck.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.15, h: 138 },
      secondary: { l: 0.74, c: 0.14, h: 55 },
      base: { l: 0.15, c: 0.035, h: 295 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "seedling" },
    },
  },
];
