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
    key: "movie:76600",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "The Way of Water: the open sea seen from below, Jake's green eye in deep water. Reef aqua accent, coral secondary; the Eywa woodsprite prop is the star, with a few bubbles rising in the dark water beside the title as its one support. No caustics: they would refract the face.",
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
      skin: { id: "eywa-wisps", params: { tint: "sea" } },
    },
  },
  {
    key: "movie:335984",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Blade Runner 2049: K walking into the orange haze of Las Vegas. Haze orange accent, rain-city teal secondary; large slow motes of the radioactive orange dust hang in the dark beside the title, the haze reaching off the picture.",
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
      air: [{ kind: "dust", intensity: 1.2, density: 1.3, speed: 0.6, scale: 1.3, color: "accent", seed: 335984 }],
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
      "The Martian: Watney sitting alone under a cliff on the red sand. Mars rust accent, the blue Martian sunset as the secondary; rust-red Martian dust blows off the plain into the dark by the title (the storm that strands him).",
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
      air: [{ kind: "dust", intensity: 1.3, density: 1.5, speed: 1.6, scale: 1.2, wind: 195, color: "accent", seed: 286217 }],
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
      "Jurassic World: Owen riding with the raptor squad through the rainy night jungle. Mosquito-in-amber accent, jungle green secondary over a blue-night ground; the night's rain carries on hard through the dark beside the title (stage zone, off the raptors).",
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
      air: [{ kind: "rain", intensity: 1.2, density: 1.3, zone: "stage", seed: 135397 }],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: null,
    },
  },
  {
    key: "movie:105",
    version: 2,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Back to the Future: the DeLorean hitting 88 mph in a burst of flux light and fire trails. The logo's flame gold as the accent, flux-capacitor blue secondary over a violet-night ground. The flux capacitor above the title chases faster with your scroll until it fires; it carries the look alone (the lightning is dropped), 1985 film grain.",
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
      film: { kind: "grain", intensity: 0.8 },
      skin: { id: "flux" },
    },
  },
  {
    key: "movie:76341",
    version: 2,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Mad Max: Fury Road: Max beside the wrecked Interceptor on the orange flat under a teal storm sky. Desert orange accent, storm teal secondary, the sky's dark edge as the ground; grit streams right to left along the ground, the dust kind with wind (sand never read).",
    images: {
      backdrop: { tmdbPath: "/9hdEQmLC14EbBVnGSjI4WM1ElZB.jpg", focal: { x: 0.62, y: 0.5 } },
      logo: { tmdbPath: "/iuQ4XVqH8S6ztJopadow5QgEpod.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.16, h: 65 },
      secondary: { l: 0.74, c: 0.1, h: 205 },
      base: { l: 0.14, c: 0.03, h: 215 },
    },
    layers: {
      air: [{ kind: "dust", zone: "stage", intensity: 1.25, density: 1.4, speed: 2, scale: 1.1, wind: 180, color: "warm", band: { from: 0.35, to: 0.7 }, seed: 76341 }],
      light: null,
      film: { kind: "grain", intensity: 0.5 },
      skin: null,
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
