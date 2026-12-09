// Batch 05: DC and heroes (Batman films, Joker, Suicide Squad, Wonder Woman, Logan, Deadpool, Spider-Man 2002, Spider-Verse)
import type { TitleLook } from "../types";

export const BATCH_05: TitleLook[] = [
  {
    key: "movie:155",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Dark Knight: the Joker leaning out of the police car, hair in the wind, the city as bokeh; the car's blue-black door on the left holds the title. Sodium-amber accent from the street lights, Joker purple secondary. Its prop (the calling card) is not built yet: until then grain only.",
    images: {
      // The Joker in the police car, right of centre; the dark car door on the left.
      backdrop: { tmdbPath: "/nMKdUUepR0i5zn0y1T4CsSB5chy.jpg", focal: { x: 0.76, y: 0.3 } },
      logo: { tmdbPath: "/zye7NdOCQMFFwneUHxoVuSuJr4D.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.13, h: 75 },
      secondary: { l: 0.6, c: 0.16, h: 305 },
      // The car's blue-black.
      base: { l: 0.14, c: 0.03, h: 245 },
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.6 },
      skin: { id: "joker-card" },
    },
  },
  {
    key: "movie:293660",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Deadpool: finger to the mask, the city on fire behind him and he does not care. Suit red accent, warm white secondary. The prop: he breaks the fourth wall and scribbles on our page in red crayon (a heart round the logo, an arrow at the Trailer button, a stick figure of himself on the logo), boiling like hand-drawn animation; a click draws a heart.",
    images: {
      // Deadpool, finger to the mask, centre-right; the burning city behind.
      backdrop: { tmdbPath: "/en971MEXui9diirXlogOrPKmsEn.jpg", focal: { x: 0.52, y: 0.35 } },
      logo: { tmdbPath: "/wKEp5YfmZanAPOKAhe89xUzGodS.png" },
    },
    palette: {
      accent: { l: 0.66, c: 0.22, h: 27 },
      secondary: { l: 0.93, c: 0.02, h: 90 },
      base: { l: 0.14, c: 0.015, h: 30 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "doodles" },
    },
  },
  {
    key: "movie:475557",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Joker: the stairs dance, the most remembered frame of the film, in clear daylight. Suit red accent, the smoke's teal-blue secondary, the stairwell's warm dark as the ground. A daylight frame takes nothing in the air: grain only.",
    images: {
      // The director's fallback (render Dec 9): the first pick (Arthur on the police car in blue
      // backlit smoke, /xWUHCD67fcbEZw5yMrdOnRyd5WR.jpg) only worked with a smoke layer, and the
      // smoke rendered as grey puffs by the Watch row, not lit haze. Arthur mid-dance on the stairs.
      backdrop: { tmdbPath: "/hO7KbdvGOtDdeg0W4Y5nKEHeDDh.jpg", focal: { x: 0.45, y: 0.2 } },
      logo: { tmdbPath: "/uACD19MjHdpLBlzmFSztlwsW5Q6.png" },
    },
    palette: {
      accent: { l: 0.64, c: 0.2, h: 27 },
      secondary: { l: 0.74, c: 0.09, h: 220 },
      // The stairwell's warm dark left edge.
      base: { l: 0.14, c: 0.02, h: 60 },
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.8 },
      skin: null,
    },
  },
];
