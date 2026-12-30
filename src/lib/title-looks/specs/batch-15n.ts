import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group N: Lucy, Whiplash, Baby Driver. */
export const BATCH_15N: TitleLook[] = [
  {
    key: "movie:240832",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Lucy: half her face stands in the dark, and out of that dark her nerves go on: cells and fine branching threads of light that grow across the hero and end in the title (the page logo is hidden, the prop draws it). A signal in the gold of her eye runs along them into the letters. The hand grows threads of its own, the third click is everything at once, then the light runs home to her. The threads come out from behind her hair and never lie on her (light-nerves/light-nerves.ts): change the still only with a new trace there.",
    images: {
      backdrop: { tmdbPath: "/qORjlBXBzyW6q3mt4KOxpOUomr3.jpg", focal: { x: 0.85, y: 0.3 } },
      logo: { tmdbPath: "/vZ8nsmT6PlrBOvYQC5h5rJKvEVY.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.13, h: 78 },
      secondary: { l: 0.72, c: 0.1, h: 262 },
      base: { l: 0.09, c: 0.03, h: 280 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "light-nerves", slot: "overlay" },
    },
  },
  {
    key: "movie:244786",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Whiplash: the left side is one gigantic hammered bronze cymbal in the stage light of the still, the title stamped on it in black like a maker's mark (the page logo is hidden, the prop draws it). It rocks under the hand, a stroke rubs it bright, hits ring in waves and throw the sweat off; the third click is a roll that is choked into dead silence until one red drop falls. The prop moves the still to the right by up to 330 px so that he stays free (stand.ts): change the still only with a new trace and new numbers there.",
    images: {
      backdrop: { tmdbPath: "/bF8eIIIJJoMZf2mFibAejqEGQcX.jpg", focal: { x: 0.5, y: 0.1 } },
      logo: { tmdbPath: "/kTmh3W4iWQnNUcnYNgxgOVhpzCe.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.13, h: 82 },
      secondary: { l: 0.6, c: 0.17, h: 28 },
      base: { l: 0.09, c: 0.008, h: 70 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "brass-cymbal", slot: "overlay" },
    },
  },
  {
    key: "movie:339403",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Baby Driver: a half clear red record seen from just above it lies there like a road by night, trails of light in its grooves as on a long exposed picture; the stencil title is printed on it (the page logo is hidden, the prop draws it). The hand scratches the record and the title rides along, a click is one scratch, the second four beats through all grooves, the third lets the title drive a whole round and skid back into its place. The record sinks into the dark before his face, and below 1024 px the prop moves the still up to 110 px to the right (vinyl-groove/record.ts): change the still only with new numbers there.",
    images: {
      backdrop: { tmdbPath: "/oFom12vWaX0Hpbj9vocfzhNg9dB.jpg", focal: { x: 0.8, y: 0.2 } },
      logo: { tmdbPath: "/gfcPIVLvdmOyA4haRl8u8ipyq5V.png" },
    },
    palette: {
      accent: { l: 0.68, c: 0.2, h: 22 },
      secondary: { l: 0.72, c: 0.1, h: 225 },
      base: { l: 0.12, c: 0.045, h: 255 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "vinyl-groove", slot: "overlay" },
    },
  },
];
