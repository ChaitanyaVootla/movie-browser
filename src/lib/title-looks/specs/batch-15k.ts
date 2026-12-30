import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group K: Schindler's List, Saving Private Ryan, Spider-Man: Far From Home. */
export const BATCH_15K: TitleLook[] = [
  {
    key: "movie:424",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Schindler's List: black and white, and one candle flame is the only colour. It stands in the dark room of the still, lights the title from the right and mirrors itself faintly in the dark window. Any quick move of the hand is a draught, a slow hand near it shields it. The portrait without uniforms on purpose: no symbols. No film layer, the picture has its own grain.",
    images: {
      backdrop: { tmdbPath: "/gXvNfaetPlZt3PUPsBFcfZuoUFe.jpg", focal: { x: 0.6, y: 0.3 } },
      logo: { tmdbPath: "/w82azpeZ4J3dsp97o5mH2R2Gykd.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.11, h: 72 },
      secondary: { l: 0.78, c: 0.01, h: 80 },
      base: { l: 0.09, c: 0.003, h: 80 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "one-flame", slot: "overlay" },
    },
  },
  {
    key: "movie:429617",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Back to back in the London mist, his hand already glowing green. That smoke rolls over the dark side, and nothing in it is real: a second London hangs in it upside down, the photo comes apart where a hand strokes it and finds itself again, and the third click takes the whole picture away behind the two before it gives it back.",
    images: {
      backdrop: { tmdbPath: "/vamhMTvh9m9zFHDoR0v1nRtf6T4.jpg", focal: { x: 0.6, y: 0.4 } },
      logo: { tmdbPath: "/8ALtt3dnW5wErP98UdRnxbEVUQI.png", scale: 1.15 },
    },
    palette: {
      accent: { l: 0.78, c: 0.2, h: 150 },
      secondary: { l: 0.62, c: 0.17, h: 300 },
      base: { l: 0.1, c: 0.02, h: 175 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "false-smoke", slot: "overlay" },
    },
  },
];
