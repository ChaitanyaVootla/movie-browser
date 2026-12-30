import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group Y: Chernobyl, Sex Education, House. */
export const BATCH_15Y: TitleLook[] = [
  {
    key: "series:81356",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Sex Education: the whole class sings out of the same embarrassing book, and the title is the gum somebody chews to it. Glossy pink gum before the picture's own teal: the hand pulls long soft threads out of the letters, they sag and snap back; a click blows a small bubble; the third go blows one so big that it stands before half the picture, pops and sticks over the letters for a moment. Pink stays before the teal half of the backdrop, the bubble ends before the first singer (bubble-gum/gum.ts holds the outline measured on this still).",
    images: {
      backdrop: { tmdbPath: "/cW5QKkZ8FPzutHTuP2XEiETyYZF.jpg", focal: { x: 0.68, y: 0.2 } },
      logo: { tmdbPath: "/7Y8qJlbsJyQ9GaJ5vJTdXdVQ1YU.png", scale: 1.1 },
    },
    palette: {
      accent: { l: 0.78, c: 0.15, h: 358 },
      secondary: { l: 0.8, c: 0.12, h: 85 },
      base: { l: 0.13, c: 0.035, h: 195 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "bubble-gum", slot: "overlay" },
    },
  },
  {
    key: "series:87108",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Chernobyl: the still's pale fog goes on under the whole hero as a photograph that the radiation spoils: ash comes down like snow and lies on the letters, specks and short tracks are struck into the film, the hand burns a fogged, brown-edged band that heals. Third click: the ash hangs still and a faint blue light stands over the horizon. Quiet, no symbols, no counters. The people outline is traced on this still (hot-grain/hot-grain.ts): change it only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/hXrhjsMjsFXBS1jbjdlBNqOeXOR.jpg", focal: { x: 0.5, y: 0.6 } },
      logo: { tmdbPath: "/f7kz7QLMMfBnM9sMfri4q6FhuvE.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.035, h: 165 },
      secondary: { l: 0.68, c: 0.09, h: 62 },
      base: { l: 0.13, c: 0.015, h: 168 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "hot-grain", slot: "overlay" },
    },
  },
  {
    key: "series:1408",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "House: every case ends in front of the light box. He stands with the brain in his hands between the hospital's lit viewing boxes; a big chest film with the title in it, as white as bone, slices of a head and a hand hang there. The hand slides the films over each other and leaves contrast medium in the vessels, a click sends it through both lungs, the third brings the picture to life: it breathes, the heart beats. Own anatomy pictures, no gore. His outline is traced on this still (xray-plate/layout.ts): change it only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/6iNSCYLziirL07cEuA3WKli211V.jpg", focal: { x: 0.53, y: 0.4 } },
      logo: { tmdbPath: "/97TddKOUEJ90UZke0vRQQlW2JrT.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.07, h: 228 },
      secondary: { l: 0.68, c: 0.15, h: 28 },
      base: { l: 0.11, c: 0.02, h: 245 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "xray-plate", slot: "overlay" },
    },
  },
];
