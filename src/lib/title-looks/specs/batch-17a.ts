import type { TitleLook } from "../types";

/** Done again after the owner's ratings of Dec 27 2026, row A: World War Z, The Hobbit: The Desolation of Smaug, The Hateful Eight. */
export const BATCH_17A: TitleLook[] = [
  {
    key: "movie:72190",
    version: 3,
    frozenAt: "2026-12-27",
    tier: "top",
    notes:
      "World War Z: the picture everybody remembers: a tower of climbing people under a helicopter, black against a stormy sky. The same crowd comes out from under that tower, runs along the ground to the left and piles up at the title, body over body; far behind in the haze more of them run. The sky of the still goes on behind the letters without a seam. By themselves they grow up under the helicopter's tail and jump for it; the hand ploughs through them or draws them on, a click blows them apart, the second calls a tower to that point, the third lets all of them go over the title, then they come down. The figures are our own (bones in climbing-grains/figures.ts); foot of the heap and far way are measured on this still, so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/b8L5W6agQL2vyfnJDF4CkfIGa0O.jpg", focal: { x: 0.6, y: 0.4 } },
      logo: { tmdbPath: "/v6e7m9p16KNQd89VGehQ7Q7qdf6.png" },
    },
    palette: {
      accent: { l: 0.62, c: 0.21, h: 27 },
      secondary: { l: 0.84, c: 0.08, h: 80 },
      base: { l: 0.12, c: 0.014, h: 260 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "climbing-grains", slot: "overlay" },
    },
  },
  {
    key: "movie:57158",
    version: 3,
    frozenAt: "2026-12-27",
    tier: "top",
    notes:
      "The Hobbit: The Desolation of Smaug: a sea of coins, and one eye opens in it. The still is one hill of gold with ours: its own photographed coins go on to the left (other places of the still, brought to the same tone), and on them lie thousands of single coins that take size and colour from the picture, so no edge and no band is left. The hill breathes, a thorned tail shows for a moment under the coins and gold runs down; the hand digs furrows, clicks throw coins and set a slope sliding; the third: the whole tail comes up over the title with fire between its scales, gold pours off it, and it sinks again. What lies in the still as jugs and bowls is listed in gold-hoard/ground.glsl.ts (THINGS), so a new image needs a new list.",
    images: {
      backdrop: { tmdbPath: "/v2dPlEBSzwGazPyCmuth41LYilI.jpg", focal: { x: 0.6, y: 0.35 } },
      logo: { tmdbPath: "/2jbvN07hRA9K6pp1yUt3lAbjeXX.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.14, h: 85 },
      secondary: { l: 0.68, c: 0.17, h: 50 },
      base: { l: 0.13, c: 0.03, h: 75 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "gold-hoard" },
    },
  },
  {
    key: "movie:273248",
    version: 3,
    frozenAt: "2026-12-27",
    tier: "top",
    notes:
      "The Hateful Eight: \"you got to nail it shut!\" The plank wall of the still goes on as the old cabin door, the title painted on it; in the gap a winter forest stands in the blizzard. The hand pushes it shut and pulls it open, clicks nail boards across, the third tears all of it open and the title stands before the firs.",
    images: {
      backdrop: { tmdbPath: "/cDxcPmqwhAfpdHFB8mvIqDZslT9.jpg", focal: { x: 0.62, y: 0.25 } },
      logo: { tmdbPath: "/woVvmbCGojARd50gdjx0N32Ufh7.png", scale: 1.3 },
    },
    palette: { accent: { l: 0.55, c: 0.2, h: 22 }, secondary: { l: 0.82, c: 0.07, h: 260 }, base: { l: 0.13, c: 0.015, h: 50 } },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "nailed-door" },
    },
  },
];
