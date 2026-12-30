import type { TitleLook } from "../types";

/** Top 100, one hand-made prop each (Dec 24 2026), group K. */
export const BATCH_14K: TitleLook[] = [
  {
    key: "movie:675",
    version: 2,
    frozenAt: "2026-12-24",
    tier: "cream",
    notes:
      "Order of the Phoenix: Harry in the air over night-time London, on his way to the Ministry; storm teal, phoenix-fire secondary. The prop is the prophecy from its hall: a dusty glass ball of white-blue mist in brass talons, others faint along the shelf. Cold dust hangs in the dark beside it.",
    images: {
      // Harry low on the right over the Thames; storm cloud and city on the left.
      backdrop: { tmdbPath: "/5cQS2j4jOT9bu8e2YnSLcSwVtTK.jpg", focal: { x: 0.82, y: 0.4 } },
      logo: { tmdbPath: "/zumi4t98VB09Xsq99AKimF5kKMA.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.07, h: 200 },
      secondary: { l: 0.7, c: 0.17, h: 40 },
      base: { l: 0.145, c: 0.034, h: 196 },
    },
    layers: {
      air: [{ kind: "dust", intensity: 0.8, density: 0.55, speed: 0.6, color: "cool", zone: "stage", seed: 675 }],
      light: null,
      film: null,
      skin: { id: "prophecy-orb" },
    },
  },
  {
    key: "movie:767",
    version: 2,
    frozenAt: "2026-12-24",
    tier: "cream",
    notes:
      "Half-Blood Prince: the cave, Harry by the crystals under a single light; pale potion green-gold and the Dark Mark's green over green-black. The prop is the Pensieve, a worn stone basin floating in the dark with a silver memory turning in it. The prop also sinks a faint cloud like ink in water across the still's light; a few motes hang in the air.",
    images: {
      // Harry's silhouette right of centre under the light; black rock on the left.
      backdrop: { tmdbPath: "/umFmJKUYVKrsNUcqw1a3C2Xo6NH.jpg", focal: { x: 0.68, y: 0.4 } },
      logo: { tmdbPath: "/lrYMQm87y5lj8PN4BAfKnNZijt0.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.08, h: 115 },
      secondary: { l: 0.7, c: 0.14, h: 150 },
      base: { l: 0.14, c: 0.015, h: 150 },
    },
    layers: {
      air: [{ kind: "dust", intensity: 0.8, density: 0.45, color: "white", seed: 767 }],
      light: null,
      film: null,
      skin: { id: "pensieve" },
    },
  },
  {
    key: "movie:12444",
    version: 2,
    frozenAt: "2026-12-24",
    tier: "cream",
    notes:
      "Deathly Hallows Part 1: on the run, the tent hidden in a winter forest under a beam of light. The locket hangs by its chain from the last letter, tarnished gold with a snake of green stones, and beats like a heart; it leans away from the pointer, and a click lets out black smoke that is dragged back in. A thin snow for the Forest of Dean falls in the dark by the title.",
    images: {
      // The forest at night, the beam and the tent at its foot in the middle; dark hills on the left.
      backdrop: { tmdbPath: "/mvUKh8lfFLVj4mVCNWS9AgvSs4b.jpg", focal: { x: 0.5, y: 0.5 } },
      logo: { tmdbPath: "/jIR5aWOBsjPVoCwDMQcrY4iaxcd.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.04, h: 220 },
      secondary: { l: 0.76, c: 0.08, h: 70 },
      base: { l: 0.155, c: 0.025, h: 212 },
    },
    layers: {
      air: [{ kind: "snow", intensity: 0.8, density: 0.4, wind: 10, color: "cool", zone: "stage", seed: 12444 }],
      light: null,
      film: null,
      skin: { id: "locket" },
    },
  },
  {
    key: "movie:12445",
    version: 2,
    frozenAt: "2026-12-24",
    tier: "cream",
    notes:
      "Deathly Hallows Part 2: the Battle of Hogwarts. Harry in the ruined courtyard with the towers burning; ember amber over a cold ash-grey ground. The shield charm stands over the title, a dome of light threads that climb, cross and meet; touching it sends rings through it, and a click brings a spell down that burns a hole, which knits itself shut. Ash falls from the burning castle.",
    images: {
      // Harry right of centre in the ruins, a burning tower behind him; mist and rubble on the left.
      backdrop: { tmdbPath: "/jcxG63rpUvwxDl1Q159RyqpUV8F.jpg", focal: { x: 0.7, y: 0.35 } },
      logo: { tmdbPath: "/gBrlHtCEOljXlJiVme4YfbsAk4k.png" },
    },
    palette: {
      accent: { l: 0.78, c: 0.13, h: 55 },
      secondary: { l: 0.75, c: 0.12, h: 155 },
      base: { l: 0.155, c: 0.02, h: 200 },
    },
    layers: {
      air: [{ kind: "ash", intensity: 0.75, density: 0.3, zone: "stage", seed: 12445 }],
      light: null,
      film: null,
      skin: { id: "protego-dome" },
    },
  },
];
