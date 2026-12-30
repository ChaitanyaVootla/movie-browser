import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group Z: Vikings, Dark, Attack on Titan. */
export const BATCH_15Z: TitleLook[] = [
  {
    key: "series:1429",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Attack on Titan: a boy alone in the smoke in front of the wall, and something looks over it. The prop goes on with the picture's own wall: it runs towards us and grows until it leaves the frame, our own masonry, heat and steam behind it. Something heavy walks on the other side: every step shakes dust and grit out of the joints. The hand wipes soot off, a click cracks it, the third lets it blow off steam through every joint. Where the wall's top and foot run is measured on this still (steam-wall/wall.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/5rITFkmOr19TfgT7UcMQ95XsIOi.jpg", focal: { x: 0.5, y: 0.35 } },
      logo: { tmdbPath: "/csy774JSTIoo4KUkrFWtU9SHA8j.png" },
    },
    palette: {
      accent: { l: 0.74, c: 0.16, h: 52 },
      secondary: { l: 0.56, c: 0.19, h: 32 },
      base: { l: 0.1, c: 0.02, h: 40 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "steam-wall" },
    },
  },
  {
    key: "series:70523",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Dark: we stand in a cave of our own before the picture's cave, a lamp on a wire beside the title, the title over a black pool that mirrors it. Time runs the wrong way here: drops rise out of the pool to the dripstones and rings run together before they leap. The hand carries the lamp and leaves its light on the wall, the third click turns time round and plays all of it backwards while the R of the title faces the other way. Own rock, own lamp, no sign from the series. The boy's outline and the share that moves the still on narrow screens are measured on this still: a new image needs new numbers in cave-drip/cave.ts.",
    images: {
      backdrop: { tmdbPath: "/75HgaphatW0PDI3XIHQWZUpbhn6.jpg", focal: { x: 0.5, y: 0.5 } },
      logo: { tmdbPath: "/bV2DiPOCGj3VYtxTK3qS2N6PePI.png", scale: 1.2 },
    },
    palette: {
      accent: { l: 0.82, c: 0.13, h: 78 },
      secondary: { l: 0.6, c: 0.06, h: 200 },
      base: { l: 0.09, c: 0.012, h: 70 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "cave-drip", slot: "overlay" },
    },
  },
];
