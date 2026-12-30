import type { TitleLook } from "../types";

/** Ranks 201 to 250, one hand-made prop each (Dec 26 2026), row N: Alice in Wonderland, Ant-Man and the Wasp, Star Wars: Episode II - Attack of the Clones. */
export const BATCH_16N: TitleLook[] = [
  {
    key: "movie:12155",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Alice in Wonderland: the ground beside Alice opens into the rabbit hole, a deep well of earth, shelves and lamps in which a teapot, a clock and a key drift. A stroke falls deeper, a click drops something in; the third turns the well over and everything falls up.",
    images: {
      backdrop: { tmdbPath: "/ujlrk7q8wfiHYdexyuzXgMuPPa9.jpg", focal: { x: 0.6, y: 0.4 } },
      logo: { tmdbPath: "/68EAz3cW7bgNm4PDHMMoFIjKujr.png", scale: 1.35 },
    },
    palette: {
      accent: { l: 0.82, c: 0.1, h: 85 },
      secondary: { l: 0.7, c: 0.06, h: 240 },
      base: { l: 0.13, c: 0.02, h: 130 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "rabbit-hole" },
    },
  },
  {
    key: "movie:1894",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Attack of the Clones: rocks in the ring of dust, lit by the painted sun. The hand shoves them, they knock; a click brings silence, then one thin blue ring that cuts every rock through. The third sends three rings in three planes, then new rocks drift in.",
    images: {
      backdrop: { tmdbPath: "/aPSR2pe8HSetdcnimnvya59nYO1.jpg", focal: { x: 0.6, y: 0.4 } },
      logo: { tmdbPath: "/dAheDVZXhjQN6vUhncBrxjekQo2.png", scale: 1.3 },
    },
    palette: {
      accent: { l: 0.8, c: 0.1, h: 235 },
      secondary: { l: 0.75, c: 0.14, h: 55 },
      base: { l: 0.1, c: 0.015, h: 260 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "silent-ring" },
    },
  },
];
