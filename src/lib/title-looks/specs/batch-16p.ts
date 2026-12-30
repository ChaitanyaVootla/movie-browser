import type { TitleLook } from "../types";

/** Ranks 201 to 250, one hand-made prop each (Dec 26 2026), row P: Dragon Ball Super, Edge of Tomorrow, Mr. Robot. */
export const BATCH_16P: TitleLook[] = [
  {
    key: "series:62715",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Dragon Ball Super: he charges in the still, blue fire on a red sky, and the title charges with him. The drawing goes on over the dark side (red strokes, thin line groups, white spatter), the same flat blue fire burns round the title, stones hang in it. Press and hold: it grows, the ground cracks, stones rise; let go and a ring of wind goes out. Third click: it falls in, then stands there silver, tall and quiet. The fire stops at his outline (power-aura.ts, people): change the still only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/8B3kEKWNWryyCdvTB95boNj4BZD.jpg", focal: { x: 0.5, y: 0.1 } },
      logo: { tmdbPath: "/sx3LCCSpYleEVTMiEPpUCUhnkzM.png", scale: 1.35 },
    },
    palette: {
      accent: { l: 0.72, c: 0.15, h: 235 },
      secondary: { l: 0.62, c: 0.22, h: 22 },
      base: { l: 0.11, c: 0.04, h: 18 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "power-aura", slot: "overlay" },
    },
  },
  {
    key: "series:62560",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Mr. Robot: his mind and the picture fail in the same way. The still is broken like a damaged video already; its rows go on over the dark side and the black of his hoodie runs out of his back in blocks, behind the title, the red and the cyan coming after. The hand drags the blocks like wet paint, a click spoils a patch, and it mends itself, wrong at first. Third click: all of it falls into large blocks of colour, one clean line walks through and it is whole, until it tears again. He himself is never touched (layout.ts, PEOPLE): change the still only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/4ceSkV7cmCon4exXaZwuhW1VdE0.jpg", focal: { x: 0.5, y: 0.2 } },
      logo: { tmdbPath: "/3Pb1cN9lrNWmkLHpq1AU71HPyGL.png", scale: 1.3 },
    },
    palette: {
      accent: { l: 0.6, c: 0.22, h: 26 },
      secondary: { l: 0.8, c: 0.1, h: 200 },
      base: { l: 0.1, c: 0.02, h: 255 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "data-rot", slot: "overlay" },
    },
  },
];
