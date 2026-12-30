import type { TitleLook } from "../types";

/** Top 100, one hand-made prop each (Dec 24 2026), group O. */
export const BATCH_14O: TitleLook[] = [
  {
    key: "series:456",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "The Simpsons: the family and the couch, the pink living room wall running into the dark. Logo yellow accent, sky blue secondary. The prop is the opening gag: the green school board hangs on that wall like the sailboat picture, and a line of our own is chalked on it over and over; a click wipes it and writes the next. No weather: the chalk dust is the air.",
    images: {
      backdrop: { tmdbPath: "/jUk4H1XYyMzdiNcF0VwNtEGrb1x.jpg", focal: { x: 0.72, y: 0.4 } },
      logo: { tmdbPath: "/kyE83l2648IXArRQOOQJlirQ76b.png" },
    },
    palette: {
      accent: { l: 0.87, c: 0.18, h: 96 },
      secondary: { l: 0.74, c: 0.13, h: 232 },
      base: { l: 0.13, c: 0.03, h: 245 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "chalkboard" },
    },
  },
  {
    key: "series:1668",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Friends: the six squeezed together on the sofa in the first seasons' light, brick wall and lamp behind them. Frame yellow accent, door purple secondary, the wall's near-black as panel. The prop is the yellow frame round the peephole, nailed crooked to a patch of the purple door in the dark beside them; a click knocks three times and somebody is in the hallway. No weather: it is an indoor show.",
    images: {
      backdrop: { tmdbPath: "/5K4e4g5fx2YQtZLWzSDzq1Z3I8j.jpg", focal: { x: 0.6, y: 0.4 } },
      logo: { tmdbPath: "/blVfE2u4uytU0f8yUO2XvhNSS2Y.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.16, h: 85 },
      secondary: { l: 0.6, c: 0.14, h: 300 },
      base: { l: 0.14, c: 0.014, h: 285 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "peephole-frame" },
    },
  },
  {
    key: "series:1418",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "The Big Bang Theory: the five friends on and behind the sofa, before the wall of books. Logo red accent, whiteboard teal secondary. The prop is the whole universe before it started: a white-hot point in three orbits, like the logo's atom, in front of the telescope. Hold it and the letters, the shelves and the light are drawn in; let go and it goes off, and the stars hang in the room behind the sofa until they fall back. A full hold, and every second click, ends on the show's yellow title card. The outline of the friends is traced on this still (hot-dense/cast.ts): a new still needs a new trace. No weather: it is an indoor show.",
    images: {
      backdrop: { tmdbPath: "/wa4kN8XPKUnxWzMqwnWuCaItC1H.jpg", focal: { x: 0.5, y: 0.35 } },
      logo: { tmdbPath: "/krsdhZRZlwx8D31LzXTs893jvYl.png" },
    },
    palette: {
      accent: { l: 0.62, c: 0.21, h: 25 },
      secondary: { l: 0.72, c: 0.1, h: 215 },
      base: { l: 0.13, c: 0.02, h: 60 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "hot-dense" },
    },
  },
  {
    key: "series:69050",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Riverdale: red tail lights and blue light in the night fog. Neon pink accent, neon cyan secondary. The prop is a strawberry shake from the diner in a fluted glass, lit by a neon sign out of frame that buzzes and drops out; a click drinks it. Weather: night fog and a thin rain.",
    images: {
      backdrop: { tmdbPath: "/bkO2otvB3bQU8ZFTWPMcBJKAwDV.jpg", focal: { x: 0.72, y: 0.35 } },
      logo: { tmdbPath: "/gn3jfu3KfOPH2dZ9J2ER52ZaBtL.png" },
    },
    palette: {
      accent: { l: 0.7, c: 0.2, h: 5 },
      secondary: { l: 0.78, c: 0.13, h: 215 },
      base: { l: 0.12, c: 0.04, h: 285 },
    },
    layers: {
      air: [
        { kind: "fog", zone: "stage", intensity: 0.4, density: 0.6, speed: 0.4, color: "cool", band: { from: 0.5, to: 1 }, seed: 69050 },
        { kind: "rain", zone: "stage", intensity: 0.55, density: 0.4, speed: 0.9, color: "cool", wind: 6, mist: false, band: { from: 0, to: 0.6 }, seed: 1941 },
      ],
      light: null,
      film: null,
      skin: { id: "milkshake" },
    },
  },
];
