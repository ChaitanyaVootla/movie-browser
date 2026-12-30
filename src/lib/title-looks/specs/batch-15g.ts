import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group G: Thor: The Dark World, Split, Zootopia. */
export const BATCH_15G: TitleLook[] = [
  {
    key: "movie:76338",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Thor: The Dark World: he comes out of the storm on the right, everything left of him is black. The prop is the coast at the end of the world, our own: hundreds of wet black basalt columns, packed like a honeycomb, grow out of that black under the title, and the letters stand on them. They give way under the pointer like heavy keys, a stroke leaves a trough, a click strikes one down; the third go sinks the whole field and brings it back as one staircase. His place and the storm's edge are measured on this still (basalt/layout.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/4HrSeIXC0Ratx0vhyz2rxIMd65T.jpg", focal: { x: 0.8, y: 0.4 } },
      logo: { tmdbPath: "/kkA7bgfBsIKlQGhOneQnzKhjp8n.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.075, h: 232 },
      secondary: { l: 0.48, c: 0.15, h: 22 },
      base: { l: 0.1, c: 0.012, h: 250 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "basalt" },
    },
  },
  {
    key: "movie:381288",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Split: his many faces in narrow strips against black. The prop is ours: a heavy pane of old ribbed glass hangs on a steel rail in front of the title and can be pushed along it. Beside it the title is the title; behind every rib it is made by another hand, in chalk, crayon, stitches, carved wood, typewriter, brush, tape, spray can, fountain pen, newspaper. The faces are measured on this still and moved clear of the title (ribbed-glass/layout.ts), and the wet brush follows this logo's strokes (ribbed-glass/board.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/uDtfNgvrNchmSYddv2qStDjNC1s.jpg", focal: { x: 0.7, y: 0.4 } },
      logo: { tmdbPath: "/A8aeDcmd22Kq5gnV4odNnWsUg20.png" },
    },
    palette: {
      accent: { l: 0.82, c: 0.13, h: 92 },
      secondary: { l: 0.6, c: 0.045, h: 175 },
      base: { l: 0.09, c: 0.006, h: 170 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "ribbed-glass" },
    },
  },
  {
    key: "movie:269149",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Zootopia: both of them side by side before the big bright city, the sky deepening to evening blue under the title. The prop is ours: the title is knitted from thick wool, row by row, and there is one loose thread. Pull it and the letters come undone from the top, let go and they knit themselves again; a click squeezes a letter like a cushion; the third go winds the whole word into a ball and brings it back in a pattern. The two are measured on this still and the stitches on this logo (knitwork/stage.ts, stitches.ts), so new images need new numbers.",
    images: {
      backdrop: { tmdbPath: "/iDkOMAAWWqDuDGSqZkI6dMZ3Km1.jpg", focal: { x: 0.8, y: 0.3 } },
      logo: { tmdbPath: "/xuOkrQjLB33xv9dMHYas77Ac4Ci.png", scale: 1.35 },
    },
    palette: {
      accent: { l: 0.8, c: 0.17, h: 150 },
      secondary: { l: 0.66, c: 0.17, h: 42 },
      base: { l: 0.13, c: 0.045, h: 258 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "knitwork" },
    },
  },
];
