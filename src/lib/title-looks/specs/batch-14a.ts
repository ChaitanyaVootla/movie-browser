import type { TitleLook } from "../types";

/** Top 100, one hand-made prop each (Dec 24 2026), group A. */
export const BATCH_14A: TitleLook[] = [
  {
    key: "movie:68721",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "The suit that never quite works, and a man alone in the snow at Christmas. A worn gold-and-red gauntlet built from loose plates stands by the title; it bursts apart and flies back together, the last piece late. Sparse, slow snow.",
    images: {
      // The cracked helmet: worn gold and maroon in cold light, an empty blue-black left.
      backdrop: { tmdbPath: "/kPlCbOHbF18EjbM6hrQzasQKAzB.jpg", focal: { x: 0.68, y: 0.3 } },
      logo: { tmdbPath: "/eAeM2BKBzzP16OI2XhO3FyLhRUC.png", scale: 1 },
    },
    palette: {
      accent: { l: 0.8, c: 0.1, h: 82 },
      secondary: { l: 0.52, c: 0.17, h: 22 },
      base: { l: 0.125, c: 0.03, h: 245 },
    },
    layers: {
      air: [{ kind: "snow", zone: "full", intensity: 0.8, density: 0.4, speed: 0.5, scale: 0.8, wind: 12, color: "cool", seed: 68721 }],
      light: null,
      film: null,
      skin: { id: "mark42" },
    },
  },
  {
    key: "movie:100402",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Winter takes the title. Freezing rain has left a thick clear crust on the silver letters, heavy at one end and thin at the other: swollen lobes with old breaks, air and a white core inside, a short fur of hoarfrost where the wind came from, icicles below, lit cold from the right with a hint of yellow. It grows in spurts, always from ice that is there. The pointer is a warm hand that melts it, a drag scrapes it off in curls, a blow breaks it into plates, the second brings all of it down along the title, the third lets the cold out as window frost over the dark, which falls as diamond dust. No ice on the man, nothing taken from the film.",
    images: {
      // The bowed profile in storm teal: dark, quiet left, no steel arm in it.
      backdrop: { tmdbPath: "/yHB0eNR8rvCpn0VdghEwBsXAC0N.jpg", focal: { x: 0.5, y: 0.3 } },
      logo: { tmdbPath: "/J8t0t7v02hnREIQleYku7UNB8Y.png", scale: 1 },
    },
    palette: {
      accent: { l: 0.8, c: 0.045, h: 215 },
      secondary: { l: 0.55, c: 0.15, h: 25 },
      base: { l: 0.13, c: 0.022, h: 205 },
    },
    layers: {
      air: [{ kind: "fog", zone: "stage", intensity: 0.5, density: 0.6, speed: 0.5, color: "cool", band: { from: 0.45, to: 1 }, seed: 100402 }],
      light: null,
      film: null,
      skin: { id: "creeping-frost" },
    },
  },
  {
    key: "movie:271110",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Friends on two sides of one shield. The shield, scored by three claws, stands braced beside the title; a click fires a repulsor beam that splashes off it in sparks and light and pushes it back.",
    images: {
      // The bunker fight: two silhouettes and a burst of light, dark concrete on the left.
      backdrop: { tmdbPath: "/q1idB6nt4sg8aBsCo7o10r7VcWM.jpg", focal: { x: 0.5, y: 0.4 } },
      logo: { tmdbPath: "/eseYPFH24I6dY1yI81lzT5l2umg.png", scale: 1.1 },
    },
    palette: {
      accent: { l: 0.82, c: 0.09, h: 55 },
      secondary: { l: 0.62, c: 0.13, h: 240 },
      base: { l: 0.12, c: 0.015, h: 55 },
    },
    layers: {
      air: [{ kind: "dust", zone: "stage", intensity: 0.6, density: 0.6, speed: 0.5, color: "warm", seed: 271110 }],
      light: null,
      film: null,
      skin: { id: "repulsor" },
    },
  },
  {
    key: "movie:10138",
    version: 1,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Two of them back to back in the dark, sparks in the air, everything overloaded. Three thick power cables, torn out of whatever is above, hang live beside and over the title: they twitch, arc to the letters and heat them dull red. Take an end and it fires at whatever it is brought near; a click sends a surge down all of them; the third blows the fuse.",
    images: {
      // The two of them, beaten up, side by side in the blue-green night with embers behind.
      backdrop: { tmdbPath: "/jesRqfL9v6HNnowe795xjmuKUXl.jpg", focal: { x: 0.65, y: 0.3 } },
      logo: { tmdbPath: "/jnWEGRMTTshm1rdtdRPtWaDVgu.png", scale: 1 },
    },
    palette: {
      accent: { l: 0.82, c: 0.13, h: 75 },
      secondary: { l: 0.74, c: 0.1, h: 228 },
      base: { l: 0.13, c: 0.026, h: 215 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "live-cables" },
    },
  },
];
