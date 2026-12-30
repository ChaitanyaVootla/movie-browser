import type { TitleLook } from "../types";

/** Top 100, one hand-made prop each (Dec 24 2026), group J. */
export const BATCH_14J: TitleLook[] = [
  {
    key: "movie:597",
    version: 3,
    frozenAt: "2026-12-25",
    tier: "top",
    notes:
      "Titanic: Jack and Rose flying at the bow in the last sunlight, the picture everybody remembers. Sunset amber accent, the stone's blue as secondary, a warm black ground. The Heart of the Ocean hangs from the title by its chain, deep blue, old diamonds, the low sun on its facets; one tap and it slips into the dark water and sinks. No weather layer: a calm evening at sea.",
    images: {
      backdrop: { tmdbPath: "/sCzcYW9h55WcesOqA12cgEr9Exw.jpg", focal: { x: 0.55, y: 0.3 } },
      logo: { tmdbPath: "/rLzHguwcdni9Jam8rMtMlg5XG2D.png", scale: 0.85, stretch: true },
    },
    palette: {
      accent: { l: 0.79, c: 0.13, h: 65 },
      secondary: { l: 0.7, c: 0.11, h: 255 },
      base: { l: 0.13, c: 0.022, h: 35 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "ocean-heart" },
    },
  },
  {
    key: "movie:70160",
    version: 1,
    frozenAt: "2026-12-25",
    tier: "top",
    notes:
      "The Hunger Games: the girl on fire, Katniss looking back over her shoulder with bow and quiver, flames behind her. Fire gold accent, ember red secondary, warm black panel. One of the golden arrows from her quiver stands in the last letter of the title, still quivering, lit from below by the fire; a tap and another thuds in beside it. Now and then a silver parachute comes down in the dark beside her. Weather: a few embers off the fire, no fog and no leaves.",
    images: {
      backdrop: { tmdbPath: "/yVBQ65YBYZ9UhzJ4NGdRgeXtyTL.jpg", focal: { x: 0.65, y: 0.25 } },
      logo: { tmdbPath: "/hJA3edSToEmAXHKSiDjTb4ZtM7H.png", scale: 1 },
    },
    palette: {
      accent: { l: 0.78, c: 0.14, h: 70 },
      secondary: { l: 0.66, c: 0.19, h: 38 },
      base: { l: 0.09, c: 0.016, h: 28 },
    },
    layers: {
      air: [{ kind: "embers", zone: "picture", intensity: 0.8, density: 0.6, speed: 0.8, scale: 0.8, seed: 12 }],
      light: null,
      film: null,
      skin: { id: "arrow" },
    },
  },
  {
    key: "movie:346364",
    version: 2,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "It: a night of rain. One far street lamp, a stream running along under the title, and on it a plain paper boat of our own, folded from a page of squared exercise paper. The water alone moves it, round the letters and through their eddies, till the page is soaked, comes open and drifts off. A finger stirs the water, a click splashes or calls down the next page, which folds itself; the third brings a whole class's boats. The rain is the prop's own, lit by its lamp, so no air layer.",
    images: {
      backdrop: { tmdbPath: "/57JVcCcVCrU9zLUiuumAcNmutgu.jpg", focal: { x: 0.8, y: 0.6 } },
      logo: { tmdbPath: "/nxUlI9IPiieWnzHviapG0akZkz8.png", scale: 1 },
    },
    palette: {
      accent: { l: 0.62, c: 0.21, h: 27 },
      secondary: { l: 0.82, c: 0.15, h: 95 },
      base: { l: 0.11, c: 0.012, h: 240 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "paper-boat" },
    },
  },
  {
    key: "series:82856",
    version: 4,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Mandalorian: Din Djarin and Grogu on a mirror salt flat at dusk. The title stands in that wet flat, and there is a strange pull over it: whatever the visitor points at comes off the ground, heavy and trembling, water and pebbles rising with it, and splashes back. Carry a letter, let it skip over the mirror, or draw a globe of water out of the flat; the third go lifts the whole flat as one sheet of drops. Weather: dust hanging in the low light, no wind.",
    images: {
      // Mando and Grogu on the right; empty sky and salt flat to the left.
      backdrop: { tmdbPath: "/mleEJUPlGvckJWHMNZVjpPGMSL8.jpg", focal: { x: 0.78, y: 0.45 } },
      logo: { tmdbPath: "/qowGjblJme2BV2z5zOnKUR6zQVy.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.07, h: 245 },
      secondary: { l: 0.8, c: 0.12, h: 62 },
      base: { l: 0.13, c: 0.03, h: 260 },
    },
    layers: {
      air: [{ kind: "dust", zone: "stage", intensity: 0.9, density: 0.8, speed: 0.35, color: "warm", band: { from: 0.2, to: 0.8 }, seed: 82856 }],
      light: null,
      film: null,
      skin: { id: "force-lift" },
    },
  },
];
