import type { TitleLook } from "../types";

/** Ranks 201 to 250, one hand-made prop each (Dec 26 2026), row D: Passengers, Avatar: The Way of Water, Aquaman. */
export const BATCH_16D: TitleLook[] = [
  {
    key: "movie:76600",
    version: 2,
    frozenAt: "2026-12-26",
    tier: "cream",
    notes:
      "The Way of Water: the green eye at the right, and from the still's own teal light a real sea runs out under the title at night. It glows where it lives, as everything does at night on Pandora: deep down lie large soft patches of living light, and near us grow four large plants of our own design, no two alike and none behind the texts (garden.ts, plantsOf), half guessed at rest, seen through the moving water and brought out by the hand; the hand leaves turquoise light on the relief of the waves, full of fine sparks, that curls and fades, a click sends a ring of light over the swell, the second a big set of waves, and the third runs out from the hand through all plants to the horizon, stands clear to the ground for a second, falls on the dark side of the still as light only, and dies away from the horizon back to us. The water behind both title lines stays calm and dark. Face, hair and braid stay clear (people in glow-tide.ts); the horizon lies where the still turns from teal to navy: change the still only with a new trace. Reef aqua accent, coral secondary.",
    images: {
      // The teaser: a Na'vi face underwater on the right, deep teal water on the left.
      backdrop: { tmdbPath: "/yEWkS8G6s6SzuHXkNso88luR2mF.jpg", focal: { x: 0.88, y: 0.35 } },
      logo: { tmdbPath: "/7fxVoOAKa5pxMHQ0jnsBZQ4sWt1.png", scale: 1.25 },
    },
    palette: {
      accent: { l: 0.82, c: 0.12, h: 195 },
      secondary: { l: 0.76, c: 0.13, h: 50 },
      // Deep-sea blue ground, the still's own edge.
      base: { l: 0.15, c: 0.04, h: 235 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "glow-tide", slot: "overlay" },
    },
  },
];
