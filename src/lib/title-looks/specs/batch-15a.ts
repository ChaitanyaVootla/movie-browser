import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group A: The Lion King, The Hobbit: An Unexpected Journey, Arrival. */
export const BATCH_15A: TitleLook[] = [
  {
    key: "movie:8587",
    version: 1,
    frozenAt: "2026-12-25",
    tier: "top",
    notes:
      "The Lion King: father and son on Pride Rock from behind, waiting for the light. Logo gold accent, dawn red secondary. The prop is the opening shot: it is still dark, and the sun lies under the picture's own horizon. Take it in your hand and lift it: a huge red-gold disc breaks through the haze, the light runs over the plain, the river, the rock, the two lions and the letters. Let go early and it sinks back. No weather: the heat and the birds are the air.",
    images: {
      backdrop: { tmdbPath: "/8mR5CbeWeAVwnMDE3dn8puZ884p.jpg", focal: { x: 0, y: 0.5 } },
      logo: { tmdbPath: "/5nj398rgsVQlWGEXQs0YmB7wpRh.png" },
    },
    palette: {
      accent: { l: 0.78, c: 0.16, h: 68 },
      secondary: { l: 0.58, c: 0.2, h: 32 },
      base: { l: 0.11, c: 0.03, h: 40 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "pride-sunrise" },
    },
  },
  {
    key: "movie:49051",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Hobbit: An Unexpected Journey: the wizard with hat and staff on the path, in the still's own daylight. Copper logo accent, turf green secondary. The prop is ours: his green hill grows on to the left in single blades of grass with wild flowers, under the title and over a round oak door (worn blue-green paint, forged straps, brass knob at the side, a ring of field stones). Wind waves run through the grass, the hand parts it, the knob drags the door open and firelight falls out; the third go makes the hill bloom from the door outwards. No weather: the wind, the seeds and the chimney's smoke are the air.",
    images: {
      backdrop: { tmdbPath: "/aimQXQtDjrCHMerFM7CkyVlVeO5.jpg", focal: { x: 0.76, y: 0.2 } },
      logo: { tmdbPath: "/rSwKh3o2ix7GWJekuuQXVVjYmeT.png" },
    },
    palette: {
      accent: { l: 0.76, c: 0.13, h: 62 },
      secondary: { l: 0.56, c: 0.11, h: 142 },
      base: { l: 0.12, c: 0.018, h: 145 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "round-door" },
    },
  },
  {
    key: "movie:329865",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Arrival: a huge dim shape and one small figure in cold fog. Grey accent with a breath of blue, the pale warmth of the light behind the fog as secondary. The prop is ours: we stand behind a big cold window pane, close to it. It mists over from breath, the visitor wipes and draws in it, drops gather and run, and what was drawn comes back out of the next mist. The title is painted on the glass. No weather: the breath is the air.",
    images: {
      backdrop: { tmdbPath: "/8MUZz7oPXQftFTslZpRP3CVMOoq.jpg", focal: { x: 0.3, y: 0.5 } },
      logo: { tmdbPath: "/hiGaS3437Cy6I9szoVPHSSvscjw.png", scale: 1.25 },
    },
    palette: {
      accent: { l: 0.8, c: 0.035, h: 235 },
      secondary: { l: 0.72, c: 0.06, h: 70 },
      base: { l: 0.13, c: 0.012, h: 240 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "breath-glass", slot: "behind-title" },
    },
  },
];
