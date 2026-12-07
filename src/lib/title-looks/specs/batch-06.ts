// Batch 06: Science fiction (Inception, Matrix, Avatar 1-2, Blade Runner 2049, The Martian, Jurassic World, Back to the Future, Mad Max, Oppenheimer, Dune: Part Two)
import type { TitleLook } from "../types";

/*
 * Families:
 *  - Avatar: one logo family (the Pandora wordmark), each film by its own world.
 *    Avatar is night on Pandora: the Na'vi eye and the woodsprites on black, nothing added.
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
      "Inception: the Paris dream folding over the team on the rooftop. Steel-teal still, the totem's brass as the accent; the folding city carries it, so grain only.",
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
      film: { kind: "grain", intensity: 0.8 },
      skin: null,
    },
  },
  {
    key: "movie:603",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Matrix: the corridor seen as falling green code. Phosphor green accent, red-pill secondary; the code rain is in the still itself, so no added effect and only light grain.",
    images: {
      // Neo, Morpheus and Trinity as code at the end of the corridor, right of centre; code fades into black on the left.
      backdrop: { tmdbPath: "/8K9qHeM6G6QjQN0C5XKFGvK5lzM.jpg", focal: { x: 0.55, y: 0.5 } },
      logo: { tmdbPath: "/qcJrhyBonM2WvkPFc3aMxxUbdtT.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.17, h: 145 },
      secondary: { l: 0.66, c: 0.2, h: 27 },
      base: null,
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.6 },
      skin: null,
    },
  },
  {
    key: "movie:19995",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Avatar: Pandora at night, the Na'vi eye and the woodsprites of the sacred tree on black. Bioluminescent cyan accent, the eye's gold as the secondary. The woodsprites are in the art; digital film, so no layers at all.",
    images: {
      // The teaser art: a Na'vi face on the right, woodsprites drifting over black on the left.
      backdrop: { tmdbPath: "/1szuVwgtlzo83LHF0kEEYmBluFR.jpg", focal: { x: 0.75, y: 0.45 } },
      logo: { tmdbPath: "/eYBa9fpSvZEYOl88ulP5fnRoCIi.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.12, h: 205 },
      secondary: { l: 0.85, c: 0.15, h: 105 },
      // Black night with a blue cast, matching the art's edge.
      base: { l: 0.13, c: 0.03, h: 250 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: null,
    },
  },
  {
    key: "movie:76600",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Way of Water: the open sea seen from below, Jake's green eye in deep water. Reef aqua accent, coral secondary; a few bubbles rise in the dark water beside the title. No caustics: they would refract the face.",
    images: {
      // The teaser: a Na'vi face underwater on the right, deep teal water on the left.
      backdrop: { tmdbPath: "/zENT3sNfL2HONYS99sFEYlE6R28.jpg", focal: { x: 0.75, y: 0.5 } },
      logo: { tmdbPath: "/r5gjwzikHYWw6MC2Loq77ZDYCeP.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.12, h: 195 },
      secondary: { l: 0.76, c: 0.13, h: 50 },
      // Deep-sea blue ground, the still's own edge.
      base: { l: 0.15, c: 0.04, h: 235 },
    },
    layers: {
      air: [{ kind: "bubbles", intensity: 1, density: 0.7, speed: 0.6, color: "white", seed: 76600 }],
      light: null,
      film: null,
      skin: null,
    },
  },
  {
    key: "movie:335984",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Blade Runner 2049: K walking into the orange haze of Las Vegas. Haze orange accent, rain-city teal secondary; one of the heaviest pages, and the haze is in the still, so grain only.",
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
      film: { kind: "grain", intensity: 0.7 },
      skin: null,
    },
  },
  {
    key: "movie:286217",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "The Martian: Watney sitting alone under a cliff on the red sand. Mars rust accent, the blue Martian sunset as the secondary; red dust drifting off the plain into the space by the title.",
    images: {
      // Watney seated on the right under the cliff; open sand and sky to the left.
      backdrop: { tmdbPath: "/qJfF062BqxitA5v0hbyGVz9wvFl.jpg", focal: { x: 0.8, y: 0.6 } },
      logo: { tmdbPath: "/aLQGKtChgaTIjt2TF7gtzgEfm2R.png" },
    },
    palette: {
      accent: { l: 0.76, c: 0.14, h: 45 },
      secondary: { l: 0.78, c: 0.07, h: 230 },
      base: null,
    },
    layers: {
      air: [{ kind: "dust", intensity: 0.9, density: 0.9, speed: 1.2, wind: 200, color: "warm", seed: 286217 }],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: null,
    },
  },
  {
    key: "movie:135397",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Jurassic World: Owen riding with the raptor squad through the rainy night jungle. Mosquito-in-amber accent, jungle green secondary over a blue-night ground; the rain is in the still, so grain only.",
    images: {
      // Owen on the motorbike on the right, the raptors around him; dark jungle to the left.
      backdrop: { tmdbPath: "/dF6FjTZzRTENfB4R17HDN20jLT2.jpg", focal: { x: 0.72, y: 0.45 } },
      // The round badge is tall: 1.15 brings it to the other wordmarks' weight.
      logo: { tmdbPath: "/vleUbBFlEGdxaazvzBMoZ5dHDoY.png", scale: 1.15 },
    },
    palette: {
      accent: { l: 0.8, c: 0.14, h: 70 },
      secondary: { l: 0.72, c: 0.1, h: 150 },
      // The still is blue night: a navy ground, the amber stays for the accent.
      base: { l: 0.15, c: 0.03, h: 230 },
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: null,
    },
  },
  {
    key: "movie:105",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Back to the Future: the DeLorean hitting 88 mph in a burst of flux light and fire trails. The logo's flame gold as the accent, flux-capacitor blue secondary over a violet-night ground; 1985 film grain.",
    images: {
      // The DeLorean right of centre, trailing fire; black on the left for the title.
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
      light: null,
      film: { kind: "grain", intensity: 0.8 },
      skin: null,
    },
  },
  {
    key: "movie:76341",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Mad Max: Fury Road: Max beside the Interceptor under the teal sky, the film's own orange-and-teal. Chrome orange accent, sky teal secondary; the still is already gritty, so grain only.",
    images: {
      // Max and the Interceptor on the right; the hill and sky open to the left.
      backdrop: { tmdbPath: "/uT895WNwm0aIJRtGizcQhrejWUo.jpg", focal: { x: 0.6, y: 0.55 } },
      logo: { tmdbPath: "/uiXCDDtRTsB18nIes9IEyZglP3m.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.15, h: 65 },
      secondary: { l: 0.78, c: 0.09, h: 200 },
      base: null,
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.8 },
      skin: null,
    },
  },
  {
    key: "movie:872585",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Oppenheimer: the man standing in the fire of Trinity. Fission orange accent, the black-and-white strand's steel as the secondary; a few sparks off the fire (his visions of particles) beside the title, IMAX grain.",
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
      air: [{ kind: "embers", intensity: 0.8, density: 0.35, seed: 872585 }],
      light: null,
      film: { kind: "grain", intensity: 0.9 },
      skin: null,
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
