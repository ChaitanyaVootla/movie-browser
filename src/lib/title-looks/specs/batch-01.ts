// Batch 01: Wizarding World (Harry Potter films, Pirates, Frozen)
import type { TitleLook } from "../types";

/*
 * Families:
 *  - Harry Potter: one logo family (each film's own theatrical wordmark, which itself
 *    darkens across the saga: gold for 1-2, then silver, then rusted steel for the
 *    Deathly Hallows). The palettes cool with it, from warm gold to grey steel
 *    (candle gold -> Slytherin green -> Patronus silver -> goblet blue -> Ministry
 *    teal -> potion green -> forest steel) until the last film, which burns. Each film
 *    is told by its own place: the castle across the lake, the Chamber, Dementors over
 *    the storm, the Goblet's blue fire, the flight over London, the cave, the forest
 *    camp, the Battle of Hogwarts.
 */
export const BATCH_01: TitleLook[] = [
  {
    key: "movie:671",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Philosopher's Stone: the first sight of Hogwarts, lit across the Black Lake from the boats. Candle gold and Gryffindor scarlet over a night-blue ground. The Golden Snitch prop is the star; light grain is its only support.",
    images: {
      // Hogwarts on its cliff at night, the first-years' boats below; sea and cloud on the left.
      backdrop: { tmdbPath: "/geApSZDagp7679GPkrK4cq7dfxI.jpg", focal: { x: 0.62, y: 0.4 } },
      logo: { tmdbPath: "/n7Pj4doQ1yfElCiGTGFTvzoQkpf.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.12, h: 82 },
      secondary: { l: 0.64, c: 0.17, h: 28 },
      // Night-blue still under a gold accent: a blue-black ground, no seam.
      base: { l: 0.155, c: 0.03, h: 250 },
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: { id: "golden-snitch", params: { mood: 0 } },
    },
  },
  {
    key: "movie:672",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Chamber of Secrets: Harry walking into the Chamber between the serpent columns. Basilisk green with the sword's gold. The Golden Snitch prop is the star; light grain is its only support.",
    images: {
      // The Chamber: Harry's silhouette centre-right, Slytherin's face at the far end.
      backdrop: { tmdbPath: "/6tXtGy2pDiGfQBEWxwEHquFOa9R.jpg", focal: { x: 0.56, y: 0.5 } },
      logo: { tmdbPath: "/9yBnzHznZRPC2YtbALL0Ja8QuH1.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.1, h: 160 },
      secondary: { l: 0.8, c: 0.11, h: 85 },
      base: { l: 0.14, c: 0.025, h: 185 },
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.6 },
      skin: { id: "golden-snitch", params: { mood: 0.1 } },
    },
  },
  {
    key: "movie:673",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Prisoner of Azkaban: Dementors circling Hogwarts in the Quidditch storm. Patronus silver and a lit-window amber; the storm's rain drives through the dark beside the title (stage zone, off the castle). The Snitch is the star: rain is the only supporting layer, no grain.",
    images: {
      // Hogwarts in driving rain, Dementors at both edges.
      backdrop: { tmdbPath: "/3nVXrHKRPfplMLtaOZDR9BvAo3R.jpg", focal: { x: 0.55, y: 0.5 } },
      logo: { tmdbPath: "/y08e9oToQuGU818IjBrAdpB0AVL.png" },
    },
    palette: {
      accent: { l: 0.85, c: 0.05, h: 235 },
      secondary: { l: 0.78, c: 0.12, h: 75 },
      base: null,
    },
    layers: {
      air: [{ kind: "rain", intensity: 0.8, density: 0.5, wind: 15, zone: "stage", seed: 673 }],
      light: null,
      film: null,
      skin: { id: "golden-snitch", params: { mood: 0.25 } },
    },
  },
  {
    key: "movie:674",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Goblet of Fire: the Goblet's blue flame burning right beside the title, the champions under the stars. Blue-fire accent, Triwizard gold secondary. The Golden Snitch prop is the star; light grain is its only support (the Goblet's own flame is in the still).",
    images: {
      // The Goblet's blue flame at left of centre (beside the title), Harry, Ron and Hermione on the right.
      backdrop: { tmdbPath: "/4N0rg5b6n7IaAxmsLoGQ35Z2Wjm.jpg", focal: { x: 0.56, y: 0.35 } },
      logo: { tmdbPath: "/deaw0ZqB4AS5sUJnQGfiySQy5vp.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.12, h: 250 },
      secondary: { l: 0.82, c: 0.12, h: 85 },
      base: null,
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: { id: "golden-snitch", params: { mood: 0.35 } },
    },
  },
  {
    key: "movie:675",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Order of the Phoenix: Harry riding a thestral over night-time London to the Ministry. Storm teal accent, phoenix-fire secondary. The Golden Snitch prop is the star; light grain is its only support.",
    images: {
      // Harry low on the right over the Thames; storm cloud and city on the left.
      backdrop: { tmdbPath: "/5cQS2j4jOT9bu8e2YnSLcSwVtTK.jpg", focal: { x: 0.82, y: 0.4 } },
      logo: { tmdbPath: "/zumi4t98VB09Xsq99AKimF5kKMA.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.07, h: 200 },
      secondary: { l: 0.7, c: 0.17, h: 40 },
      base: null,
    },
    layers: {
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.7 },
      skin: { id: "golden-snitch", params: { mood: 0.5 } },
    },
  },
  {
    key: "movie:767",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Half-Blood Prince: the cave. Harry by the crystal basin under a single light; pale potion green-gold and the Dark Mark's green, white motes hanging in that light beside the title. The Snitch is the star: one supporting layer, no grain.",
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
      air: [{ kind: "dust", intensity: 0.9, density: 0.6, color: "white", seed: 767 }],
      light: null,
      film: null,
      skin: { id: "golden-snitch", params: { mood: 0.65 } },
    },
  },
  {
    key: "movie:12444",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Deathly Hallows Part 1: on the run, the tent hidden in a winter forest under a beam of light. Cold steel accent, a lamp-warm secondary; a cold snow for the Forest of Dean falls in the dark by the title (stage zone). The Snitch is the star: one supporting layer, no grain.",
    images: {
      // The forest at night, the beam and the tent at its foot in the middle; dark hills on the left.
      backdrop: { tmdbPath: "/mvUKh8lfFLVj4mVCNWS9AgvSs4b.jpg", focal: { x: 0.5, y: 0.5 } },
      logo: { tmdbPath: "/jIR5aWOBsjPVoCwDMQcrY4iaxcd.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.04, h: 220 },
      secondary: { l: 0.76, c: 0.08, h: 70 },
      base: null,
    },
    layers: {
      air: [{ kind: "snow", intensity: 0.8, density: 0.4, wind: 10, color: "cool", zone: "stage", seed: 12444 }],
      light: null,
      film: null,
      skin: { id: "golden-snitch", params: { mood: 0.8 } },
    },
  },
  {
    key: "movie:12445",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Deathly Hallows Part 2: the Battle of Hogwarts. Harry in the ruined courtyard with the towers burning; ember amber over a cold ash-grey ground, embers lifting off the burning castle beside the title. The Snitch is the star: one supporting layer, no grain.",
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
      air: [{ kind: "embers", intensity: 0.8, density: 0.35, seed: 12445 }],
      light: null,
      film: null,
      skin: { id: "golden-snitch", params: { mood: 0.85 } },
    },
  },
  {
    key: "movie:22",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Curse of the Black Pearl: the Pearl under a gold moon, longboats rowing out. Aztec-gold accent, Caribbean teal secondary; smoke from the Pearl's broadside curls up through the dark beside the title, lit gold by the moon. (Sea fog was tried: on the phone it sat as a grey bank behind the Watch pill, cut off at the hero's edge.)",
    images: {
      // The Black Pearl on the right against the moon; dark sea and headland on the left.
      backdrop: { tmdbPath: "/rtF4NIm1Lv9zjJhC1v9TqrTj66N.jpg", focal: { x: 0.72, y: 0.5 } },
      logo: { tmdbPath: "/ocqia5pEZnsDtVik9P4Oh4xZ9Z.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.13, h: 78 },
      secondary: { l: 0.72, c: 0.09, h: 200 },
      base: null,
    },
    layers: {
      air: [{ kind: "smoke", intensity: 0.85, density: 0.9, color: "warm", seed: 22 }],
      light: null,
      film: { kind: "grain", intensity: 0.6 },
      skin: null,
    },
  },
  {
    key: "movie:109445",
    version: 1,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Frozen: Elsa on the North Mountain raising her ice palace under the aurora (Let It Go). Ice blue and Anna's magenta; her flurry of snow over the whole hero, the aurora's curtains behind the title in the empty sky. Digital animation, no grain.",
    images: {
      // Elsa left of centre on the mountain, Arendelle far below on the right, aurora above.
      backdrop: { tmdbPath: "/vfkUC9sV1LoReuz1QuTIKTj8XpK.jpg", focal: { x: 0.4, y: 0.45 } },
      logo: { tmdbPath: "/nvxpHiKvBIzLHlzfJcitKQy3eM7.png" },
    },
    palette: {
      accent: { l: 0.86, c: 0.08, h: 225 },
      secondary: { l: 0.66, c: 0.17, h: 345 },
      base: null,
    },
    layers: {
      air: [{ kind: "snow", intensity: 1.1, density: 1, wind: 20, color: "white", seed: 109445 }],
      light: { kind: "aurora", intensity: 0.8 },
      film: null,
      skin: null,
    },
  },
];
