import type { TitleLook } from "../types";

/** Ranks 201 to 250, one hand-made prop each (Dec 26 2026), row G: Once Upon a Time in... Hollywood, My Hero Academia, South Park. */
export const BATCH_16G: TitleLook[] = [
  {
    key: "movie:466272",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "Once Upon a Time in... Hollywood: both of them at the yellow car in the last sun over the hills. The prop is a wall with years of film posters pasted over each other: the photo is the newest sheet, torn at its left edge, under it the title's own sheet in the dark teal of the hills, then old bills in the orange, mustard and cream of 1969 (our own drawings: a car before a sunburst, a star, a palm, stripes, parts of large letters that spell nothing), then bare stucco, all in low evening light with the soft shade of three palm leaves from one side. The hand pulls strips off, thick paper with white fibres and glue on its back, and the same title was posted on every layer; by itself a gust lifts what hangs loose. The third click brings all of it down as one heavy sheet that curls over, the sun lies on the bare wall, then three bills are pasted one after the other with a broom, wet behind it, and the years tear them again. Both men and his sleeve are measured on this still (torn-posters.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/kKTPv9LKKs5L3oO1y5FNObxAPWI.jpg", focal: { x: 0.6, y: 0.3 } },
      logo: { tmdbPath: "/5z6WuO1x5LgGfDYMZGj7rgD47Sq.png" },
    },
    palette: {
      accent: { l: 0.8, c: 0.15, h: 82 },
      secondary: { l: 0.62, c: 0.17, h: 45 },
      base: { l: 0.11, c: 0.018, h: 180 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "torn-posters" },
    },
  },
  {
    key: "series:65930",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "My Hero Academia: Deku grinning, his fist glowing green and yellow in front of him, on the blue of the page behind. The prop is that page: heavy paper printed in the still's blue with dots, ink and speed lines that all run to the fist, and he has just come through it, so the paper stands around his fist in torn flaps with their white backs up, lit green from the hole. The hand pushes a bulge along behind the paper, a fast one crumples it (soft folds, a few white cracks in the print; the title is smooth again within two seconds), a slow one only bulges it; a click punches a hole from behind, the second a hail of three. The third is one blow from the fist: the sheet goes flat, all ink flies off, blank paper lies in the light of the fist, then lines, blue and dots are drawn again. Fist, face and hand are measured on this still (paper-punch.ts), so a new image needs new numbers. Not print-dots (movie:324857): there the dots are the thing, here it is the paper.",
    images: {
      backdrop: { tmdbPath: "/y6IHUKleghkKuNid5DYbsRmcAyZ.jpg", focal: { x: 0.55, y: 0.4 } },
      logo: { tmdbPath: "/nFORkS3IW7bbqWj7SqI1FJwig9s.png", scale: 1.14 },
    },
    palette: {
      accent: { l: 0.88, c: 0.19, h: 118 },
      secondary: { l: 0.62, c: 0.16, h: 250 },
      base: { l: 0.11, c: 0.04, h: 265 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "paper-punch" },
    },
  },
  {
    key: "series:2190",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "South Park: the four of them beside the school sign in the snow, a still that is a stage of cut paper itself. The prop builds that stage on to the left: mountains, green hills, a wood, firs with snow, clouds on threads and a dark hill under the texts, every one a sheet of construction paper with its own scissor edge, grain and shadow, and the title as nine yellow paper letters. All of it moves twelve pictures a second, as somebody would move it by hand. The hand shifts the layers against each other, picks a letter up and drops it, a fast one knocks the row about and it is put back; a click pours paper snow on the title. The third sweeps everything off the table down to the cutting mat with its marks, then sheet after sheet is laid again. Our own scenery, no character is drawn or moved. The boys and the sign are measured on this still (cut-paper.ts) and the letters on this logo (CELLS in material.ts), so new images need new numbers.",
    images: {
      backdrop: { tmdbPath: "/7uihCghJiyYFTXSh1BOPdHQN8xK.jpg", focal: { x: 0.5, y: 0.6 } },
      logo: { tmdbPath: "/iEC3QymFLyttC3RUBtkKOR84gR1.png", scale: 1.2 },
    },
    palette: {
      accent: { l: 0.85, c: 0.16, h: 88 },
      secondary: { l: 0.55, c: 0.11, h: 165 },
      base: { l: 0.12, c: 0.02, h: 205 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "cut-paper" },
    },
  },
];
