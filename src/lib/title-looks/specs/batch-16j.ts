import type { TitleLook } from "../types";

/** Ranks 201 to 250, one hand-made prop each (Dec 26 2026), row J: The Hateful Eight, Sherlock Holmes, Jumanji: Welcome to the Jungle. */
export const BATCH_16J: TitleLook[] = [
  {
    key: "movie:353486",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Jumanji: Welcome to the Jungle: you hear the drums. A huge old hide drum stands in the still's torchlight with the title on its skin; it beats by itself far away, the hand plays it, the title and all that lies on it hop, and at the third blow something enormous runs past and vines shoot over the title.",
    images: {
      backdrop: { tmdbPath: "/f40YfcL0acc05y6ER6LbnIItgw5.jpg", focal: { x: 0.62, y: 0.2 } },
      logo: { tmdbPath: "/A5R94rW4L9HUruWbw3ra5xFQaKB.png", scale: 1.3 },
    },
    palette: { accent: { l: 0.74, c: 0.16, h: 65 }, secondary: { l: 0.62, c: 0.09, h: 135 }, base: { l: 0.12, c: 0.014, h: 90 } },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "jungle-drums" },
    },
  },
];
