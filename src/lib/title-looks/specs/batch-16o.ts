import type { TitleLook } from "../types";

/** Ranks 201 to 250, one hand-made prop each (Dec 26 2026), row O: The Queen's Gambit, Knives Out, Ice Age. */
export const BATCH_16O: TitleLook[] = [
  {
    key: "series:87739",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Queen's Gambit: she sees the game on the ceiling, big wooden men hanging upside down from the dark. They hang between the title and her eyes, lit from below; the pawn slides to c4, the move the series is named after, and from there a real Queen's Gambit is played. The hand pushes them over, they go back to their squares; clicks play the next moves, taken men dissolve; the third plays the whole game in five seconds until the black king falls up to the ceiling, then everything stands anew.",
    images: {
      backdrop: { tmdbPath: "/AtaWbcGces1EJvkJygnbhBkGbFn.jpg", focal: { x: 0.1, y: 0.3 } },
      logo: { tmdbPath: "/mejRXrBsPKQ5GyPbBsTRxEqNiPP.png", scale: 1.3 },
    },
    palette: {
      accent: { l: 0.8, c: 0.1, h: 76 },
      secondary: { l: 0.62, c: 0.15, h: 38 },
      base: { l: 0.13, c: 0.018, h: 58 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "ceiling-chess" },
    },
  },
  {
    key: "movie:546554",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Knives Out: everybody is a suspect. The dark panelled wall of the house goes on round the title, and the old man's collection hangs on it: knives and daggers of our own in steel, brass, horn and wood, and every point is turned to one of the family. They change their minds by themselves, follow the hand wherever it goes and tremble when it stands still; clicks make them flinch and spin; the third turns them all on one of their own, which falls out of the wall and proves harmless, its blade slides into the handle.",
    images: {
      backdrop: { tmdbPath: "/aohii8rsyAFpMyVBRwZFxyb1CdV.jpg", focal: { x: 0.08, y: 0.4 } },
      logo: { tmdbPath: "/rzavhAKuFsNbvADXmVC5bDDQocR.png", scale: 1.4 },
    },
    palette: {
      accent: { l: 0.86, c: 0.17, h: 92 },
      secondary: { l: 0.58, c: 0.2, h: 26 },
      base: { l: 0.13, c: 0.025, h: 32 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "pointing-knives" },
    },
  },
  {
    key: "movie:425",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Ice Age: one acorn too many. He falls through the blue glacier with his mouth wide open, and what he is after lies on the brow of the ice beside the title: an ordinary acorn. The glacier of the picture goes on round the letters, old blue ice with bubbles, healed cracks and snow. Pressed in anywhere, the acorn makes the ice crack, blocks shift and light goes through them, then it freezes together again; the third time the whole wall comes down in blocks and powder, the acorn rolls out unharmed and rides up on the new ice.",
    images: {
      backdrop: { tmdbPath: "/jHzsYz7zEFV5rMutLH3aezpccXM.jpg", focal: { x: 0.15, y: 0.4 } },
      logo: { tmdbPath: "/o2dJGLPODV3jz9rWsX1hERFAh7X.png", scale: 1.4 },
    },
    palette: {
      accent: { l: 0.82, c: 0.1, h: 225 },
      secondary: { l: 0.62, c: 0.11, h: 60 },
      base: { l: 0.17, c: 0.05, h: 238 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "glacier-nut" },
    },
  },
];
