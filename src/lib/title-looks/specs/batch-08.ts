// Batch 08: Animation (Up, Spirited Away)
import type { TitleLook } from "../types";

export const BATCH_08: TitleLook[] = [
  {
    key: "movie:14160",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Up: the house hanging under its cloud of balloons in the open blue sky, the picture everyone keeps of this film. Balloon red-orange accent, the house's yellow secondary, the sky's own blue as the ground. A small bunch is tied to the title as if the logo were a second house on the same lift-off: same colours, same wind (it leans up and left like the big one), it pulls up, sways, can be tugged and popped, and a balloon slips off now and then. Digital animation, no grain.",
    images: {
      // The house at x 0.55-0.8, its balloons from the top left corner. Runner-up /4O9qGf2JBupQeKPK3BgI9Y96zLz.jpg
      // (Paradise Falls, the house tiny over the canyon).
      backdrop: { tmdbPath: "/pBhZUIXrtwqcztVuiP39d5dHjJb.jpg", focal: { x: 0.6, y: 0.5 } },
      // At 1.0 the tilted wordmark filled y 0.28-0.61 and left no sky above it for the balloon bunch.
      logo: { tmdbPath: "/xi23eSwoibr5XeuZWBkTIBcA8O2.png", scale: 0.8, stretch: true },
    },
    palette: {
      accent: { l: 0.72, c: 0.19, h: 38 },
      secondary: { l: 0.87, c: 0.15, h: 95 },
      base: { l: 0.2, c: 0.06, h: 243 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      // Keep-outs in the picture: the house, then its chimney with the strings.
      skin: { id: "balloons", params: { side: -1, faceX: 0.66, faceY: 0.7, faceR: 0.14, face2X: 0.58, face2Y: 0.55, face2R: 0.05 } },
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
      "Inside Out: Joy shows Sadness a glowing golden memory on the train of thought, the friendship the film is about. The other memories lie on the title: seven orbs in the emotions' colours, rolling along the letter tops. The memory's gold as accent, Sadness blue secondary, the indigo of the carriage wall as ground.",
    images: {
      // Joy (0.46, 0.28), the orb (0.55, 0.48), Sadness (0.74, 0.43). Runner-up /j29ekbcLpBvxnGk6LjdTc2EI5SA.jpg.
      backdrop: { tmdbPath: "/2IwDbObOTG0Qc2YIK6lXa1wQ4xe.jpg", focal: { x: 0.55, y: 0.4 } },
      // Large enough for a row of orbs on the letter tops; at 1.4 the word and its orbs ran out of the hero's top at 1280 and below.
      logo: { tmdbPath: "/u3GITN2zRM9p2yzFVzvU6UbYaU2.png", scale: 1.1, stretch: true },
    },
    palette: {
      accent: { l: 0.86, c: 0.15, h: 84 },
      secondary: { l: 0.7, c: 0.13, h: 246 },
      base: { l: 0.16, c: 0.08, h: 281 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "memory-orbs" },
    },
  },
];
