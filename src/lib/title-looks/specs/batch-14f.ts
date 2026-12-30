import type { TitleLook } from "../types";

/** Top 100, one hand-made prop each (Dec 24 2026), group F. */
export const BATCH_14F: TitleLook[] = [
  {
    key: "movie:278",
    version: 3,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The Shawshank Redemption: Andy in the rain, arms out, lit gold from above. The dark side of the picture IS the prison wall: big rough old blocks and mortar, raked by the still's own light, broken open around him. The title stands before it. By itself a stone lets go and a shaft of light falls on the title; every tap or stroke breaks real pieces out, the rain and the gold behind them come through, and the wall closes again stone by stone. The third blow brings it all down: the title in light and rain, then the blocks set themselves again. His hands and head are measured on this still (stone-breach/layout.ts), so a new image needs new numbers.",
    images: {
      // Andy in the rain, light from above, darkness on his left: that is where the wall stands.
      backdrop: { tmdbPath: "/2YYOTdAI7vN4Iid3ckvtfr4NhTE.jpg", focal: { x: 0.52, y: 0.45 } },
      logo: { tmdbPath: "/8pPq3gJG4oWYonbL6DaHslJeCaM.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.13, h: 78 },
      secondary: { l: 0.7, c: 0.04, h: 240 },
      base: { l: 0.13, c: 0.025, h: 60 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "stone-breach" },
    },
  },
  {
    key: "movie:68718",
    version: 2,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "Django Unchained, and the visitor does it: the teaser's two silhouettes on a red field set hard right, the left empty. A heavy hand-forged chain with an open-bow shackle is wound through the letters of DJANGO and drawn tight to a stake in the still's own black grass. Pull it until a link opens, or click and it is shot through from the men's side: links and shackle fly past the lens, the letters spring free, a gust runs through the grass and the sky flares behind the two men. The iron lies about and can be thrown; after a while a new chain climbs out of the dark (the second break fells the stake). Light slow snow: the winter bounty ride.",
    images: {
      // Two silhouettes on a red field, hard right; the whole left is empty.
      backdrop: { tmdbPath: "/s4cJQaj40SwMifUrrdtdOJsjnRO.jpg", focal: { x: 0.78, y: 0.45 } },
      logo: { tmdbPath: "/jazJuNCTgENTamRtGIOG4rlqNF5.png" },
    },
    palette: {
      accent: { l: 0.92, c: 0.05, h: 95 },
      secondary: { l: 0.58, c: 0.22, h: 27 },
      base: { l: 0.16, c: 0.06, h: 27 },
    },
    layers: {
      air: [{ kind: "snow", zone: "stage", intensity: 0.7, density: 0.45, speed: 0.45, scale: 0.8, color: "white", wind: 160, seed: 68718 }],
      light: null,
      film: null,
      // Where the black grass meets the red sky in this still.
      skin: { id: "iron-chain", params: { horizon: 0.633 } },
    },
  },
  {
    key: "movie:16869",
    version: 3,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Inglourious Basterds: we lie on the forest floor and they look down at us. An old ash baseball bat of our own design lies on the title: by itself it knocks on the letters, tok, tok, tok, nearer and harder, and they hop with the leaves. Click, or pull it back and let go: it swings and the title goes out over the trees and drops back. The second go is a chop, the third a single O into the wood, and the tree tops shed leaves and twigs behind the two men. Bat and letters keep off both people.",
    images: {
      // The two of them from below, tree tops behind: the ground we lie on is ours to fill, lower left.
      backdrop: { tmdbPath: "/1Jpkm9qZcsT0mSyVXgs4VlGjPNI.jpg", focal: { x: 0.6, y: 0.25 } },
      logo: { tmdbPath: "/nHuOdKSpFdO0albyxSwFjgWeWEt.png", scale: 1.15 },
    },
    palette: {
      accent: { l: 0.87, c: 0.09, h: 98 },
      secondary: { l: 0.6, c: 0.08, h: 130 },
      base: { l: 0.12, c: 0.014, h: 130 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "ash-bat" },
    },
  },
  {
    key: "movie:106646",
    version: 2,
    frozenAt: "2026-12-24",
    tier: "top",
    notes:
      "The Wolf of Wall Street: Jordan at the microphone, pointing over the office party, gold confetti already in the air. Sell me this pen: a ballpoint lies across a bar napkin beside the title, a price on it; a click and it strikes the price out, writes twice as much and signs. The poster's yellow accent, money green secondary. The party's confetti drifts around the title, gold and cream only. Digital and glossy: no grain.",
    images: {
      // Jordan right of centre, a blurred crowd where the napkin lies (the arms-wide still has his open hand and a sharp crowd there).
      backdrop: { tmdbPath: "/rNyvxSf7KhhwLK7VTe7HTAo8Tbm.jpg", focal: { x: 0.62, y: 0.3 } },
      logo: { tmdbPath: "/2A8goscJLYq99rIQupJ4iYnKgGQ.png" },
    },
    palette: {
      accent: { l: 0.86, c: 0.16, h: 92 },
      secondary: { l: 0.72, c: 0.12, h: 150 },
      base: { l: 0.14, c: 0.015, h: 80 },
    },
    layers: {
      air: [{ kind: "confetti", zone: "stage", intensity: 0.8, density: 0.5, speed: 0.6, color: "warm", seed: 106646 }],
      light: null,
      film: null,
      skin: { id: "napkin-pen" },
    },
  },
];
