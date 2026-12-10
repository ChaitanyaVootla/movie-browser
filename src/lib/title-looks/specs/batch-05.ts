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
  {
    key: "movie:49026",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Dark Knight Rises: Bane in the shearling coat, Gotham's lights out of focus, snow in the frame. Steel white-blue accent, city teal secondary; slow sparse snow carried past the still's edge, shot on film.",
    images: {
      // 1920 wide. Runner-up /y2DB71C4nyIdMrANijz8mzvQtk6.jpg (smoke, grain only).
      backdrop: { tmdbPath: "/d354XqicJ7vi48YnPDr1vRk5uhZ.jpg", focal: { x: 0.82, y: 0.3 } },
      logo: { tmdbPath: "/tG9khwtatR3LxibeVqj34PXLL29.png" },
    },
    palette: {
      accent: { l: 0.86, c: 0.04, h: 235 },
      secondary: { l: 0.72, c: 0.08, h: 200 },
      base: { l: 0.11, c: 0.02, h: 245 },
    },
    layers: {
      // Presets (Dec 10): expands to exactly the raw layers it had (snow full 0.85 / 0.45, speed 0.6,
      // scale 0.8, wind 15, cool, seed = id; grain 0.7; no light, no skin). Pinned in presets.test.ts.
      presets: [
        { id: "snow", intensity: 0.85, density: 0.45, scale: 0.8, wind: 15 },
        { id: "film-grain", amount: 0.7 },
      ],
    },
  },
];
