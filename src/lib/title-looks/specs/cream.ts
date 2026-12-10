import type { TitleLook } from "../types";

export const CREAM: TitleLook[] = [
  {
    key: "movie:157336",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Interstellar: Cooper on the ice, and to his left the still opens onto space: Gargantua with its gold disk lensing a real starfield. Space is black; the gold is in the disk only. Plain white logo, light grain (70mm).",
    images: {
      // Owner's pick (Dec 10): the Endurance beside Gargantua's disk, deep space on the left.
      backdrop: { tmdbPath: "/pbrkL804c8yAv3zBZR4QPEafpAR.jpg", focal: { x: 0.62, y: 0.45 } },
      logo: { tmdbPath: "/7bvcepA2rYxDRSkHHIGv8Z2Q2iQ.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.15, h: 72 },
      secondary: { l: 0.78, c: 0.09, h: 230 },
      // Near-black, barely blue: space, not a brown haze.
      base: { l: 0.11, c: 0.012, h: 260 },
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.5 },
      // Fewer, fainter stars so the live sky matches the still's own sparse field.
      skin: { id: "black-hole", params: { stars: 0.45 } },
    },
  },
];
