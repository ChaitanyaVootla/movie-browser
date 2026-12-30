import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group F: The Hunger Games: Catching Fire, The Empire Strikes Back, The Intouchables. */
export const BATCH_15F: TitleLook[] = [
  {
    key: "movie:101299",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Hunger Games: Catching Fire: her look out of the embers, black on the left. The prop is a crowd of our own: hundreds of plain wooden matches on the dark ground round the title. One catches, and the fire runs from head to head, bends round the letters and leaves thin black sticks that still glow.",
    images: {
      backdrop: { tmdbPath: "/eHaazLxM5LRMh0ySkVy7SK6wUWt.jpg", focal: { x: 0.7, y: 0.2 } },
      logo: { tmdbPath: "/qPyFfdk4pOU0RzxGJjwyCvQeJhU.png" },
    },
    palette: {
      accent: { l: 0.74, c: 0.17, h: 52 },
      secondary: { l: 0.52, c: 0.18, h: 28 },
      base: { l: 0.1, c: 0.014, h: 38 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "match-field" },
    },
  },
  {
    key: "movie:1891",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Empire Strikes Back: the two men as black shapes with crossed blades in cold blue haze. The film begins in the blizzards of the ice planet, so the cold of the still goes on as deep snow of our own: it lies from under their feet to the foot of the title, lit by the still's own light, and the letters carry snow. A blizzard drives over it by itself. A drag ploughs a trench whose walls give way, gusts fill it again; a click kicks up a burst, the second shakes the letters free, the third stops the storm in mid-air. The men, the light and both blades are measured on this still (snow-field/layout.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/2XL7mAs5hwQ7xynoKqrnRvaSNYo.jpg", focal: { x: 0.6, y: 0.3 } },
      logo: { tmdbPath: "/rp3r3dGGW2CLK5V6XGEfbBzUofI.png" },
    },
    palette: {
      accent: { l: 0.66, c: 0.19, h: 12 },
      secondary: { l: 0.78, c: 0.075, h: 248 },
      base: { l: 0.105, c: 0.02, h: 262 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "snow-field" },
    },
  },
  {
    key: "movie:77338",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Intouchables: both of them laughing in low golden autumn light. The prop is a deep pile of dry leaves of our own, blown together against the foot of the title: plough through it, throw an armful up, let the wind take it. The third go gathers every leaf into one slow turning column. The faces and the light are measured on this still (leaf-pile/layout.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/jrHhN09pFlmQ7ayWUofJwumjt5P.jpg", focal: { x: 0.5, y: 0.12 } },
      logo: { tmdbPath: "/m8tXWtGlQ2S4tyhBHZNQ8jlodeX.png" },
    },
    palette: {
      accent: { l: 0.78, c: 0.145, h: 72 },
      secondary: { l: 0.58, c: 0.13, h: 46 },
      base: { l: 0.125, c: 0.024, h: 58 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "leaf-pile" },
    },
  },
];
