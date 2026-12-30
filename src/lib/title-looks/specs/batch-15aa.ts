import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group AA: Demon Slayer: Kimetsu no Yaiba, The Last of Us, House of the Dragon. */
export const BATCH_15AA: TitleLook[] = [
  {
    key: "series:94997",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "House of the Dragon: she stands small and red in front of the huge golden head. The prop is ours, no creature: thick scales of dark slate run out of the picture's own hide into the dark side, giant at the left, small towards him, all laid in rings around the head. They breathe: a wave lifts them and shows the fire they lie on. The hand ruffles them, a second click breaks some out, the third is one deep breath. The ring's centre and her place are measured on this still (slate-scales/slate.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/vXpeJJs1z8OKC88CNJX9O9QOhtr.jpg", focal: { x: 0.65, y: 0.25 } },
      logo: { tmdbPath: "/sWW8VURTOT0yVLS6Jlxw6BQQUSZ.png" },
    },
    palette: {
      accent: { l: 0.77, c: 0.13, h: 72 },
      secondary: { l: 0.55, c: 0.19, h: 30 },
      base: { l: 0.1, c: 0.018, h: 70 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "slate-scales" },
    },
  },
  {
    key: "series:85937",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Demon Slayer: the four of them, and behind the blade the water the show paints in the air. The prop carries that water on: one great wave of our own, drawn like an old woodblock print (foam fingers, layers of blue, dark outlines) but thick, turning and lit, sweeps round the title. It follows the hand. The people and the still's own water are measured on this still (brush-water/water.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/7e9maFsRJanwrR7YFgn6rEmudiX.jpg", focal: { x: 0.7, y: 0.1 } },
      logo: { tmdbPath: "/mrhydE7gus0t83Or2ouRIYjIveY.png", scale: 1.2 },
    },
    palette: {
      accent: { l: 0.72, c: 0.13, h: 245 },
      secondary: { l: 0.72, c: 0.15, h: 162 },
      base: { l: 0.12, c: 0.025, h: 258 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "brush-water" },
    },
  },
];
