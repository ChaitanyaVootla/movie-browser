import type { TitleLook } from "../types";

/** Ranks 201 to 250, one hand-made prop each (Dec 26 2026), row Q: Hacksaw Ridge, Good Will Hunting. */
export const BATCH_16Q: TitleLook[] = [
  {
    key: "movie:324786",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Hacksaw Ridge: the wet cargo net on the cliff in the still's own smoke, the title standing on three of its rungs. Somebody nobody sees climbs in it. The hand pulls the rope and lets go, a click is a tug, the second sends the climber up under the hand. Third: one single rope with a canvas sling is let down by the arm's length, goes below with weight in it, comes back empty and waits (\"help me get one more\").",
    images: {
      backdrop: { tmdbPath: "/vDKRMZGFTKP9nQolzeSB1rB1w6p.jpg", focal: { x: 0.6, y: 0.1 } },
      logo: { tmdbPath: "/6lN3lQ3aWUtiLzTio8AGq1YkgJ9.png", scale: 1.4 },
    },
    palette: {
      accent: { l: 0.6, c: 0.19, h: 27 },
      secondary: { l: 0.72, c: 0.03, h: 130 },
      base: { l: 0.15, c: 0.008, h: 130 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "cliff-net" },
    },
  },
];
