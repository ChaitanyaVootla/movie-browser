import type { TitleLook } from "../types";

/** Done again after the owner's ratings of Dec 27 2026, row B: Rogue One, Captain Marvel, Black Mirror. */
export const BATCH_17B: TitleLook[] = [
  {
    key: "movie:330459",
    version: 3,
    frozenAt: "2026-12-27",
    tier: "top",
    notes:
      "The three of them in the dark with the stolen plans shining on their faces. So the plans stand where that light comes from: a hologram of a huge round station of our own drawing, about ten thousand fine lines deep (hull cut open, decks, shafts, core), over a projector on the floor; its light lies in the air, on the ground and on the letters. The hand turns it and pulls the shells apart, clicks go a layer deeper, the third finds the one line that leads from the hull to the core. No dish and no lettering: ours is not the film's design. Outline of the people is traced on this still (stolen-plans/layout.ts): a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/mNrJnlKVaAcXKW38X38NnwpFYRo.jpg", focal: { x: 0.7, y: 0.35 } },
      logo: { tmdbPath: "/3FNvSaHJ7IOrmIMZg2GKZCoa6P2.png", scale: 1.15 },
    },
    palette: {
      accent: { l: 0.8, c: 0.1, h: 215 },
      secondary: { l: 0.62, c: 0.1, h: 205 },
      base: { l: 0.09, c: 0.02, h: 205 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "stolen-plans", slot: "overlay" },
    },
  },
  {
    key: "movie:299537",
    version: 3,
    frozenAt: "2026-12-27",
    tier: "top",
    notes:
      "The still in which her hair burns with light. So it goes on burning: out of her hair a gold stream and from her shoulder a blue one run over the whole dark side, some nine hundred threads of light in twisted ribbons, through deep space of the picture's own blue; the title stands in it with lit edges. A stroke pulls a bright tail behind the hand, a click throws a bolt that bursts softly, the third gathers all of it into a star behind the title that goes out as one slow ring; then the light grows out of her again. Light, never flames, and never the drawn aura of power-aura. Her outline is traced on this still (photon-fire/layout.ts): a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/10csMIye4Vmr5lJpx3cdmMN8FOT.jpg", focal: { x: 0.5, y: 0.35 } },
      logo: { tmdbPath: "/bZWLEQL9CSON70By6g8Ny9WPPjl.png" },
    },
    palette: {
      accent: { l: 0.68, c: 0.2, h: 30 },
      secondary: { l: 0.62, c: 0.2, h: 300 },
      base: { l: 0.1, c: 0.03, h: 275 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "photon-fire", slot: "overlay" },
    },
  },
  {
    key: "series:42009",
    version: 3,
    frozenAt: "2026-12-27",
    tier: "top",
    notes:
      "A black mirror is a screen that is switched off: one sees the room behind one. The picture's black goes on as perfect glass over the whole hero; in it a dark room far out of focus, an open door with a cold light, and somebody who stands much too close behind us: only a soft head and shoulders, one weak cold edge, never a face, never a drawn figure. When the hand moves nobody is there; each time it rests somebody is back, a little nearer. A touch wakes the pixels, a click breaks the glass; the second makes the light fail, the third lights the pane up cold and somebody stands right behind the letters. The long crack of the picture runs on exactly through the cut in the title's letters: the cracks are measured on this still and this logo (black-glass/cracks.ts), change either only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/mh6gP5cljG1WzlFQqe2S0pKHjP6.jpg", focal: { x: 0.8, y: 0.5 } },
      logo: { tmdbPath: "/sDyeFy6ec54RTknQJwG5qLu20qY.png" },
    },
    palette: {
      accent: { l: 0.84, c: 0.05, h: 235 },
      secondary: { l: 0.74, c: 0.12, h: 62 },
      base: { l: 0.06, c: 0.008, h: 250 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "black-glass", slot: "overlay" },
    },
  },
];
