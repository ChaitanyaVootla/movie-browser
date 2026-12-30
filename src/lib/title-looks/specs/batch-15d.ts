import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group D: Get Out, Shrek, Batman v Superman: Dawn of Justice. */
export const BATCH_15D: TitleLook[] = [
  {
    key: "movie:419430",
    version: 1,
    frozenAt: "2026-12-25",
    tier: "top",
    notes:
      "Get Out: Chris in the armchair, the second before he falls. The prop is the cup of tea she stirs: circle the pointer round it and with every turn he sinks, the photograph a small far window, the letters and a falling man adrift in pure black; stop and he comes up, a tap does it all by itself, and from the second time down a camera flash throws everything back. His face and the letters are measured on this still and logo (sunken-place/layout.ts, letters.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/nZQi8Mdk1aIlJn4jnOBkilOecH7.jpg", focal: { x: 0.62, y: 0.3 } },
      logo: { tmdbPath: "/dJ3LNGrU9Mav7xkpcQb8N53ggWY.png" },
    },
    palette: {
      accent: { l: 0.76, c: 0.1, h: 70 },
      secondary: { l: 0.62, c: 0.12, h: 255 },
      base: { l: 0.1, c: 0.012, h: 50 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "sunken-place" },
    },
  },
  {
    key: "movie:808",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Shrek: the doorway in the dark swamp. The prop is a warm, thick bog of our own that runs on from the still's own bank under the title: the letters stand in it a little sunk, domes of mud swell under a thinning skin and burst from one point, two dragonflies change places on the letters, reeds move at the edge. Hold to grow a bubble, drag a letter out by its strings; the third go is one deep breath of the whole bog. The bank and his place are measured on this still (bog-bubbles/layout.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/2Biv1mSzaaxWOqvcnDZn4GcYEAb.jpg", focal: { x: 0.5, y: 0.5 } },
      logo: { tmdbPath: "/mEtAnquVJzgMwmBeZNw4fhccj2s.png" },
    },
    palette: {
      accent: { l: 0.78, c: 0.16, h: 112 },
      secondary: { l: 0.72, c: 0.13, h: 82 },
      base: { l: 0.115, c: 0.018, h: 128 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "bog-bubbles" },
    },
  },
  {
    key: "movie:209112",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Batman v Superman: face to face in the night rain, and the prop is the versus itself: two weathers press against each other along one front that runs through the v of the title and up between the two faces. Above and left of it night, storm cloud and rain, the first name in wet steel; below and right a red dawn with the sun rising over his shoulder, the second name glowing. The hand carries the weather of its own side with it, letters heat up at once and cool hissing in the rain; the third click lets both sides collide, a ring blows every drop away, and for a moment it is clear, dry first light. The outline of both men, the gap between their faces and the sun are measured on this still, and the four lines and the v on this stacked logo (storm-front/storm.ts, front.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/doiUtOHzcxXFl0GVQ2n8Ay6Pirx.jpg", focal: { x: 0.6, y: 0.3 } },
      logo: { tmdbPath: "/lFcovRoYMyJtYxCGIVgOanxuAso.png", scale: 1.2 },
    },
    palette: {
      accent: { l: 0.74, c: 0.07, h: 262 },
      secondary: { l: 0.74, c: 0.15, h: 58 },
      base: { l: 0.115, c: 0.022, h: 268 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "storm-front" },
    },
  },
];
