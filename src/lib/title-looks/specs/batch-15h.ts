import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group H: La La Land, The Hangover, The Imitation Game. */
export const BATCH_15H: TitleLook[] = [
  {
    key: "movie:313369",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "La La Land: the two of them running hand in hand through a deep blue sky of stars. In front of it hangs the curtain of a grand old theatre, our own: heavy midnight-blue velvet in deep folds with a worn gold fringe, and the title of pale silk on it. The nap turns under the hand, so that one can draw and write in it; the third go raises the curtain, and the night goes on behind the whole title. The still is moved aside and its sky is carried on by ours (velvet/layout.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/mVaaQUAtAsKajU0CXd4Dw79lua2.jpg", focal: { x: 0.5, y: 0.3 } },
      logo: { tmdbPath: "/97DYpdDmiOpfn9l9I2dGxDH01t1.svg" },
    },
    palette: {
      accent: { l: 0.82, c: 0.155, h: 88 },
      secondary: { l: 0.55, c: 0.2, h: 285 },
      base: { l: 0.115, c: 0.04, h: 272 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "velvet" },
    },
  },
  {
    key: "movie:18785",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Hangover: the morning after. A real glass of water on the bar in front of the three of them, in the gold light of the poster still; a tablet hops in and fizzes. Take the glass and the water swings, a click sends the next tablet, the third go sends them all: it boils over and leaves a gold ring in the glass. The still is moved aside for it (smaller on narrow screens), and faces, sleeve and light were measured on this still in fizz-glass/layout.ts: a new image needs new numbers there, without them nothing is drawn.",
    images: {
      backdrop: { tmdbPath: "/Ap6u3M5W0Lg2yiMrmdOZpnIW1Zk.jpg", focal: { x: 0.6, y: 0.3 } },
      logo: { tmdbPath: "/zGE94lRWDqIB84MSnG8lPxHfSS.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.14, h: 78 },
      secondary: { l: 0.68, c: 0.16, h: 48 },
      base: { l: 0.115, c: 0.025, h: 55 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "fizz-glass" },
    },
  },
  {
    key: "movie:205596",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Imitation Game: Turing and Joan before the dark of the hut. Where the poster has its machine stands a wall of heavy letter drums, our own: black and oxblood Bakelite between worn brass rims, ivory letters cut into them. It runs, the drums stop one after the other and the scramble has become the title, its letters lit from inside. Spin a drum, sweep along a row; on the third go the whole wall runs, asks Turing's own question, can machines think, and gives the title back while the rest stops drum by drum. His outline and the light are measured on this still (letter-wheels/layout.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/px0FdEXQbItkjhlY3NLp8AyIl55.jpg", focal: { x: 0.62, y: 0.35 } },
      logo: { tmdbPath: "/nA8ntmmUF1JXnNDMyP2TB4gTNyj.png" },
    },
    palette: {
      accent: { l: 0.76, c: 0.14, h: 78 },
      secondary: { l: 0.5, c: 0.15, h: 25 },
      base: { l: 0.1, c: 0.014, h: 30 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "letter-wheels" },
    },
  },
];
