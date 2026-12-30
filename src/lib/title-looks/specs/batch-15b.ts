import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group B: The Green Mile, Fantastic Beasts and Where to Find Them, The Revenant. */
export const BATCH_15B: TitleLook[] = [
  {
    key: "movie:497",
    version: 1,
    frozenAt: "2026-12-25",
    tier: "top",
    notes:
      "The Green Mile (1999): a quiet, lamp-lit film, so a small quiet life on its title. A wild field mouse of our own lives behind the letters under a hanging lamp: brown back, pale belly, ears the light shines through. It looks for crumbs, in bursts and dead stops along the tops of the letters, jumps their gaps, sits up and eats, and goes down again head first. Click and a crumb falls there; come fast and it is gone, hold still and it comes to smell at you; each third crumb brings two young ones out after it. Not the film's animal and none of its scenes. No weather: the lamps are the light. Traced on this still: its four ceiling lamps, and the men, who stay clear.",
    images: {
      backdrop: { tmdbPath: "/4DciiDvEMhQJyf4EaZErGjJZBAx.jpg", focal: { x: 0.7, y: 0.4 } },
      logo: { tmdbPath: "/zvl6GTeDHTpA3VQfaJH3Pw5MUjC.png", scale: 1.2 },
    },
    palette: {
      accent: { l: 0.82, c: 0.13, h: 84 },
      secondary: { l: 0.66, c: 0.11, h: 138 },
      base: { l: 0.12, c: 0.03, h: 140 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "mouse-spool" },
    },
  },
  {
    key: "movie:259316",
    version: 1,
    frozenAt: "2026-12-25",
    tier: "top",
    notes:
      "Fantastic Beasts and Where to Find Them (2016): New York 1926, and Newt has just seen that his case is open. It stands in the wet street of the still, will not stay shut, and lets out more each time.",
    images: {
      backdrop: { tmdbPath: "/2W42UdunNOojsPdvSqnrWRWjZkJ.jpg", focal: { x: 0.6, y: 0.3 } },
      logo: { tmdbPath: "/fdNIgUPYr7infIXXhtZZVKm0a9x.png", scale: 1 },
    },
    palette: {
      accent: { l: 0.8, c: 0.12, h: 78 },
      secondary: { l: 0.62, c: 0.08, h: 222 },
      base: { l: 0.13, c: 0.018, h: 62 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "beast-case" },
    },
  },
];
