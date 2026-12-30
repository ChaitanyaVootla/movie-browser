import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group M: Ready Player One, I Am Legend, Return of the Jedi. */
export const BATCH_15M: TitleLook[] = [
  {
    key: "movie:1892",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Luke with the green blade in front of the black mask, and the giant trees of the forest moon in green mist. The prop is that forest going on towards us on the left, out of the still's own trees: giant redwoods with furrowed bark, trunks behind trunks in the mist, sunbeams they cut, and ferns with every leaflet. The hand parts the mist and bends the ferns, a gust lets needles fall and the sun in, and the third go is something very fast that tears through between the trunks twice, only light and wind. Trunks, boughs and light are fitted to this still (fern-fog/layout.ts, trees.glsl.ts): a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/r2IOBOeg5wLfLtyOnT5Pur6Tl4q.jpg", focal: { x: 0.5, y: 0.35 } },
      logo: { tmdbPath: "/cE6u9pCPWofUS2npS0apTrOXhTb.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.19, h: 138 },
      secondary: { l: 0.74, c: 0.08, h: 118 },
      base: { l: 0.115, c: 0.022, h: 140 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "fern-fog", slot: "overlay" },
    },
  },
  {
    key: "movie:6479",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "I Am Legend: every evening before the sun goes down he closes the steel shutters of his house, because of what comes at night. We stand inside: a window in a brick wall, the title cut through riveted steel so that the last light comes in through the letters, and beside the wall the empty street where he walks home with the dog. The hand pulls the shutter up on its chain; a click is a blow from outside that dents the steel; the third is the night. What is outside is never shown. He and the dog are measured on this still (night-shutters/night-shutters.ts), so a new image needs a new outline.",
    images: {
      backdrop: { tmdbPath: "/qg0OLFasb1kNrAhKjqh4zTW37pS.jpg", focal: { x: 0.5, y: 0.2 } },
      logo: { tmdbPath: "/5ffl0wnYvirnyEDut48ClJazV6z.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.14, h: 82 },
      secondary: { l: 0.66, c: 0.13, h: 52 },
      base: { l: 0.115, c: 0.024, h: 62 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "night-shutters", slot: "overlay" },
    },
  },
  {
    key: "movie:333339",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Ready Player One: the visor, one world in front of it and another behind it. The edge of the picture breaks up into thousands of small lit cubes that run on in the colours of the other world, and the title is built of them. A hand pushes them in, they come back one by one. The clicks are the three keys: copper sends a ring through the wall, jade raises steps round the hand, and crystal brings out what everybody in the film is looking for, a big painted egg; then the wall builds itself again.",
    images: {
      backdrop: { tmdbPath: "/1fZ7dWmgOMeBhTY4bXogbv3AMxw.jpg", focal: { x: 0.5, y: 0.5 } },
      logo: { tmdbPath: "/dvy2Q8FXFLWGy9GTWC6xhP301aZ.png" },
    },
    palette: {
      accent: { l: 0.72, c: 0.17, h: 285 },
      secondary: { l: 0.82, c: 0.13, h: 205 },
      base: { l: 0.1, c: 0.04, h: 280 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "voxel-wall", slot: "overlay" },
    },
  },
];
