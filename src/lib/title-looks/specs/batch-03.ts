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
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Avengers: the six together on the right, clean teal on the left for the steel title. Tesseract blue accent, Iron Man red secondary, the still's teal edge as the ground. The prop: the Tesseract floats beside the title, a glass cube with blue-white energy turning inside; it brightens and throws arcs toward the pointer, and a click opens a portal ring.",
    images: {
      // The team on the right, the only still where they are not under the title (1920 wide).
      backdrop: { tmdbPath: "/7QTdhc1OoYItyQFFf6qNmFG6ro6.jpg", focal: { x: 0.7, y: 0.25 } },
      logo: { tmdbPath: "/2VLCNzMOGayRGdiSGyaOD0MzA3Y.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.12, h: 225 },
      secondary: { l: 0.62, c: 0.2, h: 27 },
      base: { l: 0.15, c: 0.03, h: 215 },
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
  {
    key: "movie:99861",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Age of Ultron: Ultron himself, red eyes in cold blue-grey with debris in the air. Ultron red accent, cold steel secondary. The still alone: a debris layer did not read as debris, so nothing in the air. No light, no grain.",
    images: {
      // Ultron's face right of centre; debris already in the air.
      backdrop: { tmdbPath: "/xnqust9Li4oxfhXD5kcPi3UC8i4.jpg", focal: { x: 0.52, y: 0.4 } },
      logo: { tmdbPath: "/20LDr1XcZV7e9vIDZadm8iRsDcx.png" },
    },
    palette: {
      accent: { l: 0.64, c: 0.21, h: 27 },
      secondary: { l: 0.78, c: 0.04, h: 230 },
      base: { l: 0.14, c: 0.02, h: 225 },
    },
    layers: {
      // Falling debris (ash, stage, cool, density 0.6, scale 1.2) was tried and removed (render
      // Dec 9): a few faint specks near the logo, not plainly falling debris.
      air: [],
      light: null,
      film: null,
      skin: null,
    },
  },
];
