import type { TitleLook } from "../types";

/** The next 100, one hand-made prop each (Dec 25 2026), group T: The Grand Budapest Hotel, Skyfall, Charlie and the Chocolate Factory. */
export const BATCH_15T: TitleLook[] = [
  {
    key: "movie:120467",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The pink hotel before its painted mountains, and in the same valley its twin: a cake of our own design, just as pink and tidy, whose violet lower tier carries the texts. The title is piped on it in thick twisted cream. A finger ploughs through the icing down to the sponge, clicks pipe roses, always on both sides, and the third cuts the cake in two between BUDA and PEST, shows its layers and closes it again. The place of the knife belongs to this logo (sugar-icing/sugar-icing.ts).",
    images: {
      backdrop: { tmdbPath: "/gcIRvOuqPhNPldvv7e19vlWyxZZ.jpg", focal: { x: 0.7, y: 0.9 } },
      logo: { tmdbPath: "/zriFJ7eleQSck6qrTSHjQ85s9Dl.png", scale: 1.25 },
    },
    palette: {
      accent: { l: 0.82, c: 0.1, h: 5 },
      secondary: { l: 0.55, c: 0.15, h: 305 },
      base: { l: 0.2, c: 0.06, h: 350 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "sugar-icing", slot: "overlay" },
    },
  },
  {
    key: "movie:118",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The meadow one can eat, and the dark river at its feet: it goes on to the left as melted chocolate, falls down behind the title in heavy folds and runs back into the picture. The letters are clear boiled sweets standing in it. The hand marbles white chocolate into the brown, clicks drop a lump in and stir a white spiral, the third lets the title go under and come up coated, until the chocolate has run off. At tablet width, where the title stands on the people, the river only lies below their feet. The outline of the people belongs to this still (chocolate-river/chocolate-river.ts).",
    images: {
      backdrop: { tmdbPath: "/bSvUW4JQ6g4QiKvwejcfcPRd4Ke.jpg", focal: { x: 0.5, y: 1 } },
      logo: { tmdbPath: "/7inoDritt02gGtECGlISegPAmpo.png", scale: 1.35 },
    },
    palette: {
      accent: { l: 0.8, c: 0.13, h: 70 },
      secondary: { l: 0.72, c: 0.19, h: 140 },
      base: { l: 0.13, c: 0.04, h: 45 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "chocolate-river", slot: "overlay" },
    },
  },
  {
    key: "movie:37724",
    version: 1,
    frozenAt: "2026-12-26",
    tier: "top",
    notes:
      "The night in the glass tower: a kneeling silhouette before lines of neon. The lines run out of the still through dark panes of glass, one behind the other, each with the light a little dimmer, shifted and doubled; the title is where the glass is clear. The light slides with the hand and glides on by itself now and then; a stroke draws light lines of its own, the second click turns every light crimson, the third breaks the front pane and lets it fall, until a new one is drawn across. The man stays black and everything shines behind him. Shares of this still are used (neon-glass/glass.glsl.ts), so a new image needs new numbers.",
    images: {
      backdrop: { tmdbPath: "/wxZZYc7kHObKymA6mx0PBqh8rRl.jpg", focal: { x: 0.35, y: 0.3 } },
      logo: { tmdbPath: "/3FJMB018u5gvnDl7dv0IMVSWym9.png", scale: 1.05 },
    },
    palette: {
      accent: { l: 0.78, c: 0.11, h: 200 },
      secondary: { l: 0.9, c: 0.03, h: 25 },
      base: { l: 0.12, c: 0.035, h: 215 },
    },
    layers: {
      air: [],
      light: null,
      film: null,
      skin: { id: "neon-glass", slot: "overlay" },
    },
  },
];
