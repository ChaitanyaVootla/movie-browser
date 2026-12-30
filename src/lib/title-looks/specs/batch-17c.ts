import type { TitleLook } from "../types";

/** Done again after the owner's ratings of Dec 27 2026, row C: Pirates of the Caribbean: Dead Man's Chest, Vikings. */
export const BATCH_17C: TitleLook[] = [
  {
    key: "movie:58",
    version: 2,
    frozenAt: "2026-12-27",
    tier: "top",
    notes:
      "The poster everybody knows: Jack with his pistol up, Will and Elizabeth on sea-green, a heap of skulls at the edge. The wall of the still goes on behind the title, and on wet sand before it stands THE chest of the title: black oak, forged straps, a padlock, weed and barnacles, of our own design. Something in it beats: the lid lifts a hair, an ember light runs along the gap. The hand lifts the lid against its weight and it slams; a knock is answered; the third time it opens by itself, light and mist roll out and a heavy beat runs through title and picture. Never shows what is inside. Where the chest stands and the outline of the people are fitted to this still (sea-chest/chest.ts, sea-chest/sea-chest.ts): a new still needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/1iK6hb8gGkcY8zJhoNUyWDOXCho.jpg", focal: { x: 0.2, y: 0.35 } },
      logo: { tmdbPath: "/klL7YctrcTslQqx8PQAG08xe3Cg.png", scale: 1.2 },
    },
    palette: {
      accent: { l: 0.72, c: 0.17, h: 38 },
      secondary: { l: 0.68, c: 0.09, h: 165 },
      base: { l: 0.09, c: 0.02, h: 170 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "sea-chest", slot: "overlay" },
    },
  },
  {
    key: "series:44217",
    version: 2,
    frozenAt: "2026-12-27",
    tier: "top",
    notes:
      "Vikings: Ragnar broods on his throne under a grey sky. The storm of the still goes on behind the title, a far shore under it, and a huge weathered oak beam runs in from the left to the foot of the throne; the first letter stands in it with its point. In its end sits a heavy bearded axe of our own: hammered iron, ground edge, ash handle with leather. Pull the handle and it creaks and comes free; let go or click and it flies end over end and bites where it was sent, chips fly, the handle trembles, cuts stay. The third time it splits the beam from end to end, gold light stands in the crack, then the beam is whole again. The beam's end and the handle's length keep clear of his cloak on this still (bearded-axe/throw.ts): a new still needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/uoyVGQ2nMGZSYyXdUNg6m7KxLaR.jpg", focal: { x: 0.7, y: 0.2 } },
      logo: { tmdbPath: "/zCZc25Mb75CO5rY2ouiHiS7vpGz.png" },
    },
    palette: {
      accent: { l: 0.78, c: 0.1, h: 78 },
      secondary: { l: 0.6, c: 0.04, h: 235 },
      base: { l: 0.11, c: 0.012, h: 60 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "bearded-axe" },
    },
  },
];
