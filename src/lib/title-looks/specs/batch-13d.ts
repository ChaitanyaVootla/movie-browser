import type { TitleLook } from "../types";

/** Dec 11 batch 13d: new custom-prop titles (owned by one Fable builder). */
export const BATCH_13D: TitleLook[] = [
  {
    key: "movie:348",
    version: 1,
    frozenAt: "2026-12-11",
    tier: "top",
    notes:
      "Alien: the ribbed passage of the derelict, cold teal, nobody in it. White wide-spaced title, a sick yellow-green accent, the passage's teal secondary, blue-black ground. The one living thing is an egg from the chamber below, standing beside the logo in its own low lit mist: its four lips part slowly as the pointer comes near and close when it leaves; a click lights it from behind and something inside shifts. No catalog air (the mist belongs to the egg).",
    images: {
      // The derelict's passage, lit teal at its far end (centre-right), black on the left. No egg, no creature, no face.
      // Runner-up /hwGxdaP9UA4buN8VQtQUWLz9F5G.jpg (Ripley with the flamethrower: a face at centre).
      backdrop: { tmdbPath: "/pUs4xw6HtVBzTIfT41n1u8MOJJE.jpg", focal: { x: 0.7, y: 0.5 } },
      logo: { tmdbPath: "/lTXB6JCQ0k8kBcDIwZXuR6orx1w.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.13, h: 125 },
      secondary: { l: 0.62, c: 0.07, h: 200 },
      base: { l: 0.1, c: 0.012, h: 215 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "alien-egg" },
    },
  },
  {
    key: "movie:274",
    version: 1,
    frozenAt: "2026-12-11",
    tier: "top",
    notes:
      "The Silence of the Lambs: Lecter standing in his cell on the right, the dark stone wall on the left. The poster's orange title as the accent, the moth's ochre secondary, cold stone-black ground. The one living thing is a death's-head hawkmoth resting on a letter of the logo, wings opening and closing slowly; the pointer makes it shiver, lift and settle on another letter. Nothing in the air: the cell is still.",
    images: {
      // Lecter right of centre (face at 0.73, 0.21), stone wall and dark on the left. No moth in the frame.
      // Runner-up /mbOx1wxMLikzwWUO9TKAcFIy6op.jpg (the wide cell: he stands left of centre, under the logo).
      backdrop: { tmdbPath: "/aBuaXxmyD92wXbHOF16IXTc4R0J.jpg", focal: { x: 0.74, y: 0.2 } },
      logo: { tmdbPath: "/6dR8wDGToUpEfPg9GVynSrOSemz.png" },
    },
    palette: {
      accent: { l: 0.68, c: 0.2, h: 42 },
      secondary: { l: 0.78, c: 0.11, h: 85 },
      base: { l: 0.12, c: 0.012, h: 250 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "hawkmoth" },
    },
  },
  {
    key: "movie:321612",
    version: 1,
    frozenAt: "2026-12-11",
    tier: "top",
    notes:
      "Beauty and the Beast (2017): the dance, set right, with the castle's dark on the left and the enchanted winter's snow in the air (it is in the still, and the castle's curse is winter). The logo's gold as the accent, rose red secondary, night-blue ground. The one living thing is the enchanted rose under its glass bell beside the logo: a petal falls now and then, a click drops one, the reflections on the glass move with the pointer. No rose in the still.",
    images: {
      // The dance: the Beast's face at (0.70, 0.20), Belle's at (0.77, 0.33); dark left third with a few flakes.
      // Runner-up /m3tdSyl11fhgXPDSEt3aBctTqGP.jpg (the same frame, 1920 wide, lighter).
      backdrop: { tmdbPath: "/yx6XaA6YIDC2sOUcIB4GDxobSVf.jpg", focal: { x: 0.72, y: 0.22 } },
      logo: { tmdbPath: "/6vXzw5USU3723C0NGlpm8GxOe3x.png" },
    },
    palette: {
      accent: { l: 0.83, c: 0.12, h: 85 },
      secondary: { l: 0.52, c: 0.2, h: 20 },
      base: { l: 0.12, c: 0.03, h: 265 },
    },
    layers: {
      // The castle's own weather: sparse, slow snow (the Game of Thrones tuning, a touch lighter).
      air: [{ kind: "snow", zone: "full", intensity: 0.75, density: 0.5, speed: 0.5, scale: 0.75, wind: 15, color: "cool", seed: 321612 }],
      light: null,
      film: null,
      skin: { id: "rose" },
    },
  },
  {
    key: "movie:272",
    version: 1,
    frozenAt: "2026-12-11",
    tier: "top",
    notes:
      "Batman Begins: Batman against the burning sky on the right, his cape breaking up into the swarm; the left half is black. Fire-orange accent, ember-brown secondary, warm black ground. The one living thing is the part of the colony that has not left yet: bats hanging under the letters of the logo, wings folded. The pointer startles the nearest ones off; a click sends them all out toward the swarm and back. Nothing in the air: the still has the swarm.",
    images: {
      // Batman right of centre (cowl at 0.66, 0.2), bats streaming off him; pure black on the left for the logo and the roost.
      // Runner-up /fxuGd4ADkpuAQrqdG9KmfHArhNw.jpg (on the ledge at night, no bats: lit windows under the logo).
      backdrop: { tmdbPath: "/4m1TvsCR8ktTfEldUZZxfQGwfOO.jpg", focal: { x: 0.68, y: 0.25 } },
      // The plain wide-spaced wordmark: one line, so every letter has a clear underside to hang from.
      logo: { tmdbPath: "/g5lIFFaRA1bYU6u5QO6BbdyWkZm.png" },
    },
    palette: {
      accent: { l: 0.72, c: 0.16, h: 55 },
      secondary: { l: 0.5, c: 0.1, h: 40 },
      base: { l: 0.1, c: 0.012, h: 50 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "bats" },
    },
  },
];
