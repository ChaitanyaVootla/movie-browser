import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group S: Star Wars: The Last Jedi, Man of Steel, Léon: The Professional. */
export const BATCH_15S: TitleLook[] = [
  {
    key: "movie:181808",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The two of them alone on the white salt plain, the giants in the dust behind. The prop is that plain coming on towards us: a thin white crust over deep red earth, with long red trails that run out to the horizon. The title is broken out of the salt, red on white. By itself something too fast to see tears a new trail and leaves its red powder in the air; the hand does the same; the third go blows all the salt off, white letters on a red plain, until the wind lays it down again. Horizon and people are measured on this still (salt-crust/salt-crust.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/yMGnWNdbGOQH453NeTnLJzwG83t.jpg", focal: { x: 0.5, y: 0.2 } },
      logo: { tmdbPath: "/fXYA8VIpvHZ8otYRlQJosfqhDME.png", scale: 1.25 },
    },
    palette: {
      accent: { l: 0.66, c: 0.2, h: 27 },
      secondary: { l: 0.84, c: 0.05, h: 90 },
      base: { l: 0.13, c: 0.03, h: 25 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "salt-crust", slot: "overlay" },
    },
  },
  {
    key: "movie:101",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "His best friend, he says: always happy, no questions. A big house plant in a clay pot stands on a window sill between the title and the golden street, the evening light comes through its leaves and throws the window and their shadows on the dark wall, over the title. Turn the pot, the leaves come back to the light by themselves; a stroke wipes the dust off a leaf, a click waters it, the third go unfolds a new leaf. Quiet, no weapons. The street and his face are fitted to this still (green-sill/layout.ts): change it only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/A4gVKikhhRKvniMbCVuGBRBvDzo.jpg", focal: { x: 0.7, y: 0.4 } },
      logo: { tmdbPath: "/zk95cZTDpYCow0wywAD482ddXjR.png", scale: 1.1 },
    },
    palette: {
      accent: { l: 0.8, c: 0.13, h: 72 },
      secondary: { l: 0.7, c: 0.11, h: 140 },
      base: { l: 0.11, c: 0.025, h: 55 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "green-sill", slot: "overlay" },
    },
  },
];
