import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group AD: Westworld, Arcane, American Horror Story. */
export const BATCH_15AD: TitleLook[] = [
  {
    key: "series:63247",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Westworld: the saloon's player piano and the loop of its hosts. A giant roll of punched paper hangs before the picture's own low sun; the light falls through the holes, and the title is punched in it. The roll runs on by itself and always comes round to the same title again. The hand pulls it, punches new notes into it; the third go plays it wild until it rips, the memory is wiped and it starts from the beginning. The still is moved right so that both riders stand beside the title; their outline is measured on it (piano-roll/roll.ts): a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/pU1Vap8k2oFPuh5bffovmfi8vTQ.jpg", focal: { x: 0.5, y: 0.02 } },
      logo: { tmdbPath: "/418NJcFFqyg5lg5CdIMnQmJMjLl.png", scale: 1.15 },
    },
    palette: {
      accent: { l: 0.86, c: 0.12, h: 78 },
      secondary: { l: 0.7, c: 0.13, h: 5 },
      base: { l: 0.1, c: 0.025, h: 30 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "piano-roll", slot: "overlay" },
    },
  },
  {
    key: "series:1413",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The first season's own picture: the family of the house in their drawing room. The room's wall goes on to the left behind the title: old damask paper with water marks, coming off the plaster, over dark panels. A bare bulb hangs before it on a real pendulum, so the letters throw long shadows that wander; the hand pushes the bulb and tears the paper. On the second click somebody behind the paper presses a hand against it, on the third all of them do, all round the title, the paper gives way and there is only the wall. No blood, no faces. Window, door and people are measured on this still (bare-bulb/bare-bulb.ts): change it only with a new trace.",
    images: {
      backdrop: { tmdbPath: "/Y8gWy1oVQHDkc2TRlAgAAsaHVv.jpg", focal: { x: 0.5, y: 0.2 } },
      logo: { tmdbPath: "/n5H6i1xyiTqfcBzpoNLSrRXAO7M.png", scale: 1.15 },
    },
    palette: {
      accent: { l: 0.8, c: 0.12, h: 75 },
      secondary: { l: 0.55, c: 0.13, h: 28 },
      base: { l: 0.09, c: 0.018, h: 50 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "bare-bulb", slot: "overlay" },
    },
  },
  {
    key: "series:94605",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Arcane: the series is painted, so its own picture goes on as wet oil paint over the dark side. The braid leaves the still on the left and runs on as thick strokes of its blue and the other sister's pink, with real bristle ridges that catch the light; the title stands on one calm coat of indigo. The hand smears it (to the left blue, to the right pink), blue sparks run along the ridges, the third click stirs both colours into one great whirl that turns itself back. The still is moved right so that the end of the braid stands beside the title; where the braid leaves it is measured on this still: a new image needs new numbers in wet-oil/oil.ts.",
    images: {
      backdrop: { tmdbPath: "/5cvnxEHT3e39DvT6ARw4GNCFrB0.jpg", focal: { x: 0.5, y: 0.4 } },
      logo: { tmdbPath: "/jXLNOzeEA8AoJy92dJTUUZXTMxK.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.13, h: 225 },
      secondary: { l: 0.62, c: 0.22, h: 355 },
      base: { l: 0.09, c: 0.035, h: 280 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "wet-oil", slot: "overlay" },
    },
  },
];
