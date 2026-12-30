import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group O: Captain Marvel, Now You See Me, The Hunger Games: Mockingjay - Part 1. */
export const BATCH_15O: TitleLook[] = [
  {
    key: "movie:75656",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Playing cards on the stage's own wall of lamps: the picture's grid of bulbs goes on to the left, and a wall of cards (our own red back with a lattice and a small sun, plain pips, no maker's design) hangs before it. The title is printed over two rows of cards on both sides, black on white and gold on red. A stroke turns the cards it passes, a click takes a card, the second turns every card into that one, the third makes the whole wall vanish so that only the lamps are left, then it is back. The grid follows the logo's box, the lamps the still's own spacing (card-wall/card-wall.ts).",
    images: {
      backdrop: { tmdbPath: "/zFiUfDYCevV6ilJL26ehcnc0e3c.jpg", focal: { x: 0.7, y: 0.15 } },
      logo: { tmdbPath: "/y5h5dDqF3ox3KOMUYrjIH7bRQeg.png", scale: 1.2 },
    },
    palette: {
      accent: { l: 0.85, c: 0.16, h: 90 },
      secondary: { l: 0.55, c: 0.2, h: 25 },
      base: { l: 0.1, c: 0.015, h: 40 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "card-wall", slot: "overlay" },
    },
  },
  {
    key: "movie:131631",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Mockingjay - Part 1 is the war of the broadcasts, so the dark side is the front of an old radio: a long backlit glass scale that the fire of the still lights from the right, speaker cloth under it with the title on it. The scale has the thirteen districts; the needle rests on 13, the lamp behind 12 is dead. Dragging tunes: between two numbers title and picture tear and hiss, she alone stands clear; left to itself the needle finds 13 again. The second click lights one district after the other, the third cuts the power and lets the picture's own fire run through the glass. Own shapes, no bird. Her outline and the left end of the fire are measured on this still: a new image needs new numbers in radio-dial/radio.ts.",
    images: {
      backdrop: { tmdbPath: "/nuz3ZqfqkCBiiQ4H6s8sbbf4dVJ.jpg", focal: { x: 0.7, y: 0.3 } },
      logo: { tmdbPath: "/kQzZ9i5e2uHJ1ayT72Q4qetdnf2.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.16, h: 62 },
      secondary: { l: 0.58, c: 0.2, h: 35 },
      base: { l: 0.08, c: 0.02, h: 45 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "radio-dial", slot: "overlay" },
    },
  },
];
