import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group X: The 100, Supernatural, Naruto Shippūden. */
export const BATCH_15X: TitleLook[] = [
  {
    key: "series:1622",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The first season's own picture: the brothers and their car on a night road under lightning. The photo's own headlights shine: the car is completed from its own other side and painted solid black, its road, sky and mist go on to the left into a wood of tall trunks, and the title stands in the two beams. The hand steers them and tears the mist; a click is full beam and spinning wheels, the second lightning, and on the third the lamps fail, come back, something stands there (a silhouette of our own), fail again, and nothing was there. Lamps, road and people are measured on this still (road-lights/road-lights.ts): change it only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/ncDCKfs9IFw2tqFyvfpPoSUo6Do.jpg", focal: { x: 0.5, y: 0.1 } },
      logo: { tmdbPath: "/tUuw06GOurVEmJWg4B39OTA1Jsm.png", scale: 1.25 },
    },
    palette: {
      accent: { l: 0.84, c: 0.13, h: 92 },
      secondary: { l: 0.66, c: 0.13, h: 38 },
      base: { l: 0.09, c: 0.018, h: 250 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "road-lights", slot: "overlay" },
    },
  },
  {
    key: "series:31910",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Naruto Shippuden: he leaps over the village under a wide sky and reaches out to us. The village hidden in the leaves and the spinning ball of wind he is known for come together in our own way: wind, seen only by the leaves it carries, streams over the title and winds itself into a turning ball of leaves with light in its middle, beside his open hand. It follows the visitor's hand, faster circles make it tighter, letting go throws it. His outline is traced on this still (leaf-spiral/layout.ts), so a new image needs a new trace.",
    images: {
      backdrop: { tmdbPath: "/768tmD6TajPbT1Ggn0AdAWfJVZH.jpg", focal: { x: 0.65, y: 0.1 } },
      logo: { tmdbPath: "/mAybxG37oAfGSnmJyBKfqbIHEec.png", scale: 1.2 },
    },
    palette: {
      accent: { l: 0.76, c: 0.17, h: 58 },
      secondary: { l: 0.72, c: 0.12, h: 235 },
      base: { l: 0.13, c: 0.035, h: 245 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "leaf-spiral", slot: "overlay" },
    },
  },
];
