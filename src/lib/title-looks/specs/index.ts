import type { TitleLook } from "../types";

export const SPECS: TitleLook[] = [
  {
    key: "movie:157336",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Interstellar: the accretion disk's gold, farmhouse dust in window light, a slow black hole behind the title.",
    images: { backdrop: null, logo: null },
    palette: {
      accent: { l: 0.82, c: 0.15, h: 72 },
      secondary: { l: 0.78, c: 0.09, h: 230 },
      base: null,
    },
    layers: {
      air: [{ kind: "dust" }],
      light: { kind: "god-rays" },
      film: { kind: "grain" },
      skin: { id: "black-hole" },
    },
  },
];
