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
    version: 2,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Chamber of Secrets: Harry walking into the Chamber between the serpent columns. Basilisk green with the sword's gold. Tom Riddle's diary lies open above the title: ink writes itself and soaks back into the page. The diary carries the look; light grain is its only support.",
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
    version: 2,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Prisoner of Azkaban: Dementors circling Hogwarts in the Quidditch storm. Patronus silver and a lit-window amber over the storm's blue-black. Hermione's Time-Turner hangs in the seam beside the title, its rings turning; scroll runs time backwards. The prop carries the look alone (the storm rain is dropped), no grain.",
    images: {
      // Hogwarts in driving rain, Dementors at both edges.
      backdrop: { tmdbPath: "/3nVXrHKRPfplMLtaOZDR9BvAo3R.jpg", focal: { x: 0.55, y: 0.5 } },
      logo: { tmdbPath: "/y08e9oToQuGU818IjBrAdpB0AVL.png" },
    },
    palette: {
      accent: { l: 0.85, c: 0.05, h: 235 },
      secondary: { l: 0.78, c: 0.12, h: 75 },
      // The storm's blue-black edge.
      base: { l: 0.13, c: 0.03, h: 245 },
    },
    layers: {
      // Stage rain dropped (Dec 10): with a prop, every catalog air layer comes off.
      air: [],
      light: null,
      film: null,
      skin: { id: "time-turner" },
    },
  },
  {
    key: "movie:674",
    version: 2,
    frozenAt: "2026-12-07",
    tier: "cream",
    notes:
      "Goblet of Fire: Harry against the light, the lake and its mist on the left. Blue-fire accent, Triwizard gold secondary over the lake's dark teal. The Goblet's blue-white flame stands on the title and turns red to choose; it carries the look, light grain its only support.",
    images: {
      // Harry centre-right, backlit; the lake and mist on the left. Runner-up /5rrGVmRUuCKVbqUu41XIWTXJmNA.jpg.
      // Not /4N0rg5b6n7IaAxmsLoGQ35Z2Wjm.jpg (the old pin): it has the Goblet's flame painted in under the title.
      backdrop: { tmdbPath: "/3GEpJ5SoW4KxZU2OFcribEhp8ML.jpg", focal: { x: 0.62, y: 0.3 } },
      logo: { tmdbPath: "/deaw0ZqB4AS5sUJnQGfiySQy5vp.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.12, h: 250 },
      secondary: { l: 0.82, c: 0.12, h: 85 },
      // The lake's dark teal.
      base: { l: 0.13, c: 0.03, h: 215 },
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
    version: 2,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Curse of the Black Pearl: the Pearl under a gold moon, longboats rowing out. Aztec-gold accent, Caribbean teal secondary over a dark sea-brown ground. Jack's compass lies open in the seam, its needle hunting for what you want most; it carries the look alone (the broadside smoke is dropped), grain only.",
    images: {
      // The Black Pearl on the right against the moon; dark sea and headland on the left.
      // Runner-up /1NB3aNueSknU2aLxxyuOkrMqOCQ.jpg (Jack on the beach).
      backdrop: { tmdbPath: "/rtF4NIm1Lv9zjJhC1v9TqrTj66N.jpg", focal: { x: 0.72, y: 0.5 } },
      logo: { tmdbPath: "/ocqia5pEZnsDtVik9P4Oh4xZ9Z.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.13, h: 78 },
      secondary: { l: 0.72, c: 0.09, h: 200 },
      base: { l: 0.12, c: 0.03, h: 60 },
    },
    layers: {
      // Broadside smoke dropped (Dec 10): with a prop, every catalog air layer comes off.
      air: [],
      light: null,
      film: { kind: "grain", intensity: 0.6 },
      skin: { id: "compass" },
    },
  },
  {
    key: "movie:109445",
    version: 2,
    frozenAt: "2026-12-07",
    tier: "top",
    notes:
      "Frozen: Elsa on the right, casting, deep blue night on the left. Ice blue and Anna's magenta. Fern frost grows across the glass from the hero's left edge, as it spreads from her hands; it carries the look alone (snow and aurora dropped). Digital animation, no grain.",
    images: {
      // Elsa on the right, casting; deep blue on the left. Runner-up /vfkUC9sV1LoReuz1QuTIKTj8XpK.jpg
      // (the old pin: its painted snowflake sits at x 0.4, where the frost grows).
      backdrop: { tmdbPath: "/jUPyfp07H2PXBSeFGw8BVMHfBV8.jpg", focal: { x: 0.76, y: 0.35 } },
      logo: { tmdbPath: "/nvxpHiKvBIzLHlzfJcitKQy3eM7.png" },
    },
    palette: {
      accent: { l: 0.86, c: 0.08, h: 225 },
      secondary: { l: 0.66, c: 0.17, h: 345 },
      base: { l: 0.14, c: 0.05, h: 250 },
    },
    layers: {
      // Snow and aurora dropped (Dec 10): with a prop, every catalog air and light layer comes off.
      air: [],
      light: null,
      film: null,
      skin: { id: "frost" },
    },
  },
];
