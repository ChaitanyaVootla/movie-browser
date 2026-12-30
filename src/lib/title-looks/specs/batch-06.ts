// Batch 06: Science fiction (Inception, Matrix, Avatar 1-2, Blade Runner 2049, The Martian, Jurassic World, Back to the Future, Mad Max, Oppenheimer, Dune: Part Two)
import type { TitleLook } from "../types";

/*
 * Families:
 *  - Avatar: one logo family (the Pandora wordmark), each film by its own world.
 *    Avatar is night on Pandora: the Na'vi eye and the woodsprites on black; the Eywa wisps prop alone.
 *    The Way of Water is the open sea seen from under the surface: the teal-green eye
 *    in deep water, the reef's aqua accent, a few bubbles rising beside the title.
 *  - Nolan (Inception, Oppenheimer): no shared device; each is its film's key image.
 */
export const BATCH_06: TitleLook[] = [
  {
    key: "movie:27205",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Inception: the Paris dream folding over the team on the rooftop. Steel-teal still, the totem's brass as the accent. The one living thing is Cobb's spinning top (the totem prop) standing on the roof in the seam: it wobbles and never falls. Nothing else in the air; light grain.",
    images: {
      // The team on a rooftop with Paris folding overhead; the left is dark sky for the title.
      backdrop: { tmdbPath: "/8ZTVqvKDQ8emSGUEMjsS4yHAwrp.jpg", focal: { x: 0.6, y: 0.45 } },
      logo: { tmdbPath: "/gm8QJrnUUnSZEnDtHYwswed2nC9.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.1, h: 75 },
      secondary: { l: 0.76, c: 0.06, h: 210 },
      // The still is steel-teal: a cool ground under the brass accent.
      base: { l: 0.155, c: 0.025, h: 220 },
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.6 },
      // The top beside the logo, big enough to read at a glance (about 1.6x cap height).
      skin: { id: "totem", params: { size: 1.6 } },
    },
  },
  {
    key: "movie:603",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Matrix: a live-action still (Morpheus in the red chair, green cast) with the digital rain as a living layer over it (the code-rain prop): it steps down the dark left of the hero behind the title and fades out before his face; the pointer is a bullet-time bubble, a click sends one ripple through the code, and now and then a stream has a déjà vu. His shades carry a faint reflection of it. Phosphor green accent, red-pill secondary. No grain.",
    images: {
      // Morpheus in the red leather chair, green-cast live action (3840x2160): his face right of centre,
      // the dark room and the chair arm on the left under the title. Focal = his face (the rain thins there).
      backdrop: { tmdbPath: "/5L0RxqIZQivZPxAcM9Yssd9lKqn.jpg", focal: { x: 0.64, y: 0.28 } },
      logo: { tmdbPath: "/qcJrhyBonM2WvkPFc3aMxxUbdtT.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.17, h: 145 },
      // The chair's oxblood red (the red pill); base = the still's green-black left edge, so the fade has no seam.
      secondary: { l: 0.62, c: 0.17, h: 25 },
      base: { l: 0.13, c: 0.02, h: 155 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "code-rain" },
    },
  },
  {
    key: "movie:19995",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Avatar: Pandora at night, the Na'vi eye on black, and five live woodsprites swimming like jellyfish. Bioluminescent cyan accent, the eye's gold as the secondary. The Eywa woodsprite prop is the star and carries the look alone; digital film, so no other layers.",
    images: {
      // The Na'vi face and eye on pure black, no painted woodsprites: every sprite on the page is the live prop.
      backdrop: { tmdbPath: "/7JNzw1tSZZEgsBw6lu0VfO2X2Ef.jpg", focal: { x: 0.8, y: 0.42 } },
      logo: { tmdbPath: "/eYBa9fpSvZEYOl88ulP5fnRoCIi.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.12, h: 205 },
      secondary: { l: 0.85, c: 0.15, h: 105 },
      // Black night with a blue cast, matching the art's edge.
      base: { l: 0.1, c: 0.02, h: 250 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "eywa-wisps" },
    },
  },
  {
    key: "movie:335984",
    version: 2,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Blade Runner 2049: one man alone in the orange haze. The haze goes on over the whole hero, colossal slabs of our own stand in it (each with a slit of light, like the cut through the title's letters), and the title stands as dark as he does on the crest of a dune. The hand pushes the dust aside: behind it lies a cold, clear evening. The horizon and the man's outline are measured on this still (orange-haze/orange-haze.ts): change it only with a new trace.",
    images: {
      // K alone in the orange haze, just right of centre; flat haze to the left.
      backdrop: { tmdbPath: "/ilRyazdMJwN05exqhwK4tMKBYZs.jpg", focal: { x: 0.5, y: 0.5 } },
      logo: { tmdbPath: "/1rcckWvL7bEbvVsnqGTbhE0iuBY.png" },
    },
    palette: {
      accent: { l: 0.78, c: 0.14, h: 60 },
      secondary: { l: 0.75, c: 0.08, h: 215 },
      base: null,
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "orange-haze", slot: "overlay" },
    },
  },
  {
    key: "movie:105",
    version: 2,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Back to the Future: the DeLorean hitting 88 mph in a burst of flux light and fire trails. The logo's flame gold as the accent, flux-capacitor blue secondary over a violet-night ground. The flux capacitor above the title chases faster with your scroll until it fires; the lightning is dropped. Behind it the still is alive (Dec 26): its fire burns, light runs along its own streaks and leaves them as sparks, the smoke drifts; when the box fires, a surge runs through all of it. The pointer draws the sparks, hold and let go for a surge; the third opens the smoke on stars over a wet road. The car stays the photo.",
    images: {
      // The DeLorean right of centre, trailing fire; black on the left for the title.
      // Runner-up /mh2f2iwNgoGwDzjmjspszW6oesU.jpg (3840, the car parked at night) if this 1920 is soft at 2x.
      backdrop: { tmdbPath: "/2H2YYbn8wDzYXtak83Md6PAwMdp.jpg", focal: { x: 0.62, y: 0.55 } },
      logo: { tmdbPath: "/jyhwiYJ05nhIkgx9UDVpUCrQ8Hm.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.15, h: 70 },
      secondary: { l: 0.75, c: 0.12, h: 240 },
      // The still is violet-black night: match it, not the accent's brown.
      base: { l: 0.13, c: 0.03, h: 280 },
    },
    layers: {
      air: [],
      // Lightning dropped (Dec 10): with a prop, every catalog light layer comes off.
      light: null,
      film: null,
      skin: { id: "flux" },
    },
  },
  {
    key: "movie:872585",
    version: 3,
    frozenAt: "2026-12-11",
    tier: "top",
    notes:
      "Oppenheimer: the man standing in the fire of Trinity. Fission orange accent, the black-and-white strand's steel as the secondary; sparks lift off the fire beside the title (his visions of particles). The one object is the Trinity gadget in its tower frame beside the logo (skin id `marbles`, kept from the first version), a counter strapped to it: a click starts the countdown, and at zero the hero goes white and the light blooms away.",
    images: {
      // Oppenheimer in the fireball clouds, centre; fire fades to dark on the left.
      backdrop: { tmdbPath: "/neeNHeXjMF5fXoCJRsOmkNGC7q.jpg", focal: { x: 0.5, y: 0.4 } },
      logo: { tmdbPath: "/b07VisHvZb0WzUpA8VB77wfMXwg.png" },
    },
    palette: {
      accent: { l: 0.75, c: 0.16, h: 48 },
      secondary: { l: 0.8, c: 0.02, h: 250 },
      base: null,
    },
    layers: {
      air: [{ kind: "embers", intensity: 1, density: 0.55, scale: 1.2, seed: 872585 }],
      light: null,
      film: null,
      skin: { id: "marbles" },
    },
  },
  {
    key: "movie:693134",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Dune: Part Two: Paul riding the worm on the horizon, the hand-made Dune skin (the logo as loose sand, a worm breaching beside it) echoing him. Spice-gold accent, Fremen-eye blue secondary; blowing sand. No sunset (its core fell on the picture) and no grain (shot digitally; the sand already speckles).",
    images: {
      // Paul on the worm far off, just right of centre; pale sand haze everywhere, no face under the sand.
      backdrop: { tmdbPath: "/rRBD8ORo9y34tYkAQJVbn4Ml6tu.jpg", focal: { x: 0.53, y: 0.45 } },
      // The gold logo, so the skin's logo sand is the desert's colour.
      logo: { tmdbPath: "/hWLa38bScpzdocm0ZTyywDbwV45.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.12, h: 68 },
      secondary: { l: 0.74, c: 0.07, h: 235 },
      base: null,
    },
    layers: {
      air: [{ kind: "sand", intensity: 0.9, density: 0.7, seed: 693134 }],
      light: null,
      film: null,
      skin: { id: "dune" },
    },
  },
];
