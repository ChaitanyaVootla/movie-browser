// Batch 04: MCU II (Guardians, Thor, Black Panther, Doctor Strange, Ant-Man, Spider-Man MCU, Loki, WandaVision)
import type { TitleLook } from "../types";

export const BATCH_04: TitleLook[] = [
  {
    key: "movie:118340",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Guardians of the Galaxy: the five on the right against the blue nebula, black space on the left. Star-Lord orange accent, nebula blue secondary. Its prop (Quill's mixtape) is not built yet: until then nothing but the still, which has its own stars.",
    images: {
      // The five on the right, black space on the left for the gold title.
      backdrop: { tmdbPath: "/7O8ZDkC0pZNLIuux2w2WCUE6hLD.jpg", focal: { x: 0.66, y: 0.3 } },
      logo: { tmdbPath: "/qXUQy7begZiYrX2NpHDdqlYjchS.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.15, h: 60 },
      secondary: { l: 0.74, c: 0.12, h: 245 },
      base: { l: 0.11, c: 0.02, h: 255 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "mixtape" },
    },
  },
];
