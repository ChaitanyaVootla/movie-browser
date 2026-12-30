import type { TitleLook } from "../types";

/** Ranks 201 to 250, one hand-made prop each (Dec 26 2026), row K: Cars, How I Met Your Mother, Toy Story 2. */
export const BATCH_16K: TitleLook[] = [
  {
    key: "movie:920",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Cars: the desert road, and in the foreground a big old fender of our own in the same candy red as he is, with the road's dust on it and the title as its chrome script. Coat and chrome mirror the still's own sky and rocks. By itself somebody drives by: the lamps slide over the paint, dust comes after. Drag wipes the dust to a wet shine, a click is a splash whose beads run down, and the third is evening: the neon of a main road slides over the paint, one sign after the other, then it is day again. Where he stands is measured on this still (candy-paint.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/sOLgkBKf1gjMRc4yXxM5aciXdfr.jpg", focal: { x: 0.6, y: 0.5 } },
      logo: { tmdbPath: "/reOEN5AnKEdIOBLrAJ87f4WpNtB.png", scale: 1.3 },
    },
    palette: {
      accent: { l: 0.68, c: 0.17, h: 45 },
      secondary: { l: 0.6, c: 0.2, h: 27 },
      base: { l: 0.12, c: 0.03, h: 28 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "candy-paint" },
    },
  },
  {
    key: "movie:863",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Toy Story 2. Somebody who knows the film sees at once why this is here, because the big steel spring toy walks by itself over the title in the child's room. The still's wallpaper with its stars and the shiny boards go on into the dark side, late sun falls through a window onto the wall behind the title. The spring (own design, a real mesh of flat steel wire with 44 turns) stands as an arch on two letters, throws its striped shadow on wall and letters, and walks end over end to the next. The hand pulls it apart and lets go; click 1 one step towards the hand, click 2 three quick ones. Click 3: it shoots out to its whole length once round the title, wound behind and before the letters, rings, the sun goes and the stars on the wallpaper glow; then it gathers itself. On tablets the toys step aside to the right.",
    images: {
      backdrop: { tmdbPath: "/tPK1kSevALeVGPfDFv1pwyHnoJ9.jpg", focal: { x: 0.5, y: 0.5 } },
      logo: { tmdbPath: "/1Xx3i3odOXLnLUj9WmBQiTJW6vQ.png", scale: 1.4 },
    },
    palette: {
      accent: { l: 0.86, c: 0.17, h: 98 },
      secondary: { l: 0.56, c: 0.2, h: 27 },
      base: { l: 0.15, c: 0.03, h: 245 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "stair-spring" },
    },
  },
];
