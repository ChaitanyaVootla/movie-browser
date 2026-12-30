// Batch 03: MCU I (Avengers, Iron Man, Captain America)
import type { TitleLook } from "../types";

/*
 * Families:
 *  - The Avengers films: each title is its own key art or frame, each with one living
 *    thing from the film or nothing. Infinity War and Endgame share the snap-dust prop
 *    (the snap on the logo, then the snap run backwards). The Avengers (tesseract) and
 *    Iron Man (hud) carry only the still until their props are built.
 */
export const BATCH_03: TitleLook[] = [
  {
    key: "movie:24428",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Avengers: the whole team shoulder to shoulder in cold teal haze on the right, Iron Man's repulsor raised at us. Tesseract blue accent, Iron Man red secondary, the haze's dark teal as the ground. The prop: the cube everybody in it fights over, clear glass with a cold white core, big beside the title, and round it space itself has torn open: stars and blue gas stand behind the steel letters, light is bent into a ring round the cube, and its light lies on the haze and the team. Turn it and all that light turns; drag anywhere on the dark side and space tears open to the glowing heart of a galaxy, then heals; the third click unfolds the cube into the fourth dimension while the whole dark side stands open for two seconds.",
    images: {
      // The team fills the right half, Hawkeye (0.51, 0.45) is the leftmost; the left half is empty haze, which the prop leads on under the title. Runner-up /kqn3odoKHHMnwbYKOXHQYFdk9PP.jpg (the circle shot): Thor stands beside the title, no room for the cube.
      backdrop: { tmdbPath: "/yabUneBaMmB814L0NagN0jbF8v3.jpg", focal: { x: 0.72, y: 0.32 } },
      logo: { tmdbPath: "/2VLCNzMOGayRGdiSGyaOD0MzA3Y.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.12, h: 225 },
      secondary: { l: 0.62, c: 0.2, h: 27 },
      base: { l: 0.15, c: 0.026, h: 215 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "tesseract" },
    },
  },
  {
    key: "movie:1726",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Iron Man: the Mark III alone on the right, reactor lit, a dark workshop on the left. Hot-rod gold accent, HUD cyan secondary. The prop: JARVIS's head-up display scans the dark beside the title, tracks the pointer, locks on when it rests (framing the Trailer or Watch button when hovered) and powers down as the hero scrolls away.",
    images: {
      // The suit on the right, the dark workshop on the left under the title.
      backdrop: { tmdbPath: "/3pV6lPbn5cjspcepJktDcKNsAsu.jpg", focal: { x: 0.8, y: 0.2 } },
      logo: { tmdbPath: "/wuedCEJTcdiWQ9lSHSQkj0Dm9Ih.png" },
    },
    palette: {
      accent: { l: 0.83, c: 0.14, h: 85 },
      secondary: { l: 0.84, c: 0.1, h: 210 },
      base: { l: 0.12, c: 0.015, h: 250 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "hud" },
    },
  },
  {
    key: "movie:299536",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Infinity War: the key art, everyone under Thanos, dark violet space on the left. Gauntlet gold accent, Thanos violet secondary. The one living thing is the snap: half the logo's letters turn to ash and drift away, then return. No other layer.",
    images: {
      // The key art set right of centre; the left is dark space for the title.
      backdrop: { tmdbPath: "/cmm3gBwIc61uPW0cqy5rdAZR7xZ.jpg", focal: { x: 0.62, y: 0.15 } },
      logo: { tmdbPath: "/iiFFPJduveJnb6D2TYKL4AFJIFn.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.14, h: 80 },
      secondary: { l: 0.62, c: 0.15, h: 305 },
      // The art's deep violet edge.
      base: { l: 0.13, c: 0.03, h: 285 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "snap-dust" },
    },
  },
  {
    key: "movie:299534",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Endgame: the team inside the big A, violet star-streaks into black on the left. Quantum-suit white-violet accent, Stark red secondary. The snap run backwards: the logo loads half there and its lost letters flow home as ash. No other layer.",
    images: {
      // The team inside the A, set right; star-streaks into black on the left.
      backdrop: { tmdbPath: "/b7U9sE96HOsd8oV1BQeWhja2EXs.jpg", focal: { x: 0.66, y: 0.45 } },
      logo: { tmdbPath: "/6wY2gJ23Nn9KDWRXNbz5hJ5OyBC.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.08, h: 300 },
      secondary: { l: 0.62, c: 0.2, h: 27 },
      base: { l: 0.11, c: 0.03, h: 290 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "snap-dust", params: { variant: "return" } },
    },
  },
];
