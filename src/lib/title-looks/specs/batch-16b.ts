import type { TitleLook } from "../types";

/** Ranks 201 to 250, one hand-made prop each (Dec 26 2026), row B: Terminator 2: Judgment Day, The Terminator, Star Wars: Episode III - Revenge of the Sith. */
export const BATCH_16B: TitleLook[] = [
  {
    key: "movie:280",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Terminator 2: the title is liquid metal. It stands thick and round in a pool that lies on the dark side like a mirror and carries on the still's cold smoke; the hand goes through it like through mercury, drops fly off, roll and are taken back; third click: it melts flat, silence, and rises out of the pool. At rest this logo's white letters are the chrome and its red outline the red-lit groove between them (heavy() in material.ts), so another logo needs a new look at that. The pool ends in front of the motorcycle (liquid-steel.ts, people outline): change the still only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/izkMjmhauFx9DjoBQqM5sM5WAwE.jpg", focal: { x: 0.66, y: 0.12 } },
      logo: { tmdbPath: "/xlnwUwRjB5u1E4jLjV1dEVc5lqS.png", scale: 1.2 },
    },
    palette: {
      accent: { l: 0.76, c: 0.1, h: 220 },
      secondary: { l: 0.58, c: 0.18, h: 22 },
      base: { l: 0.115, c: 0.026, h: 235 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "liquid-steel", slot: "overlay" },
    },
  },
  {
    key: "movie:218",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Terminator ends in a factory press: the title stands as thick steel between two huge oily plates with a dying red light behind them. The hand works the press, it squeals and throws sparks and the title holds; third click: it shuts, the light goes out, a second later it opens again and the title stands there red-hot. The still's own red rays fall across the steel; a guide column stands before the plates' right end, in front of the man (steel-press.ts, people outline): change the still only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/ffdqHMWkh1h9MABwIfbfRJhgFW6.jpg", focal: { x: 0.5, y: 0.1 } },
      logo: { tmdbPath: "/hdVL9WCFXxCFrsWH0R8UnhptHso.png", scale: 1.1 },
    },
    palette: {
      accent: { l: 0.6, c: 0.22, h: 27 },
      secondary: { l: 0.7, c: 0.05, h: 245 },
      base: { l: 0.09, c: 0.012, h: 20 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "steel-press", slot: "overlay" },
    },
  },
  {
    key: "movie:1895",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Revenge of the Sith ends on the volcano planet: a slow river of lava comes out of the still's red smoke and runs past under the title, black crust plates with glowing gaps. The hand breaks the crust and stirs lava that cools from white to red to black; clicks throw up thick splashes; third click: a fountain, the whole river glows, the crust closes again. The land ends in front of the faces (lava-river.ts, people outline): change the still only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/uuh6uNEGqLCU7wQ2L4xMqYv0DPr.jpg", focal: { x: 0.7, y: 0.3 } },
      logo: { tmdbPath: "/uqVHXsqPzsLyq1M4xfsglaZSN7l.png", scale: 1.1 },
    },
    palette: {
      accent: { l: 0.72, c: 0.18, h: 52 },
      secondary: { l: 0.82, c: 0.13, h: 88 },
      base: { l: 0.1, c: 0.03, h: 25 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "lava-river", slot: "overlay" },
    },
  },
];
