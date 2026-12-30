import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group Q: Memento, Eternal Sunshine of the Spotless Mind, Rogue One: A Star Wars Story. */
export const BATCH_15Q: TitleLook[] = [
  {
    key: "movie:38",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Joel and Clementine on their backs on the frozen river. The prop is that ice going on to the left: the picture's snow ends, the ice below is clear and deep, the picture's own cracks run on through it with their white planes hanging down into the dark, and the title lies frozen in it, warm as a sun. The hand cracks it, a breath slides under it as silver air, the third go blows everything spotless white until the title melts its way back. Cracks and people are measured on this still (lake-ice/ice.glsl.ts, lake-ice.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/bViUQBHLCoy8RI162oOIXjzCoZj.jpg", focal: { x: 0.6, y: 0.2 } },
      logo: { tmdbPath: "/l9I2I6lt9kCDZPSZHvLIGu7HlG4.png", scale: 1.2 },
    },
    palette: {
      accent: { l: 0.77, c: 0.14, h: 58 },
      secondary: { l: 0.72, c: 0.1, h: 232 },
      base: { l: 0.13, c: 0.035, h: 235 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "lake-ice", slot: "overlay" },
    },
  },
];
