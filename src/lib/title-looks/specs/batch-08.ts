// Batch 08: Animation (Up, Spirited Away)
import type { TitleLook } from "../types";

export const BATCH_08: TitleLook[] = [
  {
    key: "movie:14160",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Up: Carl and Russell close up, the sky behind them. Balloon red-orange accent, sky blue secondary. A bunch of balloons is tied to the title as if the logo were the house: it pulls up, sways, can be tugged and popped. The still has no balloons in it, so the prop carries the look alone. Digital animation, no grain.",
    images: {
      // Carl and Russell on the right, no balloons in the frame. Runner-up /hD8SaM0c8u8MmBjnSBjjpFVujVB.jpg
      // (Carl hauling on the hose; but Russell stands at x 0.2, under the title).
      backdrop: { tmdbPath: "/qLm3bhVuLOp75eM4nqNADWYRH51.jpg", focal: { x: 0.66, y: 0.3 } },
      // At 1.0 the tilted wordmark filled y 0.28-0.61 and left no sky above it for the balloon bunch.
      logo: { tmdbPath: "/xi23eSwoibr5XeuZWBkTIBcA8O2.png", scale: 0.8 },
    },
    palette: {
      accent: { l: 0.72, c: 0.19, h: 35 },
      secondary: { l: 0.8, c: 0.1, h: 235 },
      base: { l: 0.15, c: 0.02, h: 250 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "balloons" },
    },
  },
  {
    key: "movie:129",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Spirited Away: Chihiro at night, the red lanterns of the spirit town behind her. Lantern red accent, bathhouse jade secondary over the night's blue-black. The boiler room's soot sprites live on the title's letters, carrying coal and hiding from the pointer; they carry the look alone. Hand-drawn animation, no grain.",
    images: {
      // Chihiro on the right against the night, lanterns behind her; black above and to the left.
      // Runner-up /6oaL4DP75yABrd5EbC4H2zq5ghc.jpg (the same moment, more of the lit street on the left).
      backdrop: { tmdbPath: "/zSWkLXXj26IQ3pFDH1rnXDQZxAu.jpg", focal: { x: 0.62, y: 0.4 } },
      // White, two lines. Runner-up /AlqwthV5hKUL0ZWQXF7kJl8yw2I.png (one line, very wide).
      logo: { tmdbPath: "/AqxGz8xuldLJATDlQxJ1XLIBAc9.png" },
    },
    palette: {
      accent: { l: 0.66, c: 0.2, h: 28 },
      secondary: { l: 0.78, c: 0.09, h: 170 },
      base: { l: 0.1, c: 0.015, h: 270 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "soot-sprites" },
    },
  },
  {
    key: "movie:150540",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Inside Out: the five emotions grouped on deep blue. Joy yellow accent, Sadness blue secondary; its prop is the memory orbs rolling on the title.",
    images: {
      // The five emotions right of centre, empty dark left. Runner-up /jJKZaTBNenlFclQyjrnvzkRmvWE.jpg.
      backdrop: { tmdbPath: "/msaXOnTOSYN1LXWb4OoJe3jsu1G.jpg", focal: { x: 0.66, y: 0.35 } },
      // Max scale so the letter tops hold seven memory orbs (one per emotion).
      logo: { tmdbPath: "/u3GITN2zRM9p2yzFVzvU6UbYaU2.png", scale: 1.4 },
    },
    palette: {
      accent: { l: 0.88, c: 0.15, h: 98 },
      secondary: { l: 0.7, c: 0.13, h: 250 },
      base: { l: 0.12, c: 0.05, h: 270 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "memory-orbs" },
    },
  },
  {
    key: "movie:354912",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Coco: Miguel, Hector and Dante on the bridge of glowing marigold petals over the city of the dead. Marigold orange accent, city violet secondary. Atmosphere-led, but the engine's petals are fixed pink (only a pink-mixed accent leaks through), so none are added: the still carries its own marigolds. No grain.",
    images: {
      // Runner-up /gqk6fLXiJnuHRF3IC2sNAfnRJo6.jpg.
      backdrop: { tmdbPath: "/bnkf3C2ZMF6i7MLOemWqEHDMqfh.jpg", focal: { x: 0.62, y: 0.32 } },
      logo: { tmdbPath: "/piI1AMDUzJTZVcIjcJiJzdbzd4A.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.17, h: 65 },
      secondary: { l: 0.62, c: 0.16, h: 295 },
      base: { l: 0.13, c: 0.05, h: 285 },
    },
    layers: {
      // Marigold petals lifting off the bridge and drifting left past the picture (petals take `color` since Dec 10).
      air: [{ kind: "petals", zone: "stage", intensity: 1.2, density: 1.4, speed: 0.5, wind: 200, color: "warm", band: { from: 0.35, to: 0.9 }, seed: 354912 }],
      light: null,
      film: null,
      skin: null,
    },
  },
];
